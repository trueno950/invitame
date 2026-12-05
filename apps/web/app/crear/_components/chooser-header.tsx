import type { ReactElement } from "react";

import { stepHeading } from "../../../lib/customer/chooser-view.ts";
import { INVITATION_COPY } from "../../../lib/customer/copy.ts";
import type { ChooserStep } from "../../../lib/customer/template-steps.ts";
import { BackLink } from "../../_components/back-link.tsx";
import { Ornament } from "../../_components/ornament.tsx";

/*
 * The page header of the chooser (T6; D1, M1), compact by design: the owner reviewed the workspace and the hero above it
 * took almost 300 px on a laptop, so the example invitation it is there to sell started below the fold. On a wide screen
 * the badge, the title, and one short line sit side by side and the workspace below fills the rest of the viewport; on a
 * phone the full hero still introduces the flow once, on the first step, and the later steps show only their own
 * heading, so the one decision of the screen is not pushed out of view (artboard 03).
 *
 * The same words as the shared workspace shell, in less height: the shared header is not touched, because every other
 * customer page reads it at its own size.
 */

/** The gold-ringed badge of the page's name, at the same size the shared shell draws it. */
function EyebrowBadge(): ReactElement {
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-surface/75 py-1 pl-2.5 pr-3.5 text-xs font-medium uppercase tracking-[0.18em] text-primary ring-1 ring-gold/55">
      <Ornament className="size-4" name="bud" />
      {INVITATION_COPY.createEyebrow}
    </p>
  );
}

/**
 * The header of `/crear` (T6; D1, M1): the way back to the account's list for a signed-in customer, the badge, the
 * title of the screen, and one line about it. A catalog that answered nothing keeps the full hero, since that page only
 * states a refusal and offers the way back.
 */
export function ChooserHeader({
  available,
  back,
  step,
}: {
  /** Whether the catalog answered: a page without it states its notice instead of the flow. */
  available: boolean;
  /** Whether the visitor has a session, which is what the shared «← Mis invitaciones» pill needs. */
  back: boolean;
  step: ChooserStep;
}): ReactElement {
  if (!available) {
    return (
      <header className="flex flex-col items-start gap-3">
        {back ? <BackLink /> : null}
        <EyebrowBadge />
        <h1 className="font-display text-[2rem] font-semibold leading-[1.1] text-balance text-ink sm:text-[2.5rem]">
          {INVITATION_COPY.unavailableHeading}
        </h1>
        <p className="max-w-2xl text-[0.9375rem] leading-relaxed text-pretty text-muted">
          {INVITATION_COPY.unavailableBody}
        </p>
      </header>
    );
  }

  // The first screen of the flow introduces it; every later screen states its own heading and nothing else (M1).
  const first = step === 1;

  return (
    <header className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {back ? <BackLink /> : null}
        <div className={first ? "" : "hidden lg:block"}>
          <EyebrowBadge />
        </div>
        <h1
          className={`font-display font-semibold leading-tight text-ink ${
            first
              ? "text-[1.75rem] sm:text-[2rem] lg:text-[1.625rem]"
              : "text-xl sm:text-2xl lg:text-[1.625rem]"
          }`}
        >
          {first ? INVITATION_COPY.createHeading : stepHeading(step)}
        </h1>
      </div>
      {/*
        The long intro belongs to the first screen of a phone, where it explains the flow once; on a wide screen the
        workspace explains itself, so the header keeps a single line and the invitation starts right below it (D1).
      */}
      <p
        className={`max-w-3xl text-sm leading-6 text-pretty text-muted lg:hidden ${first ? "" : "hidden"}`}
      >
        {INVITATION_COPY.createIntro}
      </p>
      <p className="hidden max-w-3xl text-sm leading-6 text-pretty text-muted lg:block">
        {INVITATION_COPY.createIntroShort}
      </p>
    </header>
  );
}
