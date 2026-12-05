import type { ReactElement, ReactNode } from "react";

import { planDays } from "../../../lib/customer/chooser-view.ts";
import type { ChooserSectionView } from "../../../lib/customer/chooser-view.ts";
import { INVITATION_COPY } from "../../../lib/customer/copy.ts";
import type { ChoiceCard } from "../../../lib/customer/invitations.ts";
import { previewPath } from "../../../lib/customer/template-preview.ts";
import {
  type ChooserState,
  type DesignChoice,
  designHref,
  type OccasionChoice,
  occasionHref,
  planHref,
  type StyleChoice,
  themeHref,
} from "../../../lib/customer/template-steps.ts";
import { textButton } from "../../_components/ui.ts";
import { OptionCard } from "../../cuenta/invitaciones/_components/option-card.tsx";
import {
  DesignCard,
  OccasionPill,
  ThemeTile,
} from "../../cuenta/invitaciones/_components/template-choice-card.tsx";

/*
 * The four sections of the chooser (T4; S6, S7), rendered once for both layouts: the desktop workspace shows them as an
 * accordion whose open section is the current step, and the phone flow hides every closed one, so a visitor sees one
 * decision per screen. Each closed section still states the value already chosen and the visible «Cambiar» link back to
 * its step (S1, S6), and every choice inside a panel is a server URL.
 */

/** The section of one step: its heading, the value it holds, and the panel when it is the open one. */
export function StepSection({
  children,
  view,
}: {
  children: ReactNode;
  view: ChooserSectionView;
}): ReactElement {
  return (
    <section
      aria-labelledby={view.sectionId}
      className={
        view.open
          ? "flex flex-col gap-3 px-3.5 py-3"
          : "hidden items-center gap-2 px-3.5 py-2 lg:flex"
      }
      data-step={view.step}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className={`grid size-5 shrink-0 place-items-center rounded-full text-[0.6875rem] font-semibold ${
            view.open
              ? "bg-primary text-on-primary"
              : "bg-rose-50 text-primary ring-[1.5px] ring-rose-100"
          }`}
        >
          {view.step}
        </span>
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-ink" id={view.sectionId}>
          {view.name}
        </h2>
        {view.open ? null : (
          <>
            <span className="min-w-0 max-w-[45%] truncate text-xs text-muted">{view.value}</span>
            <a className={`${textButton} shrink-0 px-1`} href={view.href}>
              {INVITATION_COPY.change}
              <span className="sr-only"> {view.name}</span>
            </a>
          </>
        )}
      </div>
      {view.open ? children : null}
    </section>
  );
}

/** The occasion step: one pill per published occasion, the chosen one marked (S1, S6, S7). */
export function OccasionPanel({
  occasions,
  state,
}: {
  occasions: readonly OccasionChoice[];
  state: ChooserState;
}): ReactElement {
  return (
    <ul aria-label={INVITATION_COPY.occasionLabel} className="flex flex-wrap gap-2">
      {occasions.map((occasion) => (
        <li key={occasion.key}>
          <OccasionPill
            href={occasionHref(state, occasion)}
            occasion={occasion}
            selected={occasion.key === state.occasion?.key}
          />
        </li>
      ))}
    </ul>
  );
}

/** The design step: every design of the occasion, each with its own «Ver invitación completa» (S2, S6). */
export function DesignPanel({
  designs,
  state,
}: {
  designs: readonly DesignChoice[];
  state: ChooserState;
}): ReactElement {
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-xs leading-5 text-pretty text-muted">
        {state.design === undefined
          ? INVITATION_COPY.designStepHint
          : INVITATION_COPY.chosenNote(state.design.title)}
      </p>
      <ul aria-label={INVITATION_COPY.templateLabel} className="flex flex-col gap-2.5">
        {designs.map((design) => (
          <li key={design.componentKey}>
            <DesignCard
              design={design}
              href={designHref(state, design)}
              previewHref={
                design.styles[0] === undefined
                  ? undefined
                  : previewPath(state, design.styles[0].versionId)
              }
              selected={design.componentKey === state.design?.componentKey}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The theme step: every theme of the chosen design, each with its own «Ver completa» (S2, S6). */
export function ThemePanel({
  design,
  state,
  style,
}: {
  design: DesignChoice | undefined;
  state: ChooserState;
  style: StyleChoice | undefined;
}): ReactElement | null {
  if (design === undefined || style === undefined) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-xs leading-5 text-pretty text-muted">
        {design.styles.length === 1
          ? INVITATION_COPY.singleStyleNote
          : INVITATION_COPY.chosenNote(style.label)}
      </p>
      <ul aria-label={INVITATION_COPY.themeLabel} className="grid grid-cols-2 gap-2 lg:gap-3">
        {design.styles.map((option) => (
          <li key={option.versionId}>
            <ThemeTile
              componentKey={design.componentKey}
              href={themeHref(state, option)}
              previewHref={previewPath(state, option.versionId)}
              selected={option.versionId === style.versionId}
              style={option}
            />
          </li>
        ))}
      </ul>
      <p className="text-[0.6875rem] leading-5 text-pretty text-muted">
        {INVITATION_COPY.themeNote}
      </p>
    </div>
  );
}

/** The plan step: the plans stacked, each with its price, its days, and the features it includes (S6, S7). */
export function PlanPanel({
  packages,
  state,
}: {
  packages: readonly ChoiceCard[];
  state: ChooserState;
}): ReactElement {
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-xs leading-5 text-pretty text-muted">{INVITATION_COPY.packageNote}</p>
      <ul aria-label={INVITATION_COPY.packageLabel} className="flex flex-col gap-3">
        {packages.map((card) => (
          <li key={card.value}>
            <OptionCard
              days={planDays(card)}
              description={card.description}
              featured={card.featured}
              features={card.features}
              href={planHref(state, card)}
              meta={card.meta}
              selected={card.value === state.package?.value}
              title={card.name}
              value={card.value}
            />
          </li>
        ))}
      </ul>
      <p className="text-[0.6875rem] leading-5 text-pretty text-muted">
        {INVITATION_COPY.changePlanNote}
      </p>
    </div>
  );
}
