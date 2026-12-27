import { randomUUID } from "node:crypto";

import type { Prisma, PrismaClient } from "@prisma/client";

import { databaseErrorCode } from "../../users/domain/database-error-code";
import {
  ADMIN_PAYMENT_EVENT_LIMIT,
  type AdminPaymentDetail,
  type AdminPaymentDetailReader,
  type AdminPaymentEventRecord,
  type AdminPaymentQuery,
  type AdminPaymentRow,
  type InsertEventResult,
  type NewPendingPayment,
  type PaymentEventTransaction,
  type PaymentRecord,
  type PaymentRefundRepository,
  type PaymentRepository,
  type PaymentTarget,
  type RefundTarget,
} from "../application/payment.repository";
import {
  PaymentInvitationAlreadyPublishedError,
  PaymentNotRefundableError,
} from "../application/payment.errors";
import type { PaymentEventOutcome, PaymentEventType, PaymentStatus } from "../domain/payment";

// The payments repository on PostgreSQL (M7 S1, S4). Three statements are the whole concurrency story of this
// milestone, and all are the database's: the partial unique index `Payment_one_pending_key` makes the second of two
// simultaneous checkouts lose its insert, the unique index on `(provider, providerEventId)` makes the second of
// two identical deliveries insert nothing (`createMany({ skipDuplicates: true })` is `ON CONFLICT DO NOTHING`), and
// one row lock per payment decides its events one at a time (launch-readiness S13). The status transition is still
// guarded by the status it was decided from, so no event can overwrite another one's decision. The raw provider
// payload is never written: the intake passes its digest.
//
// A refund claim, the approval of another payment, and a publish meet on the invitation row (launch-readiness S14):
// `Invitation.refundRequestedAt` holds the invitation back while the claims left nobody paying for it. A claim and an
// approval take the payment row first and the invitation row after it, so they wait for each other and never in a
// circle. Both write that column with plain SQL, because `Invitation.updatedAt` is the revision the owner's editor saves
// against, and a payment is not an edit.

const PAYMENT_SELECT = {
  id: true,
  invitationId: true,
  packageId: true,
  amountMinor: true,
  currency: true,
  status: true,
  provider: true,
  providerReference: true,
  idempotencyKey: true,
  createdAt: true,
  paidAt: true,
  refundRequestedAt: true,
  updatedAt: true,
} satisfies Prisma.PaymentSelect;

const TARGET_SELECT = {
  id: true,
  packageId: true,
  status: true,
} satisfies Prisma.InvitationSelect;

type PaymentRow = Prisma.PaymentGetPayload<{ select: typeof PAYMENT_SELECT }>;

function toRecord(row: PaymentRow): PaymentRecord {
  return {
    id: row.id,
    invitationId: row.invitationId,
    packageId: row.packageId,
    amountMinor: row.amountMinor,
    currency: row.currency,
    status: row.status as PaymentStatus,
    provider: row.provider,
    providerReference: row.providerReference,
    idempotencyKey: row.idempotencyKey,
    createdAt: row.createdAt,
    paidAt: row.paidAt,
    refundRequestedAt: row.refundRequestedAt,
    updatedAt: row.updatedAt,
  };
}

/** The statements of one intake transaction, bound to the transaction client Prisma hands to the callback. */
class PrismaPaymentEventTransaction implements PaymentEventTransaction {
  constructor(private readonly tx: Prisma.TransactionClient) {}

  async findPaymentByProviderReference(
    provider: string,
    providerReference: string,
  ): Promise<PaymentRecord | null> {
    // The lock comes before the read, so the row below is what the previous event committed. Without it, an approval
    // that arrives together with the rejection of an earlier card is decided from a stale row, recorded as ignored,
    // and lost for good, because its event id is then already stored (S13).
    await this.tx.$queryRaw`
      SELECT "id" FROM "Payment"
      WHERE "provider" = ${provider} AND "providerReference" = ${providerReference}
      FOR UPDATE
    `;
    const row = await this.tx.payment.findFirst({
      where: { provider, providerReference },
      select: PAYMENT_SELECT,
    });

    return row === null ? null : toRecord(row);
  }

  async insertEvent(
    event: Parameters<PaymentEventTransaction["insertEvent"]>[0],
  ): Promise<InsertEventResult> {
    // The id is generated here, so the row that wins the unique index is known without a second read.
    const id = randomUUID();
    const { count } = await this.tx.paymentEvent.createMany({
      data: [
        {
          id,
          paymentId: event.paymentId,
          provider: event.provider,
          providerEventId: event.providerEventId,
          type: event.type,
          receivedAt: event.receivedAt,
          payloadSha256: event.payloadSha256,
          // The decision taken from the row read in this same transaction; `completeEvent` corrects it to
          // `ignored_transition` when a concurrent delivery wins the guarded update.
          outcome: event.outcome,
        },
      ],
      skipDuplicates: true,
    });

    return count === 0 ? { created: false } : { created: true, eventId: id };
  }

  async transition(input: {
    paymentId: string;
    from: PaymentStatus;
    to: PaymentStatus;
    at: Date;
  }): Promise<boolean> {
    const { count } = await this.tx.payment.updateMany({
      where: { id: input.paymentId, status: input.from },
      data: {
        status: input.to,
        // `paidAt` is written by the transition that makes the payment paid, and kept when it is refunded.
        ...(input.to === "paid" ? { paidAt: input.at } : {}),
      },
    });

    return count === 1;
  }

  async liftRefundHold(invitationId: string): Promise<void> {
    // By id alone, never "only when it is held": a claim that is storing the hold right now is not visible yet, so that
    // condition would match nothing, not wait, and leave a paid invitation that nobody can publish.
    await this.tx.$executeRaw`
      UPDATE "Invitation" SET "refundRequestedAt" = NULL WHERE "id" = ${invitationId}::uuid
    `;
  }

  async completeEvent(input: {
    eventId: string;
    paymentId: string | null;
    outcome: Parameters<PaymentEventTransaction["completeEvent"]>[0]["outcome"];
    processedAt: Date;
  }): Promise<void> {
    await this.tx.paymentEvent.update({
      where: { id: input.eventId },
      data: {
        paymentId: input.paymentId,
        outcome: input.outcome,
        processedAt: input.processedAt,
      },
    });
  }
}

export class PrismaPaymentRepository
  implements PaymentRepository, PaymentRefundRepository, AdminPaymentDetailReader
{
  constructor(private readonly prisma: PrismaClient) {}

  async findOwnedInvitation(ownerId: string, invitationId: string): Promise<PaymentTarget | null> {
    // The owner is in the query, never checked afterwards: a foreign id answers exactly like an unknown one (A4).
    const row = await this.prisma.invitation.findFirst({
      where: { id: invitationId, ownerId },
      select: TARGET_SELECT,
    });

    return row === null ? null : { id: row.id, packageId: row.packageId, status: row.status };
  }

  async findOwnedPayment(ownerId: string, paymentId: string): Promise<PaymentRecord | null> {
    const row = await this.prisma.payment.findFirst({
      where: { id: paymentId, invitation: { ownerId } },
      select: PAYMENT_SELECT,
    });

    return row === null ? null : toRecord(row);
  }

  async listForInvitation(invitationId: string): Promise<PaymentRecord[]> {
    const rows = await this.prisma.payment.findMany({
      where: { invitationId },
      select: PAYMENT_SELECT,
      orderBy: { createdAt: "desc" },
    });

    return rows.map(toRecord);
  }

  async createOrReusePending(input: NewPendingPayment): Promise<PaymentRecord> {
    const pending = await this.findPending(input.invitationId);
    if (pending !== null) {
      return pending;
    }

    try {
      return toRecord(
        await this.prisma.payment.create({
          data: {
            invitationId: input.invitationId,
            packageId: input.packageId,
            amountMinor: input.amountMinor,
            currency: input.currency,
            status: "pending",
            provider: input.provider,
            idempotencyKey: input.idempotencyKey,
          },
          select: PAYMENT_SELECT,
        }),
      );
    } catch (error) {
      // The partial unique index refused the second of two simultaneous checkouts: the row the winner created is
      // the answer, and this request never overwrites its snapshot (S4).
      if (databaseErrorCode(error) !== "P2002") {
        throw error;
      }
      const raced = await this.findPending(input.invitationId);
      if (raced === null) {
        throw error;
      }

      return raced;
    }
  }

  async attachProviderReference(
    paymentId: string,
    provider: string,
    providerReference: string,
  ): Promise<PaymentRecord | null> {
    // Only a payment that has no reference is written, so a retried checkout keeps the first one.
    await this.prisma.payment.updateMany({
      where: { id: paymentId, providerReference: null },
      data: { provider, providerReference },
    });

    const row = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      select: PAYMENT_SELECT,
    });

    return row === null ? null : toRecord(row);
  }

  async transaction<T>(work: (transaction: PaymentEventTransaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => work(new PrismaPaymentEventTransaction(tx)));
  }

  async findRefundTarget(paymentId: string): Promise<RefundTarget | null> {
    // One query reads the payment and the invitation history the refund rule needs, so the decision is never taken
    // from two reads that could disagree (T2, S3).
    const row = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      select: {
        id: true,
        invitationId: true,
        provider: true,
        providerReference: true,
        status: true,
        invitation: { select: { firstPublishedAt: true } },
      },
    });

    return row === null
      ? null
      : {
          paymentId: row.id,
          invitationId: row.invitationId,
          provider: row.provider,
          providerReference: row.providerReference,
          status: row.status as PaymentStatus,
          firstPublishedAt: row.invitation.firstPublishedAt,
        };
  }

  async claimRefund(paymentId: string, at: Date): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Each lock comes before the read it protects, so what is read is what the other transaction committed.
      await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${paymentId}::uuid FOR UPDATE`;
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        select: {
          invitationId: true,
          status: true,
          providerReference: true,
          refundRequestedAt: true,
        },
      });
      if (payment === null || payment.status !== "paid" || payment.providerReference === null) {
        throw new PaymentNotRefundableError();
      }
      if (payment.refundRequestedAt !== null) {
        return;
      }

      const { invitationId } = payment;
      await tx.$queryRaw`
        SELECT "id" FROM "Invitation" WHERE "id" = ${invitationId}::uuid FOR NO KEY UPDATE
      `;
      const invitation = await tx.invitation.findUniqueOrThrow({
        where: { id: invitationId },
        select: { packageId: true, firstPublishedAt: true },
      });
      // The CHECK constraint pairs `firstPublishedAt` with every publication, so null is "never published".
      if (invitation.firstPublishedAt !== null) {
        throw new PaymentInvitationAlreadyPublishedError();
      }

      await tx.payment.update({ where: { id: paymentId }, data: { refundRequestedAt: at } });
      const standing = await tx.payment.count({
        where: {
          invitationId,
          packageId: invitation.packageId,
          status: "paid",
          refundRequestedAt: null,
        },
      });
      if (standing === 0) {
        await tx.$executeRaw`
          UPDATE "Invitation" SET "refundRequestedAt" = ${at} WHERE "id" = ${invitationId}::uuid
        `;
      }
    });
  }

  async listForAdmin(query: AdminPaymentQuery): Promise<AdminPaymentRow[]> {
    const { after, limit, slugPrefix, status } = query;
    const rows = await this.prisma.payment.findMany({
      where: {
        ...(status === null ? {} : { status }),
        ...(slugPrefix === null
          ? {}
          : {
              invitation: {
                // Prisma does not escape the wildcards of `LIKE`, so a prefix that carries one would match other slugs.
                slug: { startsWith: slugPrefix.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" },
              },
            }),
        ...(after === null
          ? {}
          : {
              // Strictly after the position: an older instant, or the same one with a smaller id.
              createdAt: { lte: after.createdAt },
              OR: [{ createdAt: { lt: after.createdAt } }, { id: { lt: after.id } }],
            }),
      },
      select: {
        id: true,
        invitationId: true,
        amountMinor: true,
        currency: true,
        status: true,
        createdAt: true,
        paidAt: true,
        refundRequestedAt: true,
        package: { select: { name: true } },
        invitation: {
          select: { slug: true, firstPublishedAt: true, owner: { select: { email: true } } },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    });

    return rows.map((row) => ({
      paymentId: row.id,
      invitationId: row.invitationId,
      invitationSlug: row.invitation.slug,
      ownerEmail: row.invitation.owner.email,
      packageName: row.package.name,
      status: row.status as PaymentStatus,
      amountMinor: row.amountMinor,
      currency: row.currency,
      createdAt: row.createdAt,
      paidAt: row.paidAt,
      firstPublishedAt: row.invitation.firstPublishedAt,
      refundRequestedAt: row.refundRequestedAt,
    }));
  }

  async findForAdmin(paymentId: string): Promise<AdminPaymentDetail | null> {
    // One query reads the payment, its invitation's slug, and the newest events the intake kept. The digest and the
    // provider's event id are not selected at all, so they cannot become part of a response by accident (M9 T7; S4).
    const row = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      select: {
        id: true,
        invitationId: true,
        amountMinor: true,
        currency: true,
        status: true,
        provider: true,
        createdAt: true,
        paidAt: true,
        invitation: { select: { slug: true } },
        events: {
          select: { type: true, outcome: true, receivedAt: true, processedAt: true },
          // Newest first; the id breaks a tie between two deliveries of the same instant deterministically.
          orderBy: [{ receivedAt: "desc" }, { id: "desc" }],
          take: ADMIN_PAYMENT_EVENT_LIMIT,
        },
      },
    });

    return row === null
      ? null
      : {
          paymentId: row.id,
          invitationId: row.invitationId,
          invitationSlug: row.invitation.slug,
          status: row.status as PaymentStatus,
          amountMinor: row.amountMinor,
          currency: row.currency,
          provider: row.provider,
          createdAt: row.createdAt,
          paidAt: row.paidAt,
          events: row.events.map(
            (event): AdminPaymentEventRecord => ({
              type: event.type as PaymentEventType,
              outcome: event.outcome as PaymentEventOutcome,
              receivedAt: event.receivedAt,
              processedAt: event.processedAt,
            }),
          ),
        };
  }

  private async findPending(invitationId: string): Promise<PaymentRecord | null> {
    const row = await this.prisma.payment.findFirst({
      where: { invitationId, status: "pending" },
      select: PAYMENT_SELECT,
      orderBy: { createdAt: "asc" },
    });

    return row === null ? null : toRecord(row);
  }
}
