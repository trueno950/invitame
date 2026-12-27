import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ADMIN_ROW_OWNER,
  ADMIN_ROW_PACKAGE,
  adminPaymentRows,
  MemoryPaymentRepository,
} from "../../../test/memory-payments";
import { InvalidInvitationCursorError } from "../../invitations/application/invitation-cursor";
import type { PaymentStatus } from "../domain/payment";
import {
  PaymentInvitationAlreadyPublishedError,
  PaymentNotFoundError,
  PaymentNotRefundableError,
  PaymentProviderUnavailableError,
} from "./payment.errors";
import type {
  AdminPaymentQuery,
  AdminPaymentRow,
  PaymentRefundRepository,
  RefundTarget,
} from "./payment.repository";
import type {
  CheckoutIntent,
  CheckoutSession,
  PaymentLookup,
  PaymentProvider,
  RefundResult,
  WebhookVerification,
} from "./payment-provider.port";
import {
  ListAdminPaymentsUseCase,
  RefundPaymentUseCase,
  refundIdempotencyKey,
} from "./refund.use-cases";

// The refund rule (T2, S3, S4) with in-memory ports: an administrator may ask for a full refund only while the
// payment is `paid` and its invitation was never published. The suite asserts the refusals the specification names,
// that the provider receives the stable idempotency key of the payment (so a double click cannot refund twice), that
// the command changes no payment state by itself — `refunded` arrives only from the verified notification — and that
// a provider that refuses or is unreachable answers the same 503 a checkout answers. The admin read is asserted for
// its newest-first order, its bound, and its `refundable` flag. Real PostgreSQL behavior is proved in the
// `*.db-spec.ts` suite.

const FIRST_PUBLISHED = new Date("2026-11-24T10:00:00.000Z");
const PAID_AT = new Date("2026-11-23T09:00:00.000Z");

/** The refund persistence port over the same in-memory payments the other suites use. */
class RefundRepository extends MemoryPaymentRepository implements PaymentRefundRepository {
  private readonly firstPublishedAt = new Map<string, Date>();
  private readonly slugs = new Map<string, string>();
  /** The order the command's steps ran in. */
  readonly steps: string[] = [];

  setSlug(invitationId: string, slug: string): void {
    this.slugs.set(invitationId, slug);
  }

  markPublished(invitationId: string, at: Date = FIRST_PUBLISHED): void {
    this.firstPublishedAt.set(invitationId, at);
  }

  async findRefundTarget(paymentId: string): Promise<RefundTarget | null> {
    const payment = this.payments.find((stored) => stored.id === paymentId);
    if (payment === undefined) {
      return null;
    }

    return {
      paymentId: payment.id,
      invitationId: payment.invitationId,
      provider: payment.provider,
      providerReference: payment.providerReference,
      status: payment.status,
      firstPublishedAt: this.firstPublishedAt.get(payment.invitationId) ?? null,
    };
  }

  async claimRefund(paymentId: string, at: Date): Promise<void> {
    this.steps.push("claim");
    const payment = this.payments.find((stored) => stored.id === paymentId);
    if (payment === undefined || payment.status !== "paid" || payment.providerReference === null) {
      throw new PaymentNotRefundableError();
    }
    // A claim that is already stored stays, whatever happened to the invitation since (launch-readiness S14).
    if (payment.refundRequestedAt !== null) {
      return;
    }
    if (this.firstPublishedAt.has(payment.invitationId)) {
      throw new PaymentInvitationAlreadyPublishedError();
    }
    payment.refundRequestedAt = at;
  }

  async listForAdmin(query: AdminPaymentQuery): Promise<AdminPaymentRow[]> {
    return adminPaymentRows(this.payments, query, this.slugs, this.firstPublishedAt);
  }
}

/** A provider whose refund answer the test sets, so the use case's own rules are what is observed. */
class FakeRefundProvider implements PaymentProvider {
  readonly key = "mercadopago";
  readonly refunds: Array<{ providerReference: string; idempotencyKey: string }> = [];
  /** The same list the repository writes to, so the test observes the order of the command's two steps. */
  steps: string[] = [];
  result: RefundResult = { ok: true };
  failure: Error | null = null;

  async createCheckout(intent: CheckoutIntent): Promise<CheckoutSession> {
    throw new Error(`createCheckout is not this suite's boundary (${intent.paymentId})`);
  }

  async verifyWebhook(): Promise<WebhookVerification> {
    return { ok: false };
  }

  async findPayment(): Promise<PaymentLookup> {
    throw new Error("findPayment is not this suite's boundary");
  }

  async refund(providerReference: string, idempotencyKey: string): Promise<RefundResult> {
    this.steps.push("refund");
    this.refunds.push({ providerReference, idempotencyKey });
    if (this.failure !== null) {
      throw this.failure;
    }

    return this.result;
  }
}

interface Seeded {
  repository: RefundRepository;
  paymentId: string;
  invitationId: string;
  provider: FakeRefundProvider;
}

/** One stored invitation and its payment, in the state the test names. */
function seed(
  options: {
    status?: PaymentStatus;
    published?: boolean;
    providerReference?: string | null;
    slug?: string;
    paidAt?: Date;
  } = {},
): Seeded {
  const repository = new RefundRepository();
  const invitation = repository.seedInvitation();
  repository.setSlug(invitation.id, options.slug ?? "cumple-ana");
  if (options.published === true) {
    repository.markPublished(invitation.id);
  }
  const status = options.status ?? "paid";
  const payment = repository.seedPayment({
    invitationId: invitation.id,
    packageId: invitation.packageId,
    status,
    providerReference:
      options.providerReference === undefined ? `ref-${invitation.id}` : options.providerReference,
    paidAt: status === "paid" || status === "refunded" ? (options.paidAt ?? PAID_AT) : null,
    provider: "mercadopago",
  });

  const provider = new FakeRefundProvider();
  provider.steps = repository.steps;

  return { repository, paymentId: payment.id, invitationId: invitation.id, provider };
}

describe("refund use cases (T2, S3, S4)", () => {
  describe("RefundPaymentUseCase", () => {
    it("answers PAYMENT_NOT_FOUND and never reaches the provider for an unknown payment", async () => {
      const { repository, provider } = seed();
      const useCase = new RefundPaymentUseCase(repository, provider);

      await assert.rejects(useCase.execute({ paymentId: "00000000-0000-4000-8000-000000000000" }), {
        name: PaymentNotFoundError.name,
      });
      assert.deepEqual(provider.refunds, []);
    });

    it("answers PAYMENT_NOT_REFUNDABLE unless the payment is paid", async () => {
      for (const status of ["pending", "failed", "expired", "refunded"] as const) {
        const { repository, paymentId, provider } = seed({ status });
        const useCase = new RefundPaymentUseCase(repository, provider);

        await assert.rejects(useCase.execute({ paymentId }), {
          name: PaymentNotRefundableError.name,
        });
        assert.deepEqual(provider.refunds, [], status);
        assert.equal(repository.payments[0]?.status, status);
      }
    });

    it("answers INVITATION_ALREADY_PUBLISHED for a paid invitation that was ever published", async () => {
      const { repository, paymentId, provider } = seed({ published: true });
      const useCase = new RefundPaymentUseCase(repository, provider);

      await assert.rejects(useCase.execute({ paymentId }), {
        name: PaymentInvitationAlreadyPublishedError.name,
      });
      assert.deepEqual(provider.refunds, []);
      assert.deepEqual(repository.steps, ["claim"]);
      assert.equal(repository.payments[0]?.status, "paid");
    });

    it("claims before it calls the provider and keeps a failed claim, so a retry re-sends it", async () => {
      const { repository, paymentId, provider } = seed();
      provider.failure = new Error("the provider is down");
      const useCase = new RefundPaymentUseCase(repository, provider);

      await assert.rejects(useCase.execute({ paymentId }), {
        name: PaymentProviderUnavailableError.name,
      });
      // Fail closed (S3): the claim stays, so the payment publishes nothing and the retry re-sends it.
      assert.deepEqual(repository.steps, ["claim", "refund"]);
      const claimedAt = repository.payments[0]?.refundRequestedAt;
      assert.ok(claimedAt instanceof Date);
      assert.equal(repository.payments[0]?.status, "paid");

      provider.failure = null;
      assert.deepEqual(await useCase.execute({ paymentId }), { outcome: "requested" });
      assert.deepEqual(
        provider.refunds.map((refund) => refund.idempotencyKey),
        [refundIdempotencyKey(paymentId), refundIdempotencyKey(paymentId)],
      );
      assert.equal(repository.payments[0]?.refundRequestedAt, claimedAt);
    });

    it("asks the provider for a full refund with the payment's stable key and changes no state", async () => {
      const { repository, paymentId, invitationId, provider } = seed();
      const useCase = new RefundPaymentUseCase(repository, provider);

      const result = await useCase.execute({ paymentId });

      assert.deepEqual(result, { outcome: "requested" });
      assert.deepEqual(provider.refunds, [
        {
          providerReference: `ref-${invitationId}`,
          idempotencyKey: refundIdempotencyKey(paymentId),
        },
      ]);
      // The command asks; only the verified notification moves the payment (S3, S4).
      assert.equal(repository.payments[0]?.status, "paid");
      assert.deepEqual(repository.payments[0]?.paidAt, PAID_AT);
      assert.equal(repository.events.length, 0);
      assert.equal(repository.transactions, 0);
    });

    it("sends the same idempotency key on a doubled click, so the provider sees one refund", async () => {
      const { repository, paymentId, provider } = seed();
      const useCase = new RefundPaymentUseCase(repository, provider);

      await useCase.execute({ paymentId });
      await useCase.execute({ paymentId });

      assert.equal(provider.refunds.length, 2);
      assert.equal(provider.refunds[0]?.idempotencyKey, provider.refunds[1]?.idempotencyKey);
      assert.equal(provider.refunds[0]?.idempotencyKey, `refund-${paymentId}`);
      assert.equal(repository.payments[0]?.status, "paid");
    });

    it("answers the provider-unavailable error and keeps the payment paid when the provider refuses", async () => {
      const { repository, paymentId, provider } = seed();
      provider.result = { ok: false };
      const useCase = new RefundPaymentUseCase(repository, provider);

      await assert.rejects(useCase.execute({ paymentId }), {
        name: PaymentProviderUnavailableError.name,
      });
      assert.equal(repository.payments[0]?.status, "paid");
      assert.equal(repository.events.length, 0);
    });

    it("answers the provider-unavailable error and keeps the payment paid when the provider throws", async () => {
      const { repository, paymentId, provider } = seed();
      provider.failure = new Error("the provider echoed a token");
      const useCase = new RefundPaymentUseCase(repository, provider);

      await assert.rejects(useCase.execute({ paymentId }), {
        name: PaymentProviderUnavailableError.name,
      });
      assert.equal(repository.payments[0]?.status, "paid");
    });

    it("answers PAYMENT_NOT_REFUNDABLE for a paid payment without a provider reference", async () => {
      const { repository, paymentId, provider } = seed({ providerReference: null });
      const useCase = new RefundPaymentUseCase(repository, provider);

      await assert.rejects(useCase.execute({ paymentId }), {
        name: PaymentNotRefundableError.name,
      });
      assert.deepEqual(provider.refunds, []);
    });
  });

  describe("ListAdminPaymentsUseCase", () => {
    const EVERYTHING = { slug: null, status: null, limit: 50, cursor: null };

    /** One payment in each state, created in this order, each on an invitation of its own. */
    function seedEveryState(repository: RefundRepository) {
      const statuses = ["pending", "paid", "failed", "expired", "refunded"] as const;
      return statuses.map((status) => {
        const invitation = repository.seedInvitation();
        repository.setSlug(invitation.id, `cumple-${status}`);
        return repository.seedPayment({
          invitationId: invitation.id,
          packageId: invitation.packageId,
          status,
          paidAt: status === "paid" || status === "refunded" ? PAID_AT : null,
        });
      });
    }

    it("lists the payments of every state, newest first (launch-readiness S18)", async () => {
      const repository = new RefundRepository();
      const seeded = seedEveryState(repository);

      const page = await new ListAdminPaymentsUseCase(repository).execute(EVERYTHING);

      assert.deepEqual(
        page.items.map((row) => row.status),
        ["refunded", "expired", "failed", "paid", "pending"],
      );
      assert.equal(page.nextCursor, null);
      assert.deepEqual(page.items.at(-1), {
        paymentId: seeded[0]?.id,
        invitationId: seeded[0]?.invitationId,
        invitationSlug: "cumple-pending",
        ownerEmail: ADMIN_ROW_OWNER,
        packageName: ADMIN_ROW_PACKAGE,
        status: "pending",
        amountMinor: seeded[0]?.amountMinor,
        currency: "MXN",
        createdAt: seeded[0]?.createdAt,
        paidAt: null,
        refundRequestedAt: null,
        refundable: false,
      });
    });

    it("offers the refund only on a paid payment whose invitation was never published", async () => {
      const repository = new RefundRepository();
      seedEveryState(repository);
      const published = repository.seedInvitation();
      repository.setSlug(published.id, "cumple-publicada");
      repository.markPublished(published.id);
      repository.seedPayment({
        invitationId: published.id,
        packageId: published.packageId,
        status: "paid",
        paidAt: PAID_AT,
      });

      const page = await new ListAdminPaymentsUseCase(repository).execute(EVERYTHING);

      assert.deepEqual(
        page.items.filter((row) => row.refundable).map((row) => row.invitationSlug),
        ["cumple-paid"],
      );
    });

    it("filters by state and by the start of the invitation's link (launch-readiness S18)", async () => {
      const repository = new RefundRepository();
      seedEveryState(repository);
      const list = new ListAdminPaymentsUseCase(repository);

      const byStatus = await list.execute({ ...EVERYTHING, status: "failed" });
      const bySlug = await list.execute({ ...EVERYTHING, slug: "cumple-p" });
      const byBoth = await list.execute({ ...EVERYTHING, slug: "cumple-p", status: "failed" });

      assert.deepEqual(
        byStatus.items.map((row) => row.status),
        ["failed"],
      );
      assert.deepEqual(
        bySlug.items.map((row) => row.status),
        ["paid", "pending"],
      );
      assert.deepEqual(byBoth, { items: [], nextCursor: null });
    });

    it("says when a refund was asked for and lets it be sent again, published or not (launch-readiness S14)", async () => {
      const repository = new RefundRepository();
      const draft = repository.seedInvitation();
      const published = repository.seedInvitation();
      // Another payment published this one after the refund of the first was asked for.
      repository.markPublished(published.id);
      for (const invitation of [draft, published]) {
        repository.seedPayment({
          invitationId: invitation.id,
          packageId: invitation.packageId,
          status: "paid",
          paidAt: PAID_AT,
          refundRequestedAt: FIRST_PUBLISHED,
        });
      }

      const { items } = await new ListAdminPaymentsUseCase(repository).execute(EVERYTHING);

      assert.equal(items.length, 2);
      for (const row of items) {
        assert.deepEqual(row.refundRequestedAt, FIRST_PUBLISHED);
        assert.equal(row.refundable, true);
      }
    });

    it("walks every payment once, a page at a time (launch-readiness S18)", async () => {
      const repository = new RefundRepository();
      const seeded = seedEveryState(repository);
      // Two payments of the same instant: the id decides, so neither is skipped or repeated.
      for (const payment of seeded.slice(1, 3)) {
        payment.createdAt = seeded[1]?.createdAt ?? payment.createdAt;
      }
      const list = new ListAdminPaymentsUseCase(repository);

      const seen: string[] = [];
      const sizes: number[] = [];
      let cursor: string | null = null;
      do {
        const page = await list.execute({ ...EVERYTHING, limit: 2, cursor });
        seen.push(...page.items.map((row) => row.paymentId));
        sizes.push(page.items.length);
        cursor = page.nextCursor;
      } while (cursor !== null && sizes.length < 10);

      assert.deepEqual(sizes, [2, 2, 1]);
      assert.deepEqual([...seen].sort(), seeded.map((payment) => payment.id).sort());
    });

    it("refuses a cursor this API did not write", async () => {
      await assert.rejects(
        new ListAdminPaymentsUseCase(new RefundRepository()).execute({
          ...EVERYTHING,
          cursor: "no-es-un-cursor",
        }),
        InvalidInvitationCursorError,
      );
    });
  });
});
