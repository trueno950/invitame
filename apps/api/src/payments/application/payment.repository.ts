import type { InvitationPageCursor } from "../../invitations/application/invitation-cursor";
import type { InvitationStatus } from "../../invitations/domain/invitation-lifecycle";
import type { PaymentEventOutcome, PaymentEventType, PaymentStatus } from "../domain/payment";

// Persistence of payments (M7 S1, S4). The port is deliberately one object rather than two: a checkout, an owner
// read, the publication gate, and the webhook intake all read and write the same rows, and the webhook intake needs
// one transaction that inserts the event and applies the transition together. Nothing here is a Prisma type, so the
// application cannot depend on the ORM.

/** One stored payment. `amountMinor` and `currency` are the snapshot taken when the row was created (S4). */
export interface PaymentRecord {
  id: string;
  invitationId: string;
  packageId: string;
  amountMinor: number;
  currency: string;
  status: PaymentStatus;
  /** The adapter key, never a credential. */
  provider: string;
  /** The provider's own checkout reference; null until the adapter created the checkout. */
  providerReference: string | null;
  /** The server-generated key of the intent, passed to the provider so a retried checkout is the same session. */
  idempotencyKey: string;
  createdAt: Date;
  /** The API's own receipt instant of the verified `paid` event; set while paid and kept when refunded. */
  paidAt: Date | null;
  /** When an administrator first asked to return it; kept when refunded (launch-readiness S14). */
  refundRequestedAt: Date | null;
  updatedAt: Date;
}

/**
 * What a checkout needs from the invitation it pays for. The repository reads it with the owner in the query, so a
 * foreign invitation answers exactly like an id that names nothing (A4, S9).
 */
export interface PaymentTarget {
  id: string;
  packageId: string;
  status: InvitationStatus;
}

/** What a checkout stores: the price snapshot, the adapter key, and the server-generated idempotency key (S4). */
export interface NewPendingPayment {
  invitationId: string;
  packageId: string;
  amountMinor: number;
  currency: string;
  provider: string;
  idempotencyKey: string;
}

/** One event to record. The raw payload is never part of it: `payloadSha256` is its digest (S4). */
export interface NewPaymentEvent {
  /** Null for a signed event about a reference this API does not know. */
  paymentId: string | null;
  provider: string;
  providerEventId: string;
  type: PaymentEventType;
  receivedAt: Date;
  payloadSha256: string;
  /** The decision this delivery takes, written with the row and corrected if the guarded update loses. */
  outcome: PaymentEventOutcome;
}

/** Whether the event was new. A duplicate has already been recorded and must change nothing (S4). */
export type InsertEventResult =
  | { readonly created: false }
  | { readonly created: true; eventId: string };

/**
 * The statements of one webhook transaction (S4). The intake inserts the event, decides, applies the transition, and
 * completes the event row; either all of that is stored or none of it is, so a retried delivery is safe.
 */
export interface PaymentEventTransaction {
  /**
   * The payment this provider reference names, or null when the API does not know it. The row stays locked until the
   * transaction ends, so two events of one payment are decided one after the other (launch-readiness S13).
   */
  findPaymentByProviderReference(
    provider: string,
    providerReference: string,
  ): Promise<PaymentRecord | null>;

  /** Inserts the normalized event, or answers `created: false` when `(provider, eventId)` is already stored. */
  insertEvent(event: NewPaymentEvent): Promise<InsertEventResult>;

  /**
   * Applies one transition guarded by the status it was decided from: `false` means a concurrent delivery already
   * moved the payment, so this event decided nothing. `paidAt` is written with the API's receipt instant.
   */
  transition(input: {
    paymentId: string;
    from: PaymentStatus;
    to: PaymentStatus;
    at: Date;
  }): Promise<boolean>;

  /**
   * Lets the invitation be published again after an approval: a refund that left it without a payment held it back, and
   * now another payment covers it (launch-readiness S14). A claim that is being stored at the same time is waited for,
   * so the approval always has the last word.
   */
  liftRefundHold(invitationId: string): Promise<void>;

  /** What one event decided, written on the event row after the transition attempt (S4). */
  completeEvent(input: {
    eventId: string;
    paymentId: string | null;
    outcome: PaymentEventOutcome;
    processedAt: Date;
  }): Promise<void>;
}

/** Payment persistence. Ownership is never checked outside the query that reads the row (A4, S9). */
export interface PaymentRepository {
  /** The invitation while this owner has it; null when no row has this id or another owner has it. */
  findOwnedInvitation(ownerId: string, invitationId: string): Promise<PaymentTarget | null>;

  /** One payment of an invitation this owner has; null for a foreign or unknown payment (A4). */
  findOwnedPayment(ownerId: string, paymentId: string): Promise<PaymentRecord | null>;

  /** Every payment of one invitation, newest first: the gate and the owner read pick from it. */
  listForInvitation(invitationId: string): Promise<PaymentRecord[]>;

  /**
   * Creates the one `pending` payment of an invitation, or answers the one that already exists — including when two
   * checkouts race, because the partial unique index `Payment_one_pending_key` makes the second insert lose and
   * re-read (S4). It never overwrites the snapshot of an existing row.
   */
  createOrReusePending(input: NewPendingPayment): Promise<PaymentRecord>;

  /**
   * Stores the provider's reference on a payment that has none yet, so a retried checkout keeps the first reference
   * and its own idempotency key. Answers null when the row is gone.
   */
  attachProviderReference(
    paymentId: string,
    provider: string,
    providerReference: string,
  ): Promise<PaymentRecord | null>;

  /** Runs the webhook statements in one transaction, committing or rolling back all of them (S4). */
  transaction<T>(work: (transaction: PaymentEventTransaction) => Promise<T>): Promise<T>;
}

/**
 * What the refund rule needs from a payment and its invitation (T2, S3). The invitation's `firstPublishedAt` is the
 * history `publishedAt` cannot answer: `publishedAt` is cleared on unpublish and archive, `firstPublishedAt` is not.
 * `providerReference` is null only for a payment whose checkout never reached the provider, which is not refundable.
 */
export interface RefundTarget {
  paymentId: string;
  invitationId: string;
  provider: string;
  providerReference: string | null;
  status: PaymentStatus;
  firstPublishedAt: Date | null;
}

/**
 * One row of the administrator's list (T2, S3; launch-readiness S18): the payment, its invitation's slug, the plan it
 * buys, and the owner's e-mail address, the one owner field the administrator's invitation search already shows. No
 * payer datum and no provider reference.
 */
export interface AdminPaymentRow {
  paymentId: string;
  invitationId: string;
  invitationSlug: string;
  ownerEmail: string;
  packageName: string;
  status: PaymentStatus;
  amountMinor: number;
  currency: string;
  createdAt: Date;
  paidAt: Date | null;
  firstPublishedAt: Date | null;
  /** The instant the refund of this payment was first asked for, or null (launch-readiness S14). */
  refundRequestedAt: Date | null;
}

/** One page request of the administrator's list: the filters, the key-set position, and how many rows to read. */
export interface AdminPaymentQuery {
  /** A case-insensitive prefix of the invitation's slug, or null for every one. `%` and `_` are literal characters. */
  slugPrefix: string | null;
  /** One state, or null for all of them. */
  status: PaymentStatus | null;
  /** The last row of the previous page, or null for the first page. */
  after: InvitationPageCursor | null;
  limit: number;
}

/**
 * The administrator refund port (T2, S3, S4). It is separate from `PaymentRepository` on purpose: the refund rule is
 * the only writer of a refund claim and the only global payment read in the product, and keeping it apart means no
 * owner-scoped use case can reach it by accident. Nothing here moves a payment's status: a refund is a provider command,
 * and `refunded` arrives only from what the provider says afterwards.
 */
export interface PaymentRefundRepository {
  /** The payment and its invitation's first publication, or null when no payment has this id. */
  findRefundTarget(paymentId: string): Promise<RefundTarget | null>;

  /**
   * Claims the refund of one paid payment of a never-published invitation (T2, S3; launch-readiness S14). The claim is
   * the payment's, so from then on it pays for nothing; when no other payment covers the invitation, publishing it is
   * held back in the same transaction. A claim that is already stored stays, whatever happened to the invitation since,
   * so a retry re-sends the same refund. Otherwise a published invitation answers
   * `PaymentInvitationAlreadyPublishedError`.
   */
  claimRefund(paymentId: string, at: Date): Promise<void>;

  /**
   * The payments that match the filters, at most `limit`, ordered by `(createdAt desc, id desc)` and strictly after the
   * `after` position when one is given (launch-readiness S18).
   */
  listForAdmin(query: AdminPaymentQuery): Promise<AdminPaymentRow[]>;
}

export const PAYMENT_REPOSITORY = Symbol("PaymentRepository");

export const PAYMENT_REFUND_REPOSITORY = Symbol("PaymentRefundRepository");

/**
 * One stored event of the administrator's payment detail (M9 T7; S4): the normalized event and nothing else. It
 * carries no provider event id, no raw payload, and no payload digest, so the digest can never become a field of a
 * response by accident.
 */
export interface AdminPaymentEventRecord {
  type: PaymentEventType;
  outcome: PaymentEventOutcome;
  receivedAt: Date;
  processedAt: Date | null;
}

/**
 * One payment as the administrator's detail read answers it (M9 T7; S4): the payment's own snapshot, its invitation's
 * public slug, the adapter key, and its newest events. No payer datum and no provider reference, so the page renders
 * no card or payer data — the read never carries one.
 */
export interface AdminPaymentDetail {
  paymentId: string;
  invitationId: string;
  invitationSlug: string;
  status: PaymentStatus;
  amountMinor: number;
  currency: string;
  provider: string;
  createdAt: Date;
  paidAt: Date | null;
  /** Newest first, at most `ADMIN_PAYMENT_EVENT_LIMIT`. */
  events: AdminPaymentEventRecord[];
}

/**
 * The port's own bound for one detail read: the newest fifty events of the payment. The adapter applies it to every
 * read, so no caller can widen it and none can ask for an unbounded list.
 */
export const ADMIN_PAYMENT_EVENT_LIMIT = 50;

/**
 * The administrator's payment detail port (M9 T7; S4). It is separate from `PaymentRepository` and from
 * `PaymentRefundRepository` on purpose: it is a global read by payment id, so no owner-scoped use case can reach a
 * payment it does not own through it. It writes nothing: «Ver el detalle de un pago» is read-only and not audited
 * (S6, L9).
 */
export interface AdminPaymentDetailReader {
  /**
   * The payment and its newest `ADMIN_PAYMENT_EVENT_LIMIT` events, newest first, or null when no payment has this id.
   */
  findForAdmin(paymentId: string): Promise<AdminPaymentDetail | null>;
}

export const ADMIN_PAYMENT_DETAIL_READER = Symbol("AdminPaymentDetailReader");
