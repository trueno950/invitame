import { createElement, type CSSProperties, type ReactElement } from "react";

import { ELEGANT_TEXT_FONT } from "../../../lib/renderers/elegant-themes.ts";
import type {
  CountdownSkin,
  FeatureLook,
  FeaturesPresentation,
  GiftQrLook,
  MonthCalendarLook,
} from "./stationery-skin.ts";

/*
 * The editorial skin of the shared features block (S2, S3, S5): the presentation of «Editorial de lujo», a bridal
 * magazine spread instead of an insert suite. Generous white space, hairsbreadth rules, small-caps chapter kickers,
 * headings in the line's text face, very large thin numerals, and one filled accent action per chapter with the rest
 * drawn as underlined text actions that carry an arrow.
 *
 * It is the second table of the same contract (`stationery-skin.ts`), so the block keeps one data, form, and behaviour
 * path: the fields, the links, the islands, and the markup a screen reader follows are the ones every layout renders.
 * It is a `.ts` file with `createElement` because `node --test` strips types but does not compile JSX, and every
 * colour comes from the `--inv-*` variables the layout's theme sets.
 */

/* The line's text face: every heading, place, time, and label a guest reads. The display face of a theme is never used
 * here, because the editorial rule is the one the stationery suite learned — a script face is never letterspaced, and
 * a heading is always legible. */
const TEXT_FAMILY = `var(${ELEGANT_TEXT_FONT.fontVariable}), ${ELEGANT_TEXT_FONT.fontFallback}`;

const TEXT: CSSProperties = { fontFamily: TEXT_FAMILY, fontWeight: 500 };
const TEXT_ITALIC: CSSProperties = { ...TEXT, fontStyle: "italic" };
const NUMERALS: CSSProperties = { ...TEXT, fontVariantNumeric: "lining-nums tabular-nums" };
/** The quieter ink of the artboard's leads and captions, mixed from the theme's own two roles. */
const MUTED: CSSProperties = {
  color: "color-mix(in srgb, var(--inv-ink) 78%, var(--inv-background))",
};

/** The hairline that rules the whole line: never a card border, always a drawn rule in the theme's fine gold. */
const RULE = "bg-[color-mix(in_srgb,var(--inv-decoration-one)_62%,transparent)]";
/** The hairline of a field or a tile: the ink itself, thinned until it reads as paper and not as a line of text. */
const HAIRLINE = "border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)]";

/* A chapter is paper, not a card: no surface, no shadow, and the space between chapters carries the composition. */
const CHAPTER = "relative flex flex-col gap-3";
const CHAPTER_SOFT = "relative flex flex-col gap-3";
/** The reply cards and the pass are the three places the artboard prints on its own sheet of paper. */
const PAPER = `border ${HAIRLINE} bg-(--inv-surface) px-4 pt-5 pb-4`;
const PAPER_INSERTS: readonly string[] = ["rsvp", "guest-rsvp", "pass"];

/** The kicker of a chapter: small caps in the accent, ruled to the edge of the page by a hairline. */
const KICKER =
  "flex items-center gap-3 text-[0.55rem] leading-none font-medium tracking-[0.3em] uppercase text-(color:--inv-accent) after:h-px after:min-w-6 after:flex-1 after:bg-[color-mix(in_srgb,var(--inv-decoration-one)_62%,transparent)] after:content-['']";

const TITLE = "text-[1.5rem] leading-[1.15] font-medium break-words text-(color:--inv-ink)";
const SECTION_TITLE =
  "mt-1 text-[1.5rem] leading-[1.15] font-medium break-words text-(color:--inv-ink)";
const NAME = "text-[1.35rem] leading-tight font-medium break-words text-(color:--inv-ink)";
const LOCKED_NAME = "text-[1.15rem] leading-tight font-medium break-words text-(color:--inv-ink)";
/** The label some inserts print above their heading: small caps, but quieter than the chapter kicker and unruled. */
const SUB_LABEL = "text-[0.5rem] leading-tight font-medium tracking-[0.24em] uppercase";

const HINT = "mt-1 text-[0.98rem] leading-relaxed";
const NOTE = "mt-4 text-[0.98rem] leading-relaxed";

/** The one filled accent action of a chapter. */
const FILLED =
  "inline-flex min-h-12 min-w-11 items-center justify-center gap-2 bg-(--inv-accent) px-5 text-[0.62rem] leading-tight font-medium tracking-[0.2em] uppercase text-(color:--inv-on-accent)";
/** Every other action of a chapter: a line of small caps, underlined, with its arrow. */
const UNDERLINED =
  "inline-flex min-h-11 min-w-11 items-center gap-1.5 text-[0.62rem] leading-tight font-medium tracking-[0.2em] uppercase text-(color:--inv-ink) underline decoration-1 underline-offset-4";

const FORM = "mt-4 flex flex-col gap-4";
const FIELD_LABEL =
  "block text-[0.58rem] leading-tight font-medium tracking-[0.2em] uppercase text-(color:--inv-accent)";
const FIELD =
  "mt-1.5 block min-h-11 w-full rounded-none border border-[color-mix(in_srgb,var(--inv-ink)_28%,transparent)] bg-(--inv-background) px-3 py-2.5 text-base text-(color:--inv-ink) focus:outline-2 focus:outline-offset-2 focus:outline-(--inv-accent)";
const RADIO_LABEL = "flex min-h-11 items-center gap-2 text-[0.95rem] text-(color:--inv-ink)";
const RADIO = "size-4 shrink-0 accent-(--inv-accent)";
const HONEYPOT = "absolute -left-[9999px] h-px w-px overflow-hidden";
/** The two answers of the reply card sit side by side on a phone, as the artboard prints them. */
const CHOICE_FIELDSET = "m-0 grid grid-cols-2 gap-2 border-0 p-0 [&>legend]:col-span-2";
/*
 * One answer of the reply card, on the stationery suite's mechanics: the real radio keeps its field, its name, its
 * value, and its focus, while the chip carries the selection itself — accent hairline, tinted paper, an inset accent
 * rule, and a check at full strength. Focusing the radio outlines the whole chip, so the two states never look alike.
 */
const CHOICE =
  "group relative grid min-h-[3.6rem] cursor-pointer grid-cols-[1.15rem_minmax(0,1fr)] items-center gap-2 border border-[color-mix(in_srgb,var(--inv-ink)_28%,transparent)] bg-(--inv-background) px-3 py-2.5 text-left transition-colors motion-reduce:transition-none has-checked:border-(--inv-accent) has-checked:bg-(--inv-soft) has-checked:shadow-[inset_0_0_0_1px_var(--inv-accent)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--inv-accent)";
const CHOICE_INPUT = "absolute inset-0 size-full cursor-pointer appearance-none opacity-0";
const CHOICE_GLYPH =
  "flex size-[1.15rem] items-center justify-center text-(color:--inv-accent) opacity-0 transition-opacity motion-reduce:transition-none group-has-checked:opacity-100";
const CHOICE_TEXT = "text-[0.95rem] leading-tight font-medium text-(color:--inv-ink)";

const REPLY_FRAME =
  "pointer-events-none absolute inset-[5px] border border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)]";

const TIMELINE = "mt-1 flex flex-col";
const TIMELINE_ROW = "grid grid-cols-[3.1rem_2.15rem_minmax(0,1fr)] items-start gap-3";
const TIMELINE_TIME = "pt-0.5 text-right text-[1.1rem] leading-none text-(color:--inv-accent)";
const TIMELINE_RAIL = "flex flex-col items-center self-stretch";
const TIMELINE_LINE = `mt-2 w-px flex-1 ${RULE}`;
const TIMELINE_BODY = "flex min-w-0 flex-col pb-5";
const TIMELINE_TITLE = "text-[1.1rem] leading-snug break-words text-(color:--inv-ink)";
const TIMELINE_PLACE = "mt-0.5 text-[0.92rem] leading-snug";
const TIMELINE_LINK =
  "mt-1 inline-flex min-h-11 min-w-11 items-center gap-1.5 text-[0.6rem] leading-tight font-medium tracking-[0.18em] uppercase text-(color:--inv-accent) underline decoration-1 underline-offset-4";
const STOP_DOT = `flex size-[2.15rem] shrink-0 items-center justify-center rounded-full border bg-(--inv-background) text-(color:--inv-accent) ${HAIRLINE}`;

// Two stores sit side by side; a single store takes the whole row instead of leaving half of it empty.
const STORE_LIST = "mt-1 grid grid-cols-2 gap-2 [&>li:only-child]:col-span-2";
const STORE_TILE = `flex flex-col items-center gap-1.5 border bg-(--inv-surface) px-2.5 pt-3.5 pb-3 text-center ${HAIRLINE}`;
const STORE_MONOGRAM =
  "flex size-8 items-center justify-center rounded-full border border-(--inv-decoration-one) text-[0.9rem] leading-none text-(color:--inv-accent)";
const STORE_NAME =
  "text-[0.55rem] leading-tight font-medium tracking-[0.16em] uppercase text-(color:--inv-ink)";
const STORE_REFERENCE = "text-[0.9rem] leading-snug break-words";
const TRANSFER = "mt-5 bg-(--inv-soft) px-4 py-3.5";
const TRANSFER_TITLE =
  "text-[0.58rem] leading-tight font-medium tracking-[0.2em] uppercase text-(color:--inv-accent)";
const TRANSFER_ROW = "flex items-baseline justify-between gap-3 py-1.5 text-[0.92rem]";
const TRANSFER_LABEL = "text-(color:--inv-ink)";
const TRANSFER_VALUE = "text-right font-medium break-words text-(color:--inv-ink)";
/** The CLABE reads as the artboard sets it: grouped for reading, tabular, and large enough to check at a glance. */
const TRANSFER_CLABE =
  "text-right text-[1.1rem] leading-tight font-medium break-all tracking-[0.06em] tabular-nums text-(color:--inv-ink)";

const HOTEL_LIST = `mt-1 flex flex-col border-t ${HAIRLINE}`;
const HOTEL_CARD = `grid grid-cols-[5.4rem_minmax(0,1fr)] gap-3.5 border-b py-4 ${HAIRLINE}`;
const HOTEL_FIGURE = "flex items-center justify-center bg-(--inv-soft) p-2";
const HOTEL_NAME = "text-[1.15rem] leading-tight break-words text-(color:--inv-ink)";
const HOTEL_BADGE =
  "text-[0.55rem] leading-tight font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)";
const HOTEL_LINE = "mt-1 text-[0.9rem] leading-snug break-words";
const HOTEL_GROUP =
  "mt-1.5 flex flex-wrap items-baseline gap-x-2 text-[0.55rem] leading-tight font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)";
const HOTEL_GROUP_VALUE = "break-all";
const HOTEL_ACTIONS = "mt-2 flex flex-wrap items-center gap-x-5 gap-y-1";
/** The transport closes the list that already ends with a hairline, so it draws no second one. */
const TRANSPORT = "mt-4";
const TRANSPORT_TITLE =
  "text-[0.55rem] leading-tight font-medium tracking-[0.2em] uppercase text-(color:--inv-accent)";

/* The screen: a hairline frame on the surface, with the soft plate of the player inside it. */
const MATTE = `mt-1 border bg-(--inv-surface) p-1.5 ${HAIRLINE}`;
// A link-only transmission has no screen to fill, so the inner plate centres its one action like a paused screen;
// an embedded player is wider than the minimum height, so it still fills the plate edge to edge.
const MATTE_INNER =
  "flex min-h-36 items-center justify-center bg-(--inv-soft) [&>div]:mt-0 [&>div]:w-full [&>div]:justify-center";

const GALLERY_GRID =
  "mt-1 grid grid-cols-6 gap-[3px] [&>a:nth-child(1)]:col-span-4 [&>a:nth-child(1)]:aspect-[4/3] [&>a:nth-child(2)]:col-span-2 [&>a:nth-child(2)]:aspect-[2/3] [&>a:nth-child(n+3)]:col-span-2 [&>a:nth-child(n+3)]:aspect-square";
const GALLERY_TILE = "block min-h-11 overflow-hidden bg-(--inv-soft)";
const GALLERY_IMAGE = "size-full object-cover";

const PASS_LABEL =
  "text-[0.55rem] leading-tight font-medium tracking-[0.18em] uppercase text-(color:--inv-accent)";
const PASS_VALUE = "mt-1 text-[0.95rem] leading-tight text-(color:--inv-ink)";
const PASS_TABLE_VALUE = "mt-1 text-[1.6rem] leading-none text-(color:--inv-ink)";
const PASS_TEAR = `mt-4 border-t border-dashed pt-3 ${HAIRLINE}`;
const PASS_IMAGE = `col-start-2 row-start-1 h-auto w-full border bg-(--inv-surface) p-1 ${HAIRLINE}`;
const PASS_GRID = "mt-4 grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-4";
const PASS_HINT = "mt-3 text-[0.85rem] leading-relaxed text-(color:--inv-ink)";

const GUESTBOOK_LIST = "mt-1 flex flex-col gap-2";
const GUESTBOOK_NOTE = `border bg-(--inv-surface) px-4 pt-3.5 pb-3 ${HAIRLINE}`;
const GUESTBOOK_MESSAGE =
  "text-[1.02rem] leading-relaxed whitespace-pre-line break-words text-(color:--inv-ink)";
const GUESTBOOK_SIGNATURE =
  "mt-2 text-[0.55rem] leading-tight font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)";

const ALBUM_GRID = "mt-1 grid grid-cols-3 gap-[3px]";
const ALBUM_TILE = `overflow-hidden border bg-(--inv-surface) p-0.5 ${HAIRLINE}`;
const ALBUM_IMAGE = "aspect-square w-full rounded-none object-cover";

const PLACE_LIST =
  "mt-2 flex flex-col [&>li]:border-b [&>li]:pb-3.5 [&>li]:border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)] [&>li:last-child]:border-b-0 [&>li:last-child]:pb-0";
const PLACE_LABEL =
  "text-[0.55rem] leading-tight font-medium tracking-[0.22em] uppercase text-(color:--inv-accent)";
const PLACE_NAME = "mt-1 text-[1.15rem] leading-tight break-words text-(color:--inv-ink)";
const PLACE_ADDRESS = "mt-0.5 text-[0.9rem] leading-snug";

const PREVIEW_SECTION = "flex flex-col gap-2";
const PREVIEW_BADGE = `inline-flex items-center gap-1.5 self-end border px-2.5 py-1 text-[0.55rem] leading-tight font-medium tracking-[0.17em] uppercase text-(color:--inv-accent) ${HAIRLINE}`;
const PREVIEW_LOCKED = `border border-dashed bg-(--inv-surface) px-4 pt-4 pb-3.5 ${HAIRLINE}`;
const PREVIEW_LOCKED_HEAD = "flex items-start justify-between gap-3";
const PREVIEW_LOCKED_BADGE =
  "inline-flex shrink-0 items-center gap-1.5 border border-dashed border-(color:--inv-accent) px-2.5 py-1 text-[0.55rem] leading-tight font-medium tracking-[0.17em] uppercase text-(color:--inv-accent)";
const PREVIEW_NOTE =
  "text-[0.55rem] leading-tight font-medium tracking-[0.28em] uppercase text-(color:--inv-accent)";

/** The arrow of an outbound text action: our own line drawing, never a character a screen reader has to announce. */
function actionArrow(): ReactElement {
  return createElement(
    "svg",
    {
      key: "arrow",
      viewBox: "0 0 10 10",
      "aria-hidden": "true",
      focusable: "false",
      "data-action-arrow": "",
      className: "size-2.5 shrink-0",
    },
    createElement("path", {
      d: "M1.8 8.2 8.2 1.8M3.4 1.8h4.8v4.8",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
    }),
  );
}

/** The filled action of a chapter, or the underlined text action every other one is. */
function editorialAction(primary: boolean, extra?: string): FeatureLook {
  const base = primary ? FILLED : UNDERLINED;

  return {
    className: extra === undefined ? base : `${base} ${extra}`,
    attrs: { "data-action": primary ? "primary" : "secondary" },
    style: {},
    arrow: primary ? null : actionArrow(),
  };
}

/** The four line icons of the programme: the rings, a glass, a camera, and a note, one per stop in the owner's order. */
const STOP_GLYPHS: readonly string[] = [
  "M4.6 9.4a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0M8.4 9.4a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0",
  "M6.4 3.2h5.2l-.5 5a2.1 2.1 0 01-4.2 0zM9 10.4V14.8M6.8 14.8h4.4",
  "M3.4 6.8h2l1-1.6h5.2l1 1.6h2v7H3.4zM9 8.5a1.9 1.9 0 100 3.8 1.9 1.9 0 000-3.8",
  "M7 12.6V5l5.6-1.2v7M7 12.6a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0M12.6 11a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0",
];

/** The illustration of a hotel card: a line drawing of the hotel, in the theme's two decoration roles. */
function hotelFigure(): ReactElement {
  return createElement(
    "svg",
    { viewBox: "0 0 68 76", className: "h-20 w-full", "aria-hidden": "true", focusable: "false" },
    createElement("rect", {
      x: 14,
      y: 18,
      width: 40,
      height: 42,
      fill: "none",
      stroke: "var(--inv-decoration-one)",
      strokeWidth: 1,
    }),
    createElement("rect", {
      x: 22,
      y: 10,
      width: 24,
      height: 8,
      fill: "none",
      stroke: "var(--inv-decoration-one)",
      strokeWidth: 1,
    }),
    createElement("path", {
      d: "M6 60h56M10 66h48",
      fill: "none",
      stroke: "var(--inv-decoration-two)",
      strokeWidth: 1,
      strokeLinecap: "round",
    }),
    ...[24, 33, 42].flatMap((y: number) =>
      [22, 34, 46].map((x: number) =>
        createElement("path", {
          key: `${x}-${y}`,
          d: `M${x} ${y}h6`,
          fill: "none",
          stroke: "var(--inv-decoration-two)",
          strokeWidth: 1,
          strokeLinecap: "round",
        }),
      ),
    ),
    createElement("path", {
      d: "M30 60v-8h8v8",
      fill: "none",
      stroke: "var(--inv-accent)",
      strokeWidth: 1,
    }),
  );
}

/**
 * The month calendar of the editorial line (refine S3): a hairline over the month and its year, the weekdays in small
 * caps on a ruled row, and the days in the line's numerals, with the great day drawn inside an accent heart.
 */
export const EDITORIAL_MONTH: MonthCalendarLook = {
  rootClassName: "mt-4 border-t border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)] pt-4",
  rootStyle: TEXT,
  headClassName: "flex items-baseline justify-between gap-3",
  monthClassName: "text-[1.05rem] leading-none text-(color:--inv-ink)",
  yearClassName:
    "text-[0.55rem] leading-none font-medium tracking-[0.24em] uppercase text-(color:--inv-ink)",
  gridClassName: "mt-2.5 grid grid-cols-7",
  weekdayClassName:
    "border-b border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)] pb-1.5 text-center text-[0.5rem] leading-none font-medium tracking-[0.1em] uppercase text-(color:--inv-accent)",
  dayClassName:
    "relative grid min-h-8 place-items-center text-[0.85rem] leading-none text-[color-mix(in_srgb,var(--inv-ink)_78%,var(--inv-background))] tabular-nums",
  eventDayClassName: "font-medium text-(color:--inv-ink)",
  numberClassName: "relative z-10",
  heartClassName:
    "pointer-events-none absolute top-[8%] left-[14%] h-[84%] w-[72%] text-(color:--inv-accent)",
};

/** The QR of a store (refine S6): the code on its own plate, ruled off the row above it, with its one line of words. */
export const EDITORIAL_QR: GiftQrLook = {
  rootClassName:
    "mt-2 flex w-full items-center gap-2.5 border-t border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)] pt-2.5 text-left",
  frameClassName:
    "shrink-0 border border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)] bg-(--inv-surface) p-1.5",
  imageClassName: "size-[4.5rem]",
  noteClassName:
    "text-[0.55rem] leading-snug tracking-[0.08em] uppercase text-[color-mix(in_srgb,var(--inv-ink)_78%,var(--inv-background))]",
  noteStyle: TEXT,
};

/** The editorial skin of the shared features block (S2, S3, S5). */
export const EDITORIAL: FeaturesPresentation = {
  kind: "editorial",
  block: {
    className: "flex flex-col gap-9",
    attrs: { "data-skin": "editorial" },
    titleClassName: "text-center text-[1.3rem] leading-tight font-medium text-(color:--inv-ink)",
    titleStyle: TEXT,
    decoration: createElement("span", {
      key: "rule",
      "aria-hidden": "true",
      className: `mx-auto mt-2 h-px w-14 ${RULE}`,
    }),
  },
  card: (options, ...children) => {
    const paper = PAPER_INSERTS.includes(options.feature) ? ` ${PAPER}` : "";
    const base = options.soft === true ? CHAPTER_SOFT : CHAPTER;
    const className = `${base}${paper}${options.extra === undefined ? "" : ` ${options.extra}`}`;

    return createElement(
      "div",
      {
        key: options.key,
        "data-feature": options.feature,
        ...options.attrs,
        "data-skin": "editorial",
        "data-insert": options.feature,
        className,
      },
      options.tab === ""
        ? null
        : createElement(
            "p",
            { key: "kicker", "data-tab": "", "aria-hidden": "true", className: KICKER },
            options.tab,
          ),
      ...children,
    );
  },
  heading: {
    title: (text) => createElement("h3", { className: TITLE, style: TEXT }, text),
    sectionTitle: (text) => createElement("h3", { className: SECTION_TITLE, style: TEXT }, text),
    spacedTitle: (text) => createElement("h3", { className: SECTION_TITLE, style: TEXT }, text),
    // A guest's name is a name, not a label: the line's text face, never a letterspaced script face.
    name: (text) => createElement("h3", { className: NAME, style: TEXT }, text),
    lockedName: (text) => createElement("h3", { className: LOCKED_NAME, style: TEXT }, text),
    kicker: (text) =>
      createElement("p", { className: SUB_LABEL, style: { ...TEXT, ...MUTED } }, text),
  },
  text: {
    hintClassName: HINT,
    hintStyle: { ...TEXT, ...MUTED },
    noteClassName: NOTE,
    noteStyle: { ...TEXT_ITALIC, ...MUTED },
    actionsClassName: "mt-2 flex flex-wrap items-center gap-x-5 gap-y-1",
  },
  action: editorialAction,
  form: {
    className: FORM,
    labelClassName: FIELD_LABEL,
    labelStyle: TEXT,
    fieldClassName: FIELD,
    fieldStyle: TEXT,
    textAreaClassName: `${FIELD} min-h-24 resize-y`,
    dietaryAreaClassName: `${FIELD} min-h-16 resize-y`,
    radioLabelClassName: RADIO_LABEL,
    radioClassName: RADIO,
    honeypotClassName: HONEYPOT,
    choiceFieldsetClassName: CHOICE_FIELDSET,
    companionFieldsetClassName: `mt-1 flex flex-col gap-2 border-t pt-3 ${HAIRLINE}`,
    companionRowClassName: "grid gap-1.5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-3",
    companionChildClassName:
      "flex min-h-11 items-center gap-2 text-[0.9rem] whitespace-nowrap text-(color:--inv-ink)",
    frame: () =>
      createElement("span", {
        key: "reply",
        "data-reply": "",
        "aria-hidden": "true",
        className: REPLY_FRAME,
      }),
    choice: (options) =>
      createElement(
        "label",
        { className: CHOICE, htmlFor: options.id, "data-choice": options.value },
        createElement("input", {
          id: options.id,
          name: "attending",
          type: "radio",
          value: options.value,
          ...(options.required ? { required: true } : {}),
          ...(options.checked ? { defaultChecked: true } : {}),
          className: CHOICE_INPUT,
        }),
        createElement(
          "span",
          { "aria-hidden": "true", "data-choice-glyph": "", className: CHOICE_GLYPH },
          createElement(
            "svg",
            { viewBox: "0 0 16 16", className: "size-3.5", focusable: "false" },
            createElement("path", {
              d: options.value === "si" ? "M3 8.5l3.2 3.2L13 4.8" : "M4 4l8 8M12 4l-8 8",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: "1.6",
              strokeLinecap: "round",
              strokeLinejoin: "round",
            }),
          ),
        ),
        createElement("span", { className: CHOICE_TEXT, style: TEXT }, options.label),
      ),
  },
  itinerary: {
    listClassName: TIMELINE,
    rowClassName: TIMELINE_ROW,
    timeClassName: TIMELINE_TIME,
    timeStyle: NUMERALS,
    railClassName: TIMELINE_RAIL,
    lineClassName: TIMELINE_LINE,
    bodyClassName: TIMELINE_BODY,
    titleClassName: TIMELINE_TITLE,
    titleStyle: TEXT,
    placeClassName: TIMELINE_PLACE,
    placeStyle: { ...TEXT, ...MUTED },
    linkClassName: TIMELINE_LINK,
    linkArrow: actionArrow(),
    fold: () =>
      createElement("span", {
        key: "fold",
        "data-fold": "",
        "aria-hidden": "true",
        className: `mt-2 block h-px w-full ${RULE}`,
      }),
    dot: (options) =>
      createElement(
        "span",
        options.index === 0
          ? {
              "aria-label": options.firstLabel,
              role: "img",
              "data-stop-icon": "",
              className: STOP_DOT,
            }
          : { "aria-hidden": "true", "data-stop-icon": "", className: STOP_DOT },
        createElement(
          "svg",
          { viewBox: "0 0 18 18", className: "size-4", focusable: "false" },
          createElement("path", {
            d: STOP_GLYPHS[options.index % STOP_GLYPHS.length],
            fill: "none",
            stroke: "currentColor",
            strokeWidth: "1",
            strokeLinecap: "round",
            strokeLinejoin: "round",
          }),
        ),
      ),
  },
  gift: {
    listClassName: STORE_LIST,
    rowClassName: STORE_TILE,
    rowStyle: () => ({}),
    nameClassName: STORE_NAME,
    nameStyle: TEXT,
    monogram: (name) => {
      const initial = [...name.trim()][0];

      if (initial === undefined) {
        return null;
      }

      return createElement(
        "span",
        {
          "data-store-monogram": "",
          "aria-hidden": "true",
          className: STORE_MONOGRAM,
          style: TEXT,
        },
        initial.toUpperCase(),
      );
    },
    referenceClassName: STORE_REFERENCE,
    referenceStyle: { ...TEXT, ...MUTED },
    // The store's link already carries its own arrow, so the skin adds no second one.
    storeLink: {
      ...editorialAction(false, "justify-center text-center"),
      arrow: null,
    },
    transferClassName: TRANSFER,
    transferTitleClassName: TRANSFER_TITLE,
    rowStyleClass: TRANSFER_ROW,
    labelClassName: TRANSFER_LABEL,
    valueClassName: TRANSFER_VALUE,
    clabeClassName: TRANSFER_CLABE,
    stampedCopy: false,
    outlinedCopy: true,
    scenesCopy: false,
    qr: EDITORIAL_QR,
  },
  month: EDITORIAL_MONTH,
  lodging: {
    listClassName: HOTEL_LIST,
    listAttrs: () => ({}),
    cardClassName: HOTEL_CARD,
    cardStyle: () => ({}),
    figure: () =>
      createElement(
        "div",
        {
          key: "figure",
          "data-hotel-figure": "",
          "aria-hidden": "true",
          className: HOTEL_FIGURE,
        },
        hotelFigure(),
      ),
    bodyClassName: "min-w-0",
    nameClassName: HOTEL_NAME,
    nameStyle: TEXT,
    badgeClassName: HOTEL_BADGE,
    lineClassName: HOTEL_LINE,
    lineStyle: { ...TEXT, ...MUTED },
    groupClassName: HOTEL_GROUP,
    groupValueClassName: HOTEL_GROUP_VALUE,
    actionsClassName: HOTEL_ACTIONS,
    // The first hotel's booking is the chapter's one filled action; every other action is a text action.
    bookAction: (primary) => editorialAction(primary),
    directionsAction: editorialAction(false),
    transportClassName: TRANSPORT,
    transportTitleClassName: TRANSPORT_TITLE,
    stamp: () => null,
  },
  livestream: {
    matteClassName: MATTE,
    matteInnerClassName: MATTE_INNER,
  },
  music: {
    sleeveClassName: null,
    sleeveInnerClassName: "",
    coverClassName: "size-full object-cover",
    titleClassName: "text-[1.05rem] leading-snug break-words text-(color:--inv-ink)",
    titleStyle: TEXT,
    disc: () => null,
    // The playlist is a slim strip: the figure, the name, and the action on one plate between two hairlines.
    strip: (parts) =>
      createElement(
        "div",
        {
          key: "strip",
          "data-music-strip": "",
          className: `mt-1 grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-3.5 gap-y-3 border-y py-3.5 ${HAIRLINE}`,
        },
        createElement(
          "div",
          {
            key: "figure",
            "aria-hidden": "true",
            className: `flex size-12 items-center justify-center overflow-hidden border text-(color:--inv-accent) ${HAIRLINE}`,
          },
          parts.cover ??
            createElement(
              "svg",
              { viewBox: "0 0 24 24", className: "size-6", focusable: "false" },
              createElement("circle", {
                cx: 8,
                cy: 16,
                r: 3.2,
                fill: "none",
                stroke: "currentColor",
                strokeWidth: 1,
              }),
              createElement("circle", {
                cx: 17,
                cy: 14,
                r: 3.2,
                fill: "none",
                stroke: "currentColor",
                strokeWidth: 1,
              }),
              createElement("path", {
                d: "M11.2 16V6.4l9-1.8V14",
                fill: "none",
                stroke: "currentColor",
                strokeWidth: 1,
                strokeLinecap: "round",
              }),
            ),
        ),
        parts.title === undefined
          ? null
          : createElement(
              "p",
              {
                key: "name",
                className: "text-[1.05rem] leading-snug break-words text-(color:--inv-ink)",
                style: TEXT,
              },
              parts.title,
            ),
        createElement(
          "div",
          { key: "action", className: "col-span-2 flex flex-wrap items-center" },
          parts.action,
        ),
      ),
    action: editorialAction(false),
  },
  whatsapp: {
    action: editorialAction(false),
  },
  gallery: {
    gridClassName: GALLERY_GRID,
    gridAttrs: () => ({}),
    tileClassName: GALLERY_TILE,
    tileStyle: () => ({}),
    imageClassName: GALLERY_IMAGE,
    tape: () => null,
  },
  pass: {
    labelClassName: PASS_LABEL,
    valueClassName: PASS_VALUE,
    tableValueClassName: PASS_TABLE_VALUE,
    valueStyle: NUMERALS,
    tearClassName: PASS_TEAR,
    imageClassName: PASS_IMAGE,
    gridClassName: PASS_GRID,
    hintClassName: PASS_HINT,
    hintStyle: TEXT,
    cardExtra: undefined,
    perforation: () => [],
  },
  guestbook: {
    listClassName: GUESTBOOK_LIST,
    noteClassName: GUESTBOOK_NOTE,
    // Every sheet sits straight (refine L2, S1): the line is ruled, not scattered.
    noteStyle: () => ({}),
    messageClassName: GUESTBOOK_MESSAGE,
    messageStyle: TEXT_ITALIC,
    signatureClassName: GUESTBOOK_SIGNATURE,
    signatureStyle: TEXT,
  },
  album: {
    gridClassName: ALBUM_GRID,
    tileClassName: ALBUM_TILE,
    imageClassName: ALBUM_IMAGE,
  },
  map: {
    listClassName: PLACE_LIST,
    labelClassName: PLACE_LABEL,
    nameClassName: PLACE_NAME,
    nameStyle: TEXT,
    addressClassName: PLACE_ADDRESS,
    addressStyle: { ...TEXT, ...MUTED },
  },
  preview: {
    sectionClassName: PREVIEW_SECTION,
    badgeClassName: PREVIEW_BADGE,
    badgeStyle: TEXT,
    lockedCard: (options, ...children) =>
      createElement(
        "div",
        {
          key: options.key,
          "data-feature": options.feature,
          ...options.attrs,
          "data-skin": "editorial",
          "data-insert": options.feature,
          className: PREVIEW_LOCKED,
        },
        ...children,
      ),
    headClassName: PREVIEW_LOCKED_HEAD,
    badgeLockedClassName: PREVIEW_LOCKED_BADGE,
    unlock: editorialAction(true, "mt-3"),
    noteClassName: PREVIEW_NOTE,
  },
};

/** The countdown of the editorial line (S2): very large thin numerals between two rules, with small caps labels. */
export const EDITORIAL_COUNTDOWN: CountdownSkin = {
  root: "mt-1 flex flex-col border-y border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)]",
  note: "px-1 py-3 text-center text-[0.95rem] leading-snug text-(color:--inv-ink)",
  groups: "flex",
  cell: "flex min-w-0 flex-1 flex-col items-center border-l border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)] px-1 py-3.5 first:border-l-0",
  value:
    "block text-[2.6rem] leading-none font-medium lining-nums tabular-nums text-(color:--inv-ink)",
  valueStyle: NUMERALS,
  unit: "mt-2 block text-[0.5rem] leading-none font-medium tracking-[0.2em] uppercase text-(color:--inv-accent)",
  // The chapter counts the seconds too, in the same thin numerals (refine S2).
  seconds: true,
};

/** The map of the editorial line (S2): a clean illustrated card on the page, with no scallop and no shadow. */
export const EDITORIAL_MAP = {
  wrapper: "mt-3",
  box: "relative h-56 w-full overflow-hidden border bg-(--inv-soft) border-[color-mix(in_srgb,var(--inv-ink)_16%,transparent)]",
  attribution:
    "mt-2 text-[0.6rem] leading-tight tracking-[0.08em] uppercase text-(color:--inv-ink)",
} as const;

/** The copy button of the registry (S2): an outlined action of the line, never a filled pill. */
export const EDITORIAL_COPY_LABEL =
  "mt-3 inline-flex min-h-11 min-w-11 items-center justify-center border border-(color:--inv-accent)/60 px-4 text-[0.6rem] leading-tight font-medium tracking-[0.17em] uppercase text-(color:--inv-accent)";

/** The text face of the line, for the one island whose copy the block does not draw itself (the player's captions). */
export const EDITORIAL_TEXT_FACE: CSSProperties = TEXT;

/** The player of the editorial line (S2): the frame is drawn by the insert, so the screen itself has square edges. */
export const EDITORIAL_LIVESTREAM = {
  facade: "flex aspect-video w-full items-center justify-center bg-(--inv-soft)",
  play: "flex size-14 items-center justify-center rounded-full border border-(color:--inv-accent)/50 text-2xl leading-none text-(color:--inv-accent)",
  frame: "aspect-video w-full border-0 bg-(--inv-background)",
  caption: "mt-2 text-[0.9rem] leading-relaxed break-words text-(color:--inv-ink)",
} as const;
