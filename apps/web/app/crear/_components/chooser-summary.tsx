import type { ReactElement } from "react";

import type { ChooserSectionView, PlanComparison } from "../../../lib/customer/chooser-view.ts";
import { hostOnlyNote, planDays, planIncludes } from "../../../lib/customer/chooser-view.ts";
import { INVITATION_COPY } from "../../../lib/customer/copy.ts";
import type { HostOnlyFeature } from "../../../lib/customer/feature-plans.ts";
import type { ChoiceCard } from "../../../lib/customer/invitations.ts";
import { textButton } from "../../_components/ui.ts";

/*
 * The summary beside the invitation (T4; S6, S7). The same parts are used by the desktop column and by the phone's
 * last screen: the four choices with «Cambiar» each, the price and the lifetime of the chosen plan, what it includes,
 * the host-only features and the plan that grants them, the plans × features table, and the note that the plan can
 * still change. Every number comes from the catalog the page fetched: no price is invented, and a plan without one
 * keeps the existing «sin precio» wording.
 */

/**
 * The four choices, each with the one control that reopens its step (S1, S6, S7). A choice not made yet still has its
 * row and its «Cambiar», so the way back to it is never hidden.
 */
export function ChoiceRows({
  sections,
}: {
  sections: readonly ChooserSectionView[];
}): ReactElement {
  return (
    <ul aria-label={INVITATION_COPY.summaryTitle} className="flex flex-col">
      {sections.map((section) => (
        <li
          className="flex min-h-11 items-center gap-2 border-t border-rose-100 py-1.5 first:border-t-0"
          key={section.step}
        >
          <span className="w-16 shrink-0 text-xs text-muted">{section.name}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
            {section.value ?? "—"}
          </span>
          <a className={`${textButton} shrink-0 px-1 py-2`} href={section.href}>
            {INVITATION_COPY.change}
            <span className="sr-only"> {section.name}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The price, the lifetime, and the feature count of the chosen plan, all in the catalog's own words (S6, S7). */
export function PlanFacts({ plan }: { plan: ChoiceCard }): ReactElement {
  return (
    <div className="flex flex-col gap-1 rounded-field bg-rose-50 px-3 py-2">
      <p className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-xs text-muted">{INVITATION_COPY.packageLabel}</span>
        <span className="font-semibold text-ink">{plan.name}</span>
      </p>
      <p className="text-base font-semibold text-primary">{plan.meta}</p>
      <p className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-xs text-muted">
        <span>{planDays(plan)}</span>
        <span>{planIncludes(plan)}</span>
      </p>
    </div>
  );
}

/**
 * The features that live beside the invitation, not inside it (S6, S7): each one either shows the ✓ of the chosen plan
 * or states, in words, the plan that grants it. A feature no package grants claims no plan at all.
 */
export function HostOnlyFeatures({
  features,
}: {
  features: readonly HostOnlyFeature[];
}): ReactElement {
  return (
    <div className="flex flex-col gap-1.5">
      <ul className="flex flex-col gap-1 text-xs">
        {features.map((feature) => {
          const note = hostOnlyNote(feature);

          return (
            <li className="flex items-start justify-between gap-2" key={feature.featureKey}>
              <span className="min-w-0 text-pretty text-ink">{feature.label}</span>
              {feature.included ? (
                <span className="shrink-0 font-semibold text-primary">
                  <span aria-hidden="true">✓</span>
                  <span className="sr-only">
                    {INVITATION_COPY.includedIn(feature.planName ?? "")}
                  </span>
                </span>
              ) : (
                <span className="shrink-0 text-right text-muted">{note}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * «Comparar planes» (S6): a `<details>` with the plans × features table, so it opens without a line of client script.
 * Every cell states ✓ or — and repeats the answer in words for a screen reader, so the table never relies on a symbol
 * alone; the last row states how many days each plan stays published.
 */
export function ComparePlans({ comparison }: { comparison: PlanComparison }): ReactElement {
  return (
    <details className="rounded-field bg-surface ring-[1.5px] ring-rose-100">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-sm font-medium text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        {INVITATION_COPY.comparePlans}
        <span aria-hidden="true" className="text-xs">
          ▾
        </span>
      </summary>
      <div className="border-t border-rose-100 px-2 py-2">
        <p className="mb-2 text-[0.6875rem] leading-4 text-pretty text-muted">
          {INVITATION_COPY.compareIntro}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[0.6875rem]">
            <caption className="sr-only">{INVITATION_COPY.comparePlans}</caption>
            <thead>
              <tr>
                <th className="pb-1 pr-1 font-semibold text-ink" scope="col">
                  {INVITATION_COPY.featureColumn}
                </th>
                {comparison.columns.map((column) => (
                  <th
                    className="pb-1 text-center font-semibold text-ink"
                    key={column.name}
                    scope="col"
                  >
                    {column.name}
                    <span className="block font-normal text-muted">{column.meta}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparison.rows.map((row) => (
                <tr className="border-t border-rose-100" key={row.label}>
                  <th className="py-1 pr-1 font-normal text-ink" scope="row">
                    {row.label}
                  </th>
                  {row.included.map((included, index) => (
                    <td
                      className="py-1 text-center text-primary"
                      key={`${row.label}-${comparison.columns[index]?.name ?? index}`}
                    >
                      <span aria-hidden="true">{included ? "✓" : "—"}</span>
                      <span className="sr-only">
                        {included ? INVITATION_COPY.includedCell : INVITATION_COPY.notIncludedCell}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-rose-100">
                <th className="py-1 pr-1 font-semibold text-ink" scope="row">
                  {INVITATION_COPY.durationLabel}
                </th>
                {comparison.columns.map((column) => (
                  <td className="py-1 text-center text-muted" key={`days-${column.name}`}>
                    {column.days}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </details>
  );
}
