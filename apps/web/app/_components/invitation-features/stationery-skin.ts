import { createElement, type CSSProperties, type ReactElement, type ReactNode } from "react";

import { ELEGANT_TEXT_FONT } from "../../../lib/renderers/elegant-themes.ts";
import { DISPLAY_FONT } from "../renderers/themed/theme.ts";

/*
 * The presentation contract of the shared features block (S2, S3, S6): one table per skin, and the block reads the
 * table of the skin a layout asks for. The stationery skin of «Papelería en capas» was the first table here; the
 * editorial skin of «Editorial de lujo» is its sibling in `editorial-skin.ts`, and the contract below is what every
 * skin fills, so the block keeps one data, form, and behaviour path and only the presentation changes.
 *
 * Each table is drawn as class strings, small styles, and the few decorations that have no `createElement` twin in the
 * default look — the tab above a card, its double hairline frame, the flourish beside a heading, the stamp of a
 * postcard. The block reads this table only when a layout asks for the skin, so every other layout keeps the markup it
 * ships today, byte for byte.
 *
 * It is a `.ts` file with `createElement` for the reason the block is: `node --test` strips types but does not compile
 * JSX. Every colour comes from the `--inv-*` variables the layout's theme sets, and every decoration is our own line
 * drawing, so no theme needs a second stylesheet.
 */

/** The presentation skin a layout may ask the shared features block for. */
export type FeatureSkin = "stationery" | "editorial" | "scenes";

/**
 * One part of an insert the block draws: its classes, the marks of the skin, the style it carries, and the arrow the
 * skin adds to an outbound action. A plain part has no marks, no style, and no arrow, which is what keeps the default
 * look's markup exactly as it was.
 */
export interface FeatureLook {
  readonly className: string;
  readonly attrs: Record<string, string>;
  readonly style: { readonly style?: CSSProperties };
  /** The arrow an outbound text action carries, or null when the skin draws none. */
  readonly arrow: ReactElement | null;
}

/** What one card of the block needs to know about itself. */
export interface FeatureCardOptions {
  /** The React key of the card. */
  readonly key: string;
  /** The `data-feature` id of the section. */
  readonly feature: string;
  /** The localized words of the tab the suite hangs above the card; "" draws no tab. */
  readonly tab: string;
  /** A class the section adds on top of the card (the pass clips its ticket). */
  readonly extra?: string | undefined;
  /** The insert sits on the softer paper (the countdown plate). */
  readonly soft?: boolean;
  /** Attributes the section puts on its own card (a preview's locked mark). */
  readonly attrs?: Record<string, string>;
}

/** One answer of the reply card: a radio that keeps its field, drawn as a large choice chip. */
export interface AttendingChoiceOptions {
  readonly id: string;
  readonly value: "si" | "no";
  readonly label: string;
  readonly required: boolean;
  readonly checked: boolean;
}

/**
 * The month calendar of «El gran día» (refine S3): the look of its head, its weekdays, and its days. Every skin of the
 * elegant line draws the same grid — the month of the celebration with its day inside a heart — and states here how
 * its own paper sets the words, the numbers, and the heart.
 */
export interface MonthCalendarLook {
  readonly rootClassName: string;
  /** The face the whole grid is set in, which every line of it inherits. */
  readonly rootStyle?: CSSProperties;
  readonly headClassName: string;
  readonly monthClassName: string;
  readonly yearClassName: string;
  readonly gridClassName: string;
  readonly weekdayClassName: string;
  readonly dayClassName: string;
  /** The cell of the celebration's own day: the one the heart is drawn around. */
  readonly eventDayClassName: string;
  /** The number of a day, which sits above the heart. */
  readonly numberClassName: string;
  readonly heartClassName: string;
}

/** The QR of one store of the gift registry (refine S6): its frame, the code itself, and the quiet line beside it. */
export interface GiftQrLook {
  readonly rootClassName: string;
  readonly frameClassName: string;
  readonly imageClassName: string;
  readonly noteClassName: string;
  readonly noteStyle: CSSProperties;
}

/** The dot of one stop of the programme: its glyph follows the order of the moments. */
export interface StopDotOptions {
  readonly index: number;
  /** The accessible name of the first dot, which the locale owns. */
  readonly firstLabel: string;
}

/** What the illustration block of one hotel card needs to know about itself. */
export interface LodgingFigureOptions {
  readonly index: number;
}

/** What the slim strip of the playlist draws: the provider's cover, the playlist's name, and the one action. */
export interface MusicStripParts {
  /** The provider's cover, or null when the API stored none and the strip draws its own figure. */
  readonly cover: ReactElement | null;
  /** The playlist's name, when the provider named one. */
  readonly title: string | undefined;
  /** The one action that opens the playlist. */
  readonly action: ReactElement;
}

/** The class strings and decorations of one skin, in the order the block draws them. */
export interface FeaturesPresentation {
  readonly kind?: FeatureSkin | undefined;

  /** The `<section>` of the whole block and its own heading. */
  readonly block: {
    readonly className: string;
    readonly attrs: Record<string, string>;
    readonly titleClassName: string;
    readonly titleStyle: CSSProperties;
    /** The rule under the block heading, or null when the skin draws none. */
    readonly decoration: ReactElement | null;
  };

  /** One insert: the card, its tab, and the frames the skin draws around it. */
  readonly card: (options: FeatureCardOptions, ...children: ReactNode[]) => ReactElement;

  /** The headings of the block: the card's, the centered ones, the kicker above them, and the names of a ticket. */
  readonly heading: {
    readonly title: (text: string) => ReactElement;
    readonly sectionTitle: (text: string) => ReactElement;
    readonly spacedTitle: (text: string) => ReactElement;
    readonly name: (text: string) => ReactElement;
    readonly lockedName: (text: string) => ReactElement;
    readonly kicker: (text: string) => ReactElement;
  };

  /** The body lines every card shares. */
  readonly text: {
    readonly hintClassName: string;
    readonly hintStyle: CSSProperties;
    readonly noteClassName: string;
    readonly noteStyle: CSSProperties;
    /** The row that holds the actions of a card. */
    readonly actionsClassName: string;
  };

  /** One action: the filled one of a section, or a secondary one. */
  readonly action: (primary: boolean, extra?: string) => FeatureLook;

  /** The forms of the block, drawn with the skin's fields. */
  readonly form: {
    readonly className: string;
    readonly labelClassName: string;
    readonly labelStyle: CSSProperties;
    readonly fieldClassName: string;
    readonly fieldStyle: CSSProperties;
    readonly textAreaClassName: string;
    readonly dietaryAreaClassName: string;
    readonly radioLabelClassName: string;
    readonly radioClassName: string;
    readonly honeypotClassName: string;
    readonly choiceFieldsetClassName: string;
    readonly companionFieldsetClassName: string;
    readonly companionRowClassName: string;
    readonly companionChildClassName: string;
    /** The frame the reply card draws inside its paper. */
    readonly frame: () => ReactElement | null;
    /** One answer of the reply card. */
    readonly choice: (options: AttendingChoiceOptions) => ReactElement;
  };

  /** The plan of the day. */
  readonly itinerary: {
    readonly listClassName: string;
    readonly rowClassName: string;
    readonly timeClassName: string;
    readonly timeStyle: CSSProperties;
    readonly railClassName: string;
    readonly lineClassName: string;
    readonly bodyClassName: string;
    readonly titleClassName: string;
    readonly titleStyle: CSSProperties;
    readonly placeClassName: string;
    readonly placeStyle: CSSProperties;
    readonly linkClassName: string;
    /** The arrow the directions link of a stop carries, or null when the skin draws none. */
    readonly linkArrow: ReactElement | null;
    readonly fold: () => ReactElement | null;
    readonly dot: (options: StopDotOptions) => ReactElement;
  };

  /** The gift registry. */
  readonly gift: {
    readonly listClassName: string;
    readonly rowClassName: string;
    readonly rowStyle: (index: number) => CSSProperties;
    readonly nameClassName: string;
    readonly nameStyle: CSSProperties;
    /** The monogram of a store's tile, or null when the skin draws a plain row (S2). */
    readonly monogram: ((name: string) => ReactElement | null) | undefined;
    readonly referenceClassName: string;
    readonly referenceStyle: CSSProperties;
    readonly storeLink: FeatureLook;
    readonly transferClassName: string;
    readonly transferTitleClassName: string;
    readonly rowStyleClass: string;
    readonly labelClassName: string;
    readonly valueClassName: string;
    readonly clabeClassName: string;
    /** Whether the copy button is drawn as a stamped label. */
    readonly stampedCopy: boolean;
    /** Whether the copy button is drawn as an outlined action of the editorial line. */
    readonly outlinedCopy: boolean;
    /** Whether the copy button is drawn as the one filled action of a scene (S2). */
    readonly scenesCopy: boolean;
    /** The QR of a store that has a link, or undefined when the look draws no QR (refine S6). */
    readonly qr: GiftQrLook | undefined;
  };

  /**
   * The month calendar of the celebration (refine S3), or undefined when the look draws the calendar cards it always
   * drew. Only the three premium skins fill it, which is what keeps every other layout's calendar exactly as it was.
   */
  readonly month: MonthCalendarLook | undefined;

  /** The lodging and transport. */
  readonly lodging: {
    readonly listClassName: string;
    /**
     * The marks the list of hotels carries: a scene makes it a labelled, keyboard-scrollable snap region, and every
     * other skin answers with no attribute at all, which is what keeps its markup byte for byte as it was.
     */
    readonly listAttrs: (label: string) => Record<string, string>;
    readonly cardClassName: string;
    readonly cardStyle: (index: number) => CSSProperties;
    /** The illustration block of a hotel's feature card, or null when the skin draws a plain card (S2). */
    readonly figure: ((options: LodgingFigureOptions) => ReactElement | null) | undefined;
    readonly bodyClassName: string;
    readonly nameClassName: string;
    readonly nameStyle: CSSProperties;
    readonly badgeClassName: string;
    readonly lineClassName: string;
    readonly lineStyle: CSSProperties;
    readonly groupClassName: string;
    readonly groupValueClassName: string;
    readonly actionsClassName: string;
    readonly bookAction: (primary: boolean) => FeatureLook;
    readonly directionsAction: FeatureLook;
    readonly transportClassName: string;
    readonly transportTitleClassName: string;
    /** The stamp and postmark of a postcard, or null when the skin draws a plain card. */
    readonly stamp: () => ReactElement | null;
  };

  /** The livestream. */
  readonly livestream: {
    readonly matteClassName: string | null;
    readonly matteInnerClassName: string;
  };

  /** The playlist. */
  readonly music: {
    readonly sleeveClassName: string | null;
    readonly sleeveInnerClassName: string;
    readonly coverClassName: string;
    readonly titleClassName: string;
    readonly titleStyle: CSSProperties;
    /** The disc behind the sleeve, or null when the skin draws none. */
    readonly disc: () => ReactElement | null;
    /** The slim strip the editorial line draws instead of a sleeve, or undefined for the sleeves above (S2). */
    readonly strip: ((parts: MusicStripParts) => ReactElement) | undefined;
    /** The one action that opens the playlist: the filled action of its section, or a quiet text action. */
    readonly action: FeatureLook;
  };

  /** The WhatsApp insert and its one action, which some skins keep quieter than the rest of the block. */
  readonly whatsapp: {
    readonly action: FeatureLook;
  };

  /** The creator's gallery. */
  readonly gallery: {
    readonly gridClassName: string;
    /** The marks the grid carries, for the same reason the hotels' list carries its own. */
    readonly gridAttrs: (label: string) => Record<string, string>;
    readonly tileClassName: string;
    readonly tileStyle: (index: number) => CSSProperties;
    readonly imageClassName: string;
    /** The strip of tape over one polaroid, or null when the skin draws none. */
    readonly tape: () => ReactElement | null;
  };

  /** The access pass. */
  readonly pass: {
    readonly labelClassName: string;
    readonly valueClassName: string;
    readonly tableValueClassName: string;
    /** The face of the ticket's values: the theme's display face today, the editorial line's numerals. */
    readonly valueStyle: CSSProperties;
    readonly tearClassName: string;
    readonly imageClassName: string;
    readonly gridClassName: string;
    readonly hintClassName: string;
    readonly hintStyle: CSSProperties;
    /** A class the card adds on top of its own paper (the pass clips its ticket in the default look). */
    readonly cardExtra: string | undefined;
    /** The punched notches of the stub, which a ticket has and a card does not. */
    readonly perforation: () => readonly ReactElement[];
  };

  /** The guestbook wall. */
  readonly guestbook: {
    readonly listClassName: string;
    readonly noteClassName: string;
    readonly noteStyle: (index: number) => CSSProperties;
    readonly messageClassName: string;
    readonly messageStyle: CSSProperties;
    readonly signatureClassName: string;
    readonly signatureStyle: CSSProperties;
  };

  /** The album of the guests' photos. */
  readonly album: {
    readonly gridClassName: string;
    readonly tileClassName: string;
    readonly imageClassName: string;
  };

  /** The map. */
  readonly map: {
    readonly listClassName: string;
    readonly labelClassName: string;
    readonly nameClassName: string;
    readonly nameStyle: CSSProperties;
    readonly addressClassName: string;
    readonly addressStyle: CSSProperties;
  };

  /** The plan marks of the chooser's example invitation. */
  readonly preview: {
    readonly sectionClassName: string;
    readonly badgeClassName: string;
    readonly badgeStyle: CSSProperties;
    readonly lockedCard: (options: FeatureCardOptions, ...children: ReactNode[]) => ReactElement;
    readonly headClassName: string;
    readonly badgeLockedClassName: string;
    readonly unlock: FeatureLook;
    readonly noteClassName: string;
  };
}

/* The elegant text face the layouts use for everything a guest reads at length (S8), and the display face of the theme. */
const TEXT_FAMILY = `var(${ELEGANT_TEXT_FONT.fontVariable}), ${ELEGANT_TEXT_FONT.fontFallback}`;

const BODY: CSSProperties = {
  fontFamily: TEXT_FAMILY,
  fontWeight: 500,
  fontVariantNumeric: "lining-nums",
};

const BODY_ITALIC: CSSProperties = { ...BODY, fontStyle: "italic" };

/**
 * The face of every insert heading, of the block's own title, and of the labels a guest has to read before acting
 * (T1b). It is the line's text face, never the theme's display face: the headings of the suite are letterspaced
 * capitals, and a script display face such as Great Vibes turns them into an illegible ribbon («C O N F I R M A T U
 * A S I S T E N C I A»). The display face stays where the artboard uses it — the celebrant's and the guest's names, the
 * signature, the playlist — so one rule keeps every theme legible: a script face is never letterspaced.
 */
const LABEL_FACE: CSSProperties = { fontFamily: TEXT_FAMILY };

/** Paper: the suite's tooth and its slight shadow, drawn from the theme's own ink and decoration. */
const PAPER: CSSProperties = {
  backgroundImage:
    "radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--inv-ink) 3%, transparent) 0.45px, transparent 0.8px), radial-gradient(120% 70% at 18% 0%, color-mix(in srgb, var(--inv-decoration-two) 16%, transparent), transparent 62%)",
  backgroundSize: "3px 3px, auto",
  boxShadow:
    "0 1px 0 color-mix(in srgb, var(--inv-ink) 6%, transparent), 0 14px 24px -16px color-mix(in srgb, var(--inv-ink) 38%, transparent)",
};

const CARD = "relative bg-(--inv-surface) px-5 pt-6 pb-5 text-(color:--inv-ink)";
const SOFT_CARD =
  "relative bg-[color-mix(in_srgb,var(--inv-soft)_46%,var(--inv-surface))] px-5 pt-6 pb-5 text-(color:--inv-ink)";

/** The two hairlines of the insert: the suite's frame, drawn just inside the paper's edge. */
const FRAME_OUTER =
  "pointer-events-none absolute inset-2 border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)]";
const FRAME_INNER =
  "pointer-events-none absolute inset-[13px] border border-[color-mix(in_srgb,var(--inv-decoration-two)_70%,transparent)]";

/** The tab above a card: the suite's small label, pressed straight onto the paper (refine S1). */
const TAB =
  "absolute -top-2.5 left-4 border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)] bg-(--inv-soft) px-2.5 py-1 text-[0.55rem] leading-none font-medium tracking-[0.22em] uppercase text-(color:--inv-accent) shadow-sm";

const TITLE =
  "flex items-center justify-center gap-2.5 text-center text-[0.8rem] leading-tight font-medium tracking-[0.28em] uppercase text-(color:--inv-accent)";
const SECTION_TITLE = "text-center text-[1.45rem] leading-tight font-medium text-(color:--inv-ink)";
const SECTION_NAME = "text-center text-[1.7rem] leading-tight font-medium text-(color:--inv-ink)";
const KICKER =
  "text-center text-[0.55rem] font-medium tracking-[0.3em] uppercase text-(color:--inv-accent)";

const HINT = "mt-1.5 text-center text-[0.95rem] leading-relaxed text-(color:--inv-ink)";
const NOTE = "mt-4 text-center text-[0.95rem] leading-relaxed text-(color:--inv-ink)";

/** One action of a section: a filled ribbon, or the stamped outline of every other action. */
const RIBBON =
  "inline-flex min-h-11 min-w-11 items-center justify-center bg-(--inv-accent) px-6 text-[0.6rem] leading-tight font-medium tracking-[0.19em] uppercase text-(color:--inv-on-accent)";
const RIBBON_STYLE: CSSProperties = {
  clipPath: "polygon(0 0, 100% 0, calc(100% - 10px) 50%, 100% 100%, 0 100%, 10px 50%)",
  boxShadow: "0 8px 16px -10px color-mix(in srgb, var(--inv-ink) 65%, transparent)",
};
const STAMP =
  "inline-flex min-h-11 min-w-11 items-center justify-center border border-(--inv-accent) px-4 text-[0.6rem] leading-tight font-medium tracking-[0.17em] uppercase text-(color:--inv-accent)";
const STAMP_STYLE: CSSProperties = {
  boxShadow:
    "inset 0 0 0 3px var(--inv-surface), inset 0 0 0 4px color-mix(in srgb, var(--inv-accent) 34%, transparent)",
};

const FORM = "mt-4 flex flex-col gap-3.5";
const FIELD_LABEL =
  "block text-[0.6rem] font-medium tracking-[0.2em] uppercase text-(color:--inv-accent)";
const FIELD =
  "mt-1.5 block w-full rounded-none border border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] bg-(--inv-surface) px-3 py-2.5 text-base text-(color:--inv-ink) focus:outline-2 focus:outline-offset-2 focus:outline-(--inv-accent)";
const RADIO_LABEL = "flex min-h-11 items-center gap-2 text-[0.95rem] text-(color:--inv-ink)";
const RADIO = "size-4 shrink-0 accent-(--inv-accent)";
const HONEYPOT = "absolute -left-[9999px] h-px w-px overflow-hidden";
const CHOICE_FIELDSET = "m-0 flex flex-col gap-2 border-0 p-0";
/*
 * One answer of the reply card (S2, T1b): a large choice chip that carries the selection itself. The real radio keeps
 * its field, its name, its value, its keyboard and its focus, but its native circle is hidden — the chip was drawing
 * both the browser's circle and the skin's glyph. The chosen answer is a chip: accent hairline, tinted paper and the
 * glyph in full; the focused answer is an outline around the whole chip, so the two states never look alike.
 */
const CHOICE =
  "group relative grid min-h-[3.9rem] cursor-pointer grid-cols-[1.9rem_1fr] items-center gap-2.5 border border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] bg-[color-mix(in_srgb,var(--inv-surface)_92%,var(--inv-soft))] px-3 py-2.5 has-checked:border-(--inv-accent) has-checked:bg-[color-mix(in_srgb,var(--inv-accent)_9%,var(--inv-surface))] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-(--inv-accent)";
const CHOICE_INPUT = "absolute inset-0 size-full cursor-pointer appearance-none opacity-0";
const CHOICE_GLYPH =
  "flex size-[1.9rem] items-center justify-center rounded-full border border-(color:--inv-accent)/40 text-(color:--inv-accent) opacity-40 transition-opacity motion-reduce:transition-none group-has-checked:border-(--inv-accent) group-has-checked:opacity-100";
const CHOICE_TEXT = "text-[0.95rem] leading-tight font-medium text-(color:--inv-ink)";

const REPLY_FRAME =
  "pointer-events-none absolute inset-[9px] border border-dashed border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)]";

const TIMELINE = "mt-2 flex flex-col";
const TIMELINE_ROW =
  "grid grid-cols-[2.9rem_1.6rem_1fr] items-start gap-3 border-b border-[color-mix(in_srgb,var(--inv-decoration-two)_45%,transparent)] py-3 last:border-b-0";
const TIMELINE_TIME =
  "pt-1 text-right text-[0.95rem] leading-none font-medium text-(color:--inv-accent) tabular-nums";
const TIMELINE_RAIL = "flex flex-col items-center self-stretch";
const TIMELINE_LINE = "mt-1 w-px flex-1 bg-(--inv-decoration-one)";
const TIMELINE_TITLE = "text-[1rem] leading-tight font-medium break-words text-(color:--inv-ink)";
const TIMELINE_PLACE = "mt-0.5 text-[0.9rem] leading-snug text-(color:--inv-ink)";
const TIMELINE_LINK =
  "mt-1 inline-flex min-h-11 min-w-11 items-center text-[0.6rem] font-medium tracking-[0.17em] uppercase text-(color:--inv-accent) underline underline-offset-4";
const STOP_DOT =
  "flex size-6 shrink-0 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--inv-decoration-one)_60%,transparent)] bg-(--inv-surface) text-(color:--inv-accent)";

const STORE_LIST = "mt-3 flex flex-col gap-2.5";
const STORE_ROW =
  "grid grid-cols-[1fr_auto] items-center gap-3 border border-[color-mix(in_srgb,var(--inv-decoration-two)_75%,transparent)] bg-(--inv-surface) px-3.5 py-3 shadow-[0_4px_10px_-8px_color-mix(in_srgb,var(--inv-ink)_55%,transparent)]";
const STORE_NAME =
  "text-[0.6rem] leading-tight font-medium tracking-[0.22em] uppercase text-(color:--inv-accent)";
const STORE_REFERENCE = "mt-1 text-[1rem] leading-tight text-(color:--inv-ink)";
const TRANSFER =
  "mt-4 border-t border-[color-mix(in_srgb,var(--inv-decoration-two)_60%,transparent)] pt-4";
const TRANSFER_TITLE =
  "text-center text-[0.6rem] font-medium tracking-[0.28em] uppercase text-(color:--inv-accent)";
const TRANSFER_ROW = "flex items-baseline justify-between gap-3 py-1.5 text-[0.95rem]";
const TRANSFER_LABEL = "text-(color:--inv-ink)";
const TRANSFER_VALUE = "text-right font-medium break-words text-(color:--inv-ink)";
const TRANSFER_CLABE =
  "text-right font-medium break-all text-(color:--inv-ink) tracking-[0.06em] tabular-nums";

const HOTEL_LIST = "mt-3 flex flex-col gap-3";
const HOTEL_CARD =
  "relative grid grid-cols-[minmax(0,1fr)_3.6rem] gap-3 border border-[color-mix(in_srgb,var(--inv-decoration-two)_75%,transparent)] bg-(--inv-surface) px-3.5 py-3.5";
const HOTEL_NAME = "text-[1rem] leading-tight font-medium break-words text-(color:--inv-ink)";
const HOTEL_BADGE =
  "shrink-0 border border-[color-mix(in_srgb,var(--inv-decoration-one)_60%,transparent)] px-2 py-0.5 text-[0.55rem] font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)";
const HOTEL_LINE = "mt-1.5 text-[0.9rem] leading-snug break-words text-(color:--inv-ink)";
const HOTEL_GROUP =
  "mt-2.5 flex items-baseline justify-between gap-3 border-t border-dashed border-[color-mix(in_srgb,var(--inv-decoration-two)_60%,transparent)] pt-2 text-[0.7rem] text-(color:--inv-ink)";
const HOTEL_GROUP_VALUE = "font-medium tracking-[0.06em] break-all text-(color:--inv-accent)";
const HOTEL_ACTIONS = "mt-3 flex flex-wrap gap-2";

const MATTE =
  "mt-3 bg-[linear-gradient(150deg,var(--inv-decoration-one),color-mix(in_srgb,var(--inv-decoration-one)_55%,var(--inv-surface))_60%,var(--inv-decoration-one))] p-2.5";
const MATTE_INNER = "bg-(--inv-soft) p-2";

/*
 * The record sleeve (S2, T1b): the artboard's compact square, 60 % of the insert's content width, standing at the left
 * of the paper with the disc peeking out to its right and reaching, but never crossing, the paper's content edge — the
 * proportions of the artboard's own LP wrap (its sleeve is 58 % of the sheet and its vinyl ends at the opposite margin).
 */
const SLEEVE = "relative mt-4 aspect-square w-[60%]";
const SLEEVE_INNER =
  "relative z-10 flex size-full flex-col items-center justify-center overflow-hidden border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)] bg-[color-mix(in_srgb,var(--inv-decoration-two)_30%,var(--inv-surface))] p-3";
const SLEEVE_DISC =
  "absolute top-0 left-[66%] size-full rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--inv-soft)_92%,var(--inv-surface))_0_14%,color-mix(in_srgb,var(--inv-ink)_84%,var(--inv-surface))_15%_100%)] shadow-[0_8px_16px_-10px_color-mix(in_srgb,var(--inv-ink)_70%,transparent)] opacity-90";
const MUSIC_COVER = "relative h-full w-full object-cover";
const MUSIC_TITLE =
  "mt-2 text-center text-[1.2rem] leading-tight text-(color:--inv-ink) [overflow-wrap:anywhere]";

const GALLERY_GRID = "mt-3 grid grid-cols-2 gap-3";
const GALLERY_TILE =
  "relative block min-h-11 min-w-11 bg-(--inv-surface) p-1.5 shadow-[0_5px_12px_-8px_color-mix(in_srgb,var(--inv-ink)_60%,transparent)]";
const GALLERY_IMAGE = "h-auto w-full";
const TAPE =
  "absolute -top-1.5 left-1/2 h-3.5 w-11 -translate-x-1/2 bg-[color-mix(in_srgb,var(--inv-decoration-two)_52%,var(--inv-surface))] opacity-85";

const PASS_LABEL = "text-[0.55rem] font-medium tracking-[0.2em] uppercase text-(color:--inv-ink)";
const PASS_VALUE = "mt-0.5 text-[1.4rem] leading-none font-medium text-(color:--inv-ink)";
const PASS_TABLE_VALUE = "mt-0.5 text-[2rem] leading-none font-medium text-(color:--inv-accent)";
const PASS_TEAR =
  "mt-5 border-t border-dashed border-[color-mix(in_srgb,var(--inv-decoration-one)_65%,transparent)] pt-3";
const PASS_IMAGE = "h-auto w-full bg-(--inv-surface) p-1";
const PASS_GRID = "mt-3 grid grid-cols-[7.5rem_1fr] items-center gap-4";
const PASS_HINT = "text-center text-[0.6rem] tracking-[0.14em] uppercase text-(color:--inv-ink)";
const NOTCH = "pointer-events-none absolute size-2.5 rounded-full bg-(--inv-background)";

const GUESTBOOK_LIST = "mt-3 flex flex-col gap-2.5";
const GUESTBOOK_NOTE =
  "relative border border-[color-mix(in_srgb,var(--inv-decoration-two)_75%,transparent)] bg-[color-mix(in_srgb,var(--inv-surface)_70%,var(--inv-soft))] px-3.5 py-3";
const GUESTBOOK_MESSAGE =
  "text-[0.95rem] leading-relaxed whitespace-pre-line break-words text-(color:--inv-ink)";
const GUESTBOOK_SIGNATURE = "mt-1.5 text-[1.1rem] leading-tight text-(color:--inv-accent)";

const ALBUM_GRID = "mt-3 grid grid-cols-3 gap-1.5";
const ALBUM_TILE =
  "overflow-hidden border border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] bg-(--inv-surface) p-0.5";
const ALBUM_IMAGE = "aspect-square w-full rounded-none object-cover";

const PLACE_LIST = "mt-4 flex flex-col gap-4";
const PLACE_LABEL =
  "text-[0.55rem] font-medium tracking-[0.28em] uppercase text-(color:--inv-accent)";
const PLACE_NAME =
  "mt-1 text-[1.15rem] leading-tight font-medium break-words text-(color:--inv-ink)";
const PLACE_ADDRESS = "mt-0.5 text-[0.9rem] leading-snug text-(color:--inv-ink)";

const PREVIEW_SECTION = "flex flex-col gap-2";
const PREVIEW_BADGE =
  "inline-flex items-center gap-1.5 self-end border border-(--inv-accent) px-2.5 py-1 text-[0.6rem] font-medium tracking-[0.17em] uppercase text-(color:--inv-accent)";
// Wraps the plan stamp under a long feature name on a narrow phone instead of widening the insert.
const PREVIEW_LOCKED_HEAD = "flex flex-wrap items-start justify-between gap-x-3 gap-y-1";
const PREVIEW_LOCKED_BADGE =
  "inline-flex shrink-0 items-center gap-1.5 border border-dashed border-(color:--inv-accent) px-2.5 py-1 text-[0.6rem] font-medium tracking-[0.17em] uppercase text-(color:--inv-accent)";
const PREVIEW_NOTE =
  "text-center text-[0.55rem] font-medium tracking-[0.28em] uppercase text-(color:--inv-accent)";

/** The look of a plain part of the default skin: its own class and nothing else. */
export function plainLook(className: string): FeatureLook {
  return { className, attrs: {}, style: {}, arrow: null };
}

/** The ribbon or the stamped label of the suite, with the mark that tells the two apart. */
function stationeryAction(primary: boolean, extra?: string): FeatureLook {
  const base = primary ? RIBBON : STAMP;

  return {
    className: extra === undefined ? base : `${base} ${extra}`,
    attrs: { "data-action": primary ? "primary" : "secondary" },
    style: { style: primary ? RIBBON_STYLE : STAMP_STYLE },
    arrow: null,
  };
}

/** One hairline-with-diamond of an engraved heading; the right one is the mirrored drawing. */
function flourish(side: "left" | "right"): ReactElement {
  return createElement(
    "svg",
    {
      key: `flourish-${side}`,
      viewBox: "0 0 28 8",
      "aria-hidden": "true",
      focusable: "false",
      "data-flourish": side,
      className: `h-2 w-7 shrink-0 text-(color:--inv-decoration-one)${side === "right" ? " -scale-x-100" : ""}`,
    },
    createElement("path", { d: "M0 4h17", fill: "none", stroke: "currentColor", strokeWidth: "1" }),
    createElement("path", { d: "M20 4l3.2-2.6L26.4 4l-3.2 2.6z", fill: "currentColor" }),
  );
}

/** One heading of the suite: the words between the two flourishes of the engraved rule. */
function engraved(
  className: string,
  style: CSSProperties,
  text: string,
  attrs: Record<string, string> = {},
): ReactElement {
  return createElement(
    "h3",
    { ...attrs, className: `flex items-center justify-center gap-2.5 ${className}`, style },
    flourish("left"),
    createElement("span", { key: "text", className: "min-w-0 px-0.5" }, text),
    flourish("right"),
  );
}

/** The four glyphs of the programme: the rings, a glass, a camera, and a note, one per stop in the owner's order. */
const STOP_GLYPHS: readonly string[] = [
  "M4.6 9.4a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0M8.4 9.4a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0",
  "M6.4 3.2h5.2l-.5 5a2.1 2.1 0 01-4.2 0zM9 10.4V14.8M6.8 14.8h4.4",
  "M3.4 6.8h2l1-1.6h5.2l1 1.6h2v7H3.4zM9 8.5a1.9 1.9 0 100 3.8 1.9 1.9 0 000-3.8",
  "M7 12.6V5l5.6-1.2v7M7 12.6a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0M12.6 11a1.5 1.5 0 103 0 1.5 1.5 0 00-3 0",
];

/**
 * The month calendar of the suite (refine S3): a ruled head with the month in small caps and the year beside it, and
 * the days set in the insert's own lining numerals with the great day inside a heart filled from the paper.
 */
export const STATIONERY_MONTH: MonthCalendarLook = {
  rootClassName: "mt-4",
  rootStyle: BODY,
  headClassName:
    "flex items-baseline justify-between gap-3 border-b border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)] pb-1.5",
  monthClassName:
    "text-[0.6rem] leading-none font-medium tracking-[0.24em] uppercase text-(color:--inv-accent)",
  yearClassName: "text-[0.7rem] leading-none tracking-[0.16em] text-(color:--inv-ink)",
  gridClassName: "mt-1.5 grid grid-cols-7 gap-y-0.5",
  weekdayClassName:
    "pb-1 text-center text-[0.5rem] leading-none font-medium tracking-[0.08em] uppercase text-(color:--inv-ink)",
  dayClassName:
    "relative grid min-h-7 place-items-center text-[0.8rem] leading-none text-(color:--inv-ink) tabular-nums",
  eventDayClassName: "font-semibold text-(color:--inv-accent)",
  numberClassName: "relative z-10",
  // An SVG is a replaced element: its own ratio wins over the insets, so the heart states its box in percentages.
  heartClassName:
    "pointer-events-none absolute top-[6%] left-[14%] h-[88%] w-[72%] text-(color:--inv-accent) fill-[color-mix(in_srgb,var(--inv-decoration-two)_62%,var(--inv-surface))]",
};

/**
 * The QR of a store (refine S6): the suite's framed code, printed under the row with the one line that says what it
 * opens. It is a picture of the store's page and never a second link.
 */
export const STATIONERY_QR: GiftQrLook = {
  rootClassName:
    "col-span-2 mt-1 flex items-center gap-3 border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)] px-2.5 py-2",
  frameClassName: "shrink-0 bg-(--inv-surface) p-1",
  imageClassName: "size-[4.5rem]",
  noteClassName:
    "text-[0.55rem] leading-tight font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)",
  noteStyle: LABEL_FACE,
};

/** The stationery skin of the shared features block (S2, S3, S6). */
export const STATIONERY: FeaturesPresentation = {
  kind: "stationery",
  block: {
    className: "relative flex flex-col gap-5",
    attrs: { "data-skin": "stationery" },
    titleClassName:
      "text-center text-[1.05rem] leading-tight font-medium tracking-[0.3em] uppercase text-(color:--inv-ink)",
    titleStyle: LABEL_FACE,
    decoration: createElement(
      "span",
      {
        key: "rule",
        "aria-hidden": "true",
        className: "mx-auto mt-1 flex h-2 w-28 items-center text-(color:--inv-decoration-one)",
      },
      createElement(
        "svg",
        { viewBox: "0 0 112 8", className: "h-2 w-full", focusable: "false" },
        createElement("path", { d: "M0 4h42", stroke: "currentColor", strokeWidth: "1" }),
        createElement("path", { d: "M56 0.6l3.4 3.4L56 7.4 52.6 4z", fill: "currentColor" }),
        createElement("path", { d: "M70 4h42", stroke: "currentColor", strokeWidth: "1" }),
      ),
    ),
  },
  card: (options, ...children) => {
    const base = options.soft === true ? SOFT_CARD : CARD;
    const className = options.extra === undefined ? base : `${base} ${options.extra}`;
    const decorations: ReactNode[] = [];

    if (options.tab !== "") {
      decorations.push(
        createElement(
          "p",
          { key: "tab", "data-tab": "", "aria-hidden": "true", className: TAB },
          options.tab,
        ),
      );
    }
    decorations.push(
      createElement("span", {
        key: "frame-outer",
        "data-frame": "outer",
        "aria-hidden": "true",
        className: FRAME_OUTER,
      }),
      createElement("span", {
        key: "frame-inner",
        "data-frame": "inner",
        "aria-hidden": "true",
        className: FRAME_INNER,
      }),
    );

    return createElement(
      "div",
      {
        key: options.key,
        "data-feature": options.feature,
        ...options.attrs,
        "data-skin": "stationery",
        "data-insert": options.feature,
        className,
        style: PAPER,
      },
      ...decorations,
      ...children,
    );
  },
  heading: {
    title: (text) => engraved(TITLE, LABEL_FACE, text),
    sectionTitle: (text) => engraved(SECTION_TITLE, LABEL_FACE, text),
    spacedTitle: (text) => engraved(`${SECTION_TITLE} mt-2`, LABEL_FACE, text),
    // A guest's name is a name, not a label: the suite sets it in the theme's display face, as the artboard sets the
    // holder of a ticket in its script, and it is never letterspaced.
    name: (text) => engraved(SECTION_NAME, DISPLAY_FONT, text, { "data-heading": "name" }),
    lockedName: (text) => engraved(`${TITLE} mt-1`, LABEL_FACE, text),
    kicker: (text) => createElement("p", { className: KICKER }, text),
  },
  text: {
    hintClassName: HINT,
    hintStyle: BODY,
    noteClassName: NOTE,
    noteStyle: BODY_ITALIC,
    actionsClassName: "mt-3 flex flex-wrap items-center justify-center gap-2.5",
  },
  action: stationeryAction,
  form: {
    className: FORM,
    labelClassName: FIELD_LABEL,
    labelStyle: {},
    fieldClassName: FIELD,
    fieldStyle: BODY,
    textAreaClassName: `${FIELD} min-h-24 resize-y`,
    dietaryAreaClassName: `${FIELD} min-h-16 resize-y`,
    radioLabelClassName: RADIO_LABEL,
    radioClassName: RADIO,
    honeypotClassName: HONEYPOT,
    choiceFieldsetClassName: CHOICE_FIELDSET,
    companionFieldsetClassName:
      "mt-1 flex flex-col gap-2 border-t border-dashed border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] pt-3",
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
        createElement("span", { className: CHOICE_TEXT, style: BODY }, options.label),
      ),
  },
  itinerary: {
    listClassName: TIMELINE,
    rowClassName: TIMELINE_ROW,
    timeClassName: TIMELINE_TIME,
    timeStyle: {},
    railClassName: TIMELINE_RAIL,
    lineClassName: TIMELINE_LINE,
    bodyClassName: "flex flex-col",
    titleClassName: TIMELINE_TITLE,
    titleStyle: BODY,
    placeClassName: TIMELINE_PLACE,
    placeStyle: BODY_ITALIC,
    linkClassName: TIMELINE_LINK,
    linkArrow: null,
    fold: () =>
      createElement("span", {
        key: "fold",
        "data-fold": "",
        "aria-hidden": "true",
        className:
          "relative -mx-1 mt-3 block h-3 border-b border-[color-mix(in_srgb,var(--inv-decoration-two)_70%,transparent)] bg-[linear-gradient(to_bottom,color-mix(in_srgb,var(--inv-decoration-two)_28%,transparent),transparent)]",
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
          { viewBox: "0 0 18 18", className: "size-3.5", focusable: "false" },
          createElement("path", {
            d: STOP_GLYPHS[options.index % STOP_GLYPHS.length],
            fill: "none",
            stroke: "currentColor",
            strokeWidth: "1.3",
            strokeLinecap: "round",
            strokeLinejoin: "round",
          }),
        ),
      ),
  },
  gift: {
    listClassName: STORE_LIST,
    rowClassName: STORE_ROW,
    // The owner asked for every card straight (refine L2, S1): the rows sit aligned to the insert.
    rowStyle: () => ({}),
    nameClassName: STORE_NAME,
    nameStyle: {},
    monogram: undefined,
    referenceClassName: STORE_REFERENCE,
    referenceStyle: BODY,
    storeLink: stationeryAction(false),
    transferClassName: TRANSFER,
    transferTitleClassName: TRANSFER_TITLE,
    rowStyleClass: TRANSFER_ROW,
    labelClassName: TRANSFER_LABEL,
    valueClassName: TRANSFER_VALUE,
    clabeClassName: TRANSFER_CLABE,
    stampedCopy: true,
    outlinedCopy: false,
    scenesCopy: false,
    qr: STATIONERY_QR,
  },
  month: STATIONERY_MONTH,
  lodging: {
    listClassName: HOTEL_LIST,
    listAttrs: () => ({}),
    cardClassName: HOTEL_CARD,
    cardStyle: () => ({}),
    figure: undefined,
    bodyClassName: "min-w-0",
    nameClassName: HOTEL_NAME,
    nameStyle: BODY,
    badgeClassName: HOTEL_BADGE,
    lineClassName: HOTEL_LINE,
    lineStyle: BODY,
    groupClassName: HOTEL_GROUP,
    groupValueClassName: HOTEL_GROUP_VALUE,
    actionsClassName: HOTEL_ACTIONS,
    bookAction: (primary) => stationeryAction(primary, "flex-1"),
    directionsAction: stationeryAction(false, "flex-1"),
    transportClassName:
      "mt-3 border-t border-[color-mix(in_srgb,var(--inv-decoration-two)_60%,transparent)] pt-3 text-center",
    transportTitleClassName:
      "text-center text-[1.1rem] leading-tight font-medium text-(color:--inv-ink)",
    stamp: () =>
      createElement(
        "div",
        {
          key: "stamp-side",
          "aria-hidden": "true",
          className: "flex flex-col items-center gap-2",
        },
        createElement(
          "span",
          {
            "data-stamp": "",
            className:
              "flex h-14 w-12 items-center justify-center border border-dashed border-[color-mix(in_srgb,var(--inv-decoration-one)_60%,transparent)] text-(color:--inv-accent)",
          },
          createElement(
            "svg",
            { viewBox: "0 0 26 30", className: "h-7 w-6", focusable: "false" },
            createElement("path", {
              d: "M4 27V13l9-6 9 6v14M8 27v-7h10v7M4 27h18",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: "1.2",
              strokeLinejoin: "round",
            }),
          ),
        ),
        createElement(
          "span",
          {
            className:
              "flex size-10 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--inv-decoration-two)_80%,transparent)] text-[0.4rem] leading-tight font-medium tracking-[0.1em] uppercase text-(color:--inv-accent)",
            "aria-hidden": "true",
          },
          // A postmark carries no words, so the stamp reads the same for a boda, a XV años and in English.
          "✻",
        ),
      ),
  },
  livestream: {
    matteClassName: MATTE,
    matteInnerClassName: MATTE_INNER,
  },
  music: {
    sleeveClassName: SLEEVE,
    sleeveInnerClassName: SLEEVE_INNER,
    coverClassName: MUSIC_COVER,
    titleClassName: MUSIC_TITLE,
    titleStyle: DISPLAY_FONT,
    disc: () =>
      createElement("span", {
        key: "disc",
        "aria-hidden": "true",
        className: SLEEVE_DISC,
      }),
    strip: undefined,
    action: stationeryAction(true),
  },
  whatsapp: {
    action: stationeryAction(true),
  },
  gallery: {
    gridClassName: GALLERY_GRID,
    gridAttrs: () => ({}),
    tileClassName: GALLERY_TILE,
    tileStyle: () => ({}),
    imageClassName: GALLERY_IMAGE,
    tape: () =>
      createElement("span", {
        key: "tape",
        "data-tape": "",
        "aria-hidden": "true",
        className: TAPE,
      }),
  },
  pass: {
    labelClassName: PASS_LABEL,
    valueClassName: PASS_VALUE,
    tableValueClassName: PASS_TABLE_VALUE,
    valueStyle: DISPLAY_FONT,
    tearClassName: PASS_TEAR,
    imageClassName: PASS_IMAGE,
    gridClassName: PASS_GRID,
    hintClassName: PASS_HINT,
    hintStyle: {},
    cardExtra: undefined,
    perforation: () => [
      createElement("span", {
        key: "notch-left",
        "data-perforation": "",
        "aria-hidden": "true",
        className: `${NOTCH} top-[62%] -left-[5px]`,
      }),
      createElement("span", {
        key: "notch-right",
        "data-perforation": "",
        "aria-hidden": "true",
        className: `${NOTCH} top-[62%] -right-[5px]`,
      }),
    ],
  },
  guestbook: {
    listClassName: GUESTBOOK_LIST,
    noteClassName: GUESTBOOK_NOTE,
    noteStyle: () => ({}),
    messageClassName: GUESTBOOK_MESSAGE,
    messageStyle: BODY_ITALIC,
    signatureClassName: GUESTBOOK_SIGNATURE,
    signatureStyle: DISPLAY_FONT,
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
    // The venue's name is read, not admired: the line's text face, as the artboard sets its place names (T1b).
    nameStyle: BODY,
    addressClassName: PLACE_ADDRESS,
    addressStyle: BODY,
  },
  preview: {
    sectionClassName: PREVIEW_SECTION,
    badgeClassName: PREVIEW_BADGE,
    badgeStyle: STAMP_STYLE,
    lockedCard: (options, ...children) => STATIONERY.card({ ...options, soft: true }, ...children),
    headClassName: PREVIEW_LOCKED_HEAD,
    badgeLockedClassName: PREVIEW_LOCKED_BADGE,
    unlock: stationeryAction(true, "mt-3"),
    noteClassName: PREVIEW_NOTE,
  },
};

/** The countdown look of the suite: the grid of four designed cells the artboard draws (S2). */
export interface CountdownSkin {
  readonly root: string;
  readonly note: string;
  readonly groups: string;
  readonly cell: string;
  readonly value: string;
  /** The face of the numbers: today's look sets the theme's display face, the suite its own text face (T1b). */
  readonly valueStyle?: CSSProperties;
  readonly unit: string;
  /** Whether this look counts the seconds (refine S2): the island then re-reads the clock every second. */
  readonly seconds: boolean;
}

export const STATIONERY_COUNTDOWN: CountdownSkin = {
  // Four cells, one per unit: the suite counts the seconds (refine S2).
  root: "mt-3 grid grid-cols-4 gap-1.5",
  note: "col-span-4 text-center text-[0.95rem] font-medium text-(color:--inv-ink)",
  groups: "contents",
  cell: "border border-[color-mix(in_srgb,var(--inv-decoration-one)_45%,transparent)] bg-[color-mix(in_srgb,var(--inv-surface)_80%,var(--inv-soft))] px-1 py-2.5 text-center",
  value:
    "block text-[1.55rem] leading-none font-medium lining-nums tabular-nums text-(color:--inv-accent)",
  // The artboard sets its numerals in a lining face, and the suite never borrows the theme's display face for them:
  // in the theme whose display face is the line's script, a «252» reads as a squiggle (T1b).
  valueStyle: BODY,
  unit: "mt-1.5 block text-[0.5rem] font-medium tracking-[0.18em] uppercase text-(color:--inv-ink)",
  // The suite counts the seconds, so the insert is alive while a guest looks at it (refine S2).
  seconds: true,
};

/** The box of the map when the insert asks for its scalloped edge (S2): the sheet's own bottom is cut into stamps. */
export const STATIONERY_MAP = {
  wrapper: "mt-4",
  box: "relative h-56 w-full overflow-hidden bg-(--inv-soft)",
  boxStyle: {
    maskImage: "radial-gradient(circle at 50% 100%, transparent 5.2px, var(--inv-ink) 5.8px)",
    maskSize: "12px 100%",
    maskRepeat: "repeat-x",
    WebkitMaskImage: "radial-gradient(circle at 50% 100%, transparent 5.2px, var(--inv-ink) 5.8px)",
    WebkitMaskSize: "12px 100%",
    WebkitMaskRepeat: "repeat-x",
  } satisfies CSSProperties,
  attribution: "mt-2 text-center text-[0.6rem] tracking-[0.1em] uppercase text-(color:--inv-ink)",
} as const;

/** The look of the copy button when the registry asks for the stamped label of the suite (S2). */
export const STATIONERY_COPY_LABEL =
  "mt-3 inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border border-(--inv-accent) px-4 text-[0.6rem] font-medium tracking-[0.17em] uppercase text-(color:--inv-accent) shadow-[inset_0_0_0_3px_var(--inv-surface),inset_0_0_0_4px_color-mix(in_srgb,var(--inv-accent)_34%,transparent)]";
