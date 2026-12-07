import { createElement, type CSSProperties, type ReactElement, type ReactNode } from "react";

import { ELEGANT_TEXT_FONT } from "../../../lib/renderers/elegant-themes.ts";
import type {
  CountdownSkin,
  FeatureCardOptions,
  FeatureLook,
  FeaturesPresentation,
  GiftQrLook,
  MonthCalendarLook,
} from "./stationery-skin.ts";

/*
 * The scenes skin of the shared features block (S2, S3, S5): the presentation of «Escenas inmersivas», the third layout
 * of the elegant line. Every feature section becomes a scene of its own — a full-width band with generous vertical
 * padding, its own background taken from the theme's seven roles, and a thin gold thread on the seam where two scenes
 * meet. Deep scenes write with the theme's surface and light scenes with its ink, and both read their whole palette from
 * the custom properties the band sets, so one class string is legible on every scene of every theme.
 *
 * It is the third table of the same contract (`stationery-skin.ts`), so the block keeps one data, form, and behaviour
 * path: the fields, the links, the islands, and the markup a screen reader follows are the ones every layout renders. It
 * is a `.ts` file with `createElement` because `node --test` strips types but does not compile JSX, and its only motion
 * is CSS: a keyframe behind `motion-safe:` and transitions that opt out under a reduced-motion preference.
 */

/** The depth of one scene: two of them are deep (the theme's ink or accent) and two are light. */
export type SceneDepth = "ink" | "accent" | "background" | "soft";

/** The depth of each feature's scene, in the block's own order, so the run of scenes alternates as the artboard does. */
export const SCENES_DEPTH: Readonly<Record<string, SceneDepth>> = {
  countdown: "ink",
  itinerary: "background",
  "gift-registry": "accent",
  lodging: "background",
  livestream: "ink",
  map: "background",
  calendar: "ink",
  whatsapp: "background",
  music: "ink",
  gallery: "background",
  guest: "soft",
  rsvp: "soft",
  "guest-rsvp": "background",
  pass: "ink",
  guestAlbum: "background",
  guestbook: "ink",
};

const DEEP: ReadonlySet<SceneDepth> = new Set<SceneDepth>(["ink", "accent"]);

/**
 * The palette of one scene, as the custom properties the band sets and every class of the skin reads. The two light
 * depths write with the theme's ink and the two deep ones with its surface; the labels, the rules, and the actions are
 * mixed from the theme's own roles, never from a literal colour, so the eight elegant themes need no extra stylesheet.
 */
const PALETTE: Readonly<Record<SceneDepth, Record<string, string>>> = {
  background: {
    "--scn-bg": "var(--inv-background)",
    "--scn-ink": "var(--inv-ink)",
    "--scn-muted": "color-mix(in srgb, var(--inv-ink) 78%, var(--inv-background))",
    "--scn-label": "var(--inv-accent)",
    "--scn-rule": "color-mix(in srgb, var(--inv-decoration-one) 72%, transparent)",
    "--scn-fill-bg": "var(--inv-accent)",
    "--scn-fill-ink": "var(--inv-on-accent)",
    "--scn-outline": "color-mix(in srgb, var(--inv-accent) 70%, transparent)",
    "--scn-field-bg": "var(--inv-surface)",
    "--scn-glass": "color-mix(in srgb, var(--inv-accent) 7%, var(--inv-surface))",
    "--scn-tile-bg": "var(--inv-surface)",
    "--scn-tile-ink": "var(--inv-ink)",
  },
  soft: {
    "--scn-bg": "var(--inv-soft)",
    "--scn-ink": "var(--inv-ink)",
    "--scn-muted": "color-mix(in srgb, var(--inv-ink) 78%, var(--inv-soft))",
    "--scn-label": "var(--inv-accent)",
    "--scn-rule": "color-mix(in srgb, var(--inv-decoration-one) 72%, transparent)",
    "--scn-fill-bg": "var(--inv-accent)",
    "--scn-fill-ink": "var(--inv-on-accent)",
    "--scn-outline": "color-mix(in srgb, var(--inv-accent) 70%, transparent)",
    "--scn-field-bg": "var(--inv-surface)",
    "--scn-glass": "color-mix(in srgb, var(--inv-accent) 7%, var(--inv-surface))",
    "--scn-tile-bg": "var(--inv-surface)",
    "--scn-tile-ink": "var(--inv-ink)",
  },
  ink: {
    "--scn-bg": "var(--inv-ink)",
    "--scn-ink": "var(--inv-surface)",
    "--scn-muted": "color-mix(in srgb, var(--inv-surface) 82%, var(--inv-ink))",
    "--scn-label": "color-mix(in srgb, var(--inv-surface) 86%, var(--inv-decoration-one))",
    "--scn-rule": "color-mix(in srgb, var(--inv-decoration-one) 78%, transparent)",
    "--scn-fill-bg": "var(--inv-surface)",
    "--scn-fill-ink": "var(--inv-ink)",
    "--scn-outline": "color-mix(in srgb, var(--inv-decoration-one) 78%, transparent)",
    "--scn-field-bg": "color-mix(in srgb, var(--inv-surface) 10%, transparent)",
    "--scn-glass": "color-mix(in srgb, var(--inv-surface) 8%, transparent)",
    "--scn-tile-bg": "color-mix(in srgb, var(--inv-ink) 84%, var(--inv-decoration-one))",
    "--scn-tile-ink": "var(--inv-surface)",
  },
  accent: {
    "--scn-bg": "var(--inv-accent)",
    "--scn-ink": "var(--inv-surface)",
    "--scn-muted": "color-mix(in srgb, var(--inv-surface) 82%, var(--inv-accent))",
    "--scn-label": "color-mix(in srgb, var(--inv-surface) 86%, var(--inv-decoration-one))",
    "--scn-rule": "color-mix(in srgb, var(--inv-decoration-one) 82%, transparent)",
    "--scn-fill-bg": "var(--inv-surface)",
    "--scn-fill-ink": "var(--inv-ink)",
    "--scn-outline": "color-mix(in srgb, var(--inv-decoration-one) 82%, transparent)",
    "--scn-field-bg": "color-mix(in srgb, var(--inv-surface) 10%, transparent)",
    "--scn-glass": "color-mix(in srgb, var(--inv-surface) 10%, transparent)",
    "--scn-tile-bg": "color-mix(in srgb, var(--inv-accent) 84%, var(--inv-decoration-one))",
    "--scn-tile-ink": "var(--inv-surface)",
  },
};

/** The background of one scene: the same role the palette reads. */
const BACKGROUND: Readonly<Record<SceneDepth, string>> = {
  background: "bg-(--inv-background)",
  soft: "bg-(--inv-soft)",
  ink: "bg-(--inv-ink)",
  accent: "bg-(--inv-accent)",
};

/** A band: full width of the invitation, its own background, and the space the artboard gives a phone screen. */
const BAND_LIGHT = "relative flex w-full flex-col gap-5 px-6 py-14 text-(color:--scn-ink)";
const BAND_DEEP = "relative flex w-full flex-col gap-5 px-6 py-16 text-(color:--scn-ink)";

/** The line's text face: every heading, place, time, and sentence a guest reads at length. */
const TEXT_FAMILY = `var(${ELEGANT_TEXT_FONT.fontVariable}), ${ELEGANT_TEXT_FONT.fontFallback}`;

const TEXT: CSSProperties = { fontFamily: TEXT_FAMILY, fontWeight: 500 };
const TEXT_ITALIC: CSSProperties = { ...TEXT, fontStyle: "italic" };
const NUMERALS: CSSProperties = { ...TEXT, fontVariantNumeric: "lining-nums tabular-nums" };
/** The quieter line of a scene: the theme's ink or surface, thinned toward the scene it sits on. */
const MUTED: CSSProperties = { ...TEXT, color: "var(--scn-muted)" };

/** The gold thread that joins two scenes: decoration only, never a rule a reader has to see. */
const THREAD_LINE =
  "h-px flex-1 bg-[linear-gradient(to_right,transparent,var(--inv-decoration-one))]";
const THREAD_LINE_RIGHT =
  "h-px flex-1 bg-[linear-gradient(to_left,transparent,var(--inv-decoration-one))]";
// The diamond is a square cut into a lozenge by its own clip path: the line stays straight, and no ornament on it is
// turned on an angle any more (refine S1).
const THREAD_DIAMOND =
  "size-[7px] bg-(--inv-decoration-one) shadow-[0_0_0_3px_color-mix(in_srgb,var(--inv-decoration-one)_18%,transparent)] [clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]";

/**
 * The seam of a scene: a hairline of the theme's fine gold that runs to a diamond in the middle. Every scene draws its
 * own, so the run of scenes reads as one continuous thread, and a scene the API switched off never leaves a gap.
 */
function thread(key: string, className: string): ReactElement {
  return createElement(
    "span",
    { key, "data-seam": "", "aria-hidden": "true", className },
    createElement("span", { key: "left", className: THREAD_LINE }),
    createElement("span", { key: "diamond", className: THREAD_DIAMOND }),
    createElement("span", { key: "right", className: THREAD_LINE_RIGHT }),
  );
}

/** The seam a scene hangs on its own top edge, half over the scene before it. */
const SEAM =
  "pointer-events-none absolute inset-x-0 top-0 flex -translate-y-1/2 items-center gap-3 px-6";

const TAB =
  "text-center text-[0.55rem] leading-none font-medium tracking-[0.32em] uppercase text-(color:--scn-label)";

const TITLE =
  "mt-0.5 text-center text-[1.5rem] leading-[1.2] font-medium break-words text-(color:--scn-ink)";
const SECTION_TITLE =
  "text-center text-[1.5rem] leading-[1.2] font-medium break-words text-(color:--scn-ink)";
const NAME =
  "text-center text-[1.55rem] leading-tight font-medium break-words text-(color:--scn-ink)";
const LOCKED_NAME = "text-[1.2rem] leading-tight font-medium break-words text-(color:--scn-ink)";
const SUB_LABEL =
  "text-center text-[0.55rem] leading-tight font-medium tracking-[0.26em] uppercase";

const HINT = "mt-1 text-center text-[0.98rem] leading-relaxed";
const NOTE = "mt-4 text-center text-[0.98rem] leading-relaxed";

/** The one filled action of a scene: the light surface with the theme's ink on a deep scene, the accent on a light one. */
const FILLED =
  "inline-flex min-h-12 min-w-11 items-center justify-center gap-2 rounded-full bg-(--scn-fill-bg) px-5 text-[0.6rem] leading-tight font-medium tracking-[0.18em] uppercase text-(color:--scn-fill-ink) shadow-[0_12px_26px_-18px_color-mix(in_srgb,var(--inv-ink)_90%,transparent)] transition-colors motion-reduce:transition-none";
/** Every other action of a scene: a gold outline that reads on both depths. */
const OUTLINE =
  "inline-flex min-h-12 min-w-11 items-center justify-center gap-2 rounded-full border border-(--scn-outline) px-5 text-[0.6rem] leading-tight font-medium tracking-[0.18em] uppercase text-(color:--scn-ink) transition-colors motion-reduce:transition-none";

const FORM = "mt-5 flex flex-col gap-4";
const FIELD_LABEL =
  "block text-[0.58rem] leading-tight font-medium tracking-[0.22em] uppercase text-(color:--scn-label)";
const FIELD =
  "mt-1.5 block min-h-12 w-full rounded-[0.35rem] border border-(--scn-rule) bg-(--scn-field-bg) px-3 py-3 text-base text-(color:--scn-ink) placeholder:text-(color:--scn-muted) focus:outline-2 focus:outline-offset-2 focus:outline-(--scn-outline)";
const RADIO_LABEL = "flex min-h-11 items-center gap-2 text-[0.95rem] text-(color:--scn-ink)";
const RADIO = "size-4 shrink-0 accent-(--inv-accent)";
const HONEYPOT = "absolute -left-[9999px] h-px w-px overflow-hidden";
/** The two answers of the reply scene stand side by side, as the artboard prints them. */
const CHOICE_FIELDSET = "m-0 grid grid-cols-2 gap-2.5 border-0 p-0 [&>legend]:col-span-2";
/*
 * One answer of the reply scene, on the stationery suite's mechanics: the real radio keeps its field, its name, its
 * value, and its keyboard focus while the chip carries the selection — an accent hairline, a tinted plate, an inset
 * accent rule, and a glyph at full strength. The focused chip takes an outline, so the two states never look alike.
 */
const CHOICE =
  "group relative grid min-h-[4.8rem] cursor-pointer grid-cols-[1.9rem_minmax(0,1fr)] items-center gap-2.5 rounded-[0.6rem] border border-(--scn-outline) bg-(--scn-field-bg) px-3.5 py-3 text-left transition-colors motion-reduce:transition-none has-checked:border-(color:--scn-label) has-checked:bg-(--scn-glass) has-checked:shadow-[inset_0_0_0_1px_var(--scn-label)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--scn-label)";
const CHOICE_INPUT =
  "absolute inset-0 size-full cursor-pointer appearance-none rounded-[0.6rem] opacity-0";
const CHOICE_GLYPH =
  "flex size-[1.9rem] items-center justify-center rounded-full border border-(--scn-outline) text-(color:--scn-label) opacity-35 transition-opacity motion-reduce:transition-none group-has-checked:border-(color:--scn-label) group-has-checked:opacity-100";
const CHOICE_TEXT = "text-[0.95rem] leading-tight font-medium text-(color:--scn-ink)";

/** The frame the reply scene draws inside itself, like the mat of a printed card. */
const REPLY_FRAME =
  "pointer-events-none absolute inset-[7px] rounded-[0.5rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_42%,transparent)]";

const TIMELINE = "mt-2 flex flex-col";
/**
 * The programme on its gold line: the badge and the line run in the first column and the words in the second one. The
 * markup keeps the block's own order — time, rail, body — and the grid places them, so a reader still hears the time
 * before the moment.
 */
const TIMELINE_ROW = "grid grid-cols-[2.7rem_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-4 gap-y-1";
const TIMELINE_TIME =
  "col-start-2 row-start-1 pt-1.5 text-[1.15rem] leading-none text-(color:--scn-label)";
const TIMELINE_RAIL = "col-start-1 row-span-2 row-start-1 flex flex-col items-center self-stretch";
const TIMELINE_LINE =
  "mt-1.5 w-px flex-1 bg-[linear-gradient(to_bottom,transparent,var(--inv-decoration-one)_12%,var(--inv-decoration-one)_88%,transparent)] shadow-[0_0_10px_color-mix(in_srgb,var(--inv-decoration-one)_70%,transparent)]";
const TIMELINE_BODY = "col-start-2 row-start-2 flex min-w-0 flex-col pb-7";
const TIMELINE_TITLE = "text-[1.1rem] leading-snug break-words text-(color:--scn-ink)";
const TIMELINE_PLACE = "mt-0.5 text-[0.9rem] leading-snug";
const TIMELINE_LINK =
  "mt-1.5 inline-flex min-h-11 min-w-11 items-center text-[0.58rem] leading-tight font-medium tracking-[0.16em] uppercase text-(color:--scn-label) underline decoration-(--inv-decoration-one) underline-offset-4";
const STOP_DOT =
  "flex size-[2.7rem] shrink-0 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--inv-decoration-one)_75%,transparent)] bg-(--scn-bg) text-(color:--scn-label) shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--inv-decoration-one)_80%,transparent)]";

const STORE_LIST = "mt-2 flex flex-col gap-3";
/** A luminous tile: a gold hairline and a soft glow, never a flat block (S2). */
const STORE_TILE =
  "relative flex flex-col items-start gap-1.5 rounded-[0.65rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_48%,transparent)] bg-(--scn-glass) px-4 py-4 shadow-[0_0_30px_-14px_color-mix(in_srgb,var(--inv-decoration-one)_85%,transparent)]";
const STORE_MONOGRAM =
  "flex size-7 items-center justify-center rounded-full border border-(--scn-outline) text-[0.85rem] leading-none text-(color:--scn-label)";
const STORE_NAME =
  "text-[0.55rem] leading-tight font-medium tracking-[0.26em] uppercase text-(color:--scn-ink)";
const STORE_REFERENCE = "text-[1.05rem] leading-snug break-words text-(color:--scn-ink)";
const TRANSFER = "mt-5 rounded-[0.65rem] border border-(--scn-rule) px-4 py-4";
const TRANSFER_TITLE =
  "text-center text-[0.55rem] leading-tight font-medium tracking-[0.28em] uppercase text-(color:--scn-label)";
const TRANSFER_ROW = "flex items-baseline justify-between gap-3 py-1.5 text-[0.9rem]";
const TRANSFER_LABEL = "text-(color:--scn-muted)";
const TRANSFER_VALUE = "text-right font-medium break-words text-(color:--scn-ink)";
const TRANSFER_CLABE =
  "text-right text-[1.05rem] leading-tight font-medium break-all tracking-[0.05em] tabular-nums text-(color:--scn-ink)";

/**
 * The run of hotels: a scroll-snap carousel that shows the next card and scrolls with the keyboard, with no script. The
 * carousel is full bleed through its negative margin, so it must never lend the invitation its contents' width: a
 * scroll container that sizes itself from its cards (a row of fixed-basis cards is one) makes the whole invitation as
 * wide as the run of hotels, and `contain: inline-size` keeps every card inside the scrolling region (S5).
 */
const HOTEL_LIST =
  "mt-2 -mx-6 flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-6 px-6 pb-2 [contain:inline-size] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
// Several hotels peek into a carousel; a single hotel takes the whole row instead of sitting off-centre.
const HOTEL_CARD =
  "flex w-[85%] shrink-0 snap-start flex-col only:w-full overflow-hidden rounded-[0.65rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] bg-(--inv-surface) shadow-[0_18px_36px_-26px_color-mix(in_srgb,var(--inv-ink)_85%,transparent)]";
const HOTEL_FIGURE = "flex items-center justify-center bg-(--inv-soft) px-4 pt-3 pb-1";
const HOTEL_BODY = "flex flex-col gap-1.5 p-4";
const HOTEL_NAME = "text-[1.15rem] leading-tight break-words text-(color:--inv-ink)";
const HOTEL_BADGE =
  "shrink-0 rounded-full border border-(--inv-decoration-one) px-2.5 py-0.5 text-[0.5rem] leading-tight font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)";
const HOTEL_LINE =
  "text-[0.9rem] leading-snug break-words text-[color-mix(in_srgb,var(--inv-ink)_78%,var(--inv-background))]";
const HOTEL_GROUP =
  "mt-1 flex items-baseline justify-between gap-2 border-t border-dashed border-(--inv-decoration-one) pt-2 text-[0.55rem] leading-tight font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)";
const HOTEL_GROUP_VALUE = "font-medium tracking-[0.06em] break-all text-(color:--inv-ink)";
const HOTEL_ACTIONS = "mt-1 flex flex-wrap gap-2";
const TRANSPORT =
  "mt-5 border-t border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] pt-4 text-center";
const TRANSPORT_TITLE =
  "text-center text-[0.55rem] leading-tight font-medium tracking-[0.26em] uppercase text-(color:--scn-label)";

/** The cinema screen: the insert's own dark room, with a gold hairline and the glow of the aisle lights. */
const MATTE =
  "mt-3 rounded-[0.6rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] bg-[color-mix(in_srgb,var(--inv-ink)_88%,var(--inv-decoration-two))] p-2 shadow-[0_0_44px_-18px_color-mix(in_srgb,var(--inv-decoration-one)_75%,transparent)]";
const MATTE_INNER = "flex min-h-44 items-center justify-center bg-(--inv-ink)";

/** The record player: a CSS disc with the cover as its label, and a spin that only runs when motion is welcome. */
const RECORD_PLAYER = "mt-2 flex flex-col items-center gap-4";
const RECORD =
  "relative size-44 rounded-full border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)] bg-[repeating-radial-gradient(circle_at_50%_50%,color-mix(in_srgb,var(--inv-surface)_12%,var(--inv-ink))_0_1px,var(--inv-ink)_1px_5px)] shadow-[0_18px_40px_-22px_color-mix(in_srgb,var(--inv-decoration-one)_90%,transparent)] motion-safe:animate-[spin_18s_linear_infinite] motion-reduce:animate-none";
const RECORD_LABEL =
  "absolute inset-[36%] rounded-full border border-[color-mix(in_srgb,var(--inv-decoration-one)_70%,transparent)] bg-[radial-gradient(circle,var(--inv-decoration-one)_0_28%,color-mix(in_srgb,var(--inv-ink)_80%,var(--inv-decoration-one))_29%_100%)]";
const RECORD_SPINDLE =
  "absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--inv-ink)";
const RECORD_TITLE = "text-center text-[1.15rem] leading-snug break-words text-(color:--scn-ink)";

/** The creator's gallery: the same carousel as the hotels, one photograph at a time, and the same containment. */
const GALLERY_TRACK =
  "mt-2 -mx-6 flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-6 px-6 pb-1 [contain:inline-size] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const GALLERY_TILE =
  "block w-[78%] shrink-0 snap-center overflow-hidden rounded-[0.6rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] bg-(--inv-soft) shadow-[0_20px_38px_-28px_color-mix(in_srgb,var(--inv-ink)_85%,transparent)]";
const GALLERY_IMAGE = "aspect-[4/3] w-full object-cover";

const PASS_FRAME =
  "pointer-events-none absolute inset-4 rounded-[0.6rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)]";
const PASS_LABEL =
  "text-[0.55rem] leading-tight font-medium tracking-[0.2em] uppercase text-(color:--scn-muted)";
const PASS_VALUE = "mt-1 text-[1.35rem] leading-none text-(color:--scn-ink)";
const PASS_TABLE_VALUE = "mt-1 text-[2rem] leading-none text-(color:--scn-ink)";
const PASS_TEAR =
  "mt-6 border-t border-dashed border-[color-mix(in_srgb,var(--inv-decoration-one)_60%,transparent)] pt-4";
/** The QR keeps its own plate of light paper, so a deep scene never costs it a scan. */
const PASS_IMAGE =
  "h-auto w-full rounded-[0.4rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)] bg-(--inv-surface) p-2";
const PASS_GRID = "mt-5 grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-4";
const PASS_HINT =
  "mt-3 text-center text-[0.55rem] leading-tight tracking-[0.16em] uppercase text-(color:--scn-muted)";

/** The guestbook: each message is its own sheet of light paper, tilted against its neighbours. */
const GUESTBOOK_LIST = "mt-3 flex flex-col gap-3";
const GUESTBOOK_NOTE =
  "relative rounded-[0.5rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_40%,transparent)] bg-(--inv-surface) px-4 py-3.5 shadow-[0_22px_38px_-24px_color-mix(in_srgb,var(--inv-ink)_90%,transparent)]";
const GUESTBOOK_MESSAGE =
  "text-[1.02rem] leading-relaxed whitespace-pre-line break-words text-(color:--inv-ink)";
const GUESTBOOK_SIGNATURE =
  "mt-2 text-[0.55rem] leading-tight font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)";

const ALBUM_GRID = "mt-3 grid grid-cols-3 gap-2";
const ALBUM_TILE =
  "overflow-hidden rounded-[0.4rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_40%,transparent)] bg-(--inv-soft) p-0.5";
const ALBUM_IMAGE = "aspect-square w-full rounded-none object-cover";

const PLACE_LIST =
  "mt-2 flex flex-col [&>li]:border-t [&>li]:border-[color-mix(in_srgb,var(--inv-decoration-one)_40%,transparent)] [&>li]:py-4";
const PLACE_LABEL =
  "text-[0.55rem] leading-tight font-medium tracking-[0.26em] uppercase text-(color:--scn-label)";
const PLACE_NAME = "mt-1 text-[1.2rem] leading-tight break-words text-(color:--scn-ink)";
const PLACE_ADDRESS = "mt-0.5 text-[0.9rem] leading-snug";

const PREVIEW_SECTION = "flex flex-col";
const PREVIEW_BADGE =
  "mx-6 mt-4 inline-flex items-center gap-1.5 self-end border border-[color-mix(in_srgb,var(--inv-accent)_60%,transparent)] px-2.5 py-1 text-[0.55rem] leading-tight font-medium tracking-[0.17em] uppercase text-(color:--inv-accent)";
const PREVIEW_LOCKED_HEAD = "flex items-start justify-between gap-3";
const PREVIEW_LOCKED_BADGE =
  "inline-flex shrink-0 items-center gap-1.5 border border-dashed border-(--scn-label) px-2.5 py-1 text-[0.55rem] leading-tight font-medium tracking-[0.17em] uppercase text-(color:--scn-label)";
const PREVIEW_NOTE =
  "text-center text-[0.55rem] leading-tight font-medium tracking-[0.28em] uppercase text-(color:--scn-label)";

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

/** The filled action of a scene, or the gold outline every other one is. */
function sceneAction(primary: boolean, extra?: string): FeatureLook {
  const base = primary ? FILLED : OUTLINE;

  return {
    className: extra === undefined ? base : `${base} ${extra}`,
    attrs: { "data-action": primary ? "primary" : "secondary" },
    style: {},
    arrow: primary ? null : actionArrow(),
  };
}

/** The style of one band: the palette its whole subtree reads. */
function bandStyle(depth: SceneDepth): CSSProperties {
  return PALETTE[depth] as CSSProperties;
}

/** The four line icons of the programme: the rings, a glass, a camera, and a note, one per stop in the owner's order. */
const STOP_GLYPHS: readonly string[] = [
  "M4.6 9.4a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0M8.4 9.4a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0",
  "M6.4 3.2h5.2l-.5 5a2.1 2.1 0 01-4.2 0zM9 10.4V14.8M6.8 14.8h4.4",
  "M3.4 6.8h2l1-1.6h5.2l1 1.6h2v7H3.4zM9 8.5a1.9 1.9 0 100 3.8 1.9 1.9 0 000-3.8",
  "M7 12.6V5l5.6-1.2v7M7 12.6a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0M12.6 11a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0",
];

/** The illustration of a hotel card: a line drawing of the hotel under the evening's gold. */
function hotelFigure(index: number): ReactElement {
  return createElement(
    "svg",
    {
      viewBox: "0 0 220 72",
      className: "h-16 w-full text-(color:--inv-accent)",
      "aria-hidden": "true",
      focusable: "false",
    },
    createElement("path", {
      d: "M18 66h184",
      fill: "none",
      stroke: "var(--inv-decoration-two)",
      strokeWidth: 1,
      strokeLinecap: "round",
    }),
    createElement("rect", {
      x: 56,
      y: 24,
      width: 108,
      height: 42,
      fill: "none",
      stroke: "var(--inv-decoration-one)",
      strokeWidth: 1,
    }),
    createElement("path", {
      d: "M48 24h124M70 24V14h80v10",
      fill: "none",
      stroke: "var(--inv-decoration-one)",
      strokeWidth: 1,
      strokeLinecap: "round",
    }),
    ...(index % 2 === 0
      ? [
          createElement("path", {
            key: "arch",
            d: "M96 66V46a14 14 0 0128 0v20",
            fill: "none",
            stroke: "var(--inv-accent)",
            strokeWidth: 1,
          }),
        ]
      : [
          createElement("rect", {
            key: "door",
            x: 100,
            y: 46,
            width: 20,
            height: 20,
            fill: "none",
            stroke: "var(--inv-accent)",
            strokeWidth: 1,
          }),
        ]),
    ...[34, 46, 58].flatMap((y) =>
      [64, 76, 88].map((x) =>
        createElement("rect", {
          key: `${x}-${y}`,
          x,
          y,
          width: 5,
          height: 6,
          fill: "none",
          stroke: "var(--inv-decoration-two)",
          strokeWidth: 0.8,
        }),
      ),
    ),
    ...[64, 76, 88].flatMap((x) =>
      createElement("rect", {
        key: `r-${x}`,
        x: 144,
        y: 40,
        width: 12,
        height: 8,
        fill: "none",
        stroke: "var(--inv-decoration-two)",
        strokeWidth: 0.8,
      }),
    ),
  );
}

/** One scene of the block: its band, its seam, its kicker, and the children the block hands the skin. */
function band(options: FeatureCardOptions, ...children: ReactNode[]): ReactElement {
  const depth = SCENES_DEPTH[options.feature] ?? "background";
  const base = DEEP.has(depth) ? BAND_DEEP : BAND_LIGHT;
  const className = `${base} ${BACKGROUND[depth]}${options.extra === undefined ? "" : ` ${options.extra}`}`;

  return createElement(
    "div",
    {
      key: options.key,
      "data-feature": options.feature,
      ...options.attrs,
      "data-skin": "scenes",
      "data-scene": depth,
      className,
      style: bandStyle(depth),
    },
    thread("seam", SEAM),
    options.tab === ""
      ? null
      : createElement(
          "p",
          { key: "tab", "data-scene-tab": "", "aria-hidden": "true", className: TAB },
          options.tab,
        ),
    ...children,
  );
}

/**
 * The month calendar of the scenes (refine S3): a luminous plate of the glass the store tiles use, the month and its year
 * over a row of small caps, and the great day inside an accent heart that stays straight like everything else.
 */
export const SCENES_MONTH: MonthCalendarLook = {
  rootClassName:
    "mt-4 rounded-[0.6rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] bg-(--scn-glass) px-3.5 py-3.5 shadow-[0_0_30px_-14px_color-mix(in_srgb,var(--inv-decoration-one)_85%,transparent)]",
  rootStyle: TEXT,
  headClassName: "flex items-baseline justify-between gap-3",
  monthClassName: "text-[1.1rem] leading-none text-(color:--scn-ink)",
  yearClassName:
    "text-[0.55rem] leading-none font-medium tracking-[0.24em] uppercase text-(color:--scn-muted)",
  gridClassName: "mt-2.5 grid grid-cols-7 gap-0.5",
  weekdayClassName:
    "pb-1.5 text-center text-[0.5rem] leading-none font-medium tracking-[0.1em] uppercase text-(color:--scn-muted)",
  dayClassName:
    "relative grid aspect-square place-items-center text-[0.85rem] leading-none text-(color:--scn-muted) tabular-nums",
  eventDayClassName: "font-semibold text-(color:--scn-label)",
  numberClassName: "relative z-10",
  heartClassName: "pointer-events-none absolute inset-0 size-full text-(color:--scn-label)",
};

/** The QR of a store (refine S6): the code on its own plate of light paper, with the line that says what it opens. */
export const SCENES_QR: GiftQrLook = {
  rootClassName: "mt-1 flex items-center gap-3",
  frameClassName:
    "shrink-0 rounded-[0.4rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)] bg-(--inv-surface) p-1.5",
  imageClassName: "size-[4.5rem]",
  // The scene's full ink, not its muted tone: the note sits on the store tile's glass, and on the accent band the muted
  // tone falls under 4.5:1 for three themes (terracotta, blush, olive).
  noteClassName:
    "text-[0.55rem] leading-snug font-medium tracking-[0.18em] uppercase text-(color:--scn-ink)",
  noteStyle: TEXT,
};

/** The scenes skin of the shared features block (S2, S3, S5). */
export const SCENES: FeaturesPresentation = {
  kind: "scenes",
  block: {
    className: "relative flex flex-col overflow-x-clip",
    attrs: { "data-skin": "scenes" },
    // The opening of the block is a light band of its own: the greeting, and the thread that starts the run of scenes.
    titleClassName:
      "px-6 pt-12 pb-8 text-center text-[1.4rem] leading-tight font-medium text-(color:--inv-ink)",
    titleStyle: TEXT,
    decoration: thread("opening", "mx-6 flex items-center gap-3"),
  },
  card: band,
  heading: {
    title: (text) => createElement("h3", { className: TITLE, style: TEXT }, text),
    sectionTitle: (text) => createElement("h3", { className: SECTION_TITLE, style: TEXT }, text),
    spacedTitle: (text) => createElement("h3", { className: SECTION_TITLE, style: TEXT }, text),
    // A name is a name: the line's text face, never a letterspaced script face.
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
    actionsClassName: "mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2.5",
  },
  action: sceneAction,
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
    companionFieldsetClassName: "mt-1 flex flex-col gap-2 border-t border-(--scn-rule) pt-3",
    companionRowClassName: "grid gap-1.5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-3",
    companionChildClassName:
      "flex min-h-11 items-center gap-2 text-[0.9rem] whitespace-nowrap text-(color:--scn-ink)",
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
    linkArrow: null,
    // The scene's thread already separates the heading from the programme, so the insert draws no second rule.
    fold: () => null,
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
    referenceStyle: TEXT,
    // The store's link already carries its own arrow in its words, so the skin adds no second one.
    storeLink: { ...sceneAction(false, "mt-1"), arrow: null },
    transferClassName: TRANSFER,
    transferTitleClassName: TRANSFER_TITLE,
    rowStyleClass: TRANSFER_ROW,
    labelClassName: TRANSFER_LABEL,
    valueClassName: TRANSFER_VALUE,
    clabeClassName: TRANSFER_CLABE,
    stampedCopy: false,
    outlinedCopy: false,
    scenesCopy: true,
    qr: SCENES_QR,
  },
  month: SCENES_MONTH,
  lodging: {
    listClassName: HOTEL_LIST,
    // The list is the carousel: a labelled region the keyboard scrolls, with the next card always in sight (S2, S5).
    listAttrs: (label) => ({
      "data-hotel-carousel": "",
      role: "region",
      "aria-label": label,
      tabIndex: "0",
    }),
    cardClassName: HOTEL_CARD,
    cardStyle: () => ({}),
    figure: (options) =>
      createElement(
        "div",
        {
          key: "figure",
          "data-hotel-figure": "",
          "aria-hidden": "true",
          className: HOTEL_FIGURE,
        },
        hotelFigure(options.index),
      ),
    bodyClassName: HOTEL_BODY,
    nameClassName: HOTEL_NAME,
    nameStyle: TEXT,
    badgeClassName: HOTEL_BADGE,
    lineClassName: HOTEL_LINE,
    lineStyle: TEXT,
    groupClassName: HOTEL_GROUP,
    groupValueClassName: HOTEL_GROUP_VALUE,
    actionsClassName: HOTEL_ACTIONS,
    // The first hotel's booking is the scene's one filled action; every other action is a gold outline.
    bookAction: (primary) => sceneAction(primary, "flex-1 whitespace-nowrap"),
    directionsAction: sceneAction(false, "whitespace-nowrap"),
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
    coverClassName:
      "absolute inset-[36%] size-[28%] rounded-full border border-[color-mix(in_srgb,var(--inv-decoration-one)_70%,transparent)] object-cover",
    titleClassName: RECORD_TITLE,
    titleStyle: TEXT,
    disc: () => null,
    // The record player replaces the sleeve: a CSS disc, the cover as its label, and the one action that opens it.
    strip: (parts) =>
      createElement(
        "div",
        { key: "record-player", "data-record-player": "", className: RECORD_PLAYER },
        createElement(
          "div",
          { key: "disc", "data-record": "", "aria-hidden": "true", className: RECORD },
          parts.cover ?? createElement("span", { className: RECORD_LABEL }),
          createElement("span", { className: RECORD_SPINDLE }),
        ),
        parts.title === undefined
          ? null
          : createElement("p", { key: "title", className: RECORD_TITLE, style: TEXT }, parts.title),
        createElement(
          "div",
          { key: "action", className: "flex flex-wrap items-center justify-center" },
          parts.action,
        ),
      ),
    action: sceneAction(true),
  },
  whatsapp: {
    action: sceneAction(true),
  },
  gallery: {
    gridClassName: GALLERY_TRACK,
    gridAttrs: (label) => ({
      "data-gallery-carousel": "",
      role: "region",
      "aria-label": label,
      tabIndex: "0",
    }),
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
    hintStyle: MUTED,
    cardExtra: undefined,
    // The frame of the VIP card: decoration only, drawn by the insert that owns the paper it sits on.
    perforation: () => [
      createElement("span", {
        key: "vip-frame",
        "data-pass-frame": "",
        "aria-hidden": "true",
        className: PASS_FRAME,
      }),
    ],
  },
  guestbook: {
    listClassName: GUESTBOOK_LIST,
    noteClassName: GUESTBOOK_NOTE,
    // The notes are aligned sheets on the deep scene (refine L2, S1): the light paper already tells them apart.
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
    lockedCard: band,
    headClassName: PREVIEW_LOCKED_HEAD,
    badgeLockedClassName: PREVIEW_LOCKED_BADGE,
    unlock: sceneAction(true, "mt-4"),
    noteClassName: PREVIEW_NOTE,
  },
};

/**
 * The countdown of the scenes (S2): the four-part board of the artboard, drawn with the parts this product has — days,
 * hours, and minutes — as large tiles of their own, glowing on the deep scene with lining numerals.
 */
export const SCENES_COUNTDOWN: CountdownSkin = {
  root: "mt-3 flex flex-col items-center gap-4",
  note: "text-center text-[0.55rem] leading-tight font-medium tracking-[0.26em] uppercase text-(color:--scn-label)",
  groups: "flex w-full items-stretch gap-2",
  cell: "flex min-w-0 flex-1 flex-col items-center gap-2 rounded-[0.7rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_46%,transparent)] bg-(--scn-tile-bg) px-1 pt-4 pb-3 shadow-[0_0_30px_-12px_color-mix(in_srgb,var(--inv-decoration-one)_80%,transparent)]",
  value:
    "block text-[2.7rem] leading-none font-medium lining-nums tabular-nums text-(color:--scn-ink)",
  valueStyle: NUMERALS,
  unit: "block text-[0.5rem] leading-none font-medium tracking-[0.2em] uppercase text-(color:--scn-tile-ink)",
  // The board counts the seconds on its fourth tile (refine S2).
  seconds: true,
};

/** The map of the scenes (S2): an illustrated night card with the gold hairline and the glow of a lamplit street. */
export const SCENES_MAP = {
  wrapper: "mt-5",
  box: "relative h-56 w-full overflow-hidden rounded-[0.55rem] border border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] bg-[color-mix(in_srgb,var(--inv-ink)_88%,var(--inv-decoration-two))] shadow-[0_0_36px_-16px_color-mix(in_srgb,var(--inv-decoration-one)_70%,transparent)]",
  attribution:
    "mt-2 text-center text-[0.6rem] leading-tight tracking-[0.1em] uppercase text-[color-mix(in_srgb,var(--inv-ink)_76%,var(--inv-background))]",
} as const;

/** The copy button of the registry (S2): the one filled action of the gift scene. */
export const SCENES_COPY_LABEL =
  "mt-4 inline-flex min-h-12 w-full min-w-11 items-center justify-center rounded-full bg-(--scn-fill-bg) px-5 text-[0.6rem] leading-tight font-medium tracking-[0.18em] uppercase text-(color:--scn-fill-ink)";

/** The confirmation under the copy button, in the scene's own quiet ink. */
export const SCENES_COPY_STATUS = "mt-2 text-center text-[0.85rem] text-(color:--scn-muted)";

/** The player of the scenes (S2): the cinema screen of the artboard, inside the insert's own dark room. */
export const SCENES_LIVESTREAM = {
  facade:
    "relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-[0.4rem] bg-[radial-gradient(60%_58%_at_50%_100%,color-mix(in_srgb,var(--inv-decoration-one)_26%,transparent),transparent_72%)]",
  play: "flex size-16 items-center justify-center rounded-full border border-(--inv-decoration-one) text-2xl leading-none text-(color:--inv-surface) shadow-[0_0_28px_-8px_color-mix(in_srgb,var(--inv-decoration-one)_90%,transparent)]",
  frame: "aspect-video w-full rounded-[0.4rem] border-0 bg-(--inv-ink)",
  caption: "mt-3 text-center text-[0.9rem] leading-relaxed break-words text-(color:--scn-muted)",
  fallback:
    "inline-flex min-h-11 items-center text-[0.6rem] leading-tight font-medium tracking-[0.18em] uppercase text-(color:--inv-surface) underline decoration-(--inv-decoration-one) underline-offset-4",
} as const;

/** The text face of the line, for the one island whose copy the block does not draw itself (the player's captions). */
export const SCENES_TEXT_FACE: CSSProperties = TEXT;
