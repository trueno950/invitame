import type { ReactElement } from "react";

import type { ChooserPreviewChoice, PlanOptionView } from "../../../lib/customer/chooser-view.ts";
import { INVITATION_COPY } from "../../../lib/customer/copy.ts";
import type { InvitationFeatures } from "../../../lib/invitation-features/invitation-features.ts";
import { previewPath } from "../../../lib/customer/template-preview.ts";
import type { ChooserState } from "../../../lib/customer/template-steps.ts";
import { quietButton, statusNote } from "../../_components/ui.ts";
import { ExampleFrame } from "../../cuenta/invitaciones/_components/template-choice-card.tsx";

/*
 * The center column of the desktop workspace (T4; S6): the plan switcher above the example invitation, which is the
 * whole point of the screen. The switcher is three server links — the plan changes in the address, never in a client
 * state — and the frame below renders the real renderer with the sample's features and their plan marks, inside a
 * frame that scrolls on its own so the invitation keeps the size it has on a phone.
 */

/** The plans as a segmented switcher: one link per plan, the current one marked `aria-current` (S6). */
export function PlanSwitcher({ options }: { options: readonly PlanOptionView[] }): ReactElement {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-muted">
        {INVITATION_COPY.packageLabel}
      </p>
      <ul
        aria-label={INVITATION_COPY.packageLabel}
        className="grid grid-cols-3 gap-1 rounded-field bg-surface p-1 ring-[1.5px] ring-rose-100"
      >
        {options.map((option) => (
          <li className="min-w-0" key={option.value}>
            <a
              aria-current={option.current ? "true" : undefined}
              className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-center transition-colors duration-150 ease-out-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                option.current
                  ? "bg-rose-50 text-primary ring-[1.5px] ring-primary"
                  : "text-ink hover:bg-rose-50"
              }`}
              href={option.href}
            >
              <span className="w-full truncate text-sm font-semibold">{option.name}</span>
              <span className="w-full truncate text-[0.6875rem] text-muted">{option.meta}</span>
              {option.featured ? (
                <span className="w-full truncate text-[0.5625rem] font-semibold uppercase tracking-[0.06em] text-primary">
                  {INVITATION_COPY.mostChosen}
                </span>
              ) : null}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The center column: the plan switcher, the «Abrir a pantalla completa» link, and the full example invitation of the
 * chosen design and theme — or of the first theme of the chosen design, and of the occasion's first design, so the
 * column is never an empty frame. A catalog with no occasion at all shows a short prompt instead (S6).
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
    <div className="flex flex-col gap-3">
      {options.length === 0 ? null : <PlanSwitcher options={options} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
          {INVITATION_COPY.livePreview}
        </p>
        {preview === undefined ? null : (
          <a
            className={`${quietButton} min-h-11 text-xs`}
            href={previewPath(state, preview.style.versionId)}
          >
            {INVITATION_COPY.fullViewAction}
          </a>
        )}
      </div>
      {preview === undefined ? (
        <p className={statusNote}>{INVITATION_COPY.chooseOccasionHint}</p>
      ) : (
        <ExampleFrame
          componentKey={preview.design.componentKey}
          features={features}
          sample={preview.style.sample}
        />
      )}
    </div>
  );
}
