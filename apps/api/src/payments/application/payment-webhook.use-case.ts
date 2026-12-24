import { createHash } from "node:crypto";

import { PaymentProviderNotFoundError, PaymentWebhookRejectedError } from "./payment.errors";
import type { PaymentRepository } from "./payment.repository";
import { recordPaymentEvent, type UnappliedApprovalReporter } from "./payment-event-intake";
import type { PaymentProvider } from "./payment-provider.port";
// The verified webhook intake (M7 S1, S4), reached from the public route and from the development emit alike. In
// order: the route's provider must be the configured one, the adapter must verify the signature over the raw body and
// the query it signs, and the event is recorded by the one writer of a payment's status (`payment-event-intake.ts`),
// where a duplicate `(provider, eventId)` changes nothing. The raw payload is hashed, never stored: a provider payload
// can carry a payer's name or card metadata, and the normalized event plus the digest is what a replay investigation
// needs. A delivery the adapter proves authentic but that decides nothing answers `ignored` with 200, so the provider
// stops retrying, and writes nothing (T1).

/** What the intake answered: it stored and applied the event, it was already stored, or there was nothing to act on. */
export interface PaymentWebhookResult {
  outcome: "processed" | "duplicate" | "ignored";
}

export class HandlePaymentWebhookUseCase {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly provider: PaymentProvider,
    private readonly report: UnappliedApprovalReporter,
  ) {}

  async execute(input: {
    provider: string;
    rawBody: string;
    headers: Readonly<Record<string, string | string[] | undefined>>;
    /** The parsed query of the delivery; an internal caller (the simulated emit) carries none. */
    query?: Readonly<Record<string, string>>;
    receivedAt: Date;
  }): Promise<PaymentWebhookResult> {
    // A route that names another provider is not a request this deployment can verify, and it never reaches the
    // adapter: an unknown provider cannot be answered with a signature check it does not implement.
    if (input.provider !== this.provider.key) {
      throw new PaymentProviderNotFoundError();
    }

    const verification = await this.provider.verifyWebhook({
      rawBody: input.rawBody,
      headers: input.headers,
      query: input.query ?? {},
      receivedAt: input.receivedAt,
    });
    // One refusal for a missing header, a stale timestamp, a forged signature, and a malformed body: the caller
    // learns nothing about which check failed (S4).
    if (!verification.ok) {
      throw new PaymentWebhookRejectedError();
    }

    // Authentic, but it names nothing this API acts on (another topic, an unmapped status): 200 and no write.
    if (verification.event === null) {
      return { outcome: "ignored" };
    }

    const { recorded } = await recordPaymentEvent(
      this.payments,
      {
        provider: this.provider.key,
        event: verification.event,
        payloadSha256: createHash("sha256").update(input.rawBody, "utf8").digest("hex"),
        receivedAt: input.receivedAt,
      },
      this.report,
    );

    // A retried or replayed delivery was already decided: nothing was written and the route still answers 200.
    return { outcome: recorded ? "processed" : "duplicate" };
  }
}
