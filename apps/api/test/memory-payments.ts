import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type {
  AdminPaymentQuery,
  AdminPaymentRow,
  InsertEventResult,
  NewPaymentEvent,
  NewPendingPayment,
  PaymentEventTransaction,
  PaymentRecord,
  PaymentRepository,
  PaymentTarget,
} from "../src/payments/application/payment.repository";
import type {
  CatalogPackagePrice,
  PaymentCatalog,
} from "../src/payments/application/payment-catalog";
import { PAYMENT_STATUS } from "../src/payments/domain/payment";

// Harness fakes of the payments ports (M7 S4) for the `*.spec.ts` suites, which run with no database: the payment
// repository, its intake transaction, and the catalog price read. They implement the same contract as the Prisma
// adapters, including the parts the real ones get from the database — one pending payment per invitation and one
// stored row per `(provider, eventId)` — so a use case can be observed without PostgreSQL. The SQL, the partial
// unique indexes, and the real transaction are proved in `src/payments/infrastructure/*.db-spec.ts`.

/** The invitation table the repository reads, owner-scoped, exactly like the Prisma adapter. */
export interface StoredInvitation extends PaymentTarget {
  ownerId: string;
  /** What holds the invitation back from publishing after a refund claim (launch-readiness S14); absent is none. */
  refundRequestedAt?: Date | null;
}

/** One stored event, with the decision the intake wrote on it. */
export type StoredPaymentEvent = NewPaymentEvent & {
  id: string;
  processedAt: Date | null;
};

export class MemoryPaymentRepository implements PaymentRepository {
  readonly invitations: StoredInvitation[] = [];
  readonly payments: PaymentRecord[] = [];
  readonly events: StoredPaymentEvent[] = [];
  /** How many intake transactions ran, so a test can assert that a refused delivery opened none. */
  transactions = 0;

  seedInvitation(overrides: Partial<StoredInvitation> = {}): StoredInvitation {
    const invitation: StoredInvitation = {
      id: randomUUID(),
      ownerId: randomUUID(),
      packageId: randomUUID(),
      status: "DRAFT",
      ...overrides,
    };
    this.invitations.push(invitation);
    return invitation;
  }

  seedPayment(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
    const created = new Date(Date.UTC(2026, 10, 21, 10, this.payments.length));
    const payment: PaymentRecord = {
      id: randomUUID(),
      invitationId: this.invitations[0]?.id ?? randomUUID(),
      packageId: this.invitations[0]?.packageId ?? randomUUID(),
      amountMinor: 25_000,
      currency: "MXN",
      status: PAYMENT_STATUS.PENDING,
      provider: "simulated",
      providerReference: `ref-${this.payments.length}`,
      idempotencyKey: `key-${this.payments.length}`,
      createdAt: created,
      paidAt: null,
      refundRequestedAt: null,
      updatedAt: created,
      ...overrides,
    };
    this.payments.push(payment);
    return payment;
  }

  async findOwnedInvitation(ownerId: string, invitationId: string): Promise<PaymentTarget | null> {
    const stored = this.invitations.find(
      (invitation) => invitation.id === invitationId && invitation.ownerId === ownerId,
    );
    return stored ? { id: stored.id, packageId: stored.packageId, status: stored.status } : null;
  }

  async findOwnedPayment(ownerId: string, paymentId: string): Promise<PaymentRecord | null> {
    const payment = this.payments.find((stored) => stored.id === paymentId);
    if (!payment) {
      return null;
    }
    const invitation = this.invitations.find((stored) => stored.id === payment.invitationId);

    return invitation?.ownerId === ownerId ? structuredClone(payment) : null;
  }

  async listForInvitation(invitationId: string): Promise<PaymentRecord[]> {
    return this.payments
      .filter((payment) => payment.invitationId === invitationId)
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
      .map((payment) => structuredClone(payment));
  }

  async createOrReusePending(input: NewPendingPayment): Promise<PaymentRecord> {
    // The real adapter relies on the partial unique index for this; the fake states the same rule in one step.
    const pending = this.payments.find(
      (payment) =>
        payment.invitationId === input.invitationId && payment.status === PAYMENT_STATUS.PENDING,
    );
    if (pending) {
      return structuredClone(pending);
    }

    const created: PaymentRecord = {
      id: randomUUID(),
      invitationId: input.invitationId,
      packageId: input.packageId,
      amountMinor: input.amountMinor,
      currency: input.currency,
      status: PAYMENT_STATUS.PENDING,
      provider: input.provider,
      providerReference: null,
      idempotencyKey: input.idempotencyKey,
      createdAt: new Date(Date.UTC(2026, 10, 21, 10, this.payments.length)),
      paidAt: null,
      refundRequestedAt: null,
      updatedAt: new Date(Date.UTC(2026, 10, 21, 10, this.payments.length)),
    };
    this.payments.push(created);

    return structuredClone(created);
  }

  async attachProviderReference(
    paymentId: string,
    provider: string,
    providerReference: string,
  ): Promise<PaymentRecord | null> {
    const payment = this.payments.find((stored) => stored.id === paymentId);
    if (!payment) {
      return null;
    }
    if (payment.providerReference === null) {
      payment.provider = provider;
      payment.providerReference = providerReference;
    }

    return structuredClone(payment);
  }

  async transaction<T>(work: (transaction: PaymentEventTransaction) => Promise<T>): Promise<T> {
    this.transactions += 1;
    const transaction: PaymentEventTransaction = {
      findPaymentByProviderReference: async (provider, providerReference) => {
        const payment = this.payments.find(
          (stored) =>
            stored.provider === provider && stored.providerReference === providerReference,
        );
        return payment ? structuredClone(payment) : null;
      },
      insertEvent: async (event): Promise<InsertEventResult> => {
        const duplicate = this.events.some(
          (stored) =>
            stored.provider === event.provider && stored.providerEventId === event.providerEventId,
        );
        if (duplicate) {
          return { created: false };
        }
        const id = randomUUID();
        this.events.push({ ...event, id, processedAt: null });
        return { created: true, eventId: id };
      },
      transition: async ({ paymentId, from, to, at }) => {
        const payment = this.payments.find((stored) => stored.id === paymentId);
        if (!payment || payment.status !== from) {
          return false;
        }
        payment.status = to;
        if (to === PAYMENT_STATUS.PAID) {
          payment.paidAt = at;
        }
        return true;
      },
      liftRefundHold: async (invitationId) => {
        for (const invitation of this.invitations) {
          if (invitation.id === invitationId) {
            invitation.refundRequestedAt = null;
          }
        }
      },
      completeEvent: async ({ eventId, paymentId, outcome, processedAt }) => {
        const event = this.events.find((stored) => stored.id === eventId);
        assert.ok(event, "the event is stored before it is completed");
        event.paymentId = paymentId;
        event.outcome = outcome;
        event.processedAt = processedAt;
      },
    };

    return work(transaction);
  }
}

export class MemoryPaymentCatalog implements PaymentCatalog {
  readonly prices = new Map<string, CatalogPackagePrice | null>();

  async findCurrentPackagePrice(packageId: string): Promise<CatalogPackagePrice | null> {
    return this.prices.get(packageId) ?? null;
  }
}

/** The plan and the owner every row of `adminPaymentRows` names. */
export const ADMIN_ROW_PACKAGE = "Basic";
export const ADMIN_ROW_OWNER = "cliente@example.test";

/**
 * The administrator's list over stored payments, by the contract the Prisma adapter implements (launch-readiness S18):
 * the filters, the `(createdAt desc, id desc)` order, the strict position, and the bound.
 */
export function adminPaymentRows(
  payments: readonly PaymentRecord[],
  query: AdminPaymentQuery,
  slugs: ReadonlyMap<string, string>,
  firstPublishedAt: ReadonlyMap<string, Date>,
): AdminPaymentRow[] {
  const isAfter = (payment: PaymentRecord): boolean => {
    if (query.after === null) {
      return true;
    }
    const distance = payment.createdAt.getTime() - query.after.createdAt.getTime();
    return distance < 0 || (distance === 0 && payment.id < query.after.id);
  };

  return payments
    .filter((payment) => query.status === null || payment.status === query.status)
    .filter((payment) =>
      (slugs.get(payment.invitationId) ?? "").startsWith((query.slugPrefix ?? "").toLowerCase()),
    )
    .filter(isAfter)
    .sort(
      (left, right) =>
        right.createdAt.getTime() - left.createdAt.getTime() || (left.id < right.id ? 1 : -1),
    )
    .slice(0, query.limit)
    .map((payment) => ({
      paymentId: payment.id,
      invitationId: payment.invitationId,
      invitationSlug: slugs.get(payment.invitationId) ?? "",
      ownerEmail: ADMIN_ROW_OWNER,
      packageName: ADMIN_ROW_PACKAGE,
      status: payment.status,
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      createdAt: payment.createdAt,
      paidAt: payment.paidAt,
      firstPublishedAt: firstPublishedAt.get(payment.invitationId) ?? null,
      refundRequestedAt: payment.refundRequestedAt,
    }));
}
