import {
  decodeInvitationCursor,
  encodeInvitationCursor,
  InvalidInvitationCursorError,
} from "../../invitations/application/invitation-cursor";
import { PAYMENT_STATUS, type PaymentStatus } from "../domain/payment";
import {
  PaymentNotFoundError,
  PaymentNotRefundableError,
  PaymentProviderUnavailableError,
} from "./payment.errors";
import type { AdminPaymentRow, PaymentRefundRepository } from "./payment.repository";
import type { PaymentProvider } from "./payment-provider.port";

// The refund rule (T2, S3, S4). «Sin reembolso tras publicar»: an administrator may ask for a full refund only while
// the payment is `paid` and its invitation was never published. The rule reads history the lifecycle keeps apart:
// `publishedAt` is cleared on unpublish and archive, so the never-published test reads `firstPublishedAt`, which the
// first publish sets and nothing clears. The command only asks the provider: the payment becomes `refunded` from what
// the provider says afterwards, never from the administrator's click, so no request can invent a payment state.
//
// The claim is the payment's own (`Payment.refundRequestedAt`, launch-readiness S14): from then on that payment pays for
// nothing, and another one can. A publish racing a refund is settled by the database (R3-001), not by an ordering the
// code hopes for: a claim that leaves nobody paying for the invitation also writes `Invitation.refundRequestedAt`, and
// publishing is a guarded update of the same row that requires that column to stay NULL, so exactly one of the two
// lands. A provider failure keeps the claim (fail closed): the payment stays claimed and the retry re-sends the same
// idempotent refund, instead of a published invitation whose payment was refunded.

/** What an accepted refund command answers: it asked the provider and changed no payment state (S3). */
export interface RefundRequested {
  outcome: "requested";
}

/**
 * The stable idempotency key of one payment's refund. It is derived from the payment and nothing else, so a double
 * click, a retry, and two simultaneous requests all ask the provider for the same refund instead of two (S3, S4).
 */
export function refundIdempotencyKey(paymentId: string): string {
  return `refund-${paymentId}`;
}

/**
 * Asks the provider for a full refund of one paid, never-published payment (T2, S3). Every refusal is typed and
 * stable: an unknown payment is `PaymentNotFoundError` (404), a payment that is not `paid` or has no provider
 * reference is `PaymentNotRefundableError` (409), and a claim the database refuses because the invitation was ever
 * published is `PaymentInvitationAlreadyPublishedError` (409). A provider that refuses or cannot be reached is
 * `PaymentProviderUnavailableError` (503), the same answer a checkout gives: the claim stays, and the same command sends
 * the refund again (launch-readiness S14).
 */
export class RefundPaymentUseCase {
  constructor(
    private readonly payments: PaymentRefundRepository,
    private readonly provider: PaymentProvider,
  ) {}

  async execute(input: { paymentId: string }): Promise<RefundRequested> {
    const target = await this.payments.findRefundTarget(input.paymentId);
    if (target === null) {
      throw new PaymentNotFoundError();
    }

    // The state rule comes first: a refunded or pending payment has nothing to refund, whatever its invitation is.
    if (target.status !== PAYMENT_STATUS.PAID || target.providerReference === null) {
      throw new PaymentNotRefundableError();
    }

    // The claim is the decision (T2, S3): from here on this payment publishes nothing, whatever the provider answers.
    await this.payments.claimRefund(target.paymentId, new Date());

    let result: Awaited<ReturnType<PaymentProvider["refund"]>>;
    try {
      result = await this.provider.refund(
        target.providerReference,
        refundIdempotencyKey(target.paymentId),
      );
    } catch {
      // The provider's message is never echoed: it can name an account, a card, or a token.
      throw new PaymentProviderUnavailableError();
    }
    if (!result.ok) {
      throw new PaymentProviderUnavailableError();
    }

    return { outcome: "requested" };
  }
}

/** One row of the administrator's list: the stored facts plus the rule's own answer (T2, S3; launch-readiness S18). */
export interface AdminPaymentSummary extends Omit<AdminPaymentRow, "firstPublishedAt"> {
  /** Whether the refund rule would accept a refund now: never published, or already asked for and not confirmed. */
  refundable: boolean;
}

/** One bounded page: at most `limit` payments, newest first, and the cursor of the next page (launch-readiness S18). */
export interface AdminPaymentPage {
  items: AdminPaymentSummary[];
  nextCursor: string | null;
}

/** What the administrator's list accepts: the filters, the bound, and the cursor as it arrived. */
export interface AdminPaymentListQuery {
  /** A case-insensitive slug prefix, or null for every invitation. */
  slug: string | null;
  status: PaymentStatus | null;
  limit: number;
  /** The opaque cursor a previous page answered, or null for the first page. */
  cursor: string | null;
}

/**
 * The administrator's list of payments (T2, S3; launch-readiness S18): every state, newest first, one bounded page at a
 * time, with whether each one is still refundable. It pages exactly like the administrator's invitation search, with the
 * same cursor, so a payment created between two requests never shifts a later page.
 */
export class ListAdminPaymentsUseCase {
  constructor(private readonly payments: PaymentRefundRepository) {}

  async execute(query: AdminPaymentListQuery): Promise<AdminPaymentPage> {
    const after = query.cursor === null ? null : decodeInvitationCursor(query.cursor);
    if (query.cursor !== null && after === null) {
      throw new InvalidInvitationCursorError();
    }

    // One row more than the page is the whole "is there another page" test: it needs no second query.
    const rows = await this.payments.listForAdmin({
      slugPrefix: query.slug,
      status: query.status,
      after,
      limit: query.limit + 1,
    });
    const page = rows.slice(0, query.limit);
    const last = page.at(-1);

    return {
      items: page.map(({ firstPublishedAt, ...row }) => ({
        ...row,
        refundable:
          row.status === PAYMENT_STATUS.PAID &&
          (firstPublishedAt === null || row.refundRequestedAt !== null),
      })),
      nextCursor:
        rows.length > query.limit && last !== undefined
          ? encodeInvitationCursor({ createdAt: last.createdAt, id: last.paymentId })
          : null,
    };
  }
}
