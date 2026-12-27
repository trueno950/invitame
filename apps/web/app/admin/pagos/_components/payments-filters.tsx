import Link from "next/link";

import { MAX_SLUG_FILTER_LENGTH } from "../../../../lib/admin/invitations/search.ts";
import {
  PAYMENT_STATUS_FILTER_LABELS,
  PAYMENTS_COPY,
  PAYMENTS_PATHS,
} from "../../../../lib/admin/payments/copy.ts";
import { hasPaymentFilters, type PaymentFilters } from "../../../../lib/admin/payments/search.ts";
import { AdminSelect } from "../../_components/admin-select.tsx";
import {
  adminButton,
  adminButtonOutline,
  adminCard,
  adminHint,
  adminInput,
  adminLabel,
} from "../../_components/admin-ui.ts";

/** The `estado` options: the page's closed set, in the order the copy lists it. */
const STATUS_OPTIONS = Object.entries(PAYMENT_STATUS_FILTER_LABELS).map(([value, label]) => ({
  value,
  label,
}));

/**
 * The filters of `/admin/pagos` (launch-readiness S18): a plain GET form like the invitation search, so it works without
 * JavaScript and a reload or «Siguiente página» keeps the filters. The cursor is not a field: a new search starts at the
 * newest payment.
 */
export function PaymentFiltersForm({ filters }: { filters: PaymentFilters }) {
  return (
    <form
      action={PAYMENTS_PATHS.index}
      className={`${adminCard} px-5 py-4`}
      // A field reads its default only once, so a form kept between searches would still show the old filters (S19).
      key={JSON.stringify([filters.slug, filters.unreadableSlug, filters.estado])}
      method="get"
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem_auto] sm:items-end">
        <div>
          <label className={adminLabel} htmlFor="payment-slug">
            {PAYMENTS_COPY.slugLabel}
          </label>
          <input
            autoCapitalize="off"
            autoComplete="off"
            className={adminInput}
            defaultValue={filters.slug ?? filters.unreadableSlug ?? ""}
            id="payment-slug"
            maxLength={MAX_SLUG_FILTER_LENGTH}
            name="slug"
            placeholder={PAYMENTS_COPY.slugPlaceholder}
            spellCheck={false}
            type="search"
          />
          <p className={adminHint}>{PAYMENTS_COPY.slugHint}</p>
        </div>
        <div>
          <label className={adminLabel} htmlFor="payment-status">
            {PAYMENTS_COPY.statusLabel}
          </label>
          <AdminSelect defaultValue={filters.estado ?? ""} id="payment-status" name="estado">
            <option value="">{PAYMENTS_COPY.allStatuses}</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </AdminSelect>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className={adminButton} type="submit">
            {PAYMENTS_COPY.search}
          </button>
          {hasPaymentFilters(filters) ? (
            <Link className={adminButtonOutline} href={PAYMENTS_PATHS.index}>
              {PAYMENTS_COPY.clearFilters}
            </Link>
          ) : null}
        </div>
      </div>
    </form>
  );
}
