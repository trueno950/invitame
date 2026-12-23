import { createHash } from "node:crypto";

import {
  decideTransition,
  PAYMENT_EVENT_OUTCOME,
  PAYMENT_EVENT_TYPE,
  PAYMENT_STATUS,
  type PaymentEventType,
} from "../domain/payment";
import { paymentStands, refundIsPending } from "../domain/payment-entitlement";
import type { PaymentRecord, PaymentRepository, PaymentTarget } from "./payment.repository";
import type { GetInvitationPaymentUseCase, InvitationPaymentStatus } from "./payment.use-cases";
import { recordPaymentEvent, type UnappliedApprovalReport } from "./payment-event-intake";
import type { NormalizedPaymentEvent, PaymentProvider } from "./payment-provider.port";

// The confirmation that does not wait for a notification (launch-readiness S12). A lost, delayed, or refused
// notification used to leave a paid customer unable to publish and free to pay twice, so the API also asks the provider
// when the customer comes back: on the return page, and before a checkout is opened again.

/**
 * One operational fact: a lookup moved a payment before its notification did. A few are normal, because the browser can
 * return first; one for every sale means the notifications are not arriving. It names no payment and no person.
 */
export interface PaymentLookupReport {
  readonly event: "payment-recorded-by-lookup";
  readonly type: PaymentEventType;
}

/** Every operational fact of the payments: what a lookup found, and an approval that pays nothing. */
export type PaymentReport = PaymentLookupReport | UnappliedApprovalReport;

export type PaymentReporter = (report: PaymentReport) => void;

/**
 * How many checkouts one return asks about: the open one and the refused ones before it, whose pages the customer can
 * still go back to and pay. Every retry after a refusal stores another payment, so this is only a bound on the requests
 * one customer causes, well above the retries anyone makes.
 */
const MAX_LOOKUPS = 10;

/**
 * What is known about the checkouts an invitation already opened, for whoever wants to open another one: the provider
 * answered that nobody paid them and that it is reviewing nothing, it is still reviewing an attempt (S15), or nobody can
 * tell. Another checkout may open only after the first answer.
 */
export type EarlierCheckouts = "unpaid" | "in-review" | "unknown";

/** Whether the provider can still move this payment: an approval pays it, or the refund we asked for lands (S14). */
function isUnsettled(payment: PaymentRecord): boolean {
  return (
    refundIsPending(payment) ||
    decideTransition(payment.status, PAYMENT_EVENT_TYPE.PAID).kind !== "ignored"
  );
}

/**
 * Asks the provider about the checkouts of an invitation's package that an approval could still pay, and about a payment
 * that is being returned, and records what it answers. Nothing is asked once a payment stands, nor about a checkout this
 * provider did not open. An undecided payment and a provider that does not answer leave everything as it was: the
 * notification remains, and the next return asks again.
 */
export class LookUpPaymentUseCase {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly provider: PaymentProvider,
    private readonly report: PaymentReporter,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(invitation: Pick<PaymentTarget, "id" | "packageId">): Promise<EarlierCheckouts> {
    const payments = (await this.payments.listForInvitation(invitation.id)).filter(
      (payment) => payment.packageId === invitation.packageId,
    );
    if (payments.some(paymentStands)) {
      return "unknown";
    }

    const references = payments
      .filter((payment) => payment.provider === this.provider.key && isUnsettled(payment))
      .flatMap((payment) => payment.providerReference ?? [])
      .slice(0, MAX_LOOKUPS);

    // Asked together, so the customer waits for one provider timeout at most, whatever the number of checkouts.
    const lookups = await Promise.all(
      references.map((reference) => this.provider.findPayment(reference)),
    );
    for (const lookup of lookups) {
      if (lookup.ok && lookup.event !== null) {
        await this.record(lookup.event);
      }
    }

    if (lookups.some((lookup) => lookup.ok && lookup.inReview)) {
      return "in-review";
    }

    // An approval the intake refused, because it was for another amount, still charged the customer.
    return lookups.every((lookup) => lookup.ok && lookup.event?.type !== PAYMENT_EVENT_TYPE.PAID)
      ? "unpaid"
      : "unknown";
  }

  private async record(event: NormalizedPaymentEvent): Promise<void> {
    const recording = await recordPaymentEvent(
      this.payments,
      {
        provider: this.provider.key,
        event,
        // No delivery exists to digest: the normalized event is everything this API read of the answer.
        payloadSha256: createHash("sha256").update(JSON.stringify(event), "utf8").digest("hex"),
        receivedAt: this.now(),
      },
      this.report,
    );

    if (recording.recorded && recording.outcome === PAYMENT_EVENT_OUTCOME.APPLIED) {
      this.report({ event: "payment-recorded-by-lookup", type: event.type });
    }
  }
}

/**
 * The owner's payment read after asking the provider: what the return page renders. The owner is in the query, so a
 * foreign invitation answers null like an unknown one (A4) and asks the provider nothing. A refused payment reads
 * `pending` while another attempt on its checkout is in review, because the customer may still be charged for it (S15);
 * nothing is stored for that.
 */
export class ConfirmInvitationPaymentUseCase {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly lookUp: LookUpPaymentUseCase,
    private readonly read: GetInvitationPaymentUseCase,
  ) {}

  async execute(input: {
    ownerId: string;
    invitationId: string;
  }): Promise<InvitationPaymentStatus | null> {
    const invitation = await this.payments.findOwnedInvitation(input.ownerId, input.invitationId);
    if (invitation === null) {
      return null;
    }

    const earlier = await this.lookUp.execute(invitation);
    const payment = await this.read.execute(input);

    return payment?.status === PAYMENT_STATUS.FAILED && earlier === "in-review"
      ? { ...payment, status: PAYMENT_STATUS.PENDING }
      : payment;
  }
}
