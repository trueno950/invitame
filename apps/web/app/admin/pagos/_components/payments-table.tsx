import Link from "next/link";

import { PAYMENTS_COPY } from "../../../../lib/admin/payments/copy.ts";
import { paymentRowView } from "../../../../lib/admin/payments/rows.ts";
import type { PaymentFilters } from "../../../../lib/admin/payments/search.ts";
import type { AdminPayment } from "../../../../lib/server/admin-payments-client.ts";
import { StatusBadge } from "../../_components/status-badge.tsx";
import {
  adminButtonOutline,
  adminButtonVariant,
  adminCard,
  adminTable,
  adminTableCell,
  adminTableHead,
  adminTableRow,
} from "../../_components/admin-ui.ts";

const FILTER_FIELDS = ["slug", "estado", "cursor"] as const;

/**
 * The administrator's payment list (M7 T3; S3; launch-readiness S18): one row per payment, in any state, with its
 * invitation, its owner's address, its plan, its amount, and its dates, and a refund button only when the API reports it as
 * refundable. A paid row without the button says why, because the rule «Sin reembolso tras publicar» is a fact of the
 * payment, not a hidden control — the API refuses the refund either way, and this page is never the guard. A refund that
 * is not confirmed yet says since when, next to the button that sends it again (launch-readiness S14).
 *
 * Each refund is its own form posting to the server action, so it works without JavaScript like the catalog pages. Every
 * row links to its own detail (M9 T7; S4), which reads the payment and the events Mercado Pago sent for it, and shows the
 * payment's id, the reference Mercado Pago's panel knows it by.
 */
export function PaymentsTable({
  action,
  empty,
  filters,
  nextHref,
  payments,
}: {
  action: (formData: FormData) => Promise<void>;
  /** The empty state's sentence, which says whether a filter or the whole list is empty. */
  empty: string;
  /** What the page is showing, sent with each refund so its answer comes back to the same rows (S19). */
  filters: PaymentFilters;
  /** The next page's link, or undefined on the last page. */
  nextHref: string | undefined;
  payments: readonly AdminPayment[];
}) {
  return (
    <>
      <div className={adminCard}>
        <div className="border-b border-admin-border px-4 py-2.5">
          <p className="text-xs text-admin-muted">{PAYMENTS_COPY.count(payments.length)}</p>
          {payments.some((payment) => payment.refundable) ? (
            <p className="mt-1 text-xs leading-5 text-admin-muted">{PAYMENTS_COPY.refundHint}</p>
          ) : null}
        </div>
        {payments.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-admin-muted">{empty}</p>
        ) : (
          // `relative` keeps the buttons' screen-reader text inside the scroll box; without it the page itself widens.
          <div className="relative overflow-x-auto">
            <table className={adminTable}>
              <caption className="sr-only">{PAYMENTS_COPY.tableCaption}</caption>
              <thead>
                <tr>
                  <th className={adminTableHead} scope="col">
                    {PAYMENTS_COPY.slugColumn}
                  </th>
                  <th className={adminTableHead} scope="col">
                    {PAYMENTS_COPY.statusColumn}
                  </th>
                  <th className={adminTableHead} scope="col">
                    {PAYMENTS_COPY.packageColumn}
                  </th>
                  <th className={`${adminTableHead} text-right`} scope="col">
                    {PAYMENTS_COPY.amountColumn}
                  </th>
                  <th className={adminTableHead} scope="col">
                    {PAYMENTS_COPY.createdAtColumn}
                  </th>
                  <th className={`${adminTableHead} text-right`} scope="col">
                    {PAYMENTS_COPY.actionColumn}
                  </th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => {
                  const row = paymentRowView(payment);

                  return (
                    <tr className={adminTableRow} key={row.paymentId}>
                      <td className={adminTableCell}>
                        <a
                          className="font-medium text-admin-ink underline decoration-admin-border underline-offset-2 hover:decoration-admin-ink"
                          href={row.href}
                        >
                          {row.slug}
                        </a>
                        <span className="mt-0.5 block text-xs text-admin-muted">
                          {row.ownerEmail}
                        </span>
                        <span className="mt-0.5 block font-mono text-xs whitespace-nowrap text-admin-muted">
                          {row.paymentId}
                        </span>
                      </td>
                      <td className={adminTableCell}>
                        <StatusBadge label={row.statusLabel} status={payment.status} />
                      </td>
                      <td className={adminTableCell}>{row.packageName}</td>
                      <td className={`${adminTableCell} text-right whitespace-nowrap tabular-nums`}>
                        {row.amount === "" ? null : row.amount}
                      </td>
                      <td className={`${adminTableCell} whitespace-nowrap text-admin-muted`}>
                        <time dateTime={payment.createdAt}>{row.created}</time>
                        {row.paidOn === "" ? null : (
                          <span className="mt-0.5 block text-xs">{row.paidOn}</span>
                        )}
                      </td>
                      <td className={`${adminTableCell} text-right`}>
                        {row.note === undefined ? null : (
                          <p className="text-xs leading-5 text-admin-muted">{row.note}</p>
                        )}
                        {row.refund === undefined ? null : (
                          <form action={action}>
                            <input name="paymentId" type="hidden" value={row.paymentId} />
                            {FILTER_FIELDS.map((name) =>
                              filters[name] === undefined ? null : (
                                <input key={name} name={name} type="hidden" value={filters[name]} />
                              ),
                            )}
                            <button
                              className={adminButtonVariant("outline", "small")}
                              type="submit"
                            >
                              {row.refund}
                              <span className="sr-only"> {row.slug}</span>
                            </button>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {nextHref === undefined ? null : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-admin-muted">{PAYMENTS_COPY.nextPageHint}</p>
          <Link className={adminButtonOutline} href={nextHref}>
            {PAYMENTS_COPY.nextPage}
          </Link>
        </div>
      )}
    </>
  );
}
