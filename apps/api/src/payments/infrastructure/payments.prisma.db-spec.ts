import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import { setTimeout } from "node:timers/promises";

import { type Prisma, PrismaClient } from "@prisma/client";

import { requireLocalDatabaseUrl } from "../../../test/database";
import { PrismaCatalogPublicReader } from "../../catalog/infrastructure/prisma-catalog-public-reader";
import { PAYMENTS_MODE } from "../../config/environment";
import type { InvitationRecord } from "../../invitations/application/invitation.repository";
import { InvitationPaymentRequiredError } from "../../invitations/application/invitation.application.errors";
import { PrismaInvitationRepository } from "../../invitations/infrastructure/prisma-invitation.repository";
import { GetAdminPaymentDetailUseCase } from "../application/admin-payment-detail.use-cases";
import {
  InvitationPackageLockedByPaymentError,
  PaymentAlreadyPaidError,
  PaymentInReviewError,
  PaymentInvitationAlreadyPublishedError,
  PaymentNotFoundError,
  PaymentNotRefundableError,
} from "../application/payment.errors";
import {
  ADMIN_PAYMENT_EVENT_LIMIT,
  type PaymentEventTransaction,
  type PaymentRepository,
} from "../application/payment.repository";
import {
  GetInvitationPaymentUseCase,
  StartCheckoutUseCase,
} from "../application/payment.use-cases";
import {
  ConfirmInvitationPaymentUseCase,
  LookUpPaymentUseCase,
} from "../application/payment-lookup.use-cases";
import type { NormalizedPaymentEvent, PaymentProvider } from "../application/payment-provider.port";
import { HandlePaymentWebhookUseCase } from "../application/payment-webhook.use-case";
import { ListAdminPaymentsUseCase, RefundPaymentUseCase } from "../application/refund.use-cases";
import type { PaymentStatus } from "../domain/payment";
import { CatalogPaymentPrices } from "./catalog-payment-prices";
import { PaymentGate } from "./payment-gate";
import { PrismaPaymentRepository } from "./prisma-payment.repository";
import { SimulatedPaymentProvider } from "./simulated-payment-provider";

// Checkout and payments on real PostgreSQL (M7 S1, S4): the additive migration's enum, columns, CHECK constraints,
// unique indexes, partial unique index, and RESTRICT references; the price snapshot surviving a catalog change; two
// simultaneous checkouts converging on one pending payment; the verified intake under duplicate, concurrent,
// out-of-order, and mismatching deliveries; the publication gate over stored rows; and the package-change refusal
// the pinned-package trigger and the application both enforce. Runs only through
// `pnpm --filter @invitame/api test:db` with an explicit DATABASE_URL. The database is shared with parallel suites:
// every row here carries a key made from this run's id, and only those rows are removed.

const RENDERER = "birthday-poster-01";
const SECRET = randomBytes(32).toString("base64url");
const PRICE = { amountMinor: 25_000, currency: "MXN" };

describe("payments on real PostgreSQL (M7 S1, S4)", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: requireLocalDatabaseUrl() } } });
  const repository = new PrismaPaymentRepository(prisma);
  const catalog = new CatalogPaymentPrices(new PrismaCatalogPublicReader(prisma));
  const provider = new SimulatedPaymentProvider({
    secret: SECRET,
    returnBaseUrl: "http://localhost:3000",
  });
  const webhook = new HandlePaymentWebhookUseCase(repository, provider, () => {});
  const lookUp = new LookUpPaymentUseCase(repository, provider, () => {});
  const checkout = new StartCheckoutUseCase(
    repository,
    catalog,
    provider,
    PAYMENTS_MODE.SIMULATED,
    lookUp,
  );
  const read = new GetInvitationPaymentUseCase(repository, catalog, PAYMENTS_MODE.SIMULATED);
  const runId = randomUUID().replaceAll("-", "").slice(0, 12);
  const userIds: string[] = [];
  const categoryIds: string[] = [];
  const templateIds: string[] = [];
  const versionIds: string[] = [];
  const packageIds: string[] = [];
  const invitationIds: string[] = [];
  let sequence = 0;

  after(async () => {
    try {
      const payments = await prisma.payment.findMany({
        where: { invitationId: { in: invitationIds } },
        select: { id: true },
      });
      const paymentIds = payments.map((payment) => payment.id);
      await prisma.paymentEvent.deleteMany({
        where: {
          OR: [{ paymentId: { in: paymentIds } }, { providerEventId: { startsWith: runId } }],
        },
      });
      await prisma.payment.deleteMany({ where: { id: { in: paymentIds } } });
      await prisma.invitation.deleteMany({ where: { id: { in: invitationIds } } });
      await prisma.packagePrice.deleteMany({ where: { packageId: { in: packageIds } } });
      await prisma.templateVersion.deleteMany({ where: { id: { in: versionIds } } });
      await prisma.template.deleteMany({ where: { id: { in: templateIds } } });
      await prisma.package.deleteMany({ where: { id: { in: packageIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      await prisma.category.deleteMany({ where: { id: { in: categoryIds } } });
    } finally {
      await prisma.$disconnect();
    }
  });

  async function newOwner(): Promise<string> {
    sequence += 1;
    const created = await prisma.user.create({
      data: { email: `m7-payments-${sequence}-${runId}@example.test` },
    });
    userIds.push(created.id);
    return created.id;
  }

  /** A category, template, and PUBLISHED version a draft can pin. */
  async function newCatalog(): Promise<{ versionId: string }> {
    sequence += 1;
    const category = await prisma.category.create({
      data: { key: `m7-category-${sequence}-${runId}`, name: "Categoría" },
    });
    categoryIds.push(category.id);
    const template = await prisma.template.create({
      data: {
        categoryId: category.id,
        key: `m7-template-${sequence}-${runId}`,
        name: "Plantilla",
        status: "PUBLISHED",
      },
    });
    templateIds.push(template.id);
    const version = await prisma.templateVersion.create({
      data: {
        templateId: template.id,
        version: 1,
        status: "PUBLISHED",
        componentKey: RENDERER,
        schema: { type: "object", required: [], properties: {} },
        configuration: { componentKey: RENDERER },
      },
    });
    versionIds.push(version.id);

    return { versionId: version.id };
  }

  async function newPackage(price: { amountMinor: number; currency: string } | null = PRICE) {
    sequence += 1;
    const created = await prisma.package.create({
      data: { key: `m7-package-${sequence}-${runId}`, name: "Paquete", status: "ACTIVE" },
    });
    packageIds.push(created.id);
    if (price !== null) {
      await prisma.packagePrice.create({
        data: { packageId: created.id, amountMinor: price.amountMinor, currency: price.currency },
      });
    }

    return created.id;
  }

  /** Retires the price in force and publishes another one, the way the catalog's admin route does. */
  async function changePrice(packageId: string, next: { amountMinor: number; currency: string }) {
    await prisma.packagePrice.updateMany({
      where: { packageId, retiredAt: null },
      data: { retiredAt: new Date() },
    });
    await prisma.packagePrice.create({ data: { packageId, ...next } });
  }

  async function newInvitation(overrides: { packageId?: string } = {}) {
    const ownerId = await newOwner();
    const { versionId } = await newCatalog();
    const packageId = overrides.packageId ?? (await newPackage());
    const created = await prisma.invitation.create({
      data: {
        ownerId,
        templateVersionId: versionId,
        packageId,
        slug: `m7-invitacion-${randomUUID().slice(0, 8)}`,
        content: {},
      },
    });
    invitationIds.push(created.id);

    return { id: created.id, ownerId, packageId, slug: created.slug };
  }

  function invitationRecordOf(row: {
    id: string;
    ownerId: string;
    packageId: string;
  }): InvitationRecord {
    return {
      id: row.id,
      ownerId: row.ownerId,
      templateVersionId: "00000000-0000-4000-8000-000000000000",
      packageId: row.packageId,
      slug: "invitacion-abcdef",
      status: "DRAFT",
      content: {},
      timeZone: "America/Mexico_City",
      whatsappPhone: null,
      playlistUrl: null,
      rsvpDeadline: null,
      rsvpPartyLimit: 4,
      archivedAt: null,
      publishedAt: null,
      firstPublishedAt: null,
      expiresAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  function eventId(): string {
    return `${runId}-${randomUUID()}`;
  }

  /** One invitation whose owner opened the checkout, and its stored pending payment. */
  async function newCheckout() {
    const invitation = await newInvitation();
    const opened = await checkout.execute({
      ownerId: invitation.ownerId,
      invitationId: invitation.id,
    });
    assert.ok(opened);
    const payment = await prisma.payment.findUniqueOrThrow({ where: { id: opened.paymentId } });

    return { invitation, payment };
  }

  /** A signed delivery built by the simulated adapter, then verified by the real intake. */
  function signedDelivery(payment: {
    id: string;
    amountMinor: number;
    currency: string;
    providerReference: string | null;
  }) {
    return provider.buildEvent({ payment, type: "paid", at: new Date() });
  }

  describe("schema and constraints", () => {
    it("stores a pending payment with its snapshot and no reference", async () => {
      const invitation = await newInvitation();
      const row = await prisma.payment.create({
        data: {
          invitationId: invitation.id,
          packageId: invitation.packageId,
          amountMinor: PRICE.amountMinor,
          currency: PRICE.currency,
          provider: "simulated",
          idempotencyKey: `${runId}-${randomUUID()}`,
        },
      });

      assert.equal(row.status, "pending");
      assert.equal(row.providerReference, null);
      assert.equal(row.paidAt, null);
      assert.equal(row.amountMinor, PRICE.amountMinor);
    });

    it("refuses a negative amount and a currency that is not three upper-case letters", async () => {
      const invitation = await newInvitation();
      const base = {
        invitationId: invitation.id,
        packageId: invitation.packageId,
        provider: "simulated",
        idempotencyKey: `${runId}-${randomUUID()}`,
      };

      await assert.rejects(
        prisma.payment.create({
          data: { ...base, amountMinor: -1, currency: "MXN" },
        }),
        /Payment_amountMinor_non_negative/,
      );
      await assert.rejects(
        prisma.payment.create({
          data: { ...base, amountMinor: 100, currency: "mxn" },
        }),
        /Payment_currency_format/,
      );
    });

    it("refuses a second payment with the same idempotency key", async () => {
      const invitation = await newInvitation();
      const key = `${runId}-${randomUUID()}`;
      const data = {
        invitationId: invitation.id,
        packageId: invitation.packageId,
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        provider: "simulated",
        idempotencyKey: key,
      };
      await prisma.payment.create({ data });

      await assert.rejects(prisma.payment.create({ data }), { code: "P2002" });
    });

    it("keeps provider references unique per provider and lets many be null", async () => {
      const reference = `simulated-${randomUUID()}`;
      const base = {
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        provider: "simulated",
      };
      // One invitation per row: the partial unique index allows a single `pending` payment per invitation, which
      // is the other rule this suite asserts.
      const first = await newInvitation();
      const second = await newInvitation();
      const third = await newInvitation();
      await prisma.payment.create({
        data: {
          ...base,
          invitationId: first.id,
          packageId: first.packageId,
          providerReference: reference,
          idempotencyKey: `${runId}-a`,
        },
      });
      await assert.rejects(
        prisma.payment.create({
          data: {
            ...base,
            invitationId: second.id,
            packageId: second.packageId,
            providerReference: reference,
            idempotencyKey: `${runId}-b`,
          },
        }),
        { code: "P2002" },
      );
      // Another provider may use the same reference string, and any number of rows may carry none.
      await prisma.payment.create({
        data: {
          ...base,
          invitationId: second.id,
          packageId: second.packageId,
          provider: "other",
          providerReference: reference,
          idempotencyKey: `${runId}-c`,
        },
      });
      await prisma.payment.create({
        data: {
          ...base,
          invitationId: third.id,
          packageId: third.packageId,
          idempotencyKey: `${runId}-d`,
        },
      });
    });

    it("allows one pending payment per invitation", async () => {
      const invitation = await newInvitation();
      const base = {
        invitationId: invitation.id,
        packageId: invitation.packageId,
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        provider: "simulated",
      };
      await prisma.payment.create({
        data: { ...base, idempotencyKey: `${runId}-pending-1` },
      });

      await assert.rejects(
        prisma.payment.create({ data: { ...base, idempotencyKey: `${runId}-pending-2` } }),
        { code: "P2002" },
      );
    });

    it("keeps paidAt set exactly while the payment is paid or refunded", async () => {
      const invitation = await newInvitation();
      const base = {
        invitationId: invitation.id,
        packageId: invitation.packageId,
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        provider: "simulated",
        idempotencyKey: `${runId}-${randomUUID()}`,
      };

      await assert.rejects(
        prisma.payment.create({ data: { ...base, status: "paid" } }),
        /Payment_paidAt_matches_status/,
      );
      await assert.rejects(
        prisma.payment.create({
          data: { ...base, status: "pending", paidAt: new Date() },
        }),
        /Payment_paidAt_matches_status/,
      );
      const paid = await prisma.payment.create({
        data: { ...base, status: "paid", paidAt: new Date() },
      });
      assert.equal(paid.status, "paid");
    });

    it("records an event with a digest and only the closed set of types and outcomes", async () => {
      const invitation = await newInvitation();
      const payment = await prisma.payment.create({
        data: {
          invitationId: invitation.id,
          packageId: invitation.packageId,
          amountMinor: PRICE.amountMinor,
          currency: PRICE.currency,
          provider: "simulated",
          idempotencyKey: `${runId}-${randomUUID()}`,
        },
      });
      const base = {
        paymentId: payment.id,
        provider: "simulated",
        providerEventId: eventId(),
        type: "paid",
        outcome: "applied",
        payloadSha256: "a".repeat(64),
      };

      const stored = await prisma.paymentEvent.create({ data: base });
      assert.equal(stored.type, "paid");

      await assert.rejects(
        prisma.paymentEvent.create({
          data: { ...base, providerEventId: eventId(), type: "approved" },
        }),
        /PaymentEvent_type_allowed/,
      );
      await assert.rejects(
        prisma.paymentEvent.create({
          data: { ...base, providerEventId: eventId(), outcome: "maybe" },
        }),
        /PaymentEvent_outcome_allowed/,
      );
      await assert.rejects(
        prisma.paymentEvent.create({
          data: { ...base, providerEventId: eventId(), payloadSha256: "not-a-digest" },
        }),
        /PaymentEvent_payloadSha256_format/,
      );
    });

    it("refuses a duplicate (provider, providerEventId) and keeps the raw payload out of the schema", async () => {
      const invitation = await newInvitation();
      const payment = await prisma.payment.create({
        data: {
          invitationId: invitation.id,
          packageId: invitation.packageId,
          amountMinor: PRICE.amountMinor,
          currency: PRICE.currency,
          provider: "simulated",
          idempotencyKey: `${runId}-${randomUUID()}`,
        },
      });
      const data = {
        paymentId: payment.id,
        provider: "simulated",
        providerEventId: eventId(),
        type: "paid",
        outcome: "applied",
        payloadSha256: "b".repeat(64),
      };
      await prisma.paymentEvent.create({ data });

      await assert.rejects(prisma.paymentEvent.create({ data }), { code: "P2002" });
      const columns = await prisma.$queryRaw<Array<{ column_name: string }>>`
        SELECT column_name FROM information_schema.columns WHERE table_name = 'PaymentEvent'
      `;
      const names = columns.map((column) => column.column_name);
      assert.ok(names.includes("payloadSha256"));
      assert.equal(names.includes("payload"), false);
    });

    it("refuses deleting the invitation, the package, or the payment rows a payment depends on", async () => {
      const invitation = await newInvitation();
      const payment = await prisma.payment.create({
        data: {
          invitationId: invitation.id,
          packageId: invitation.packageId,
          amountMinor: PRICE.amountMinor,
          currency: PRICE.currency,
          provider: "simulated",
          idempotencyKey: `${runId}-${randomUUID()}`,
        },
      });
      await prisma.paymentEvent.create({
        data: {
          paymentId: payment.id,
          provider: "simulated",
          providerEventId: eventId(),
          type: "paid",
          outcome: "applied",
          payloadSha256: "c".repeat(64),
        },
      });

      await assert.rejects(prisma.invitation.delete({ where: { id: invitation.id } }));
      await assert.rejects(prisma.package.delete({ where: { id: invitation.packageId } }));
      await assert.rejects(prisma.payment.delete({ where: { id: payment.id } }));
    });
  });

  describe("checkout", () => {
    it("keeps the snapshot when the catalog price changes later (S1 exit criterion)", async () => {
      const invitation = await newInvitation();

      const first = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(first);
      await changePrice(invitation.packageId, { amountMinor: 90_000, currency: "MXN" });

      const second = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(second);
      assert.equal(second.paymentId, first.paymentId);
      assert.equal(second.amountMinor, PRICE.amountMinor);

      const status = await read.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.equal(status?.amountMinor, PRICE.amountMinor);
      assert.equal(status?.status, "pending");
    });

    it("converges two simultaneous checkouts on one pending payment", async () => {
      const invitation = await newInvitation();

      const [left, right] = await Promise.all([
        checkout.execute({ ownerId: invitation.ownerId, invitationId: invitation.id }),
        checkout.execute({ ownerId: invitation.ownerId, invitationId: invitation.id }),
      ]);

      assert.ok(left && right);
      assert.equal(left.paymentId, right.paymentId);
      const stored = await prisma.payment.findMany({ where: { invitationId: invitation.id } });
      assert.equal(stored.length, 1);
      assert.equal(stored[0]?.status, "pending");
      assert.equal(stored[0]?.amountMinor, PRICE.amountMinor);
    });

    it("refuses a checkout for a package whose price the catalog cannot answer", async () => {
      const invitation = await newInvitation({ packageId: await newPackage(null) });

      await assert.rejects(
        checkout.execute({ ownerId: invitation.ownerId, invitationId: invitation.id }),
        { name: "PaymentPriceUnavailableError" },
      );
      assert.equal(await prisma.payment.count({ where: { invitationId: invitation.id } }), 0);
    });

    it("refuses to buy the same invitation twice", async () => {
      const invitation = await newInvitation();
      const result = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(result);
      const [payment] = await prisma.payment.findMany({ where: { invitationId: invitation.id } });
      assert.ok(payment);
      await webhook.execute({
        provider: "simulated",
        ...signedDelivery(payment),
        receivedAt: new Date(),
      });

      await assert.rejects(
        checkout.execute({ ownerId: invitation.ownerId, invitationId: invitation.id }),
        { name: PaymentAlreadyPaidError.name },
      );
    });

    it("refuses a paid payment made for another package, and the pinned package cannot change", async () => {
      const invitation = await newInvitation();
      const otherPackageId = await newPackage();
      // An out-of-band repair is the only way this state can exist: the trigger refuses a normal change.
      const paid = await prisma.payment.create({
        data: {
          invitationId: invitation.id,
          packageId: otherPackageId,
          amountMinor: PRICE.amountMinor,
          currency: PRICE.currency,
          status: "paid",
          paidAt: new Date(),
          provider: "simulated",
          providerReference: `simulated-${randomUUID()}`,
          idempotencyKey: `${runId}-${randomUUID()}`,
        },
      });

      await assert.rejects(
        checkout.execute({ ownerId: invitation.ownerId, invitationId: invitation.id }),
        { name: InvitationPackageLockedByPaymentError.name },
      );

      await assert.rejects(
        prisma.invitation.update({
          where: { id: invitation.id },
          data: { packageId: otherPackageId },
        }),
        /pinned fields are immutable/,
      );
      const [stored] = await prisma.payment.findMany({ where: { invitationId: invitation.id } });
      assert.equal(stored?.id, paid.id);
      assert.equal(stored?.status, "paid");
    });
  });

  describe("webhook intake", () => {
    it("applies a verified event and records a verified digest", async () => {
      const invitation = await newInvitation();
      const checkoutResult = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(checkoutResult);
      const payment = await prisma.payment.findUniqueOrThrow({
        where: { id: checkoutResult.paymentId },
      });

      const delivery = signedDelivery(payment);
      const result = await webhook.execute({
        provider: "simulated",
        ...delivery,
        receivedAt: new Date(),
      });

      assert.deepEqual(result, { outcome: "processed" });
      const paid = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(paid.status, "paid");
      assert.ok(paid.paidAt);
      const event = await prisma.paymentEvent.findFirstOrThrow({
        where: { paymentId: payment.id },
      });
      assert.equal(event.outcome, "applied");
      assert.deepEqual(event.paymentId, payment.id);
      assert.equal(event.payloadSha256.length, 64);
    });

    it("inserts nothing for a repeated delivery, so a provider retry is safe", async () => {
      const invitation = await newInvitation();
      const checkoutResult = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(checkoutResult);
      const payment = await prisma.payment.findUniqueOrThrow({
        where: { id: checkoutResult.paymentId },
      });
      const delivery = signedDelivery(payment);

      const first = await webhook.execute({
        provider: "simulated",
        ...delivery,
        receivedAt: new Date(),
      });
      const second = await webhook.execute({
        provider: "simulated",
        ...delivery,
        receivedAt: new Date(),
      });

      assert.deepEqual(first, { outcome: "processed" });
      assert.deepEqual(second, { outcome: "duplicate" });
      assert.equal(await prisma.paymentEvent.count({ where: { paymentId: payment.id } }), 1);
    });

    it("applies exactly one transition for two concurrent identical deliveries", async () => {
      const invitation = await newInvitation();
      const checkoutResult = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(checkoutResult);
      const payment = await prisma.payment.findUniqueOrThrow({
        where: { id: checkoutResult.paymentId },
      });
      const delivery = signedDelivery(payment);

      const results = await Promise.all([
        webhook.execute({ provider: "simulated", ...delivery, receivedAt: new Date() }),
        webhook.execute({ provider: "simulated", ...delivery, receivedAt: new Date() }),
      ]);

      assert.deepEqual(results.map((result) => result.outcome).sort(), ["duplicate", "processed"]);
      assert.equal(await prisma.paymentEvent.count({ where: { paymentId: payment.id } }), 1);
      const paid = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(paid.status, "paid");
    });

    it("records an out-of-order failure as ignored and keeps the payment paid", async () => {
      const invitation = await newInvitation();
      const checkoutResult = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(checkoutResult);
      const payment = await prisma.payment.findUniqueOrThrow({
        where: { id: checkoutResult.paymentId },
      });

      await webhook.execute({
        provider: "simulated",
        ...provider.buildEvent({ payment, type: "paid", at: new Date() }),
        receivedAt: new Date(),
      });
      const failed = provider.buildEvent({ payment, type: "failed", at: new Date() });
      const result = await webhook.execute({
        provider: "simulated",
        ...failed,
        receivedAt: new Date(),
      });

      assert.deepEqual(result, { outcome: "processed" });
      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "paid");
      const events = await prisma.paymentEvent.findMany({
        where: { paymentId: payment.id },
        orderBy: { receivedAt: "asc" },
      });
      assert.deepEqual(
        events.map((event) => event.outcome),
        ["applied", "ignored_transition"],
      );
    });

    it("pays a payment whose first card was rejected when the second one is approved (S13)", async () => {
      const { payment } = await newCheckout();

      await webhook.execute({
        provider: "simulated",
        ...provider.buildEvent({ payment, type: "failed", at: new Date() }),
        receivedAt: new Date(),
      });
      await webhook.execute({
        provider: "simulated",
        ...signedDelivery(payment),
        receivedAt: new Date(),
      });

      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "paid");
      assert.ok(stored.paidAt);
    });

    it("confirms a returning payment once when its notification lands at the same time (S12)", async () => {
      const { invitation, payment } = await newCheckout();
      const approval: NormalizedPaymentEvent = {
        eventId: eventId(),
        type: "paid",
        providerReference: payment.providerReference ?? "",
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        occurredAt: new Date(),
      };
      // The provider tells both paths the same fact, which is what makes them one event.
      const answering: PaymentProvider = Object.assign(Object.create(provider), {
        verifyWebhook: async () => ({ ok: true, event: approval }),
        findPayment: async () => ({ ok: true, event: approval, inReview: false }),
      });
      const reports: unknown[] = [];
      const confirm = new ConfirmInvitationPaymentUseCase(
        repository,
        new LookUpPaymentUseCase(repository, answering, (report) => reports.push(report)),
        read,
      );

      const [confirmed, delivery] = await Promise.all([
        confirm.execute({ ownerId: invitation.ownerId, invitationId: invitation.id }),
        new HandlePaymentWebhookUseCase(repository, answering, () => {}).execute({
          provider: "simulated",
          rawBody: "{}",
          headers: {},
          receivedAt: new Date(),
        }),
      ]);

      assert.equal(confirmed?.status, "paid");
      assert.equal(confirmed?.paymentRequired, false);
      const events = await prisma.paymentEvent.findMany({ where: { paymentId: payment.id } });
      assert.deepEqual(
        events.map((event) => event.outcome),
        ["applied"],
      );
      // Exactly one of the two paths wrote it.
      assert.equal(reports.length, delivery.outcome === "processed" ? 0 : 1);
    });

    it("never loses an approval to the rejection of an earlier card that lands at the same time (S13)", async () => {
      const { payment } = await newCheckout();
      const reject = () =>
        webhook.execute({
          provider: "simulated",
          ...provider.buildEvent({ payment, type: "failed", at: new Date() }),
          receivedAt: new Date(),
        });
      let rejection: ReturnType<typeof reject> | undefined;
      // The approval stops right after reading the payment and gives the rejection the time to commit. Half a second
      // is far more than one intake needs, so a rejection still running then is waiting for the row lock.
      const interrupted: PaymentRepository = Object.assign(Object.create(repository), {
        transaction: <T>(work: (transaction: PaymentEventTransaction) => Promise<T>) =>
          repository.transaction((transaction) =>
            work({
              findPaymentByProviderReference: async (...reference) => {
                const read = await transaction.findPaymentByProviderReference(...reference);
                rejection = reject();
                await Promise.race([rejection, setTimeout(500)]);
                return read;
              },
              insertEvent: (event) => transaction.insertEvent(event),
              transition: (input) => transaction.transition(input),
              liftRefundHold: (invitationId) => transaction.liftRefundHold(invitationId),
              completeEvent: (input) => transaction.completeEvent(input),
            }),
          ),
      });

      await new HandlePaymentWebhookUseCase(interrupted, provider, () => {}).execute({
        provider: "simulated",
        ...signedDelivery(payment),
        receivedAt: new Date(),
      });
      await rejection;

      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "paid");
      const events = await prisma.paymentEvent.findMany({ where: { paymentId: payment.id } });
      assert.deepEqual(Object.fromEntries(events.map((event) => [event.type, event.outcome])), {
        paid: "applied",
        failed: "ignored_transition",
      });
    });

    it("pays when an approval lands while a lookup that only saw the rejection is recorded (S12, S13)", async () => {
      const { invitation, payment } = await newCheckout();
      const attempt = (type: "paid" | "failed"): NormalizedPaymentEvent => ({
        eventId: eventId(),
        type,
        providerReference: payment.providerReference ?? "",
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        occurredAt: new Date(),
      });
      const answering: PaymentProvider = Object.assign(Object.create(provider), {
        findPayment: async () => ({ ok: true, event: attempt("failed"), inReview: false }),
        verifyWebhook: async () => ({ ok: true, event: attempt("paid") }),
      });

      await Promise.all([
        new ConfirmInvitationPaymentUseCase(
          repository,
          new LookUpPaymentUseCase(repository, answering, () => {}),
          read,
        ).execute({ ownerId: invitation.ownerId, invitationId: invitation.id }),
        new HandlePaymentWebhookUseCase(repository, answering, () => {}).execute({
          provider: "simulated",
          rawBody: "{}",
          headers: {},
          receivedAt: new Date(),
        }),
      ]);

      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "paid");
    });

    it("opens no second checkout while the customer's return is confirming the first one (S12)", async () => {
      const { invitation, payment } = await newCheckout();
      const approval: NormalizedPaymentEvent = {
        eventId: eventId(),
        type: "paid",
        providerReference: payment.providerReference ?? "",
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        occurredAt: new Date(),
      };
      let opened = 0;
      const answering: PaymentProvider = Object.assign(Object.create(provider), {
        findPayment: async () => ({ ok: true, event: approval, inReview: false }),
        createCheckout: async () => {
          opened += 1;
          throw new Error("no checkout may be opened");
        },
      });
      const returning = new LookUpPaymentUseCase(repository, answering, () => {});
      const owned = { ownerId: invitation.ownerId, invitationId: invitation.id };

      const [confirmed, pressed] = await Promise.allSettled([
        new ConfirmInvitationPaymentUseCase(repository, returning, read).execute(owned),
        new StartCheckoutUseCase(
          repository,
          catalog,
          answering,
          PAYMENTS_MODE.SIMULATED,
          returning,
        ).execute(owned),
      ]);

      assert.equal(confirmed.status, "fulfilled");
      assert.ok(pressed.status === "rejected" && pressed.reason instanceof PaymentAlreadyPaidError);
      assert.equal(opened, 0);
      assert.equal(await prisma.payment.count({ where: { invitationId: invitation.id } }), 1);
    });

    it("refuses an amount that differs from the snapshot and records the refusal", async () => {
      const invitation = await newInvitation();
      const checkoutResult = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(checkoutResult);
      const payment = await prisma.payment.findUniqueOrThrow({
        where: { id: checkoutResult.paymentId },
      });

      const reports: unknown[] = [];
      const reporting = new HandlePaymentWebhookUseCase(repository, provider, (report) =>
        reports.push(report),
      );
      const delivery = {
        provider: "simulated",
        ...provider.buildEvent({
          payment: { ...payment, amountMinor: payment.amountMinor + 1 },
          type: "paid",
          at: new Date(),
        }),
        receivedAt: new Date(),
      };

      // The provider may deliver it twice at once; the customer was charged once.
      await Promise.all([reporting.execute(delivery), reporting.execute(delivery)]);

      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "pending");
      const events = await prisma.paymentEvent.findMany({ where: { paymentId: payment.id } });
      assert.deepEqual(
        events.map((event) => event.outcome),
        ["refused_amount"],
      );
      assert.deepEqual(reports, [
        { event: "payment-approval-not-applied", outcome: "refused_amount" },
      ]);
    });

    it("writes nothing at all for a delivery whose signature does not verify", async () => {
      const invitation = await newInvitation();
      const checkoutResult = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(checkoutResult);
      const payment = await prisma.payment.findUniqueOrThrow({
        where: { id: checkoutResult.paymentId },
      });
      const delivery = signedDelivery(payment);

      await assert.rejects(
        webhook.execute({
          provider: "simulated",
          rawBody: delivery.rawBody,
          headers: { "x-invitame-signature": `t=1,v1=${"0".repeat(64)}` },
          receivedAt: new Date(),
        }),
        { name: "PaymentWebhookRejectedError" },
      );

      assert.equal(await prisma.paymentEvent.count({ where: { paymentId: payment.id } }), 0);
      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "pending");
    });
  });

  describe("publication gate", () => {
    const gate = new PaymentGate(PAYMENTS_MODE.SIMULATED, catalog, repository);

    it("requires a payment for a priced package with nothing paid", async () => {
      const invitation = await newInvitation();

      assert.deepEqual(await gate.publicationPaymentRequired(invitationRecordOf(invitation)), {
        required: true,
        reason: "PAYMENT_REQUIRED",
      });
    });

    it("grants publication after the verified paid event", async () => {
      const invitation = await newInvitation();
      const checkoutResult = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(checkoutResult);
      const payment = await prisma.payment.findUniqueOrThrow({
        where: { id: checkoutResult.paymentId },
      });
      await webhook.execute({
        provider: "simulated",
        ...signedDelivery(payment),
        receivedAt: new Date(),
      });

      assert.deepEqual(await gate.publicationPaymentRequired(invitationRecordOf(invitation)), {
        required: false,
      });
    });

    it("needs no payment for a package whose current price is zero", async () => {
      const invitation = await newInvitation({
        packageId: await newPackage({ amountMinor: 0, currency: "MXN" }),
      });

      assert.deepEqual(await gate.publicationPaymentRequired(invitationRecordOf(invitation)), {
        required: false,
      });
    });

    it("stays free in a free deployment, whatever the rows say", async () => {
      const freeGate = new PaymentGate(PAYMENTS_MODE.FREE, catalog, repository);
      const invitation = await newInvitation();

      assert.deepEqual(await freeGate.publicationPaymentRequired(invitationRecordOf(invitation)), {
        required: false,
      });
    });
  });

  describe("refund rule and publication history (T2, S3)", () => {
    const invitations = new PrismaInvitationRepository(prisma);
    const refund = new RefundPaymentUseCase(repository, provider);
    const adminList = new ListAdminPaymentsUseCase(repository);
    const FIRST_PUBLISHED_AT = new Date("2026-11-24T10:00:00.000Z");
    const REPUBLISHED_AT = new Date("2026-11-25T11:00:00.000Z");

    /** A stored payment in the state the test names; `paidAt` follows the database's own check. */
    async function newPayment(
      invitation: { id: string; packageId: string },
      options: {
        status?: "pending" | "paid" | "refunded";
        paidAt?: Date;
        providerReference?: string;
      } = {},
    ) {
      const status = options.status ?? "paid";
      return prisma.payment.create({
        data: {
          invitationId: invitation.id,
          packageId: invitation.packageId,
          amountMinor: PRICE.amountMinor,
          currency: PRICE.currency,
          status,
          provider: "simulated",
          providerReference: options.providerReference ?? `simulated-${randomUUID()}`,
          idempotencyKey: `${runId}-${randomUUID()}`,
          paidAt: status === "pending" ? null : (options.paidAt ?? new Date()),
        },
      });
    }

    it("refuses a publish that passed the gate before a refund claim landed, and stores nothing", async () => {
      const invitation = await newInvitation();
      const payment = await newPayment(invitation);
      await repository.claimRefund(payment.id, FIRST_PUBLISHED_AT);

      await assert.rejects(
        invitations.publish(invitation.ownerId, invitation.id, FIRST_PUBLISHED_AT),
        { name: InvitationPaymentRequiredError.name },
      );
      const row = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
      assert.equal(row.status, "DRAFT");
      assert.equal(row.publishedAt, null);
      assert.equal(row.firstPublishedAt, null);
    });

    it("refuses the claim once the invitation was published, and writes nothing", async () => {
      const invitation = await newInvitation();
      const payment = await newPayment(invitation);
      await invitations.publish(invitation.ownerId, invitation.id, FIRST_PUBLISHED_AT);

      await assert.rejects(refund.execute({ paymentId: payment.id }), {
        name: PaymentInvitationAlreadyPublishedError.name,
      });
      const row = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
      assert.equal(row.refundRequestedAt, null);
      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "paid");
      assert.equal(stored.refundRequestedAt, null);
    });

    it("sets firstPublishedAt on the first publish and keeps it through unpublish and archive", async () => {
      const invitation = await newInvitation();

      const published = await invitations.publish(
        invitation.ownerId,
        invitation.id,
        FIRST_PUBLISHED_AT,
      );
      assert.deepEqual(published?.publishedAt, FIRST_PUBLISHED_AT);
      assert.deepEqual(published?.firstPublishedAt, FIRST_PUBLISHED_AT);

      const draft = await invitations.unpublish(invitation.ownerId, invitation.id);
      assert.equal(draft?.publishedAt, null);
      assert.deepEqual(draft?.firstPublishedAt, FIRST_PUBLISHED_AT);

      const republished = await invitations.publish(
        invitation.ownerId,
        invitation.id,
        REPUBLISHED_AT,
      );
      assert.deepEqual(republished?.publishedAt, REPUBLISHED_AT);
      assert.deepEqual(republished?.firstPublishedAt, FIRST_PUBLISHED_AT);

      const archived = await invitations.archive(invitation.ownerId, invitation.id);
      assert.equal(archived?.publishedAt, null);
      assert.deepEqual(archived?.firstPublishedAt, FIRST_PUBLISHED_AT);

      const row = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
      assert.deepEqual(row.firstPublishedAt, FIRST_PUBLISHED_AT);
    });

    it("refuses a stored row that is published without a first publication", async () => {
      const invitation = await newInvitation();

      await assert.rejects(
        prisma.invitation.update({
          where: { id: invitation.id },
          data: { status: "PUBLISHED", publishedAt: new Date() },
        }),
        /Invitation_firstPublishedAt_when_published/,
      );
      const row = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
      assert.equal(row.status, "DRAFT");
      assert.equal(row.firstPublishedAt, null);
    });

    it("holds the backfill invariant: every published row reads a first publication", async () => {
      const missing = await prisma.invitation.count({
        where: { publishedAt: { not: null }, firstPublishedAt: null },
      });

      assert.equal(missing, 0);
    });

    it("refunds a paid, never-published invitation through the provider and leaves the row paid", async () => {
      const invitation = await newInvitation();
      const payment = await newPayment(invitation);

      const result = await refund.execute({ paymentId: payment.id });

      assert.deepEqual(result, { outcome: "requested" });
      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "paid");
      assert.deepEqual(stored.paidAt, payment.paidAt);
      assert.equal(await prisma.paymentEvent.count({ where: { paymentId: payment.id } }), 0);
    });

    it("refuses a refund once the invitation was published, even after it returned to DRAFT", async () => {
      const invitation = await newInvitation();
      const payment = await newPayment(invitation);
      await invitations.publish(invitation.ownerId, invitation.id, FIRST_PUBLISHED_AT);
      await invitations.unpublish(invitation.ownerId, invitation.id);

      await assert.rejects(refund.execute({ paymentId: payment.id }), {
        name: PaymentInvitationAlreadyPublishedError.name,
      });
      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "paid");
    });

    it("refuses a refund unless the payment is paid", async () => {
      const invitation = await newInvitation();
      const pending = await newPayment(invitation, { status: "pending" });

      await assert.rejects(refund.execute({ paymentId: pending.id }), {
        name: PaymentNotRefundableError.name,
      });
    });

    it("moves to refunded only from the verified notification, and then refuses a second refund", async () => {
      const invitation = await newInvitation();
      const payment = await newPayment(invitation);
      let notification: NormalizedPaymentEvent | null = null;
      const notifier: PaymentProvider = {
        key: "simulated",
        createCheckout: async () => {
          throw new Error("createCheckout is not this suite's boundary");
        },
        verifyWebhook: async () => ({ ok: true, event: notification }),
        findPayment: async () => ({ ok: false }),
        refund: async () => ({ ok: true }),
      };
      notification = {
        eventId: `${runId}-refunded-${payment.id}`,
        type: "refunded",
        providerReference: payment.providerReference ?? "",
        amountMinor: payment.amountMinor,
        currency: payment.currency,
        occurredAt: new Date(),
      };

      await new HandlePaymentWebhookUseCase(repository, notifier, () => {}).execute({
        provider: "simulated",
        rawBody: "{}",
        headers: {},
        receivedAt: new Date(),
      });

      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      assert.equal(stored.status, "refunded");
      await assert.rejects(refund.execute({ paymentId: payment.id }), {
        name: PaymentNotRefundableError.name,
      });
    });

    it("lets a customer who paid twice publish once the provider returned one of the two (launch-readiness S13)", async () => {
      const invitation = await newInvitation();
      const duplicate = await newPayment(invitation);
      await newPayment(invitation);
      // Returned from the provider's panel: nothing claimed the invitation, and the notification is the same.
      const notifier: PaymentProvider = Object.assign(Object.create(provider), {
        verifyWebhook: async () => ({
          ok: true,
          event: {
            eventId: eventId(),
            type: "refunded",
            providerReference: duplicate.providerReference,
            amountMinor: duplicate.amountMinor,
            currency: duplicate.currency,
            occurredAt: new Date(),
          },
        }),
      });

      await new HandlePaymentWebhookUseCase(repository, notifier, () => {}).execute({
        provider: "simulated",
        rawBody: "{}",
        headers: {},
        receivedAt: new Date(),
      });

      const stored = await prisma.payment.findUniqueOrThrow({ where: { id: duplicate.id } });
      assert.equal(stored.status, "refunded");
      assert.deepEqual(
        await new PaymentGate(
          PAYMENTS_MODE.SIMULATED,
          catalog,
          repository,
        ).publicationPaymentRequired(invitationRecordOf(invitation)),
        { required: false },
      );
      const published = await invitations.publish(
        invitation.ownerId,
        invitation.id,
        FIRST_PUBLISHED_AT,
      );
      assert.equal(published?.status, "PUBLISHED");
    });

    /** Every page of one filter, so the rows of the suites that run beside this one never hide ours. */
    async function listAll(filter: { slug?: string; status?: PaymentStatus }, limit = 50) {
      const rows = [];
      let cursor: string | null = null;
      do {
        const page = await adminList.execute({
          slug: filter.slug ?? null,
          status: filter.status ?? null,
          limit,
          cursor,
        });
        assert.ok(page.items.length <= limit);
        rows.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor !== null);

      return rows;
    }

    it("lists the payments of every state with the plan and the owner's address (launch-readiness S18)", async () => {
      const draft = await newInvitation();
      const pending = await newPayment(draft, { status: "pending" });
      const refunded = await newPayment(draft, { status: "refunded" });
      const published = await newInvitation();
      const paid = await newPayment(published);
      await invitations.publish(published.ownerId, published.id, FIRST_PUBLISHED_AT);
      const owner = await prisma.user.findUniqueOrThrow({ where: { id: draft.ownerId } });

      const rows = await listAll({ slug: draft.slug });

      assert.deepEqual(rows, [
        {
          paymentId: refunded.id,
          invitationId: draft.id,
          invitationSlug: draft.slug,
          ownerEmail: owner.email,
          packageName: "Paquete",
          status: "refunded",
          amountMinor: PRICE.amountMinor,
          currency: PRICE.currency,
          createdAt: refunded.createdAt,
          paidAt: refunded.paidAt,
          refundRequestedAt: null,
          refundable: false,
        },
        {
          paymentId: pending.id,
          invitationId: draft.id,
          invitationSlug: draft.slug,
          ownerEmail: owner.email,
          packageName: "Paquete",
          status: "pending",
          amountMinor: PRICE.amountMinor,
          currency: PRICE.currency,
          createdAt: pending.createdAt,
          paidAt: null,
          refundRequestedAt: null,
          refundable: false,
        },
      ]);
      const [row] = await listAll({ slug: published.slug });
      assert.equal(row?.paymentId, paid.id);
      assert.equal(row?.refundable, false);
    });

    it("filters by state and by a prefix whose wildcards are plain characters (launch-readiness S18)", async () => {
      const invitation = await newInvitation();
      const pending = await newPayment(invitation, { status: "pending" });
      const paid = await newPayment(invitation);
      const ids = async (filter: { slug?: string; status?: PaymentStatus }) =>
        (await listAll(filter)).map((row) => row.paymentId);

      assert.deepEqual(await ids({ slug: invitation.slug.toUpperCase(), status: "paid" }), [
        paid.id,
      ]);
      assert.deepEqual(await ids({ slug: invitation.slug.slice(0, -1), status: "pending" }), [
        pending.id,
      ]);
      assert.deepEqual(await ids({ slug: invitation.slug.slice(1) }), []);
      assert.deepEqual(await ids({ slug: invitation.slug.replace("-", "_") }), []);
      assert.deepEqual(await ids({ slug: `%${invitation.slug.slice(1)}` }), []);
    });

    it("walks payments of the same instant once each, a page at a time (launch-readiness S18)", async () => {
      const invitation = await newInvitation();
      const at = new Date("2026-11-24T10:00:00.123Z");
      const stored = [];
      for (let index = 0; index < 5; index += 1) {
        stored.push(await newPayment(invitation));
      }
      await prisma.payment.updateMany({
        where: { id: { in: stored.slice(0, 4).map((payment) => payment.id) } },
        data: { createdAt: at },
      });

      const rows = await listAll({ slug: invitation.slug }, 2);

      assert.equal(rows[0]?.paymentId, stored[4]?.id);
      assert.deepEqual(
        rows.map((row) => row.paymentId).sort(),
        stored.map((payment) => payment.id).sort(),
      );
    });
  });

  describe("paying again after a refund (launch-readiness S14)", () => {
    const invitations = new PrismaInvitationRepository(prisma);
    const refund = new RefundPaymentUseCase(repository, provider);
    const gate = new PaymentGate(PAYMENTS_MODE.SIMULATED, catalog, repository);
    const CLAIMED_AT = new Date("2026-12-22T10:00:00.123Z");
    /** Far more than one statement needs, so what is still running then is waiting for a row lock. */
    const PAUSE_MS = 500;

    type Checkout = Awaited<ReturnType<typeof newCheckout>>["payment"];

    /** One notification of this payment, through the intake the public route uses. */
    function deliver(
      payment: Checkout,
      type: "paid" | "refunded",
      payments: PaymentRepository = repository,
    ) {
      const notifier: PaymentProvider = Object.assign(Object.create(provider), {
        verifyWebhook: async () => ({
          ok: true,
          event: {
            eventId: eventId(),
            type,
            providerReference: payment.providerReference,
            amountMinor: payment.amountMinor,
            currency: payment.currency,
            occurredAt: new Date(),
          },
        }),
      });

      return new HandlePaymentWebhookUseCase(payments, notifier, () => {}).execute({
        provider: "simulated",
        rawBody: "{}",
        headers: {},
        receivedAt: new Date(),
      });
    }

    /** One invitation whose checkout was paid. */
    async function newPaid() {
      const { invitation, payment } = await newCheckout();
      await deliver(payment, "paid");

      return { invitation, payment };
    }

    /** Another checkout of the same invitation, still open in a tab when the first one was paid. */
    async function openInAnotherTab(first: Checkout): Promise<Checkout> {
      return prisma.payment.create({
        data: {
          invitationId: first.invitationId,
          packageId: first.packageId,
          amountMinor: first.amountMinor,
          currency: first.currency,
          status: "pending",
          provider: "simulated",
          providerReference: `simulated-${randomUUID()}`,
          idempotencyKey: `${runId}-${randomUUID()}`,
        },
      });
    }

    /** What a customer finds when they press «Publicar»: the gate, and then the guarded write. */
    async function publishes(invitation: { id: string; ownerId: string; packageId: string }) {
      const decision = await gate.publicationPaymentRequired(invitationRecordOf(invitation));
      if (decision.required) {
        return false;
      }
      try {
        await invitations.publish(invitation.ownerId, invitation.id, new Date());
        return true;
      } catch (error) {
        assert.ok(error instanceof InvitationPaymentRequiredError, String(error));
        return false;
      }
    }

    const holdOf = async (id: string) =>
      (await prisma.invitation.findUniqueOrThrow({ where: { id } })).refundRequestedAt;
    const paymentRow = (id: string) => prisma.payment.findUniqueOrThrow({ where: { id } });

    /** The same repository, with every transaction held open after its last statement until `meanwhile` had its time. */
    function pausingBeforeCommit(meanwhile: () => Promise<unknown>): PrismaPaymentRepository {
      const transaction = (work: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
        prisma.$transaction(async (tx) => {
          const result = await work(tx);
          await Promise.race([meanwhile(), setTimeout(PAUSE_MS)]);
          return result;
        });

      return new PrismaPaymentRepository(
        new Proxy(prisma, {
          get: (client, key) =>
            key === "$transaction" ? transaction : Reflect.get(client, key, client),
        }),
      );
    }

    it("charges the invitation again after the refund and publishes it", async () => {
      const { invitation, payment } = await newPaid();

      await refund.execute({ paymentId: payment.id });
      assert.equal(await publishes(invitation), false, "the payment is being returned");
      await deliver(payment, "refunded");
      assert.equal(await publishes(invitation), false, "nobody pays for it");

      const opened = await checkout.execute({
        ownerId: invitation.ownerId,
        invitationId: invitation.id,
      });
      assert.ok(opened);
      assert.notEqual(opened.paymentId, payment.id);
      const second = await paymentRow(opened.paymentId);
      await deliver(second, "paid");

      assert.equal(await publishes(invitation), true);
      const first = await paymentRow(payment.id);
      assert.equal(first.status, "refunded");
      assert.ok(first.refundRequestedAt, "the claim stays on the payment that was returned");
      assert.equal((await paymentRow(second.id)).refundRequestedAt, null);
    });

    it("stores the claim on the payment, once, and never touches the revision the editor saves against", async () => {
      const { invitation, payment } = await newPaid();
      const before = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });

      await repository.claimRefund(payment.id, CLAIMED_AT);
      assert.deepEqual((await paymentRow(payment.id)).refundRequestedAt, CLAIMED_AT);
      assert.deepEqual(await holdOf(invitation.id), CLAIMED_AT);

      // The refund is sent again, and then another payment is approved.
      await repository.claimRefund(payment.id, new Date());
      assert.deepEqual((await paymentRow(payment.id)).refundRequestedAt, CLAIMED_AT);
      await deliver(await openInAnotherTab(payment), "paid");
      assert.equal(await holdOf(invitation.id), null);

      const after = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
      assert.deepEqual(after.updatedAt, before.updatedAt);
    });

    it("keeps the first instant when the same refund is asked for twice at once", async () => {
      const { payment } = await newPaid();
      let second: Promise<unknown> | undefined;
      const first = pausingBeforeCommit(() => {
        second = repository.claimRefund(payment.id, new Date());
        return second;
      });

      await first.claimRefund(payment.id, CLAIMED_AT);
      await second;

      assert.deepEqual((await paymentRow(payment.id)).refundRequestedAt, CLAIMED_AT);
    });

    it("returns one of two payments and still publishes with the other one", async () => {
      const { invitation, payment } = await newPaid();
      const kept = await openInAnotherTab(payment);
      await deliver(kept, "paid");

      await refund.execute({ paymentId: payment.id });

      assert.equal(await holdOf(invitation.id), null);
      assert.equal(await publishes(invitation), true);
      // The refund the provider did not accept can be sent again, and the payment that published cannot be returned.
      assert.deepEqual(await refund.execute({ paymentId: payment.id }), { outcome: "requested" });
      await assert.rejects(refund.execute({ paymentId: kept.id }), {
        name: PaymentInvitationAlreadyPublishedError.name,
      });
      assert.equal((await paymentRow(kept.id)).refundRequestedAt, null);
    });

    it("closes the invitation when both payments are being returned, even when both are asked at once", async () => {
      for (let round = 0; round < 5; round += 1) {
        const { invitation, payment } = await newPaid();
        const other = await openInAnotherTab(payment);
        await deliver(other, "paid");

        await Promise.all([
          refund.execute({ paymentId: payment.id }),
          refund.execute({ paymentId: other.id }),
        ]);

        assert.ok(await holdOf(invitation.id));
        assert.equal(await publishes(invitation), false);
      }
    });

    it("lets the invitation go when another payment is approved while the claim is being stored", async () => {
      const { invitation, payment } = await newPaid();
      const other = await openInAnotherTab(payment);
      let approval: Promise<unknown> | undefined;
      const claiming = pausingBeforeCommit(() => {
        approval = deliver(other, "paid");
        return approval;
      });

      await claiming.claimRefund(payment.id, CLAIMED_AT);
      await approval;

      assert.equal((await paymentRow(other.id)).status, "paid");
      assert.equal(await holdOf(invitation.id), null);
      assert.equal(await publishes(invitation), true);
    });

    it("does not hold the invitation when the claim is stored while another payment is being approved", async () => {
      const { invitation, payment } = await newPaid();
      const other = await openInAnotherTab(payment);
      let claim: Promise<unknown> | undefined;
      const approving = pausingBeforeCommit(() => {
        claim = repository.claimRefund(payment.id, CLAIMED_AT);
        return claim;
      });

      await deliver(other, "paid", approving);
      await claim;

      assert.deepEqual((await paymentRow(payment.id)).refundRequestedAt, CLAIMED_AT);
      assert.equal(await holdOf(invitation.id), null);
      assert.equal(await publishes(invitation), true);
    });

    it("lets exactly one of a claim and a publish land", async () => {
      for (let round = 0; round < 10; round += 1) {
        const { invitation, payment } = await newPaid();

        const [claimed, published] = await Promise.allSettled([
          repository.claimRefund(payment.id, CLAIMED_AT),
          invitations.publish(invitation.ownerId, invitation.id, new Date()),
        ]);

        const row = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
        const claim = (await paymentRow(payment.id)).refundRequestedAt;
        assert.notEqual(claimed.status, published.status, `round ${round}`);
        assert.equal(row.status, claim === null ? "PUBLISHED" : "DRAFT");
        assert.equal(published.status === "fulfilled", claim === null);
      }
    });

    it("never says that a draft is published when an approval lifts the hold that refused it", async () => {
      const { invitation, payment } = await newPaid();
      const other = await openInAnotherTab(payment);
      await repository.claimRefund(payment.id, CLAIMED_AT);
      // The approval of the other payment lands right after the guarded write found the hold.
      const approvedMeanwhile = (tx: Prisma.TransactionClient) =>
        new Proxy(tx.invitation, {
          get: (invitation, key) =>
            key === "updateMany"
              ? async (args: Prisma.InvitationUpdateManyArgs) => {
                  const changed = await invitation.updateMany(args);
                  await deliver(other, "paid");
                  return changed;
                }
              : Reflect.get(invitation, key, invitation),
        });
      const transaction = (work: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
        prisma.$transaction((tx) =>
          work(
            new Proxy(tx, {
              get: (client, key) =>
                key === "invitation" ? approvedMeanwhile(client) : Reflect.get(client, key, client),
            }),
          ),
        );
      const publishing = new PrismaInvitationRepository(
        new Proxy(prisma, {
          get: (client, key) =>
            key === "$transaction" ? transaction : Reflect.get(client, key, client),
        }),
      );

      await assert.rejects(publishing.publish(invitation.ownerId, invitation.id, new Date()), {
        name: InvitationPaymentRequiredError.name,
      });
      assert.equal(await holdOf(invitation.id), null);
      assert.equal(await publishes(invitation), true);
    });

    it("opens no other checkout while a card is in review, after another one was returned (S15)", async () => {
      // The refund is known because the customer asked, or because its notification arrived first.
      for (const notified of [false, true]) {
        const { invitation, payment } = await newPaid();
        await refund.execute({ paymentId: payment.id });
        if (notified) {
          await deliver(payment, "refunded");
        }
        const refundEventId = eventId();
        let inReview = true;
        const reviewing: PaymentProvider = Object.assign(Object.create(provider), {
          findPayment: async () => ({
            ok: true,
            event: {
              eventId: refundEventId,
              type: "refunded",
              providerReference: payment.providerReference,
              amountMinor: payment.amountMinor,
              currency: payment.currency,
              occurredAt: new Date(),
            },
            inReview,
          }),
        });
        const again = new StartCheckoutUseCase(
          repository,
          catalog,
          reviewing,
          PAYMENTS_MODE.SIMULATED,
          new LookUpPaymentUseCase(repository, reviewing, () => {}),
        );
        const owned = { ownerId: invitation.ownerId, invitationId: invitation.id };
        const stored = () => prisma.payment.count({ where: { invitationId: invitation.id } });

        for (let press = 0; press < 2; press += 1) {
          await assert.rejects(again.execute(owned), { name: PaymentInReviewError.name });
        }
        assert.equal((await paymentRow(payment.id)).status, "refunded");
        assert.equal(await stored(), 1);

        inReview = false;
        assert.notEqual((await again.execute(owned))?.paymentId, payment.id);
        assert.equal(await stored(), 2);
      }
    });

    it("refuses a claim stored on a payment that was never paid", async () => {
      const { payment } = await newCheckout();

      await assert.rejects(
        prisma.payment.update({
          where: { id: payment.id },
          data: { refundRequestedAt: CLAIMED_AT },
        }),
        /Payment_refundRequestedAt_when_paid/,
      );
    });
  });

  describe("administrator payment detail read (T7, S4)", () => {
    const detailRead = new GetAdminPaymentDetailUseCase(repository);
    const PAID_AT = new Date("2026-11-23T09:00:00.000Z");

    /** A stored payment of a fresh invitation, with the provider reference and key the pages must never see. */
    async function newDetailPayment() {
      const invitation = await newInvitation();
      const payment = await prisma.payment.create({
        data: {
          invitationId: invitation.id,
          packageId: invitation.packageId,
          amountMinor: PRICE.amountMinor,
          currency: PRICE.currency,
          status: "paid",
          provider: "simulated",
          providerReference: `simulated-${randomUUID()}`,
          idempotencyKey: `${runId}-${randomUUID()}`,
          paidAt: PAID_AT,
        },
      });

      return { invitation, payment };
    }

    /** One stored event of the payment, written the way the intake writes it. */
    async function newEvent(
      paymentId: string,
      options: {
        type: "paid" | "failed" | "expired" | "refunded";
        outcome: string;
        receivedAt: Date;
        processedAt?: Date | null;
      },
    ) {
      return prisma.paymentEvent.create({
        data: {
          paymentId,
          provider: "simulated",
          providerEventId: eventId(),
          type: options.type,
          outcome: options.outcome,
          receivedAt: options.receivedAt,
          processedAt: options.processedAt === undefined ? options.receivedAt : options.processedAt,
          payloadSha256: "a".repeat(64),
        },
      });
    }

    it("answers the payment's own fields and no provider reference, key, or payload digest", async () => {
      const { invitation, payment } = await newDetailPayment();

      const read = await detailRead.execute({ paymentId: payment.id });
      assert.ok(read);

      assert.deepEqual(Object.keys(read).sort(), [
        "amountMinor",
        "createdAt",
        "currency",
        "events",
        "invitationId",
        "invitationSlug",
        "paidAt",
        "paymentId",
        "provider",
        "status",
      ]);
      assert.deepEqual(read, {
        paymentId: payment.id,
        invitationId: invitation.id,
        invitationSlug: invitation.slug,
        status: "paid",
        amountMinor: PRICE.amountMinor,
        currency: PRICE.currency,
        provider: "simulated",
        createdAt: payment.createdAt,
        paidAt: PAID_AT,
        events: [],
      });
      const text = JSON.stringify(read);
      assert.equal(text.includes(payment.idempotencyKey), false);
      assert.equal(text.includes(payment.providerReference ?? "simulated-none"), false);
      assert.equal(text.includes("payloadSha256"), false);
      assert.equal(text.includes("providerEventId"), false);
    });

    it("answers the events newest first with their type, outcome, and instants", async () => {
      const { payment } = await newDetailPayment();
      const earlier = await newEvent(payment.id, {
        type: "failed",
        outcome: "ignored_transition",
        receivedAt: new Date("2026-11-23T09:00:00.000Z"),
      });
      const later = await newEvent(payment.id, {
        type: "paid",
        outcome: "applied",
        receivedAt: new Date("2026-11-23T09:01:00.000Z"),
        processedAt: new Date("2026-11-23T09:01:02.000Z"),
      });

      const read = await detailRead.execute({ paymentId: payment.id });

      assert.deepEqual(read?.events, [
        {
          type: "paid",
          outcome: "applied",
          receivedAt: later.receivedAt,
          processedAt: new Date("2026-11-23T09:01:02.000Z"),
        },
        {
          type: "failed",
          outcome: "ignored_transition",
          receivedAt: earlier.receivedAt,
          processedAt: earlier.receivedAt,
        },
      ]);
    });

    it("answers at most the fifty newest events of a payment with more", async () => {
      const { payment } = await newDetailPayment();
      // 55 events, each one minute apart: the newest fifty are minutes 5..54.
      const receivedAt = (minute: number) => new Date(Date.UTC(2026, 10, 23, 9, minute));
      for (let minute = 0; minute < 55; minute += 1) {
        await newEvent(payment.id, {
          type: "failed",
          outcome: "ignored_transition",
          receivedAt: receivedAt(minute),
        });
      }

      const read = await detailRead.execute({ paymentId: payment.id });

      assert.equal(read?.events.length, ADMIN_PAYMENT_EVENT_LIMIT);
      assert.deepEqual(read?.events[0]?.receivedAt, receivedAt(54));
      assert.deepEqual(read?.events.at(-1)?.receivedAt, receivedAt(5));
    });

    it("refuses a payment no row answers, and reads no event", async () => {
      await assert.rejects(detailRead.execute({ paymentId: randomUUID() }), {
        name: PaymentNotFoundError.name,
      });
    });
  });
});
