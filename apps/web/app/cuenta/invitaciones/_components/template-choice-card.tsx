import type { ReactElement } from "react";

import { INVITATION_COPY, SAVE_CHOICE_COPY } from "../../../../lib/customer/copy.ts";
import type {
  DesignChoice,
  OccasionChoice,
  StyleChoice,
} from "../../../../lib/customer/template-steps.ts";
import type { InvitationFeatures } from "../../../../lib/invitation-features/invitation-features.ts";
import { findRenderer } from "../../../../lib/renderers/registry.ts";
import type { SampleInvitation } from "../../../../lib/renderers/samples.ts";

/*
 * The visual parts of the «Paso a paso» chooser (T10b; S9, S10; T4; S2, S6, S7), following `design/chooser-flow/`.
 * A design and a theme are two controls each: the option itself is a link to the step with that value selected, and a
 * bordered button with an eye icon opens the full example invitation — a button, not a text link, and at least 44 px
 * high, because the owner could not find the old «Ver completa» link (S2). The center column of the desktop workspace
 * and the full example page both render the real, allow-listed renderer at phone width, never a screenshot.
 *
 * Every choice is a server URL, so nothing here needs a line of client script: no `use client`, no effect, and no
 * inline handler. The renderer draws its own viewport-sized background layer with `position: fixed`; the scaled
 * wrapper makes it the containing block of that layer, and `contain: paint` clips it to the frame, so a miniature
 * never paints behind the page.
 */

/** The layouts draw a phone-width page of 390 px, and the miniature shows the top of it, scaled down. */
const RENDER_WIDTH = 390;

const CARD = "transition-colors duration-150 ease-out-soft";
const CHOSEN_BADGE =
  "absolute right-2.5 top-2.5 shrink-0 rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium uppercase tracking-[0.1em] text-primary ring-1 ring-primary/40";

/** The eye of the «Ver completa» actions (S2): the icon that made the control look like an action, not a caption. */
function EyeIcon(): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="size-3.5 shrink-0"
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeWidth="1.6"
      viewBox="0 0 20 20"
    >
      <path d="M1.8 10s3-5.4 8.2-5.4S18.2 10 18.2 10s-3 5.4-8.2 5.4S1.8 10 1.8 10Z" />
      <circle cx="10" cy="10" r="2.6" />
    </svg>
  );
}

/**
 * The bordered button that opens the full example invitation of one design or one theme (S2): at least 44 px high, with
 * an icon and a label, on every option. It is a link to a server page, so it needs no client script.
 */
export function PreviewAction({
  href,
  label,
  compact = false,
}: {
  href: string;
  label: string;
  /** The tighter type of a theme tile, where the column is narrow but the button stays 44 px high. */
  compact?: boolean;
}): ReactElement {
  return (
    <a
      className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-field border-[1.5px] border-field-border bg-surface px-1.5 text-center font-semibold leading-tight whitespace-nowrap text-primary transition-colors duration-150 ease-out-soft hover:border-primary hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        compact ? "text-[0.8125rem]" : "text-xs"
      }`}
      href={href}
    >
      <EyeIcon />
      {label}
    </a>
  );
}

interface FrameProperties {
  /** The frame's own size and its clip; the inner page keeps the renderer's 390 px width. */
  frameClass: string;
  frameStyle?: { width: number; height: number };
  scaleClass: string;
  scaleStyle?: { transform: string };
  componentKey: string;
  sample: SampleInvitation;
  /**
   * Whether the miniature follows the width of its frame (T6; D4). The scaled page is drawn from a fixed 390 px width,
   * so a frame of another width needs the ratio between the two: a container query answers it, and the class next to it
   * is the fallback for a browser that cannot divide by a length (the oldest of the supported ones), where the
   * miniature would otherwise keep the 390 px it was drawn at.
   */
  fluid?: boolean;
}

/** The real page of one invitation, scaled to the width of its frame. */
function ScaledInvitation({
  frameClass,
  frameStyle,
  scaleClass,
  scaleStyle,
  componentKey,
  sample,
  fluid = false,
}: FrameProperties): ReactElement | null {
  const Renderer = findRenderer(componentKey);

  if (Renderer === undefined) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none relative overflow-hidden bg-surface ${frameClass}`}
      data-miniature=""
      style={{
        contain: "paint",
        ...(fluid ? { containerType: "inline-size" as const } : {}),
        ...frameStyle,
      }}
    >
      <div
        className={`origin-top-left ${scaleClass}`}
        style={{
          width: RENDER_WIDTH,
          ...(fluid ? { transform: `scale(calc(100cqw / ${RENDER_WIDTH}px))` } : {}),
          ...scaleStyle,
        }}
      >
        <Renderer configuration={sample.configuration} content={sample.content} />
      </div>
    </div>
  );
}

/** The miniature of one design: its first theme, the shape the artboard draws it in. */
function DesignMiniature({
  componentKey,
  sample,
}: {
  componentKey: string;
  sample: SampleInvitation;
}): ReactElement | null {
  return (
    <ScaledInvitation
      componentKey={componentKey}
      frameClass="mx-auto aspect-3/4 w-full max-w-[200px] rounded-xl ring-1 ring-gold/45"
      sample={sample}
      scaleClass=""
      scaleStyle={{ transform: "scale(0.5128205128)" }}
    />
  );
}

/**
 * One design of the chooser (S2, S6): choosing it is the card's own link, and «Ver invitación completa» is a bordered
 * button inside the same card, so both controls are visible at once and neither nests inside the other.
 */
export function DesignCard({
  design,
  href,
  previewHref,
  selected,
}: {
  design: DesignChoice;
  href: string;
  /** The full example invitation of this design's first theme (S2); absent when the design has no theme to show. */
  previewHref: string | undefined;
  selected: boolean;
}): ReactElement {
  const style = design.styles[0];

  return (
    <div
      className={`flex h-full flex-col gap-2 rounded-panel p-3 ring-[1.5px] ${
        selected ? "bg-rose-50 ring-2 ring-primary" : "bg-surface ring-field-border"
      } ${CARD}`}
    >
      <a
        aria-current={selected ? "true" : undefined}
        className="group relative flex flex-col gap-1.5 rounded-xl text-center hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary"
        href={href}
      >
        <span className="flex items-baseline justify-center gap-1.5 text-sm font-semibold text-ink">
          {design.title}
        </span>
        {selected ? <span className={CHOSEN_BADGE}>{INVITATION_COPY.chosen}</span> : null}
        <span className="text-[0.6875rem] font-medium text-primary">
          {INVITATION_COPY.styleCount(design.styles.length)}
        </span>
        <span className="mb-1 text-[0.6875rem] leading-4 text-pretty text-muted">
          {design.description ?? ""}
        </span>
        {style?.sample === undefined ? null : (
          <DesignMiniature componentKey={design.componentKey} sample={style.sample} />
        )}
      </a>
      {previewHref === undefined ? null : (
        <PreviewAction href={previewHref} label={INVITATION_COPY.previewFull} />
      )}
    </div>
  );
}

/** One occasion of the chooser as a pill: its name and how many designs it publishes (S6, S7). */
export function OccasionPill({
  occasion,
  href,
  selected,
}: {
  occasion: OccasionChoice;
  href: string;
  selected: boolean;
}): ReactElement {
  return (
    <a
      aria-current={selected ? "true" : undefined}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-sm font-medium transition-colors duration-150 ease-out-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        selected
          ? "border-primary bg-rose-50 font-semibold text-primary ring-1 ring-primary"
          : "border-field-border bg-surface text-ink hover:border-primary hover:text-primary"
      }`}
      href={href}
    >
      {selected ? <span aria-hidden="true">✓</span> : null}
      {occasion.name}
      <span className="text-[0.6875rem] font-normal text-muted">
        {INVITATION_COPY.designCount(occasion.designs.length)}
      </span>
    </a>
  );
}

/**
 * One theme of the chosen design (S2, S6): the miniature selects the theme, and «Ver completa» opens its own full
 * example invitation with a bordered 44 px button under every tile.
 */
export function ThemeTile({
  componentKey,
  href,
  previewHref,
  selected,
  style,
}: {
  componentKey: string;
  href: string;
  /** The full example invitation of this theme (S2). */
  previewHref: string;
  selected: boolean;
  style: StyleChoice;
}): ReactElement {
  return (
    <div className="flex h-full flex-col gap-1.5">
      <a
        aria-current={selected ? "true" : undefined}
        className={`group flex flex-1 flex-col items-center gap-1.5 rounded-xl p-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          selected ? "bg-rose-50" : "hover:bg-rose-50"
        } ${CARD}`}
        href={href}
      >
        <span
          className={`relative mx-auto block w-full max-w-[13rem] rounded-[0.625rem] ${
            selected ? "ring-2 ring-primary ring-offset-2 ring-offset-surface" : ""
          }`}
        >
          {style.sample === undefined ? (
            <span className="block aspect-4/5 w-full rounded-[0.625rem] bg-rose-50 ring-1 ring-field-border" />
          ) : (
            <ScaledInvitation
              componentKey={componentKey}
              fluid
              frameClass="aspect-4/5 w-full rounded-[0.625rem] ring-1 ring-field-border"
              sample={style.sample}
              scaleClass="[transform:scale(0.34)]"
            />
          )}
          {selected ? (
            <span className="absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-primary text-[0.625rem] font-bold leading-none text-on-primary">
              ✓
            </span>
          ) : null}
        </span>
        <span
          className={`text-center text-xs leading-tight ${
            selected ? "font-semibold text-primary" : "text-muted"
          }`}
        >
          {style.label}
        </span>
      </a>
      {/* The tile keeps its own height, so a label of two lines never pushes the button off the row (T6; D4). */}
      <div className="mt-auto">
        <PreviewAction compact href={previewHref} label={INVITATION_COPY.viewFull} />
      </div>
    </div>
  );
}

/**
 * The example invitation of the center column (S6) and of the full example page: the real renderer at up to the
 * renderer's own 30rem, with the sample's features and their plan marks. `fill` makes the frame take the height its
 * column has and scroll inside it, which is how the desktop workspace keeps the invitation as tall as the screen; without
 * it the frame keeps a bounded height of its own. `contain: paint` makes the frame the containing block of the renderer's
 * own fixed background layer, so it never paints behind the page.
 */
export function ExampleFrame({
  componentKey,
  features,
  fill = false,
  sample,
}: {
  componentKey: string;
  /** The sample's features and its plan marks; absent only when this deployment has no fixed sample. */
  features: InvitationFeatures | undefined;
  /** Whether the frame takes the height of its column instead of a bounded height of its own (T6; D1, D2). */
  fill?: boolean;
  sample: SampleInvitation | undefined;
}): ReactElement {
  const Renderer = findRenderer(componentKey);

  if (Renderer === undefined || sample === undefined) {
    return (
      <p className="rounded-xl bg-rose-50 px-3 py-8 text-center text-sm leading-6 text-pretty text-muted">
        {INVITATION_COPY.sampleMissing}
      </p>
    );
  }

  return (
    <div
      className={`relative mx-auto w-full max-w-[30rem] overflow-hidden rounded-[2rem] bg-surface shadow-paper ring-[1.5px] ring-gold/45 ${
        fill ? "flex min-h-0 flex-1 flex-col" : ""
      }`}
      data-example-frame=""
      style={{ contain: "paint" }}
    >
      <div
        className={`overflow-y-auto overscroll-contain ${
          fill ? "min-h-0 flex-1" : "h-[clamp(22rem,58vh,34rem)]"
        }`}
        data-example-scroll=""
      >
        <Renderer
          configuration={sample.configuration}
          content={sample.content}
          {...(features === undefined ? {} : { features })}
        />
      </div>
    </div>
  );
}

/**
 * The chosen design in the public chooser's save dialog (odd/tasks/start-without-account.md; S4): the same page of the
 * real renderer as the stage, at 240 px, with the tag that says it shows example data.
 */
export function ChoiceSample({
  componentKey,
  sample,
}: {
  componentKey: string;
  sample: SampleInvitation | undefined;
}): ReactElement | null {
  if (sample === undefined) {
    return null;
  }

  return (
    <div className="relative rounded-panel bg-rose-50 p-2">
      <ScaledInvitation
        componentKey={componentKey}
        frameClass="mx-auto h-[320px] w-[240px] rounded-xl ring-1 ring-gold/45"
        sample={sample}
        scaleClass="scale-[0.6154]"
      />
      <span className="absolute top-4 left-4 rounded-full bg-surface px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-muted ring-1 ring-rose-100">
        {SAVE_CHOICE_COPY.sampleTag}
      </span>
    </div>
  );
}
