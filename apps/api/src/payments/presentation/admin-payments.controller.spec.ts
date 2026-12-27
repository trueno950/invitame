import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import { type INestApplication, Module } from "@nestjs/common";
import { AuthModule } from "@thallesp/nestjs-better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";

import {
  ADMIN_ROW_OWNER,
  ADMIN_ROW_PACKAGE,
  adminPaymentRows,
  MemoryPaymentRepository,
} from "../../../test/memory-payments";
import { createApp } from "../../app.setup";
import { AccessControlModule } from "../../auth/access-control/access-control.module";
import { createAuth } from "../../auth/auth.factory";
import { BackgroundTasks } from "../../auth/sign-in-code/background-tasks";
import { SignInCodeSender } from "../../auth/sign-in-code/sign-in-code-sender";
import { createConfigModule } from "../../config/config.module";
import { EmailDeliveryService } from "../../email/application/email-delivery.service";
import { InMemoryEmailSender } from "../../email/infrastructure/in-memory-email-sender";
import { SystemEmailDeliveryRuntime } from "../../email/infrastructure/system-email-delivery-runtime";
import { GetAdminPaymentDetailUseCase } from "../application/admin-payment-detail.use-cases";
import {
  ADMIN_PAYMENT_DETAIL_READER,
  ADMIN_PAYMENT_EVENT_LIMIT,
  PAYMENT_REFUND_REPOSITORY,
  type AdminPaymentDetail,
  type AdminPaymentDetailReader,
  type AdminPaymentEventRecord,
  type AdminPaymentQuery,
  type AdminPaymentRow,
  type PaymentRefundRepository,
  type RefundTarget,
} from "../application/payment.repository";
import { PaymentInvitationAlreadyPublishedError } from "../application/payment.errors";
import type {
  CheckoutIntent,
  CheckoutSession,
  PaymentLookup,
  PaymentProvider,
  RefundResult,
  WebhookVerification,
} from "../application/payment-provider.port";
import { PAYMENT_PROVIDER } from "../application/payment-provider.port";
import { ListAdminPaymentsUseCase, RefundPaymentUseCase } from "../application/refund.use-cases";
import type { PaymentStatus } from "../domain/payment";
import { AdminPaymentsController } from "./admin-payments.controller";

// The administrator refund routes (T2, S3, S4) through the shared `createApp` boundary, the project-owned guard, and
// Better Auth on the in-memory adapter. What this suite owns is the HTTP contract: 401 without a session, 403 for a
// signed-in customer, 400 for an unvalidated id, limit, or status, 404/409/503 for the refund refusals, and 200 for
// the read and the accepted refund command. The provider is a fake, so no network and no credentials are involved;
// PostgreSQL behavior is proved in the `*.db-spec.ts` suite.

const TRUSTED_ORIGIN = "http://localhost:3000";
const AUTH_BASE_URL = "http://localhost:3000";
const SESSION_COOKIE = "better-auth.session_token";
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const PATH = "/admin/payments";
const PAID_AT = new Date("2026-11-23T09:00:00.000Z");

type Row = Record<string, unknown>;

/**
 * The administrator persistence ports over the same in-memory payments the other suites use: the refund repository of
 * the list and the command, and the detail reader of the one payment (M9 T7; S4).
 */
class RefundRepository
  extends MemoryPaymentRepository
  implements PaymentRefundRepository, AdminPaymentDetailReader
{
  private readonly firstPublishedAt = new Map<string, Date>();
  private readonly slugs = new Map<string, string>();
  private readonly detailEvents = new Map<string, AdminPaymentEventRecord[]>();

  setSlug(invitationId: string, slug: string): void {
    this.slugs.set(invitationId, slug);
  }

  addEvent(paymentId: string, event: AdminPaymentEventRecord): void {
    this.detailEvents.set(paymentId, [...(this.detailEvents.get(paymentId) ?? []), event]);
  }

  markPublished(invitationId: string): void {
    this.firstPublishedAt.set(invitationId, new Date("2026-11-24T10:00:00.000Z"));
  }

  seed(options: { status?: PaymentStatus; published?: boolean } = {}) {
    const invitation = this.seedInvitation();
    this.setSlug(invitation.id, "cumple-ana");
    if (options.published === true) {
      this.markPublished(invitation.id);
    }
    const status = options.status ?? "paid";
    const payment = this.seedPayment({
      invitationId: invitation.id,
      packageId: invitation.packageId,
      status,
      providerReference: `ref-${invitation.id}`,
      paidAt: status === "paid" || status === "refunded" ? PAID_AT : null,
      provider: "mercadopago",
    });

    return { invitation, payment };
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
    const payment = this.payments.find((stored) => stored.id === paymentId);
    if (payment === undefined) {
      return;
    }
    if (this.firstPublishedAt.has(payment.invitationId)) {
      throw new PaymentInvitationAlreadyPublishedError();
    }
    payment.refundRequestedAt ??= at;
  }

  async listForAdmin(query: AdminPaymentQuery): Promise<AdminPaymentRow[]> {
    return adminPaymentRows(this.payments, query, this.slugs, this.firstPublishedAt);
  }

  async findForAdmin(paymentId: string): Promise<AdminPaymentDetail | null> {
    const payment = this.payments.find((stored) => stored.id === paymentId);
    if (payment === undefined) {
      return null;
    }

    return {
      paymentId: payment.id,
      invitationId: payment.invitationId,
      invitationSlug: this.slugs.get(payment.invitationId) ?? "",
      status: payment.status,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      provider: payment.provider,
      createdAt: payment.createdAt,
      paidAt: payment.paidAt,
      events: [...(this.detailEvents.get(payment.id) ?? [])]
        .sort((left, right) => right.receivedAt.getTime() - left.receivedAt.getTime())
        .slice(0, ADMIN_PAYMENT_EVENT_LIMIT),
    };
  }
}

class FakeRefundProvider implements PaymentProvider {
  readonly key = "mercadopago";
  readonly refunds: Array<{ providerReference: string; idempotencyKey: string }> = [];
  result: RefundResult = { ok: true };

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
    this.refunds.push({ providerReference, idempotencyKey });

    return this.result;
  }
}

interface Harness {
  app: INestApplication;
  repository: RefundRepository;
  provider: FakeRefundProvider;
  signIn(role: "CUSTOMER" | "ADMIN"): Promise<string>;
  send(method: string, path: string, options?: { cookie?: string }): Promise<Response>;
}

async function startHarness(): Promise<Harness> {
  const database: Record<string, Row[]> = {
    user: [],
    session: [],
    account: [],
    verification: [],
    rateLimit: [],
  };
  const secret = randomBytes(32).toString("base64url");
  const auth = createAuth({
    secret,
    baseURL: AUTH_BASE_URL,
    trustedOrigins: [TRUSTED_ORIGIN],
    database: memoryAdapter(database),
    signInCodes: new SignInCodeSender(
      new EmailDeliveryService(new InMemoryEmailSender(), new SystemEmailDeliveryRuntime()),
      new BackgroundTasks(() => {}),
    ),
    clientIp: { header: "x-forwarded-for", trustedProxies: [] },
    requireClientIp: false,
    requireProxySecret: false,
    log: () => {},
  });

  const repository = new RefundRepository();
  const provider = new FakeRefundProvider();

  @Module({
    imports: [
      createConfigModule({
        NODE_ENV: "development",
        CORS_ORIGIN: TRUSTED_ORIGIN,
        DATABASE_URL: "postgresql://unused:unused@127.0.0.1:1/unused",
        BETTER_AUTH_SECRET: secret,
        AUTH_BASE_URL,
        PAYMENTS_MODE: "mercadopago",
        MERCADOPAGO_ACCESS_TOKEN: "test-access-token",
        MERCADOPAGO_WEBHOOK_SECRET: "test-webhook-secret",
        PAYMENTS_WEBHOOK_BASE_URL: "https://api.example.test",
      }),
      AuthModule.forRoot({ auth, disableTrustedOriginsCors: true, disableGlobalAuthGuard: true }),
      AccessControlModule,
    ],
    controllers: [AdminPaymentsController],
    providers: [
      { provide: PAYMENT_REFUND_REPOSITORY, useValue: repository },
      { provide: ADMIN_PAYMENT_DETAIL_READER, useValue: repository },
      { provide: PAYMENT_PROVIDER, useValue: provider },
      {
        provide: RefundPaymentUseCase,
        useValue: new RefundPaymentUseCase(repository, provider),
      },
      {
        provide: ListAdminPaymentsUseCase,
        useValue: new ListAdminPaymentsUseCase(repository),
      },
      {
        provide: GetAdminPaymentDetailUseCase,
        useValue: new GetAdminPaymentDetailUseCase(repository),
      },
    ],
  })
  class AdminPaymentsTestModule {}

  const app = await createApp(AdminPaymentsTestModule, { logger: false });
  await app.listen(0, "127.0.0.1");
  const baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  let counter = 0;

  return {
    app,
    repository,
    provider,
    async signIn(role): Promise<string> {
      counter += 1;
      const context = await auth.$context;
      const created = await context.internalAdapter.createUser(
        {
          email: `t2-payments-${counter}-${randomBytes(4).toString("hex")}@example.test`,
          name: "",
          emailVerified: true,
        },
        { method: "email-otp" },
      );
      const session = await context.internalAdapter.createSession(created.id);
      const signature = createHmac("sha256", secret).update(session.token).digest("base64");
      const user = database.user?.find((row) => row.id === created.id);
      assert.ok(user);

      if (role === "ADMIN") {
        // An enrolled administrator whose session passed the second factor (S21, S52).
        user.role = "ADMIN";
        user.twoFactorEnabled = true;
        for (const row of database.session?.filter((stored) => stored.userId === created.id) ??
          []) {
          row.secondFactorVerified = true;
        }
      }

      return `${SESSION_COOKIE}=${encodeURIComponent(`${session.token}.${signature}`)}`;
    },
    send(method, path, options = {}) {
      return fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          "content-type": "application/json",
          ...(options.cookie ? { cookie: options.cookie } : {}),
        },
      });
    },
  };
}

describe("admin payment routes (T2, S3, S4)", () => {
  let harness: Harness;
  let adminCookie: string;
  let customerCookie: string;

  before(async () => {
    harness = await startHarness();
    adminCookie = await harness.signIn("ADMIN");
    customerCookie = await harness.signIn("CUSTOMER");
  });

  after(async () => {
    await harness?.app.close();
  });

  describe("authorization", () => {
    it("answers 401 without a session and reaches no port", async () => {
      for (const [method, path] of [
        ["GET", `${PATH}?status=paid&limit=10`],
        ["GET", `${PATH}/${UNKNOWN_ID}`],
        ["POST", `${PATH}/${UNKNOWN_ID}/refund`],
      ] as const) {
        const response = await harness.send(method, path);

        assert.equal(response.status, 401, `${method} ${path}`);
      }
      assert.deepEqual(harness.provider.refunds, []);
      assert.equal(harness.repository.payments.length, 0);
    });

    it("answers 403 to a signed-in customer", async () => {
      for (const [method, path] of [
        ["GET", `${PATH}?status=paid&limit=10`],
        ["GET", `${PATH}/${UNKNOWN_ID}`],
        ["POST", `${PATH}/${UNKNOWN_ID}/refund`],
      ] as const) {
        const response = await harness.send(method, path, { cookie: customerCookie });

        assert.equal(response.status, 403, `${method} ${path}`);
      }
      assert.deepEqual(harness.provider.refunds, []);
    });

    it("answers 400 for an id that is not a UUID, before reaching a port", async () => {
      for (const [method, path] of [
        ["POST", `${PATH}/not-a-uuid/refund`],
        ["GET", `${PATH}/not-a-uuid`],
      ] as const) {
        const response = await harness.send(method, path, { cookie: adminCookie });

        assert.equal(response.status, 400, `${method} ${path}`);
      }
      assert.deepEqual(harness.provider.refunds, []);
    });

    it("answers 400 for a limit outside 1..50, a state no payment has, and a filter this read does not know", async () => {
      for (const query of [
        "limit=0",
        "limit=51",
        "limit=abc",
        "status=approved",
        `slug=${"a".repeat(61)}`,
        "unknown=1",
      ]) {
        const response = await harness.send("GET", `${PATH}?${query}`, { cookie: adminCookie });

        assert.equal(response.status, 400, query);
      }
    });
  });

  describe("refund command", () => {
    it("asks the provider for the refund and answers 200 requested without moving the payment", async () => {
      const { payment } = harness.repository.seed();

      const response = await harness.send("POST", `${PATH}/${payment.id}/refund`, {
        cookie: adminCookie,
      });

      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { outcome: "requested" });
      assert.deepEqual(harness.provider.refunds, [
        {
          providerReference: `ref-${payment.invitationId}`,
          idempotencyKey: `refund-${payment.id}`,
        },
      ]);
      assert.equal(harness.repository.payments[0]?.status, "paid");
    });

    it("answers 404 PAYMENT_NOT_FOUND for an unknown payment", async () => {
      const response = await harness.send("POST", `${PATH}/${UNKNOWN_ID}/refund`, {
        cookie: adminCookie,
      });

      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), { code: "PAYMENT_NOT_FOUND" });
    });

    it("answers 409 PAYMENT_NOT_REFUNDABLE unless the payment is paid", async () => {
      const { payment } = harness.repository.seed({ status: "pending" });
      const asked = harness.provider.refunds.length;

      const response = await harness.send("POST", `${PATH}/${payment.id}/refund`, {
        cookie: adminCookie,
      });

      assert.equal(response.status, 409);
      assert.deepEqual(await response.json(), { code: "PAYMENT_NOT_REFUNDABLE" });
      assert.equal(harness.provider.refunds.length, asked);
    });

    it("answers 409 INVITATION_ALREADY_PUBLISHED for a paid invitation that was ever published", async () => {
      const { payment } = harness.repository.seed({ published: true });
      const asked = harness.provider.refunds.length;

      const response = await harness.send("POST", `${PATH}/${payment.id}/refund`, {
        cookie: adminCookie,
      });

      assert.equal(response.status, 409);
      assert.deepEqual(await response.json(), { code: "INVITATION_ALREADY_PUBLISHED" });
      assert.equal(harness.provider.refunds.length, asked);
    });

    it("answers 503 PAYMENT_PROVIDER_UNAVAILABLE when the provider refuses", async () => {
      const { payment } = harness.repository.seed();
      harness.provider.result = { ok: false };

      try {
        const response = await harness.send("POST", `${PATH}/${payment.id}/refund`, {
          cookie: adminCookie,
        });

        assert.equal(response.status, 503);
        assert.deepEqual(await response.json(), { code: "PAYMENT_PROVIDER_UNAVAILABLE" });
        assert.equal(harness.repository.payments[0]?.status, "paid");
      } finally {
        harness.provider.result = { ok: true };
      }
    });
  });

  describe("list of every payment (launch-readiness S18)", () => {
    interface Page {
      items: Row[];
      nextCursor: string | null;
    }

    async function list(query = ""): Promise<Page> {
      const response = await harness.send("GET", `${PATH}${query}`, { cookie: adminCookie });
      assert.equal(response.status, 200, query);
      return (await response.json()) as Page;
    }

    it("lists every state with the plan, the owner's address, and the refundable flag", async () => {
      const first = harness.repository.seed();
      const second = harness.repository.seed({ published: true });
      const pending = harness.repository.seed({ status: "pending" });

      const page = await list("?limit=50");

      assert.deepEqual(Object.keys(page).sort(), ["items", "nextCursor"]);
      const byPayment = new Map(page.items.map((row) => [row.paymentId, row]));
      assert.deepEqual(byPayment.get(first.payment.id), {
        paymentId: first.payment.id,
        invitationId: first.invitation.id,
        invitationSlug: "cumple-ana",
        ownerEmail: ADMIN_ROW_OWNER,
        packageName: ADMIN_ROW_PACKAGE,
        status: "paid",
        amountMinor: first.payment.amountMinor,
        currency: "MXN",
        createdAt: first.payment.createdAt.toISOString(),
        paidAt: PAID_AT.toISOString(),
        refundRequestedAt: null,
        refundable: true,
      });
      assert.equal(byPayment.get(second.payment.id)?.refundable, false);
      assert.equal(byPayment.get(pending.payment.id)?.status, "pending");
      assert.equal(byPayment.get(pending.payment.id)?.paidAt, null);
      assert.equal(byPayment.get(pending.payment.id)?.refundable, false);
    });

    it("filters by state and by the start of the invitation's link", async () => {
      const { invitation, payment } = harness.repository.seed({ status: "failed" });
      harness.repository.setSlug(invitation.id, "boda-luis");

      for (const query of ["?slug=boda-l", "?slug=BODA-L&status=failed"]) {
        assert.deepEqual(
          (await list(query)).items.map((row) => row.paymentId),
          [payment.id],
          query,
        );
      }
      assert.deepEqual(await list("?slug=boda-l&status=paid"), { items: [], nextCursor: null });
      assert.ok((await list("?status=paid&limit=50")).items.every((row) => row.status === "paid"));
    });

    it("says when a refund was asked for, and keeps offering it (launch-readiness S14)", async () => {
      const { payment } = harness.repository.seed();
      payment.refundRequestedAt = new Date("2026-11-24T12:00:00.000Z");

      const claimed = (await list("?limit=50")).items.find((row) => row.paymentId === payment.id);

      assert.equal(claimed?.refundRequestedAt, "2026-11-24T12:00:00.000Z");
      assert.equal(claimed?.refundable, true);
    });

    it("answers at most the requested bound and the cursor that continues it", async () => {
      const first = await list("?limit=1");
      assert.equal(first.items.length, 1);
      assert.ok(first.nextCursor);

      const second = await list(`?limit=1&cursor=${first.nextCursor}`);
      assert.equal(second.items.length, 1);
      assert.notEqual(second.items[0]?.paymentId, first.items[0]?.paymentId);
    });

    it("answers 400 INVALID_CURSOR for a cursor this API did not write", async () => {
      const response = await harness.send("GET", `${PATH}?cursor=otro`, { cookie: adminCookie });

      assert.equal(response.status, 400);
      assert.equal(((await response.json()) as Row).code, "INVALID_CURSOR");
    });
  });

  describe("payment detail read (T7, S4)", () => {
    it("answers 404 PAYMENT_NOT_FOUND for a payment no row answers", async () => {
      const response = await harness.send("GET", `${PATH}/${UNKNOWN_ID}`, {
        cookie: adminCookie,
      });

      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), { code: "PAYMENT_NOT_FOUND" });
    });

    it("answers the stored payment with its newest events and no provider datum", async () => {
      const { invitation, payment } = harness.repository.seed();
      const later = new Date("2026-11-23T09:05:00.000Z");
      const laterProcessed = new Date("2026-11-23T09:05:01.000Z");
      harness.repository.addEvent(payment.id, {
        type: "paid",
        outcome: "applied",
        receivedAt: PAID_AT,
        processedAt: PAID_AT,
      });
      harness.repository.addEvent(payment.id, {
        type: "failed",
        outcome: "ignored_transition",
        receivedAt: later,
        processedAt: laterProcessed,
      });

      const response = await harness.send("GET", `${PATH}/${payment.id}`, { cookie: adminCookie });

      assert.equal(response.status, 200);
      const body = (await response.json()) as Row;
      // The whole body is asserted: no payer datum, provider reference, idempotency key, payload digest, or provider
      // event id can travel without this test changing.
      assert.deepEqual(body, {
        paymentId: payment.id,
        invitationId: invitation.id,
        invitationSlug: "cumple-ana",
        status: "paid",
        amountMinor: payment.amountMinor,
        currency: "MXN",
        provider: "mercadopago",
        createdAt: payment.createdAt.toISOString(),
        paidAt: PAID_AT.toISOString(),
        events: [
          {
            type: "failed",
            outcome: "ignored_transition",
            receivedAt: later.toISOString(),
            processedAt: laterProcessed.toISOString(),
          },
          {
            type: "paid",
            outcome: "applied",
            receivedAt: PAID_AT.toISOString(),
            processedAt: PAID_AT.toISOString(),
          },
        ],
      });

      const text = JSON.stringify(body);
      for (const forbidden of [
        `ref-${invitation.id}`,
        payment.idempotencyKey,
        "providerReference",
        "idempotencyKey",
        "payloadSha256",
        "providerEventId",
      ]) {
        assert.equal(text.includes(forbidden), false, forbidden);
      }
    });

    it("answers a payment whose events the intake never completed with a null processed instant", async () => {
      const { payment } = harness.repository.seed({ status: "pending" });
      harness.repository.addEvent(payment.id, {
        type: "paid",
        outcome: "ignored_unknown_payment",
        receivedAt: PAID_AT,
        processedAt: null,
      });

      const response = await harness.send("GET", `${PATH}/${payment.id}`, { cookie: adminCookie });

      assert.equal(response.status, 200);
      const body = (await response.json()) as {
        paidAt: string | null;
        events: Array<Row>;
      };
      assert.equal(body.paidAt, null);
      assert.deepEqual(body.events, [
        {
          type: "paid",
          outcome: "ignored_unknown_payment",
          receivedAt: PAID_AT.toISOString(),
          processedAt: null,
        },
      ]);
    });
  });
});
