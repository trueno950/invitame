import type { ReactElement } from "react";

import type { ChooserPreviewChoice, PlanOptionView } from "../../../lib/customer/chooser-view.ts";
import { INVITATION_COPY } from "../../../lib/customer/copy.ts";
import type { InvitationFeatures } from "../../../lib/invitation-features/invitation-features.ts";
import { previewPath } from "../../../lib/customer/template-preview.ts";
import type { ChooserState } from "../../../lib/customer/template-steps.ts";
import { quietButton, statusNote } from "../../_components/ui.ts";
import { ExampleFrame } from "../../cuenta/invitaciones/_components/template-choice-card.tsx";

/*
 * The center column of the desktop workspace (T4; S6; T6; D2, D3): the plan switcher on one row with the way to the full
 * example, above the example invitation, which is the whole point of the screen. The switcher's three options are server
 * links — the plan changes in the address, never in a client state — and the frame below renders the real renderer with
 * the sample's features and their plan marks, as tall as the workspace and as wide as the renderer's own 30rem, so the
 * invitation is not a phone-sized strip in a column with room to spare (D2).
 */

/**
 * The plans as a compact segmented switcher (T6; D3): one link per plan, its name and price on one line, and the
 * catalog's featured plan carrying «El más elegido» as a tag over its corner — the tag costs no line of its own, which
 * is what made the first version three tall cards. The current plan is marked `aria-current` (S6).
 */
export function PlanSwitcher({
  className = "",
  options,
}: {
  /** The caller's own sizing: the workspace keeps the switcher wide enough for one line of names and prices. */
  className?: string;
  options: readonly PlanOptionView[];
}): ReactElement {
  return (
    <ul
      aria-label={INVITATION_COPY.packageLabel}
      className={`grid grid-cols-3 gap-1 rounded-field bg-surface p-1 ring-[1.5px] ring-rose-100 ${className}`}
    >
      {options.map((option) => (
        <li className="min-w-0" key={option.value}>
          <a
            aria-current={option.current ? "true" : undefined}
            className={`grid h-full min-h-11 min-w-0 grid-rows-[auto_1rem] items-center justify-items-center gap-y-0.5 rounded-xl px-1.5 py-1 text-center transition-colors duration-150 ease-out-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              option.current
                ? "bg-rose-50 text-primary ring-[1.5px] ring-primary"
                : "text-ink hover:bg-rose-50"
            }`}
            href={option.href}
          >
            {/* Name over price in every switcher, so a narrow one (the full example's side panel) never cuts either
                and every option reads the same way. */}
            <span className="flex min-w-0 max-w-full flex-col items-center leading-tight">
              <span className="whitespace-nowrap text-[0.8125rem] font-semibold">
                {option.name}
              </span>
              <span className="whitespace-nowrap text-xs text-muted">{option.meta}</span>
            </span>
            {option.featured ? (
              <span className="whitespace-nowrap rounded-full bg-primary px-1.5 text-[0.5rem] font-semibold uppercase leading-4 tracking-[0.06em] text-on-primary">
                {INVITATION_COPY.mostChosen}
              </span>
            ) : null}
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * The center column (T6; D1, D2, D3): the plan switcher and «Abrir a pantalla completa» on one row — the button drops to
 * its own row when the column is too narrow to hold both — and then the full example invitation of the chosen design and
 * theme, filling the height the workspace has under it. A catalog with no occasion at all shows a short prompt instead
 * (S6).
 */
export function ChooserPreview({
  features,
  options,
  preview,
  state,
}: {
  /** The sample's features with the plan marks of the chosen plan (S5). */
  features: InvitationFeatures | undefined;
  options: readonly PlanOptionView[];
  preview: ChooserPreviewChoice | undefined;
  state: ChooserState;
}): ReactElement {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {options.length === 0 ? null : (
          <PlanSwitcher className="min-w-[28rem] max-w-[32rem] flex-1" options={options} />
        )}
        {preview === undefined ? null : (
          <a
            className={`${quietButton} min-h-11 shrink-0 gap-1.5 px-4 text-xs`}
            href={previewPath(state, preview.style.versionId)}
          >
            {INVITATION_COPY.fullViewAction}
          </a>
        )}
      </div>
      {preview === undefined ? (
        <p className={statusNote}>{INVITATION_COPY.chooseOccasionHint}</p>
      ) : (
        <div className="relative mx-auto flex min-h-0 w-full max-w-[30rem] flex-1 flex-col">
          <ExampleFrame
            componentKey={preview.design.componentKey}
            features={features}
            fill
            sample={preview.style.sample}
          />
          {/*
            The caption the first version kept on a row of its own: it floats over the top corner of the frame, so the
            invitation starts higher and the screen still says what it is (D1).
          */}
          <p className="pointer-events-none absolute left-4 top-3 inline-flex items-center gap-1.5 rounded-full bg-surface/92 px-2.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-muted ring-1 ring-rose-100 backdrop-blur-sm">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-leaf" />
            {INVITATION_COPY.livePreview}
          </p>
        </div>
      )}
    </div>
  );
}
