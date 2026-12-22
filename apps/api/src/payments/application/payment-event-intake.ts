import { decidePaymentEvent, type PaymentEventOutcome } from "../domain/payment";
import type { PaymentEventTransaction, PaymentRepository } from "./payment.repository";
import type { NormalizedPaymentEvent } from "./payment-provider.port";

// The one writer of a payment's status (M7 S1, S4; launch-readiness S12). A verified notification and the provider's
// own answer to a lookup both end here, so whichever arrives first is applied and the other one is a duplicate: the
// event row and the transition are one transaction, and a repeated `(provider, eventId)` changes nothing.

/** What recording one event did: it was already stored, or it was stored with this decision. */
export type RecordedPaymentEvent =
  | { readonly recorded: false }
  | { readonly recorded: true; readonly outcome: PaymentEventOutcome };

export async function recordPaymentEvent(
  payments: PaymentRepository,
  input: {
    provider: string;
    event: NormalizedPaymentEvent;
    payloadSha256: string;
    receivedAt: Date;
  },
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
  payment: { id: string } | null,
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

  return applied ? decision.outcome : "ignored_transition";
}
