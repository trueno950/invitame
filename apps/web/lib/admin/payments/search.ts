import { isInvitationCursor } from "../../server/admin-invitations-client.ts";
import type { AdminPaymentQuery, PaymentStatus } from "../../server/admin-payments-client.ts";
import { readSlug, type SearchParameters, single } from "../invitations/search.ts";
import { PAYMENT_STATUS_FILTER_LABELS, PAYMENTS_PATHS } from "./copy.ts";

/**
 * The filters of `/admin/pagos` (launch-readiness S18), read by the rules of the invitation search: the page validates
 * its own query (`slug`, `estado`, `cursor`), and a value it cannot read is shown as no filter, so a mistyped query can
 * never make the API answer 400.
 */

/** The page's own `estado` values, and the stored state each one asks for. */
export type PaymentStatusFilter = keyof typeof PAYMENT_STATUS_FILTER_LABELS;

const STATUS_BY_FILTER: Readonly<Record<PaymentStatusFilter, PaymentStatus>> = {
  pendiente: "pending",
  pagado: "paid",
  rechazado: "failed",
  vencido: "expired",
  reembolsado: "refunded",
};

/** The filters the page is showing, and exactly what a next-page link must carry again. */
export interface PaymentFilters {
  readonly slug?: string;
  readonly estado?: PaymentStatusFilter;
  readonly cursor?: string;
}

function readStatus(value: string | undefined): PaymentStatusFilter | undefined {
  return value !== undefined && Object.hasOwn(STATUS_BY_FILTER, value)
    ? (value as PaymentStatusFilter)
    : undefined;
}

/** The filters the page shows, from its query: each one is either a value the page offered or absent. */
export function parsePaymentFilters(parameters: SearchParameters): PaymentFilters {
  const slug = readSlug(single(parameters.slug));
  const estado = readStatus(single(parameters.estado));
  const cursor = single(parameters.cursor);

  return {
    ...(slug === undefined ? {} : { slug }),
    ...(estado === undefined ? {} : { estado }),
    ...(isInvitationCursor(cursor) ? { cursor } : {}),
  };
}

/** Whether the page is narrowing the list, so an empty table can say which empty it is. */
export function hasPaymentFilters(filters: PaymentFilters): boolean {
  return filters.slug !== undefined || filters.estado !== undefined;
}

/** The API query for these filters: the stored state in place of the page's `estado`. */
export function paymentListQuery(filters: PaymentFilters): AdminPaymentQuery {
  return {
    ...(filters.slug === undefined ? {} : { slug: filters.slug }),
    ...(filters.estado === undefined ? {} : { status: STATUS_BY_FILTER[filters.estado] }),
    ...(filters.cursor === undefined ? {} : { cursor: filters.cursor }),
  };
}

/** The link to the next page with the same filters, or none for a cursor the page would refuse to read back. */
export function nextPaymentsPageHref(
  filters: PaymentFilters,
  nextCursor: string,
): string | undefined {
  if (!isInvitationCursor(nextCursor)) {
    return undefined;
  }

  const parameters = new URLSearchParams({
    ...(filters.slug === undefined ? {} : { slug: filters.slug }),
    ...(filters.estado === undefined ? {} : { estado: filters.estado }),
    cursor: nextCursor,
  });

  return `${PAYMENTS_PATHS.index}?${parameters.toString()}`;
}
