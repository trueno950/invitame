import {
  decidePaymentEvent,
  PAYMENT_EVENT_OUTCOME,
  PAYMENT_EVENT_TYPE,
  PAYMENT_STATUS,
  type PaymentEventOutcome,
} from "../domain/payment";
import type { PaymentEventTransaction, PaymentRepository } from "./payment.repository";
import type { NormalizedPaymentEvent } from "./payment-provider.port";

// The one writer of a payment's status (M7 S1, S4; launch-readiness S12). A verified notification and the provider's
// own answer to a lookup both end here, so whichever arrives first is applied and the other one is a duplicate: the
// event row and the transition are one transaction, and a repeated `(provider, eventId)` changes nothing.

/** What recording one event did: it was already stored, or it was stored with this decision. */
export type RecordedPaymentEvent =
  | { readonly recorded: false }
  | { readonly recorded: true; readonly outcome: PaymentEventOutcome };

/**
 * One operational fact: the provider approved a charge that pays nothing here (launch-readiness S16). The customer was
 * charged and got nothing for it, and only a person can return it: the amount or the currency is not the one we asked
 * for, the payment was already paid or returned, or the reference is not ours. It names no payment and no person; the
 * stored event does.
 */
export interface UnappliedApprovalReport {
  readonly event: "payment-approval-not-applied";
  readonly outcome: Exclude<PaymentEventOutcome, typeof PAYMENT_EVENT_OUTCOME.APPLIED>;
}

export type UnappliedApprovalReporter = (report: UnappliedApprovalReport) => void;

export async function recordPaymentEvent(
  payments: PaymentRepository,
  input: {
    provider: string;
    event: NormalizedPaymentEvent;
    payloadSha256: string;
    receivedAt: Date;
  },
  report: UnappliedApprovalReporter,
): Promise<RecordedPaymentEvent> {
  const recording = await storePaymentEvent(payments, input);

  // After the commit, and only for an event stored now: an approval the provider repeats is one charge and one line.
  if (
    recording.recorded &&
    recording.outcome !== PAYMENT_EVENT_OUTCOME.APPLIED &&
    input.event.type === PAYMENT_EVENT_TYPE.PAID
  ) {
    report({ event: "payment-approval-not-applied", outcome: recording.outcome });
  }

  return recording;
}

/** The transaction: the event row and what it does to its payment are stored together, or neither is. */
async function storePaymentEvent(
  payments: PaymentRepository,
  input: Parameters<typeof recordPaymentEvent>[1],
): Promise<RecordedPaymentEvent> {
  const { provider, event, payloadSha256, receivedAt } = input;

  return payments.transaction(async (transaction) => {
    const payment = await transaction.findPaymentByProviderReference(
      provider,
      event.providerReference,
    );

    // The rule is decided from the row this transaction read; the guarded update below is what actually moves the
    // payment, so a concurrent delivery cannot be overwritten.
    const decision = decidePaymentEvent({ payment, event });

    const inserted = await transaction.insertEvent({
      paymentId: payment?.id ?? null,
      provider,
      providerEventId: event.eventId,
      type: event.type,
      receivedAt,
      payloadSha256,
      outcome: decision.outcome,
    });

    // A retried or replayed event has already been decided: nothing is written.
    if (!inserted.created) {
      return { recorded: false };
    }

    const outcome = await applyDecision(transaction, payment, decision, receivedAt);

    await transaction.completeEvent({
      eventId: inserted.eventId,
      paymentId: payment?.id ?? null,
      outcome,
      processedAt: receivedAt,
    });

    return { recorded: true, outcome };
  });
}

/**
 * Applies the decided transition, and answers what the event row should record. A guarded update that changes no row
 * means a concurrent delivery moved the payment first; the event is then recorded as an ignored transition instead of
 * pretending it applied, and the payment keeps whatever the winning delivery stored (S4).
 */
async function applyDecision(
  transaction: PaymentEventTransaction,
  payment: { id: string; invitationId: string } | null,
  decision: ReturnType<typeof decidePaymentEvent>,
  receivedAt: Date,
): Promise<PaymentEventOutcome> {
  if (payment === null || decision.outcome !== "applied") {
    return decision.outcome;
  }

  const applied = await transaction.transition({
    paymentId: payment.id,
    from: decision.from,
    to: decision.to,
    at: receivedAt,
  });
  if (!applied) {
    return "ignored_transition";
  }

  if (decision.to === PAYMENT_STATUS.PAID) {
    await transaction.liftRefundHold(payment.invitationId);
  }

  return decision.outcome;
}
