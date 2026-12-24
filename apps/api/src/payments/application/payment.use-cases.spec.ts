import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { describe, it } from "node:test";

import { MemoryPaymentCatalog, MemoryPaymentRepository } from "../../../test/memory-payments";
import { PAYMENT_STATUS } from "../domain/payment";
import { DisabledPaymentProvider } from "../infrastructure/disabled-payment-provider";
import { SimulatedPaymentProvider } from "../infrastructure/simulated-payment-provider";
import {
  InvitationPackageLockedByPaymentError,
  PaymentAlreadyPaidError,
  PaymentInReviewError,
  PaymentNotFoundError,
  PaymentNotRequiredError,
  PaymentPriceUnavailableError,
  PaymentProviderNotFoundError,
  PaymentProviderUnavailableError,
  PaymentRefundPendingError,
  PaymentWebhookRejectedError,
  PaymentsDisabledError,
  PaymentsSimulationDisabledError,
} from "./payment.errors";
import type { PaymentRecord } from "./payment.repository";
import {
  EmitSimulatedPaymentUseCase,
  GetInvitationPaymentUseCase,
  StartCheckoutUseCase,
} from "./payment.use-cases";
import type { UnappliedApprovalReport } from "./payment-event-intake";
import {
  ConfirmInvitationPaymentUseCase,
  LookUpPaymentUseCase,
  type PaymentReport,
} from "./payment-lookup.use-cases";
import type {
  CheckoutIntent,
  CheckoutSession,
  NormalizedPaymentEvent,
  PaymentLookup,
  PaymentProvider,
  WebhookVerification,
} from "./payment-provider.port";
import { HandlePaymentWebhookUseCase } from "./payment-webhook.use-case";

// The payment use cases (M7 S1, S3, S4) with in-memory ports: checkout, the owner's payment read, the verified
// webhook intake, and the simulated emit. The suite asserts the rules the specification states — the snapshot never
// follows the catalog, one pending payment is reused, a duplicate delivery changes nothing, an out-of-order event is
// recorded and ignored, a mismatching amount or currency is refused and recorded, and a paid payment for another
// package is refused instead of being thrown away — and never an internal storage shape alone. Real PostgreSQL
// behaviour (the partial unique index, the transaction, the CHECK constraints) is proved in the `*.db-spec.ts`
// suite.

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER_OWNER = "22222222-2222-4222-8222-222222222222";
const INVITATION = "33333333-3333-4333-8333-333333333333";
const PACKAGE = "44444444-4444-4444-8444-444444444444";
const OTHER_PACKAGE = "55555555-5555-4555-8555-555555555555";
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const PRICE = { amountMinor: 25_000, currency: "MXN" };
const NOW = new Date("2026-11-21T12:00:00.000Z");

/** A repository whose only invitation is this suite's. */
function newRepository(): MemoryPaymentRepository {
  const repository = new MemoryPaymentRepository();
  repository.invitations.push({
    id: INVITATION,
    ownerId: OWNER,
    packageId: PACKAGE,
    status: "DRAFT",
  });

  return repository;
}

/** A catalog whose only known price is this suite's package, in force. */
function newCatalog(): MemoryPaymentCatalog {
  const catalog = new MemoryPaymentCatalog();
  catalog.prices.set(PACKAGE, PRICE);

  return catalog;
}

/** What the provider answers about one checkout: the event that decides it, and whether an attempt is in review. */
function answered(event: NormalizedPaymentEvent | null, inReview = false): PaymentLookup {
  return { ok: true, event, inReview };
}

/** A provider whose verification answer the test sets, so the intake's own rules are what is observed. */
class FakePaymentProvider implements PaymentProvider {
  readonly key = "simulated";
  readonly checkouts: CheckoutIntent[] = [];
  verification: WebhookVerification = { ok: false };
  /** What the provider answers when the API asks, and every reference it was asked about (S12). */
  lookup: PaymentLookup = answered(null);
  /** What it answers about one reference instead, when a test needs two checkouts to differ. */
  readonly lookupOf = new Map<string, PaymentLookup>();
  readonly lookups: string[] = [];
  checkoutError: Error | null = null;

  async createCheckout(intent: CheckoutIntent): Promise<CheckoutSession> {
    this.checkouts.push(intent);
    if (this.checkoutError) {
      throw this.checkoutError;
    }

    return {
      providerReference: `ref-${intent.paymentId}`,
      redirectUrl: `http://localhost:3000/pagos/simulado/${intent.paymentId}`,
    };
  }

  async verifyWebhook(): Promise<WebhookVerification> {
    return this.verification;
  }

  async findPayment(providerReference: string): Promise<PaymentLookup> {
    this.lookups.push(providerReference);
    return this.lookupOf.get(providerReference) ?? this.lookup;
  }

  /** The intake never refunds here; the use cases that do are the refund rule's own suite (T1). */
  async refund(): Promise<{ ok: true }> {
    return { ok: true };
  }
}

function eventOf(overrides: Partial<NormalizedPaymentEvent> = {}): NormalizedPaymentEvent {
  return {
    eventId: "evt-1",
    type: "paid",
    providerReference: "ref-0",
    amountMinor: PRICE.amountMinor,
    currency: PRICE.currency,
    occurredAt: NOW,
    ...overrides,
  };
}

describe("payment use cases (M7 S1, S3, S4)", () => {
  function composition(
    options: {
      mode?: "free" | "simulated";
      repository?: MemoryPaymentRepository;
      catalog?: MemoryPaymentCatalog;
      provider?: FakePaymentProvider;
    } = {},
  ) {
    const repository = options.repository ?? newRepository();
    const catalog = options.catalog ?? newCatalog();
    const provider = options.provider ?? new FakePaymentProvider();
    const mode = options.mode ?? "simulated";
    let counter = 0;

    const reports: PaymentReport[] = [];
    const report = (fact: PaymentReport) => reports.push(fact);
    const webhook = new HandlePaymentWebhookUseCase(repository, provider, report);
    const lookUp = new LookUpPaymentUseCase(repository, provider, report, () => NOW);
    const checkout = new StartCheckoutUseCase(
      repository,
      catalog,
      provider,
      mode,
      lookUp,
      () => `idem-${++counter}`,
    );
    const read = new GetInvitationPaymentUseCase(repository, catalog, mode);
    const emit = new EmitSimulatedPaymentUseCase(repository, provider, mode, webhook, () => NOW);

    const confirm = new ConfirmInvitationPaymentUseCase(repository, lookUp, read);

    return { repository, catalog, provider, checkout, read, emit, webhook, confirm, reports };
  }

  describe("checkout", () => {
    it("refuses a free deployment, so no payment exists where nothing is sold", async () => {
      const { repository, checkout } = composition({ mode: "free" });

      await assert.rejects(checkout.execute({ ownerId: OWNER, invitationId: INVITATION }), {
        name: PaymentsDisabledError.name,
      });
      assert.equal(repository.payments.length, 0);
    });

    it("answers null for an invitation this owner does not have", async () => {
      const { repository, checkout } = composition();

      assert.equal(
        await checkout.execute({ ownerId: OTHER_OWNER, invitationId: INVITATION }),
        null,
      );
      assert.equal(await checkout.execute({ ownerId: OWNER, invitationId: UNKNOWN_ID }), null);
      assert.equal(repository.payments.length, 0);
    });

    it("refuses an archived invitation", async () => {
      const repository = newRepository();
      repository.invitations[0]!.status = "ARCHIVED";
      const { checkout } = composition({ repository });

      await assert.rejects(checkout.execute({ ownerId: OWNER, invitationId: INVITATION }), {
        name: "InvitationNotEditableError",
      });
      assert.equal(repository.payments.length, 0);
    });

    it("refuses a package whose current price is zero", async () => {
      const catalog = newCatalog();
      catalog.prices.set(PACKAGE, { amountMinor: 0, currency: "MXN" });
      const { repository, checkout } = composition({ catalog });

      await assert.rejects(checkout.execute({ ownerId: OWNER, invitationId: INVITATION }), {
        name: PaymentNotRequiredError.name,
      });
      assert.equal(repository.payments.length, 0);
    });

    it("refuses a package the catalog cannot price", async () => {
      const catalog = newCatalog();
      catalog.prices.set(PACKAGE, null);
      const { repository, checkout } = composition({ catalog });

      await assert.rejects(checkout.execute({ ownerId: OWNER, invitationId: INVITATION }), {
        name: PaymentPriceUnavailableError.name,
      });
      assert.equal(repository.payments.length, 0);
    });

    it("creates one pending payment with the price snapshot and a server-generated idempotency key", async () => {
      const { repository, checkout, provider } = composition();

      const result = await checkout.execute({ ownerId: OWNER, invitationId: INVITATION });

      assert.ok(result);
      assert.equal(result.amountMinor, PRICE.amountMinor);
      assert.equal(result.currency, PRICE.currency);
      assert.match(result.paymentId, /^[0-9a-f-]{36}$/);
      assert.equal(result.redirectUrl, `http://localhost:3000/pagos/simulado/${result.paymentId}`);

      const [stored] = repository.payments;
      assert.ok(stored);
      assert.equal(stored.status, "pending");
      assert.equal(stored.providerReference, `ref-${result.paymentId}`);
      assert.match(stored.idempotencyKey, /^idem-\d+$/);
      assert.deepEqual(
        provider.checkouts.map((intent) => intent.paymentId),
        [result.paymentId],
      );
    });

    it("reuses the pending payment on a second checkout, keeping its snapshot after the price changes", async () => {
      const { repository, catalog, checkout, provider } = composition();

      const first = await checkout.execute({ ownerId: OWNER, invitationId: INVITATION });
      // The catalog retires the price and publishes another one; the pending payment keeps what it was created with.
      catalog.prices.set(PACKAGE, { amountMinor: 90_000, currency: "MXN" });
      const second = await checkout.execute({ ownerId: OWNER, invitationId: INVITATION });

      assert.ok(first && second);
      assert.equal(second.paymentId, first.paymentId);
      assert.equal(second.amountMinor, PRICE.amountMinor);
      assert.equal(repository.payments.length, 1);
      // The provider is asked again for the same intent, under the same idempotency key.
      assert.deepEqual(
        provider.checkouts.map((intent) => intent.idempotencyKey),
        [repository.payments[0]?.idempotencyKey, repository.payments[0]?.idempotencyKey],
      );
    });

    it("refuses a checkout when a verified paid payment already covers the invitation", async () => {
      const repository = newRepository();
      repository.seedPayment({ status: PAYMENT_STATUS.PAID, paidAt: NOW });
      const { checkout } = composition({ repository });

      await assert.rejects(checkout.execute({ ownerId: OWNER, invitationId: INVITATION }), {
        name: PaymentAlreadyPaidError.name,
      });
      assert.equal(repository.payments.length, 1);
    });

    it("refuses a checkout over a paid payment made for another package", async () => {
      const repository = newRepository();
      repository.seedPayment({
        status: PAYMENT_STATUS.PAID,
        paidAt: NOW,
        packageId: OTHER_PACKAGE,
      });
      const { checkout } = composition({ repository });

      await assert.rejects(checkout.execute({ ownerId: OWNER, invitationId: INVITATION }), {
        name: InvitationPackageLockedByPaymentError.name,
      });
      assert.equal(repository.payments.length, 1);
      assert.equal(repository.payments[0]?.packageId, OTHER_PACKAGE);
    });
  });

  describe("owner payment read", () => {
    it("answers null for an invitation this owner does not have", async () => {
      const { read } = composition();

      assert.equal(await read.execute({ ownerId: OTHER_OWNER, invitationId: INVITATION }), null);
    });

    it("reports no payment required in a free deployment, and reads no catalog", async () => {
      const catalog = newCatalog();
      catalog.prices.set(PACKAGE, null);
      const { read } = composition({ mode: "free", catalog });

      assert.deepEqual(await read.execute({ ownerId: OWNER, invitationId: INVITATION }), {
        paymentRequired: false,
        status: null,
        amountMinor: null,
        currency: null,
        paidAt: null,
        refundRequestedAt: null,
      });
    });

    it("reports the price with no payment yet, and requires one", async () => {
      const { read } = composition();

      assert.deepEqual(await read.execute({ ownerId: OWNER, invitationId: INVITATION }), {
        paymentRequired: true,
        status: null,
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        paidAt: null,
        refundRequestedAt: null,
      });
    });

    it("reports the pending payment and keeps its snapshot after the catalog changes", async () => {
      const { catalog, checkout, read } = composition();
      await checkout.execute({ ownerId: OWNER, invitationId: INVITATION });
      catalog.prices.set(PACKAGE, { amountMinor: 90_000, currency: "MXN" });

      const status = await read.execute({ ownerId: OWNER, invitationId: INVITATION });

      assert.equal(status?.status, "pending");
      assert.equal(status?.amountMinor, PRICE.amountMinor);
      assert.equal(status?.paymentRequired, true);
    });

    it("reports the paid payment even when a newer checkout was opened and never paid (S13)", async () => {
      const repository = newRepository();
      repository.seedPayment({ status: PAYMENT_STATUS.PAID, paidAt: NOW });
      repository.seedPayment({ status: PAYMENT_STATUS.PENDING });
      const { read } = composition({ repository });

      const status = await read.execute({ ownerId: OWNER, invitationId: INVITATION });

      assert.equal(status?.paymentRequired, false);
      assert.equal(status?.status, "paid");
      assert.deepEqual(status?.paidAt, NOW);
    });

    it("reports a paid payment as not requiring another one", async () => {
      const repository = newRepository();
      repository.seedPayment({ status: PAYMENT_STATUS.PAID, paidAt: NOW });
      const { read } = composition({ repository });

      assert.deepEqual(await read.execute({ ownerId: OWNER, invitationId: INVITATION }), {
        paymentRequired: false,
        status: "paid",
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        paidAt: NOW,
        refundRequestedAt: null,
      });
    });
  });

  describe("provider lookup (launch-readiness S12)", () => {
    const owned = { ownerId: OWNER, invitationId: INVITATION };
    /** The approval of the first seeded payment, exactly as the provider's notification would name it. */
    const approved = eventOf({ eventId: "evt-approved", providerReference: "ref-0" });

    /** One invitation whose checkout is open, and a provider that answers `lookup` about it. */
    function returning(lookup: PaymentLookup, payment: Partial<PaymentRecord> = {}) {
      const setup = composition();
      setup.repository.seedPayment(payment);
      setup.provider.lookup = lookup;
      return setup;
    }

    it("confirms an approved payment whose notification never arrived", async () => {
      const { repository, provider, confirm, reports } = returning(answered(approved));

      assert.deepEqual(await confirm.execute(owned), {
        paymentRequired: false,
        status: "paid",
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        paidAt: NOW,
        refundRequestedAt: null,
      });
      assert.deepEqual(provider.lookups, ["ref-0"]);
      const [event, ...others] = repository.events;
      assert.equal(others.length, 0);
      assert.equal(event?.providerEventId, "evt-approved");
      assert.equal(event?.outcome, "applied");
      // No delivery exists to digest, so the stored digest is the normalized event's own.
      assert.equal(
        event?.payloadSha256,
        createHash("sha256").update(JSON.stringify(approved), "utf8").digest("hex"),
      );
      assert.deepEqual(reports, [{ event: "payment-recorded-by-lookup", type: "paid" }]);
    });

    it("answers the late notification of a payment it already confirmed as a duplicate", async () => {
      const { repository, provider, confirm, webhook } = returning(answered(approved));
      await confirm.execute(owned);
      provider.verification = { ok: true, event: approved };

      const late = await webhook.execute({
        provider: "simulated",
        rawBody: "{}",
        headers: {},
        receivedAt: NOW,
      });

      assert.deepEqual(late, { outcome: "duplicate" });
      assert.equal(repository.events.length, 1);
      assert.equal(repository.payments[0]?.status, "paid");
    });

    it("keeps the stored state while the provider decided nothing or does not answer", async () => {
      for (const lookup of [answered(null), { ok: false }] as const) {
        const { repository, confirm, reports } = returning(lookup);

        const status = await confirm.execute(owned);

        assert.equal(status?.status, "pending");
        assert.equal(status?.paymentRequired, true);
        assert.equal(repository.events.length, 0);
        assert.deepEqual(reports, []);
      }
    });

    it("records a rejection, and later the approval of another card", async () => {
      const { provider, confirm, reports } = returning(
        answered({ ...approved, eventId: "evt-rejected", type: "failed" }),
      );

      assert.equal((await confirm.execute(owned))?.status, "failed");
      // The same answer again was already recorded, so it changes and reports nothing.
      assert.equal((await confirm.execute(owned))?.status, "failed");
      provider.lookup = answered(approved);
      assert.equal((await confirm.execute(owned))?.status, "paid");
      assert.deepEqual(reports, [
        { event: "payment-recorded-by-lookup", type: "failed" },
        { event: "payment-recorded-by-lookup", type: "paid" },
      ]);
    });

    it("refuses an approval for another amount, records it, and reports that it paid nothing (S16)", async () => {
      const { repository, confirm, reports } = returning(
        answered({ ...approved, amountMinor: PRICE.amountMinor - 1 }),
      );

      // Twice, because the second return finds the refused approval already recorded and reports nothing new.
      for (let back = 0; back < 2; back += 1) {
        assert.equal((await confirm.execute(owned))?.status, "pending");
      }
      assert.equal(repository.events[0]?.outcome, "refused_amount");
      assert.deepEqual(reports, [
        { event: "payment-approval-not-applied", outcome: "refused_amount" },
      ]);
    });

    it("asks the provider nothing about a payment that stands, or about a checkout it did not open", async () => {
      const unasked: ReadonlyArray<Partial<PaymentRecord>> = [
        { status: PAYMENT_STATUS.PAID, paidAt: NOW },
        { providerReference: null },
        { provider: "mercadopago" },
        { packageId: OTHER_PACKAGE },
      ];

      for (const payment of unasked) {
        const { provider, confirm } = returning(answered(approved), payment);

        await confirm.execute(owned);
        assert.deepEqual(provider.lookups, [], JSON.stringify(payment));
      }
    });

    it("asks about every checkout while no payment stands, whatever became of it", async () => {
      // A customer can still pay the page of any of them, and another attempt on it can still be in review (S15).
      const open: ReadonlyArray<Partial<PaymentRecord>> = [
        { status: PAYMENT_STATUS.PENDING },
        { status: PAYMENT_STATUS.FAILED },
        { status: PAYMENT_STATUS.EXPIRED },
        { status: PAYMENT_STATUS.PAID, paidAt: NOW, refundRequestedAt: NOW },
        { status: PAYMENT_STATUS.REFUNDED, paidAt: NOW, refundRequestedAt: NOW },
      ];

      for (const payment of open) {
        const { provider, confirm } = returning(answered(null), payment);

        await confirm.execute(owned);
        assert.deepEqual(provider.lookups, ["ref-0"], JSON.stringify(payment));
      }
    });

    it("asks the provider nothing about a newer checkout once another one is paid", async () => {
      const { repository, provider, confirm } = returning(answered(approved), {
        status: PAYMENT_STATUS.PAID,
        paidAt: NOW,
      });
      repository.seedPayment();

      assert.equal((await confirm.execute(owned))?.status, "paid");
      assert.deepEqual(provider.lookups, []);
    });

    it("finds the approval of an earlier checkout the customer went back to", async () => {
      // The retry opened a second checkout, and the customer paid the first one in the tab that was still open. Neither
      // an undecided second checkout nor a failed lookup about it may hide that.
      for (const newer of [answered(null), { ok: false }] as const) {
        const { repository, provider, checkout } = returning(newer, {
          status: PAYMENT_STATUS.FAILED,
        });
        repository.seedPayment();
        provider.lookupOf.set("ref-0", answered(approved));

        await assert.rejects(checkout.execute(owned), { name: PaymentAlreadyPaidError.name });
        assert.deepEqual(provider.checkouts, []);
        assert.deepEqual(provider.lookups, ["ref-1", "ref-0"]);
        assert.equal(repository.payments[0]?.status, "paid");
      }
    });

    it("asks about the newest ten open checkouts at most", async () => {
      const { repository, provider, confirm } = returning(answered(null), {
        status: PAYMENT_STATUS.FAILED,
      });
      for (let retry = 1; retry <= 11; retry += 1) {
        repository.seedPayment({ status: PAYMENT_STATUS.FAILED });
      }

      await confirm.execute(owned);

      assert.equal(provider.lookups.length, 10);
      assert.equal(provider.lookups[0], "ref-11");
      assert.equal(provider.lookups.at(-1), "ref-2");
    });

    it("answers null for an invitation this owner does not have, without asking the provider", async () => {
      const { provider, confirm } = returning(answered(approved));

      assert.equal(await confirm.execute({ ...owned, ownerId: OTHER_OWNER }), null);
      assert.deepEqual(provider.lookups, []);
    });

    it("refuses to charge again a customer who paid and never came back", async () => {
      // Also when another card on the same checkout is still in review (S15): the invitation is already paid.
      for (const [status, inReview] of [
        [PAYMENT_STATUS.PENDING, false],
        [PAYMENT_STATUS.FAILED, false],
        [PAYMENT_STATUS.PENDING, true],
      ] as const) {
        const { repository, provider, checkout } = returning(answered(approved, inReview), {
          status,
        });

        await assert.rejects(checkout.execute(owned), { name: PaymentAlreadyPaidError.name });
        assert.deepEqual(provider.checkouts, []);
        assert.equal(repository.payments[0]?.status, "paid");
      }
    });

    it("still resumes the pending checkout while the provider decided nothing", async () => {
      const { repository, checkout } = returning(answered(null));

      const resumed = await checkout.execute(owned);

      assert.equal(resumed?.paymentId, repository.payments[0]?.id);
      assert.equal(repository.payments.length, 1);
    });

    it("opens no second checkout while the provider cannot say whether an earlier one was paid", async () => {
      for (const status of [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED]) {
        // The newest checkout is answered and undecided, and the earlier one is the one nobody can tell about.
        const { repository, provider, checkout } = returning(answered(null), { status });
        repository.seedPayment({ status: PAYMENT_STATUS.FAILED });
        provider.lookupOf.set("ref-0", { ok: false });

        await assert.rejects(checkout.execute(owned), {
          name: PaymentProviderUnavailableError.name,
        });
        assert.deepEqual(provider.checkouts, []);
        assert.equal(repository.payments.length, 2);
        assert.equal(repository.payments[0]?.status, status);
      }
    });

    it("opens no second checkout after an approval whose amount or currency it refused", async () => {
      for (const charged of [{ amountMinor: PRICE.amountMinor - 1 }, { currency: "USD" }]) {
        const { repository, provider, checkout } = returning(answered({ ...approved, ...charged }));

        // Pressed twice, because the second time the refused approval is an event already stored.
        for (let press = 0; press < 2; press += 1) {
          await assert.rejects(checkout.execute(owned), {
            name: PaymentProviderUnavailableError.name,
          });
        }
        assert.deepEqual(provider.checkouts, []);
        assert.equal(repository.payments[0]?.status, "pending");
      }
    });

    it("opens another checkout once the provider says the earlier one was refused", async () => {
      const { repository, provider, checkout } = returning(
        answered({ ...approved, eventId: "evt-rejected", type: "failed" }),
      );

      const retried = await checkout.execute(owned);

      assert.equal(repository.payments[0]?.status, "failed");
      assert.equal(retried?.paymentId, repository.payments[1]?.id);
      assert.equal(provider.checkouts.length, 1);
    });

    it("asks the provider nothing before the first checkout of an invitation", async () => {
      const { provider, checkout } = composition();

      await checkout.execute(owned);

      assert.deepEqual(provider.lookups, []);
    });
  });

  describe("a payment in review (launch-readiness S15)", () => {
    const owned = { ownerId: OWNER, invitationId: INVITATION };

    it("opens no checkout, not even the same one again, while an attempt is in review", async () => {
      for (const status of [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.FAILED]) {
        const { repository, provider, checkout } = composition();
        repository.seedPayment({ status });
        provider.lookup = answered(null, true);

        await assert.rejects(checkout.execute(owned), { name: PaymentInReviewError.name });
        assert.deepEqual(provider.checkouts, []);
        assert.equal(repository.payments.length, 1);
        assert.equal(repository.payments[0]?.status, status);
        assert.equal(repository.events.length, 0);
      }
    });

    it("says so when the review is on an earlier checkout, whatever is known about the newer one", async () => {
      for (const newer of [answered(null), { ok: false }] as const) {
        const { repository, provider, checkout } = composition();
        repository.seedPayment({ status: PAYMENT_STATUS.FAILED });
        repository.seedPayment();
        provider.lookup = newer;
        provider.lookupOf.set("ref-0", answered(null, true));

        await assert.rejects(checkout.execute(owned), { name: PaymentInReviewError.name });
        assert.deepEqual(provider.checkouts, []);
        assert.equal(repository.payments.length, 2);
      }
    });

    it("opens another checkout once the review refused the payment", async () => {
      const { repository, provider, checkout } = composition();
      repository.seedPayment();
      provider.lookup = answered(null, true);
      await assert.rejects(checkout.execute(owned), { name: PaymentInReviewError.name });

      provider.lookup = answered(eventOf({ eventId: "evt-rejected", type: "failed" }));
      const opened = await checkout.execute(owned);

      assert.equal(repository.payments[0]?.status, "failed");
      assert.equal(opened?.paymentId, repository.payments[1]?.id);
    });

    it("keeps refusing after another card on the same checkout was returned", async () => {
      const refunded = eventOf({ eventId: "evt-refunded", type: "refunded" });

      // The customer asks before the notification of the refund arrives, or after it.
      for (const status of [PAYMENT_STATUS.PAID, PAYMENT_STATUS.REFUNDED]) {
        const { repository, provider, checkout } = composition();
        repository.seedPayment({ status, paidAt: NOW, refundRequestedAt: NOW });
        provider.lookup = answered(refunded, true);

        // Pressed twice, because the first press is what stores a refund that nobody notified.
        for (let press = 0; press < 2; press += 1) {
          await assert.rejects(
            checkout.execute(owned),
            { name: PaymentInReviewError.name },
            `${status}, press ${press}`,
          );
        }
        assert.deepEqual(provider.checkouts, []);
        assert.equal(repository.payments.length, 1);
        assert.equal(repository.payments[0]?.status, "refunded");

        provider.lookup = answered(refunded);
        const opened = await checkout.execute(owned);
        assert.equal(opened?.paymentId, repository.payments[1]?.id);
      }
    });

    it("opens no other checkout when that review ends in a charge that pays nothing", async () => {
      const { repository, provider, checkout, reports } = composition();
      repository.seedPayment({
        status: PAYMENT_STATUS.REFUNDED,
        paidAt: NOW,
        refundRequestedAt: NOW,
      });
      provider.lookup = answered(eventOf({ eventId: "evt-approved-later" }));

      // Pressed twice, because the second time the approval is an event already stored.
      for (let press = 0; press < 2; press += 1) {
        await assert.rejects(checkout.execute(owned), {
          name: PaymentProviderUnavailableError.name,
        });
      }
      assert.deepEqual(provider.checkouts, []);
      assert.equal(repository.payments[0]?.status, "refunded");
      assert.deepEqual(reports, [
        { event: "payment-approval-not-applied", outcome: "ignored_transition" },
      ]);
    });

    it("does not tell a customer that nothing was charged while their second card is in review", async () => {
      const { repository, provider, confirm } = composition();
      repository.seedPayment({ status: PAYMENT_STATUS.FAILED });

      provider.lookup = answered(null, true);
      const reviewing = await confirm.execute(owned);
      assert.equal(reviewing?.status, "pending");
      assert.equal(reviewing?.paymentRequired, true);
      assert.equal(
        repository.payments[0]?.status,
        "failed",
        "nothing was decided, so nothing is stored",
      );

      provider.lookup = answered(eventOf({ eventId: "evt-rejected", type: "failed" }));
      assert.equal((await confirm.execute(owned))?.status, "failed");
    });
  });

  describe("paying again after a refund (launch-readiness S14)", () => {
    const owned = { ownerId: OWNER, invitationId: INVITATION };
    const CLAIMED_AT = new Date("2026-11-21T11:00:00.000Z");
    const refunded = eventOf({ eventId: "evt-refunded", type: "refunded" });

    /** One invitation whose paid checkout an administrator asked to return, and what the provider says about it. */
    function returned(lookup: PaymentLookup = answered(null)) {
      const setup = composition();
      setup.repository.seedPayment({
        status: PAYMENT_STATUS.PAID,
        paidAt: NOW,
        refundRequestedAt: CLAIMED_AT,
      });
      setup.provider.lookup = lookup;
      return setup;
    }

    it("opens no other checkout until the provider confirms the refund", async () => {
      // Still approved, nothing decided, another card in review, or no answer: in all of them the customer has not got
      // the money back.
      for (const lookup of [
        answered(eventOf({ eventId: "evt-approved" })),
        answered(null),
        answered(null, true),
        { ok: false },
      ] as const) {
        const { repository, provider, checkout } = returned(lookup);

        await assert.rejects(checkout.execute(owned), { name: PaymentRefundPendingError.name });
        assert.deepEqual(provider.lookups, ["ref-0"]);
        assert.deepEqual(provider.checkouts, []);
        assert.equal(repository.payments.length, 1);
        assert.equal(repository.payments[0]?.status, "paid");
      }
    });

    it("opens another checkout once the provider confirms it, even when its notification was lost", async () => {
      const { repository, provider, checkout, reports } = returned(answered(refunded));

      const opened = await checkout.execute(owned);

      const [first, second, ...others] = repository.payments;
      assert.equal(first?.status, "refunded");
      assert.deepEqual(first?.refundRequestedAt, CLAIMED_AT);
      assert.equal(second?.status, "pending");
      assert.equal(opened?.paymentId, second?.id);
      assert.equal(others.length, 0);
      assert.equal(provider.checkouts.length, 1);
      assert.deepEqual(reports, [{ event: "payment-recorded-by-lookup", type: "refunded" }]);
    });

    it("tells the owner that the payment is being returned and that a payment is due", async () => {
      const { read, confirm } = returned();
      const expected = {
        paymentRequired: true,
        status: "paid",
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        paidAt: NOW,
        refundRequestedAt: CLAIMED_AT,
      };

      assert.deepEqual(await read.execute(owned), expected);
      assert.deepEqual(await confirm.execute(owned), expected);
    });

    it("shows the refund as done when the customer returns after the provider confirmed it", async () => {
      const { confirm } = returned(answered(refunded));

      const status = await confirm.execute(owned);

      assert.equal(status?.status, "refunded");
      assert.equal(status?.paymentRequired, true);
    });

    it("counts the payment that stays when only one of two is being returned", async () => {
      const { repository, provider, checkout, read } = returned();
      repository.seedPayment({ status: PAYMENT_STATUS.PAID, paidAt: NOW });

      assert.deepEqual(await read.execute(owned), {
        paymentRequired: false,
        status: "paid",
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        paidAt: NOW,
        refundRequestedAt: null,
      });
      await assert.rejects(checkout.execute(owned), { name: PaymentAlreadyPaidError.name });
      assert.deepEqual(provider.lookups, []);
    });

    it("lets go of the invitation only when another payment is approved", async () => {
      const { repository, webhook, provider } = returned();
      const [invitation] = repository.invitations;
      assert.ok(invitation);
      invitation.refundRequestedAt = CLAIMED_AT;
      repository.seedPayment();
      const deliver = (event: Partial<NormalizedPaymentEvent>) => {
        provider.verification = { ok: true, event: eventOf(event) };
        return webhook.execute({
          provider: "simulated",
          rawBody: "{}",
          headers: {},
          receivedAt: NOW,
        });
      };

      // The refund itself, a refused card, and an approval that pays nothing leave nobody paying for the invitation.
      await deliver({ eventId: "evt-refunded", type: "refunded" });
      await deliver({ eventId: "evt-rejected", type: "failed", providerReference: "ref-1" });
      await deliver({ eventId: "evt-other", providerReference: "ref-1", amountMinor: 1 });
      assert.deepEqual(invitation.refundRequestedAt, CLAIMED_AT);

      await deliver({ eventId: "evt-paid", providerReference: "ref-1" });
      assert.equal(repository.payments[1]?.status, "paid");
      assert.equal(invitation.refundRequestedAt, null);
    });
  });

  describe("webhook intake", () => {
    function intake(
      overrides: { repository?: MemoryPaymentRepository; provider?: FakePaymentProvider } = {},
    ) {
      const repository = overrides.repository ?? newRepository();
      const provider = overrides.provider ?? new FakePaymentProvider();
      const reports: UnappliedApprovalReport[] = [];
      const useCase = new HandlePaymentWebhookUseCase(repository, provider, (report) =>
        reports.push(report),
      );
      /** One signed delivery of this event. */
      const deliver = (event: NormalizedPaymentEvent) => {
        provider.verification = { ok: true, event };
        return useCase.execute({
          provider: "simulated",
          rawBody: "{}",
          headers: {},
          receivedAt: NOW,
        });
      };

      return { repository, provider, useCase, reports, deliver };
    }

    it("refuses a provider this deployment does not configure", async () => {
      const { repository, useCase } = intake();

      await assert.rejects(
        useCase.execute({
          provider: "mercadopago",
          rawBody: "{}",
          headers: {},
          receivedAt: NOW,
        }),
        { name: PaymentProviderNotFoundError.name },
      );
      assert.equal(repository.events.length, 0);
    });

    it("refuses an unsigned or forged delivery without changing anything", async () => {
      const { repository, useCase } = intake();
      repository.seedPayment();

      await assert.rejects(
        useCase.execute({ provider: "simulated", rawBody: "{}", headers: {}, receivedAt: NOW }),
        { name: PaymentWebhookRejectedError.name },
      );
      assert.equal(repository.payments[0]?.status, "pending");
      assert.equal(repository.events.length, 0);
      assert.equal(repository.transactions, 0);
    });

    it("applies a verified paid event and records the payload digest, never the payload", async () => {
      const { repository, provider, useCase } = intake();
      const payment = repository.seedPayment();
      provider.verification = { ok: true, event: eventOf() };
      const rawBody = '{"eventId":"evt-1","type":"paid"}';

      const result = await useCase.execute({
        provider: "simulated",
        rawBody,
        headers: {},
        receivedAt: NOW,
      });

      assert.deepEqual(result, { outcome: "processed" });
      assert.equal(repository.payments[0]?.status, "paid");
      assert.deepEqual(repository.payments[0]?.paidAt, NOW);
      const [event] = repository.events;
      assert.ok(event);
      assert.equal(event.paymentId, payment.id);
      assert.equal(event.outcome, "applied");
      assert.equal(event.type, "paid");
      assert.equal(event.processedAt?.getTime(), NOW.getTime());
      assert.equal(event.payloadSha256, createHash("sha256").update(rawBody, "utf8").digest("hex"));
      // The digest is stored; the raw payload is not: no stored value contains the body.
      assert.equal(
        Object.values(event).some((value) => typeof value === "string" && value.includes(rawBody)),
        false,
      );
    });

    it("answers a duplicate delivery as a no-op and changes nothing", async () => {
      const { repository, provider, useCase } = intake();
      repository.seedPayment();
      provider.verification = { ok: true, event: eventOf() };
      const request = { provider: "simulated", rawBody: "{}", headers: {}, receivedAt: NOW };

      assert.deepEqual(await useCase.execute(request), { outcome: "processed" });
      repository.payments[0]!.status = "pending";
      repository.payments[0]!.paidAt = null;

      assert.deepEqual(await useCase.execute(request), { outcome: "duplicate" });
      assert.equal(repository.events.length, 1);
      // The duplicate inserted nothing and applied nothing: the payment is exactly as the test left it.
      assert.equal(repository.payments[0]?.status, "pending");
      assert.equal(repository.events[0]?.outcome, "applied");
    });

    it("records a late failure after a paid event as ignored and keeps the payment paid (out of order)", async () => {
      const { repository, provider, useCase } = intake();
      repository.seedPayment();
      provider.verification = { ok: true, event: eventOf({ eventId: "evt-paid" }) };
      await useCase.execute({ provider: "simulated", rawBody: "{}", headers: {}, receivedAt: NOW });

      provider.verification = {
        ok: true,
        event: eventOf({ eventId: "evt-failed", type: "failed" }),
      };
      const result = await useCase.execute({
        provider: "simulated",
        rawBody: "{}",
        headers: {},
        receivedAt: NOW,
      });

      assert.deepEqual(result, { outcome: "processed" });
      assert.equal(repository.payments[0]?.status, "paid");
      assert.deepEqual(
        repository.events.map((event) => event.outcome),
        ["applied", "ignored_transition"],
      );
    });

    it("pays a payment whose first card was rejected when the second one is approved (S13)", async () => {
      const { repository, provider, useCase } = intake();
      repository.seedPayment();
      const deliver = async (event: NormalizedPaymentEvent) => {
        provider.verification = { ok: true, event };
        return useCase.execute({
          provider: "simulated",
          rawBody: "{}",
          headers: {},
          receivedAt: NOW,
        });
      };

      await deliver(eventOf({ eventId: "evt-card-1-rejected", type: "failed" }));
      assert.equal(repository.payments[0]?.status, "failed");
      assert.deepEqual(await deliver(eventOf({ eventId: "evt-card-2-approved" })), {
        outcome: "processed",
      });

      assert.equal(repository.payments[0]?.status, "paid");
      assert.deepEqual(repository.payments[0]?.paidAt, NOW);
      assert.deepEqual(
        repository.events.map((event) => event.outcome),
        ["applied", "applied"],
      );
    });

    it("refuses an amount that differs from the snapshot and records the refusal", async () => {
      const { repository, provider, useCase } = intake();
      repository.seedPayment();
      provider.verification = {
        ok: true,
        event: eventOf({ amountMinor: PRICE.amountMinor - 1 }),
      };

      await useCase.execute({ provider: "simulated", rawBody: "{}", headers: {}, receivedAt: NOW });

      assert.equal(repository.payments[0]?.status, "pending");
      assert.equal(repository.events[0]?.outcome, "refused_amount");
    });

    it("refuses a currency that differs from the snapshot and records the refusal", async () => {
      const { repository, provider, useCase } = intake();
      repository.seedPayment();
      provider.verification = { ok: true, event: eventOf({ currency: "USD" }) };

      await useCase.execute({ provider: "simulated", rawBody: "{}", headers: {}, receivedAt: NOW });

      assert.equal(repository.payments[0]?.status, "pending");
      assert.equal(repository.events[0]?.outcome, "refused_currency");
    });

    it("records an event about an unknown reference and ignores it", async () => {
      const { repository, provider, useCase } = intake();
      provider.verification = { ok: true, event: eventOf({ providerReference: "ref-unknown" }) };

      const result = await useCase.execute({
        provider: "simulated",
        rawBody: "{}",
        headers: {},
        receivedAt: NOW,
      });

      assert.deepEqual(result, { outcome: "processed" });
      assert.equal(repository.payments.length, 0);
      assert.equal(repository.events[0]?.paymentId, null);
      assert.equal(repository.events[0]?.outcome, "ignored_unknown_payment");
    });

    it("reports each approval that paid nothing once, whatever kept it from paying (S16)", async () => {
      const unpaid: ReadonlyArray<{
        payment?: Partial<PaymentRecord>;
        event?: Partial<NormalizedPaymentEvent>;
        outcome: UnappliedApprovalReport["outcome"];
      }> = [
        { event: { amountMinor: PRICE.amountMinor + 1 }, outcome: "refused_amount" },
        { event: { currency: "USD" }, outcome: "refused_currency" },
        // Another card on a checkout that was already paid, or whose charge was already returned.
        {
          payment: { status: PAYMENT_STATUS.PAID, paidAt: NOW },
          outcome: "ignored_transition",
        },
        {
          payment: { status: PAYMENT_STATUS.REFUNDED, paidAt: NOW },
          outcome: "ignored_transition",
        },
        { event: { providerReference: "ref-unknown" }, outcome: "ignored_unknown_payment" },
      ];

      for (const { payment, event, outcome } of unpaid) {
        const { repository, reports, deliver } = intake();
        repository.seedPayment(payment);

        assert.deepEqual(await deliver(eventOf(event)), { outcome: "processed" });
        // The provider sends the same delivery again: it is already recorded, and one line is enough.
        assert.deepEqual(await deliver(eventOf(event)), { outcome: "duplicate" });

        assert.deepEqual(reports, [{ event: "payment-approval-not-applied", outcome }]);
      }
    });

    it("reports nothing for an approval that paid, nor for an event that charged nobody (S16)", async () => {
      const { repository, reports, deliver } = intake();
      repository.seedPayment();

      await deliver(eventOf({ eventId: "evt-rejected", type: "failed", amountMinor: 1 }));
      await deliver(eventOf({ eventId: "evt-paid" }));
      await deliver(eventOf({ eventId: "evt-late-failure", type: "failed" }));

      assert.deepEqual(
        repository.events.map((event) => event.outcome),
        ["refused_amount", "applied", "ignored_transition"],
      );
      assert.deepEqual(reports, []);
    });

    it("answers a verified delivery that decides nothing as ignored, writing nothing", async () => {
      const { repository, provider, useCase } = intake();
      const payment = repository.seedPayment();
      // A provider answers this for a delivery it proved authentic but that names nothing this API acts on: another
      // notification topic, or a payment status that is not one of the normalized ones (T1, S4).
      provider.verification = { ok: true, event: null };

      const result = await useCase.execute({
        provider: "simulated",
        rawBody: "{}",
        headers: {},
        receivedAt: NOW,
      });

      // 200 so the provider stops retrying, and nothing stored or moved: it is not a refused delivery.
      assert.deepEqual(result, { outcome: "ignored" });
      assert.equal(payment.status, "pending");
      assert.equal(repository.events.length, 0);
      assert.equal(repository.transactions, 0);
    });
  });

  describe("simulated emit", () => {
    function simulated() {
      const repository = newRepository();
      const provider = new SimulatedPaymentProvider({
        secret: "local-simulated-payments-secret-of-32-chars",
        returnBaseUrl: "http://localhost:3000",
      });
      const webhook = new HandlePaymentWebhookUseCase(repository, provider, () => {});
      const emit = new EmitSimulatedPaymentUseCase(
        repository,
        provider,
        "simulated",
        webhook,
        () => NOW,
      );

      return { repository, emit };
    }

    it("refuses to emit unless the simulated provider is enabled", async () => {
      const repository = newRepository();
      const provider = new SimulatedPaymentProvider({
        secret: "local-simulated-payments-secret-of-32-chars",
        returnBaseUrl: "http://localhost:3000",
      });
      const emit = new EmitSimulatedPaymentUseCase(
        repository,
        provider,
        "free",
        new HandlePaymentWebhookUseCase(repository, provider, () => {}),
        () => NOW,
      );

      await assert.rejects(
        emit.execute({ ownerId: OWNER, paymentId: randomUUID(), outcome: "paid" }),
        { name: PaymentsSimulationDisabledError.name },
      );
    });

    it("answers 404 for a payment this owner does not have", async () => {
      const { repository, emit } = simulated();
      const payment = repository.seedPayment();

      for (const ownerId of [OTHER_OWNER, OWNER]) {
        await assert.rejects(
          emit.execute({
            ownerId,
            paymentId: ownerId === OWNER ? UNKNOWN_ID : payment.id,
            outcome: "paid",
          }),
          { name: PaymentNotFoundError.name },
        );
      }
      assert.equal(repository.payments[0]?.status, "pending");
    });

    it("signs an event and posts it through the same intake, so the payment becomes paid", async () => {
      const { repository, emit } = simulated();
      const payment = repository.seedPayment();

      assert.deepEqual(
        await emit.execute({ ownerId: OWNER, paymentId: payment.id, outcome: "paid" }),
        { outcome: "processed" },
      );
      assert.equal(repository.payments[0]?.status, "paid");
      assert.equal(repository.events[0]?.outcome, "applied");
      assert.match(repository.events[0]?.payloadSha256, /^[0-9a-f]{64}$/);
    });

    it("is idempotent: emitting the same outcome twice is a duplicate and changes nothing", async () => {
      const { repository, emit } = simulated();
      const payment = repository.seedPayment();

      await emit.execute({ ownerId: OWNER, paymentId: payment.id, outcome: "paid" });
      assert.deepEqual(
        await emit.execute({ ownerId: OWNER, paymentId: payment.id, outcome: "paid" }),
        { outcome: "duplicate" },
      );
      assert.equal(repository.events.length, 1);
      assert.equal(repository.payments[0]?.status, "paid");
    });

    it("cannot move a paid payment with a simulated failure", async () => {
      const { repository, emit } = simulated();
      const payment = repository.seedPayment();

      await emit.execute({ ownerId: OWNER, paymentId: payment.id, outcome: "paid" });
      assert.deepEqual(
        await emit.execute({ ownerId: OWNER, paymentId: payment.id, outcome: "failed" }),
        { outcome: "processed" },
      );
      assert.equal(repository.payments[0]?.status, "paid");
      assert.deepEqual(
        repository.events.map((event) => event.outcome),
        ["applied", "ignored_transition"],
      );
    });
  });

  describe("refund port (T1, S3)", () => {
    it("answers ok from the simulated provider, which has no network and emits nothing", async () => {
      const provider = new SimulatedPaymentProvider({
        secret: "local-simulated-payments-secret-of-32-chars",
        returnBaseUrl: "http://localhost:3000",
      });

      assert.deepEqual(await provider.refund("simulated-0", "idem-1"), { ok: true });
    });

    it("refuses a refund in a deployment that sells nothing", async () => {
      await assert.rejects(new DisabledPaymentProvider().refund("none-0", "idem-1"), {
        name: PaymentsDisabledError.name,
      });
    });
  });
});
