import { type CSSProperties, createElement, type ReactElement, useId } from "react";

import type { EventFacts } from "../../../../lib/invitation-features/event-facts.ts";
import { type GalleryPhoto, galleryPhotoAlt } from "../../../../lib/invitation-features/gallery.ts";
import type {
  FeatureSectionId,
  InvitationFeatures,
} from "../../../../lib/invitation-features/invitation-features.ts";
import type { Locale } from "../../../../lib/i18n/locale.ts";
import {
  rendererClockTime,
  rendererDateParts,
  rendererLongDate,
  rendererTextsFor,
} from "../../../../lib/i18n/renderer-texts.ts";
import {
  ELEGANT_TEXT_FONT,
  type ElegantTheme,
  type ElegantThemeKey,
  ORNAMENTAL_NAME_FONT,
} from "../../../../lib/renderers/elegant-themes.ts";
import { InvitationFeaturesBlock } from "../../invitation-features/invitation-features-block.ts";
import { ElegantOrnament } from "../elegant-arch/elegant-ornament.ts";
import { TEXT_ITALIC_STYLE, TEXT_STRONG_STYLE, TEXT_STYLE } from "../elegant-arch/elegant-text.ts";
import type { ArchMessage, ArchNameRow, ArchPlace } from "../elegant-arch/arch-layout.ts";
import { DecorationZone } from "../illustrations/decoration.ts";
import {
  BACKGROUND_LAYER,
  displayFontStyle,
  INVITATION_ROOT,
  themeStyle,
} from "../themed/theme.ts";
import {
  ButterflyGlyph,
  CrestPair,
  EnvelopeStamp,
  DressArt,
  FloralCrown,
  Flourish,
  LaceFrame,
  OliveSprig,
  RingsGlyph,
  StationeryCorner,
  type StationeryCornerName,
} from "./stationery-art.ts";

/*
 * The stationery layout of the elegant line (T2; S1, S3, S6), «Papelería en capas»: the invitation as a
 * suite of paper seen from above — a sealed envelope, a main card with a double gold rule and engraved
 * corners, the photo as a framed print, a message slip, the family card with its crest, the ceremony and
 * reception card, one insert per detail, and a closing seal. The two formal occasions share this component
 * because they share one visual direction; each keeps its own folder, parser, and copy, and passes the same
 * typed view model.
 *
 * Every color, the display font, and the ornament come from the theme through CSS variables, so one layout
 * serves all eight themes. The names are set in the script face `ORNAMENTAL_NAME_FONT` decides per theme;
 * the day, the monogram, and the seal in the theme's display face; and every text a guest reads at length in
 * the line's shared text face (`elegant-text.ts`). Decoration is always its own `aria-hidden` block, so no
 * ornament ever sits behind a letter, and there is no client script: the sealed envelope at the top is a
 * poster, and the page-level opening animation stays the page's own.
 */

const h = createElement;

/** The smallest text of the suite, at the tracked sizes the artboard uses. */
const KICKER = "text-[0.62rem] font-medium uppercase tracking-[0.3em] text-(color:--inv-accent)";
const ROW_LABEL = "text-[0.6rem] font-medium uppercase tracking-[0.24em] text-(color:--inv-accent)";
/** A block's title: two hairlines of the first decoration color finial the words (S1). */
const SECTION_TITLE =
  "flex items-center justify-center gap-3 text-[0.66rem] font-medium uppercase tracking-[0.3em] text-(color:--inv-accent) before:h-px before:w-7 before:bg-(--inv-decoration-one) after:h-px after:w-7 after:bg-(--inv-decoration-one)";
/** One insert of the suite: a sheet of paper with its own padding. */
const INSERT = "relative bg-(--inv-surface) px-5 py-7";
/** The tab glued to the top edge of a slip, as a stationer marks the sheet behind it (S1). */
const TAB =
  "absolute -top-2.5 left-4 rounded-none border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)] bg-(--inv-soft) px-2 py-1 text-[0.5rem] font-medium uppercase tracking-[0.2em] text-(color:--inv-accent)";

/** The paper tooth of every sheet: two offset dot grids and the theme's own warm cast, never a ruled grid. */
const PAPER_STYLE: CSSProperties = {
  backgroundImage: [
    "radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--inv-ink) 3%, transparent) 0.45px, transparent 0.8px)",
    "radial-gradient(circle at 2px 3px, color-mix(in srgb, var(--inv-decoration-two) 12%, transparent) 0.5px, transparent 0.9px)",
    "radial-gradient(120% 70% at 18% 0%, color-mix(in srgb, var(--inv-decoration-two) 16%, transparent), transparent 62%)",
  ].join(", "),
  backgroundSize: "3px 3px, 7px 7px, auto",
};

/** The paper shadow of an insert: the theme's ink at a low mix, with no literal color. */
const INSERT_STYLE: CSSProperties = {
  boxShadow:
    "0 1px 0 color-mix(in srgb, var(--inv-ink) 5%, transparent), 0 16px 30px -22px color-mix(in srgb, var(--inv-ink) 45%, transparent)",
};

/** A sheet laid straight on the column: no insert, print, or seal of the suite is tilted (S1, L2). */

/** The envelope's closed flap: a triangle of the soft color over the body, drawn with a clip path. */
const FLAP_STYLE: CSSProperties = {
  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
};

/** The two creases of an envelope face, read from the artboard: the left and the right fold meet at the middle. */
const FOLD_LEFT_STYLE: CSSProperties = {
  backgroundImage:
    "linear-gradient(to bottom right, transparent 49.5%, color-mix(in srgb, var(--inv-soft) 60%, var(--inv-surface)) 50%)",
};
const FOLD_RIGHT_STYLE: CSSProperties = {
  backgroundImage:
    "linear-gradient(to bottom left, transparent 49.5%, color-mix(in srgb, var(--inv-soft) 45%, var(--inv-surface)) 50%)",
};

/** The wax seal: an uneven disc of the theme's accent, with the monogram in its contrast partner. */
const WAX_STYLE: CSSProperties = {
  borderRadius: "47% 53% 46% 54% / 52% 48% 55% 45%",
  boxShadow:
    "0 4px 9px -3px color-mix(in srgb, var(--inv-ink) 55%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--inv-ink) 30%, transparent)",
};

/** The four corners of the main card, each with the engraved filigree reflected into it. */
const CORNERS: ReadonlyArray<{ corner: StationeryCornerName; position: string }> = [
  { corner: "tl", position: "top-2 left-2" },
  { corner: "tr", position: "top-2 right-2" },
  { corner: "bl", position: "bottom-2 left-2" },
  { corner: "br", position: "bottom-2 right-2" },
];

/** The art of the occasion: a wedding draws olives and rings, an XV años a crown and a butterfly (S1). */
export type StationeryCelebration = "couple" | "quinceanera";

export interface StationeryLayoutProperties {
  /** The allow-listed renderer key this view belongs to, as the markup exposes it. */
  readonly componentKey: string;
  readonly theme: ElegantTheme;
  /** The theme key, so the markup carries `data-theme` and a test can pin it. */
  readonly themeKey: ElegantThemeKey;
  /** Which occasion the art belongs to (S1). */
  readonly celebration: StationeryCelebration;
  readonly ariaLabel: string;
  readonly kicker: string;
  /** The celebrant's name, or the couple's two names in the order the couple chose. */
  readonly names: readonly string[];
  readonly date: string;
  readonly photoAlt: string;
  /** The ceremony, or absent when the customer switched that section off (S8.3). */
  readonly ceremony?: ArchPlace;
  /** The reception, or absent when the customer switched that section off (S8.3). */
  readonly reception?: ArchPlace;
  readonly family: readonly ArchNameRow[];
  /** The dress code, or absent when the customer switched it off or the invitation has none (S8.3). */
  readonly dressCode?: string;
  /** The gift registry line, gated by the API like the arch layout's own block (F7; S7). */
  readonly giftRegistry?: string;
  /** The message, or absent when the customer switched that section off (S8.3). */
  readonly message?: ArchMessage;
  /** Who confirms attendance, or absent when the customer switched that section off (S8.3). */
  readonly rsvpContact?: string;
  readonly mainPhoto?: string;
  readonly features?: InvitationFeatures;
  readonly facts: EventFacts;
  readonly calendarHref?: string;
  /** The locale the guest page renders (F14; L19.2); absent reads as Spanish. */
  readonly locale?: Locale;
}

/** The script face of the names, the envelope, and the signature, at its single licensed weight. */
function scriptStyle(themeKey: ElegantThemeKey, size: string, lineHeight = 1.06): CSSProperties {
  const script = ORNAMENTAL_NAME_FONT[themeKey];

  return {
    fontFamily: `var(${script.fontVariable}), ${script.fontFallback}`,
    fontWeight: 400,
    fontSize: size,
    lineHeight,
    letterSpacing: "0.01em",
  };
}

/**
 * The face the day of the date plate is set in. It is the theme's display face, except in the theme whose
 * display face is the line's script — a script number reads as a squiggle — where the day takes the line's
 * text face instead, exactly as the artboard sets its numerals role (S1, S3).
 */
function numeralsStyle(theme: ElegantTheme, themeKey: ElegantThemeKey): CSSProperties {
  if (ORNAMENTAL_NAME_FONT[themeKey].fontVariable === theme.fontVariable) {
    return {
      fontFamily: `var(${ELEGANT_TEXT_FONT.fontVariable}), ${ELEGANT_TEXT_FONT.fontFallback}`,
      fontWeight: 600,
      fontVariantNumeric: "lining-nums",
    };
  }

  // Lining figures always: the display faces of the line default to old-style ones, where a «15» reads «I5».
  return { ...displayFontStyle(theme), fontVariantNumeric: "lining-nums" };
}

/** The initials of the suite, as a stationer would engrave them: «V», or «A·D» for a couple. */
function monogramOf(names: readonly string[]): string {
  return names
    .map((name) => (name.trim().charAt(0) || "").toUpperCase())
    .filter((initial) => initial !== "")
    .join("·");
}

/** The names of the lockup, joined by the locale's own «y»/«and», set in the theme's script face. */
function nameLockup(
  themeKey: ElegantThemeKey,
  id: string,
  names: readonly string[],
  join: string,
): ReactElement {
  const children: ReactElement[] = [];

  names.forEach((name, index) => {
    if (index > 0) {
      children.push(
        h(
          "span",
          {
            key: `join-${index}`,
            "data-name-join": "",
            className: "my-1 block text-[0.42em] leading-none text-(color:--inv-decoration-one)",
            style: TEXT_ITALIC_STYLE,
          },
          join,
        ),
      );
    }
    children.push(h("span", { key: `name-${index}`, className: "block break-words" }, name));
  });

  return h(
    "h1",
    {
      id,
      "data-name-lockup": "",
      className: "mt-4 text-(color:--inv-ink)",
      style: scriptStyle(themeKey, "clamp(2.3rem, 9.8vw, 3rem)"),
    },
    children,
  );
}

/** The medallion of the crest: the initials inside two engraved rings, on the theme's own surface. */
function monogram(theme: ElegantTheme, initials: string): ReactElement | null {
  if (initials === "") {
    return null;
  }

  return h(
    "span",
    {
      "data-monogram": "",
      className:
        "relative grid size-[3.6rem] shrink-0 place-items-center rounded-full border border-(--inv-decoration-one) bg-(--inv-surface) leading-none text-(color:--inv-accent)",
      style: { ...displayFontStyle(theme), fontSize: "1.15rem", letterSpacing: "0.04em" },
    },
    initials,
    h("span", {
      key: "ring",
      "aria-hidden": "true",
      className:
        "pointer-events-none absolute inset-[4px] rounded-full border border-(--inv-decoration-two)",
    }),
  );
}

/** The crest above the names: the occasion's own art around the medallion (S1). */
function crest(
  theme: ElegantTheme,
  celebration: StationeryCelebration,
  initials: string,
): ReactElement {
  const sprig = "block h-[4.1rem] w-[1.85rem] text-(color:--inv-decoration-one)";
  const medallion = monogram(theme, initials);

  return h(
    "div",
    { "data-crest": celebration, "aria-hidden": "true", className: "mt-5" },
    celebration === "couple"
      ? h(
          "div",
          { className: "flex items-end justify-center gap-2.5" },
          h("span", { key: "left", className: sprig }, h(OliveSprig, {})),
          medallion,
          h("span", { key: "right", className: sprig }, h(OliveSprig, { mirrored: true })),
        )
      : h(
          "div",
          { className: "flex flex-col items-center" },
          h(
            "span",
            { key: "butterfly", className: "block size-6 text-(color:--inv-decoration-two)" },
            h(ButterflyGlyph, {}),
          ),
          h(
            "span",
            {
              key: "crown",
              className: "mt-1 block h-[2.5rem] w-[7rem] text-(color:--inv-decoration-one)",
            },
            h(FloralCrown, {}),
          ),
          h("span", { key: "medallion", className: "mt-2" }, medallion),
        ),
    celebration === "couple"
      ? h(
          "div",
          {
            key: "rings",
            className: "mt-2.5 flex justify-center text-(color:--inv-decoration-one)",
          },
          h("span", { className: "block h-[2.4rem] w-[3.6rem]" }, h(RingsGlyph, {})),
        )
      : null,
  );
}

/**
 * The date plate under the names (S1): the day large in the theme's display face between the month and the
 * year set small on hairlines, and the weekday under it. A reader hears the whole long date once; the parts
 * are drawn for the eye. A date this runtime cannot split keeps the long date on one line.
 */
function datePlate(
  theme: ElegantTheme,
  themeKey: ElegantThemeKey,
  date: string,
  locale: Locale | undefined,
): ReactElement {
  const parts = rendererDateParts(locale, date);
  const longDate = rendererLongDate(locale, date);

  if (parts === undefined) {
    return h(
      "p",
      { className: "mt-5 text-[1.2rem] text-(color:--inv-ink)", style: TEXT_ITALIC_STYLE },
      h("time", { dateTime: date }, longDate),
    );
  }

  const side =
    "border-y border-(--inv-decoration-two) py-1.5 text-[0.6rem] font-medium uppercase tracking-[0.24em] text-(color:--inv-accent)";

  return h(
    "p",
    { "data-date-plate": "", className: "mt-6" },
    h("time", { dateTime: date, className: "sr-only" }, longDate),
    h(
      "span",
      { "aria-hidden": "true", className: "grid grid-cols-[1fr_auto_1fr] items-center gap-3" },
      h("span", { key: "month", className: side }, parts.month),
      h(
        "span",
        {
          key: "day",
          className: "text-[2.5rem] leading-none text-(color:--inv-accent)",
          style: numeralsStyle(theme, themeKey),
        },
        parts.day,
      ),
      h("span", { key: "year", className: side }, parts.year),
    ),
    h(
      "span",
      {
        "aria-hidden": "true",
        className: "mt-2 block text-base text-(color:--inv-ink)",
        style: TEXT_ITALIC_STYLE,
      },
      parts.weekday,
    ),
  );
}

/** One row of the family card: its label and its names, one per line, centered. */
function familyRow(row: ArchNameRow, first: boolean): ReactElement {
  return h(
    "div",
    { key: `${row.key}-row`, className: first ? undefined : "mt-4" },
    h("dt", { key: `${row.key}-label`, className: ROW_LABEL }, row.label),
    h(
      "dd",
      { key: `${row.key}-value`, className: "m-0 mt-1.5 flex flex-col" },
      row.values.map((value, line) =>
        h(
          "span",
          {
            key: `${row.key}-line-${line}`,
            "data-name-line": "",
            className: "block text-[1.28rem] leading-snug break-words text-(color:--inv-ink)",
            style: TEXT_STYLE,
          },
          value,
        ),
      ),
    ),
  );
}

/** The dictionary of one locale, as the suite reads it. */
type StationeryTexts = ReturnType<typeof rendererTextsFor>;

/** One swatch of the dress code's palette: the colour, and the words a reader hears instead of it (S5). */
interface DressSwatch {
  readonly key: string;
  readonly name: string;
  readonly color: string;
}

/**
 * The palette of the dress code (S5): the celebration's own colours, taken from the theme the invitation already
 * carries, under the line that asks a guest to leave them free. A couple's suite adds the bride's white; the XV
 * años says the colours are the quinceañera's. Every swatch names its role and its palette, so the colour never
 * depends on being seen.
 */
function dressPalette(
  theme: ElegantTheme,
  celebration: StationeryCelebration,
  texts: StationeryTexts,
): ReactElement {
  const palette: readonly DressSwatch[] = [
    { key: "accent", name: texts["dressCode.swatchAccent"], color: theme.colors.accent },
    {
      key: "decoration-one",
      name: texts["dressCode.swatchDecorationOne"],
      color: theme.colors.decorationOne,
    },
    {
      key: "decoration-two",
      name: texts["dressCode.swatchDecorationTwo"],
      color: theme.colors.decorationTwo,
    },
    { key: "soft", name: texts["dressCode.swatchSoft"], color: theme.colors.soft },
  ];
  // A wedding reserves white for the bride; `--inv-on-accent` is the suite's own pure white, so no literal colour
  // enters the source and every theme paints the same swatch.
  const reserved: readonly DressSwatch[] =
    celebration === "couple"
      ? [{ key: "white", name: texts["dressCode.swatchWhite"], color: "var(--inv-on-accent)" }]
      : [];

  const swatch = (entry: DressSwatch): ReactElement =>
    h(
      "li",
      { key: entry.key, className: "flex items-center justify-center" },
      h("span", {
        role: "img",
        "aria-label": `${theme.displayName} · ${entry.name}`,
        "data-dress-swatch": entry.key,
        className:
          "block size-[1.15rem] rounded-full border border-[color-mix(in_srgb,var(--inv-ink)_22%,transparent)]",
        style: { backgroundColor: entry.color },
      }),
    );

  return h(
    "div",
    { "data-dress-palette": celebration, className: "mt-4" },
    h("p", { key: "avoid", className: ROW_LABEL }, texts["dressCode.avoid"]),
    h(
      "ul",
      {
        key: "palette",
        role: "list",
        "aria-label": texts["dressCode.avoid"],
        className: "mt-2 flex flex-wrap items-center justify-center gap-2.5",
      },
      palette.map(swatch),
    ),
    h(
      "div",
      {
        key: "reserved",
        className: "mt-3 flex flex-wrap items-center justify-center gap-2",
      },
      reserved.length === 0
        ? null
        : h(
            "ul",
            { key: "white", role: "list", className: "flex items-center gap-2" },
            reserved.map(swatch),
          ),
      h(
        "p",
        {
          key: "note",
          className:
            "m-0 text-[0.66rem] font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)",
        },
        celebration === "couple" ? texts["dressCode.bride"] : texts["dressCode.quinceanera"],
      ),
    ),
  );
}

/**
 * The client's photograph in an oval lace frame (S8), laid after the message slip as the artboard sets it: the print
 * is the content, so it carries its own description, and the lace ring around it is decoration.
 */
function ovalPrint(photo: GalleryPhoto, alt: string): ReactElement {
  return h(
    "figure",
    { "data-gallery-oval": "", className: "m-0 flex justify-center" },
    h(
      "span",
      {
        className: "relative block w-full max-w-[16rem] text-(color:--inv-decoration-one)",
      },
      h(
        "span",
        {
          className:
            "block overflow-hidden rounded-[50%] border border-(--inv-decoration-two) bg-(--inv-soft)",
          style: { aspectRatio: "5 / 6" },
        },
        h("img", {
          "data-gallery-oval-photo": "",
          src: photo.url,
          alt,
          loading: "lazy",
          decoding: "async",
          className: "size-full object-cover",
        }),
      ),
      h(LaceFrame, {}),
    ),
  );
}

/** One print of the closing polaroids (S8): a straight white sheet with the photograph on it, never tilted (S1). */
function polaroid(photo: GalleryPhoto, alt: string, index: number): ReactElement {
  return h(
    "figure",
    {
      key: `polaroid-${index}`,
      "data-closing-polaroid": "",
      className: "m-0 border border-(--inv-decoration-two) bg-(--inv-surface) p-2 pb-6",
      style: INSERT_STYLE,
    },
    h(
      "span",
      { className: "block overflow-hidden bg-(--inv-soft)", style: { aspectRatio: "1 / 1" } },
      h("img", {
        src: photo.url,
        alt,
        loading: "lazy",
        decoding: "async",
        className: "size-full object-cover",
      }),
    ),
  );
}

/** One place of the day: its label, the place, the address, and the hour, on its own insert rule. */
function placeBlock(
  idPrefix: string,
  place: ArchPlace,
  first: boolean,
  locale: Locale | undefined,
): ReactElement {
  return h(
    "section",
    {
      key: place.key,
      "data-section": place.key,
      "aria-labelledby": `${idPrefix}-${place.key}`,
      className: first
        ? "relative text-center"
        : "relative mt-6 border-t border-(--inv-decoration-two) pt-6 text-center",
    },
    h("h3", { id: `${idPrefix}-${place.key}`, className: ROW_LABEL }, place.label),
    h(
      "p",
      {
        className: "mt-2 text-[1.45rem] leading-tight break-words text-(color:--inv-ink)",
        style: TEXT_STRONG_STYLE,
      },
      place.place,
    ),
    h(
      "address",
      {
        className: "mt-1 text-sm leading-relaxed break-words not-italic text-(color:--inv-ink)",
      },
      place.address,
    ),
    h(
      "p",
      {
        className: "mt-2 text-[1.05rem] text-(color:--inv-accent)",
        style: TEXT_STRONG_STYLE,
      },
      h("time", { dateTime: place.time }, rendererClockTime(locale, place.time)),
    ),
  );
}

export function StationeryLayout({
  componentKey,
  theme,
  themeKey,
  celebration,
  ariaLabel,
  kicker,
  names,
  date,
  photoAlt,
  ceremony,
  reception,
  family,
  dressCode,
  giftRegistry,
  message,
  rsvpContact,
  mainPhoto,
  features,
  facts,
  calendarHref,
  locale,
}: StationeryLayoutProperties): ReactElement {
  const idPrefix = useId();
  const texts = rendererTextsFor(locale);
  // The closing of the suite says what the occasion says (S9): a wedding thanks its guests, an XV años waits for them.
  const closingThanks = celebration === "couple" ? texts["closing.wedding"] : texts["closing.xv"];
  // The programme's title is the two places the card announces, joined by the locale's own «y»/«and»: the
  // sheet is set in capitals, so the labels' own capitalization never shows.
  const programmeTitle = `${texts["label.ceremony"]} ${texts["invitation.nameJoin"]} ${texts["label.reception"]}`;
  const initials = monogramOf(names);
  const signature = names.join(` ${texts["invitation.nameJoin"]} `);
  // A row of names the customer switched off arrives empty, and an empty row draws nothing (S8.3).
  const shownFamily = family.filter((row) => row.values.length > 0);
  const places = [ceremony, reception].filter((place): place is ArchPlace => place !== undefined);
  // The line under the date names where the day starts: the ceremony, or the reception when the ceremony is
  // switched off (S8.3). Nothing is invented when neither place stays shown.
  const startPlace = places[0];
  // Which photographs the gallery gave the suite (S8): the first in the oval frame, the next two as polaroids. The
  // block's own gallery section stays where it is; these are the suite's frames of the same photographs.
  const gallery = features?.gallery ?? [];
  const ovalPhoto = gallery[0];
  const polaroids = gallery.slice(1, 3);

  // Between the details and the closing, the features the API gated for this invitation keep the suite's own
  // language: one data and behaviour path, and only the presentation changes (T1; S2, S4). The music is drawn on its
  // own right after the main card (S4), so the rest of the block leaves it out.
  const blockOf = (selector: {
    readonly only?: readonly FeatureSectionId[];
    readonly exclude?: readonly FeatureSectionId[];
  }): ReactElement | null =>
    features === undefined
      ? null
      : h(InvitationFeaturesBlock, {
          features,
          facts,
          skin: "stationery",
          ...selector,
          ...(calendarHref === undefined ? {} : { calendarHref }),
          ...(locale === undefined ? {} : { locale }),
        });
  const featuresBlock = blockOf({ exclude: ["music"] });
  const musicBlock =
    features === undefined || features.music === null ? null : blockOf({ only: ["music"] });

  return h(
    "article",
    {
      "aria-label": ariaLabel,
      "data-component-key": componentKey,
      "data-theme": themeKey,
      className: `${INVITATION_ROOT} gap-5 px-3 py-6`,
      style: themeStyle(theme),
    },
    // The paper paints the page, not only the centered column: the guest `<main>` is `isolate`, so a
    // viewport-sized layer at `-z-10` stays behind this invitation and above the site paper.
    h("div", {
      "aria-hidden": "true",
      "data-invitation-background": "",
      className: BACKGROUND_LAYER,
    }),
    // 1 · The sealed envelope, as a poster (S1). The page-level opening animation stays the page's own, so
    // this is the still: the card's edge above the body, the closed flap, and the wax seal with the initials.
    h(
      "section",
      {
        "data-section": "opening",
        // The poster says whose envelope it is, and nothing else: the names, the wax, and the folds are its
        // decoration, so a screen reader hears one region instead of the invitation's own words twice (S1, S6).
        "aria-label": kicker,
        className: "relative px-2",
      },
      h(
        "div",
        {
          "data-envelope": "",
          "aria-hidden": "true",
          className: "relative mx-auto h-[15rem] w-full max-w-[18.5rem]",
        },
        // The card inside, whose top edge stands above the envelope's body.
        h(
          "div",
          {
            key: "card",
            "data-envelope-card": "",
            className:
              "absolute inset-x-3 top-0 grid h-[12.5rem] content-start justify-items-center gap-1.5 border border-(--inv-decoration-one) bg-(--inv-surface) px-3 pt-4 text-center",
            style: { ...PAPER_STYLE },
          },
          h(
            "p",
            {
              key: "names",
              className: "text-(color:--inv-ink)",
              style: scriptStyle(themeKey, "1.25rem", 1.12),
            },
            names.map((name, index) =>
              h("span", { key: `name-${index}`, className: "block" }, name),
            ),
          ),
          h(
            "span",
            {
              key: "flourish",
              className: "mt-1 block h-2 w-14 text-(color:--inv-decoration-one)",
            },
            h(Flourish, {}),
          ),
        ),
        // The body of the envelope, with its two folds.
        h(
          "div",
          {
            key: "body",
            "data-envelope-body": "",
            className:
              "absolute inset-x-0 bottom-0 h-[9.75rem] overflow-hidden border border-[color-mix(in_srgb,var(--inv-decoration-one)_50%,transparent)] bg-(--inv-surface)",
            style: { ...PAPER_STYLE, ...INSERT_STYLE },
          },
          h("span", {
            key: "fold-left",
            className: "absolute inset-0",
            style: FOLD_LEFT_STYLE,
          }),
          h("span", {
            key: "fold-right",
            className: "absolute inset-0",
            style: FOLD_RIGHT_STYLE,
          }),
        ),
        // The closed flap over the body's top edge, and the stamp in its corner.
        h("span", {
          key: "flap",
          "data-envelope-flap": "",
          className:
            "absolute inset-x-0 top-[5.25rem] h-[5.5rem] bg-[color-mix(in_srgb,var(--inv-soft)_55%,var(--inv-surface))]",
          style: FLAP_STYLE,
        }),
        h(
          "span",
          {
            key: "stamp",
            className: "absolute right-3.5 bottom-4 block size-7 text-(color:--inv-accent)",
          },
          h(EnvelopeStamp, {}),
        ),
        // The wax seal, with the engraved initials of the suite.
        h(
          "span",
          {
            key: "wax",
            "data-wax-seal": "",
            className:
              "absolute top-[9rem] left-1/2 grid size-[3.1rem] -translate-x-1/2 place-items-center bg-(--inv-accent) text-(color:--inv-on-accent)",
            style: WAX_STYLE,
          },
          h("span", {
            key: "ring",
            className:
              "pointer-events-none absolute inset-[5px] rounded-full border border-[color-mix(in_srgb,var(--inv-on-accent)_46%,transparent)]",
          }),
          h(
            "span",
            {
              key: "monogram",
              className: "relative pb-0.5",
              style: {
                ...displayFontStyle(theme),
                fontSize: initials.length > 2 ? "0.85rem" : "1.05rem",
              },
            },
            initials,
          ),
        ),
      ),
    ),
    // 2 · The main card: the double gold rule, the engraved corners, the crest, the script names, and the day
    // between the month and the year (S1).
    h(
      "article",
      {
        "data-section": "hero",
        "aria-labelledby": `${idPrefix}-names`,
        className: `${INSERT} text-center`,
        style: { ...PAPER_STYLE, ...INSERT_STYLE },
      },
      h("span", {
        key: "rule-outer",
        "aria-hidden": "true",
        "data-card-rule": "outer",
        className:
          "pointer-events-none absolute inset-[0.55rem] border border-(--inv-decoration-one)",
      }),
      h("span", {
        key: "rule-inner",
        "aria-hidden": "true",
        "data-card-rule": "inner",
        className:
          "pointer-events-none absolute inset-[0.9rem] border border-(--inv-decoration-two)",
      }),
      ...CORNERS.map(({ corner, position }) =>
        h(
          "span",
          {
            key: `corner-${corner}`,
            "aria-hidden": "true",
            "data-decoration": "",
            className: `pointer-events-none absolute size-11 text-(color:--inv-decoration-one) ${position}`,
          },
          h(StationeryCorner, { corner }),
        ),
      ),
      h(
        "div",
        { key: "content", className: "relative" },
        h("p", { className: KICKER }, kicker),
        crest(theme, celebration, initials),
        nameLockup(themeKey, `${idPrefix}-names`, names, texts["invitation.nameJoin"]),
        datePlate(theme, themeKey, date, locale),
        h(
          "div",
          {
            key: "flourish",
            className: "mt-5 flex justify-center text-(color:--inv-decoration-one)",
          },
          h("span", { className: "block h-3.5 w-[7.25rem]" }, h(Flourish, {})),
        ),
        startPlace === undefined
          ? null
          : h(
              "p",
              {
                key: "place",
                "data-hero-place": "",
                className:
                  "mt-3 text-[0.6rem] font-medium uppercase tracking-[0.2em] text-balance text-(color:--inv-accent)",
              },
              startPlace.place,
            ),
      ),
    ),
    // 2b · The music, right after the main card (S4): «Dale play a nuestra canción» is the first thing a guest sees
    // of the day's features, drawn by the shared block's own stationery skin and leaving the rest of the block alone.
    musicBlock,
    // 3 · The photo, when the invitation has one: a framed print laid on the suite, never a hero behind the
    // names, so the script never sits on a photograph.
    mainPhoto === undefined
      ? null
      : h(
          "section",
          {
            "data-section": "photo",
            "aria-label": texts["invitation.portrait"],
            className: INSERT,
            style: { ...PAPER_STYLE, ...INSERT_STYLE },
          },
          h(
            "figure",
            { className: "m-0" },
            h(
              "div",
              {
                "data-print-frame": "",
                className: "relative border border-(--inv-decoration-one) bg-(--inv-surface) p-2.5",
              },
              h(
                "div",
                {
                  className:
                    "relative aspect-[4/5] overflow-hidden border border-(--inv-decoration-two) bg-(--inv-soft)",
                },
                h("img", {
                  "data-print-photo": "",
                  src: mainPhoto,
                  alt: photoAlt,
                  decoding: "async",
                  className: "absolute inset-0 size-full object-cover",
                }),
              ),
            ),
          ),
        ),
    // 4 · The message slip: a vellum note with its tab, the words in italic, the hashtag, and the signature.
    message === undefined
      ? null
      : h(
          "section",
          {
            "data-section": "message",
            "aria-labelledby": `${idPrefix}-message`,
            className: `${INSERT} text-center`,
            style: { ...PAPER_STYLE, ...INSERT_STYLE },
          },
          h(
            "p",
            { key: "tab", "aria-hidden": "true", className: TAB },
            texts["invitation.message"],
          ),
          h("h2", { id: `${idPrefix}-message`, className: "sr-only" }, texts["invitation.message"]),
          h(
            "span",
            {
              key: "quote",
              "aria-hidden": "true",
              className: "block h-4 text-[2.6rem] leading-[0.6] text-(color:--inv-decoration-one)",
              style: displayFontStyle(theme),
            },
            "“",
          ),
          h(
            "p",
            {
              className:
                "mt-2 text-[1.28rem] leading-snug text-balance break-words text-(color:--inv-ink)",
              style: TEXT_ITALIC_STYLE,
            },
            message.text,
          ),
          message.hashtag === undefined
            ? null
            : h(
                "p",
                {
                  key: "hashtag",
                  className:
                    "mt-3.5 text-xs font-medium tracking-[0.14em] text-(color:--inv-accent)",
                },
                message.hashtag,
              ),
          h(
            "p",
            {
              key: "signature",
              className: "mt-3 text-(color:--inv-accent)",
              style: scriptStyle(themeKey, "1.7rem", 1),
            },
            message.signature,
          ),
        ),
    // 5 · The client's photographs, in the suite's own frames (S8): the first in the oval lace frame the artboard sets
    // after the message, on a sheet of the suite. Nothing is drawn when the gallery has no photo, so an invitation
    // without one keeps exactly the sheets it had.
    ovalPhoto === undefined
      ? null
      : h(
          "section",
          {
            "data-section": "gallery",
            className: INSERT,
            style: { ...PAPER_STYLE, ...INSERT_STYLE },
          },
          ovalPrint(ovalPhoto, galleryPhotoAlt(ovalPhoto.alt, locale)),
        ),
    // 6 · The family card, with the crest of the occasion above its rows.
    shownFamily.length === 0
      ? null
      : h(
          "section",
          {
            "data-section": "family",
            "aria-labelledby": `${idPrefix}-family`,
            className: `${INSERT} text-center`,
            style: { ...PAPER_STYLE, ...INSERT_STYLE },
          },
          h(
            "h2",
            { id: `${idPrefix}-family`, className: SECTION_TITLE },
            texts["invitation.family"],
          ),
          h(
            "p",
            {
              key: "blessing",
              "data-family-blessing": "",
              className:
                "mt-3 text-[1.02rem] leading-snug text-balance break-words text-(color:--inv-ink)",
              style: TEXT_ITALIC_STYLE,
            },
            celebration === "couple" ? texts["family.blessingCouple"] : texts["family.blessingXV"],
          ),
          h(
            "div",
            {
              key: "crest",
              "aria-hidden": "true",
              className: "mt-4 flex justify-center text-(color:--inv-decoration-one)",
            },
            h(
              "span",
              {
                className:
                  celebration === "couple"
                    ? "block h-[3.1rem] w-[4.6rem]"
                    : "block h-[2.2rem] w-[5.5rem]",
              },
              celebration === "couple" ? h(CrestPair, {}) : h(FloralCrown, {}),
            ),
          ),
          h(
            "dl",
            { className: "mt-4 flex flex-col" },
            shownFamily.map((row, index) => familyRow(row, index === 0)),
          ),
        ),
    // 6 · The ceremony and the reception, as the programme of the day.
    places.length === 0
      ? null
      : h(
          "div",
          { "data-programme": "", className: INSERT, style: { ...PAPER_STYLE, ...INSERT_STYLE } },
          h("h2", { className: SECTION_TITLE }, programmeTitle),
          h(
            "div",
            { className: "mt-4" },
            places.map((place, index) => placeBlock(idPrefix, place, index === 0, locale)),
          ),
        ),
    // 7 · The dress code insert. Only what the owner wrote: the layout adds no note of its own.
    dressCode === undefined
      ? null
      : h(
          "section",
          {
            "data-section": "details",
            "aria-labelledby": `${idPrefix}-details`,
            className: `${INSERT} text-center`,
            style: { ...PAPER_STYLE, ...INSERT_STYLE },
          },
          h(
            "h2",
            { id: `${idPrefix}-details`, className: SECTION_TITLE },
            texts["invitation.details"],
          ),
          h("p", { key: "label", className: `${ROW_LABEL} mt-4` }, texts["label.dressCode"]),
          h(
            "p",
            {
              key: "value",
              className: "mt-2 text-[1.35rem] leading-snug break-words text-(color:--inv-ink)",
              style: TEXT_STYLE,
            },
            dressCode,
          ),
          // The celebration's own colours, under the line that asks a guest to leave them free (S5): the swatches are
          // the theme the invitation already paints with, so the dress code needs no field of its own.
          dressPalette(theme, celebration, texts),
          h(
            "div",
            {
              key: "dress-art",
              "aria-hidden": "true",
              "data-decoration": "",
              className: "mt-4 flex justify-center text-(color:--inv-decoration-one)",
            },
            h("span", { className: "block h-[3.25rem] w-[6.5rem]" }, h(DressArt, {})),
          ),
        ),
    // 8 · The gift registry, as a small envelope of its own with the registry line inside (F7; S7).
    giftRegistry === undefined
      ? null
      : h(
          "section",
          {
            "data-section": "gifts",
            "aria-labelledby": `${idPrefix}-gifts`,
            className: `${INSERT} text-center`,
            style: { ...PAPER_STYLE, ...INSERT_STYLE },
          },
          h(
            "h2",
            { id: `${idPrefix}-gifts`, className: SECTION_TITLE },
            texts["label.giftRegistry"],
          ),
          h(
            "div",
            {
              key: "envelope",
              "data-gift-envelope": "",
              className:
                "relative mt-4 border border-[color-mix(in_srgb,var(--inv-decoration-one)_40%,transparent)] bg-(--inv-soft) px-4 pt-7 pb-5",
            },
            h("span", {
              key: "flap",
              "aria-hidden": "true",
              className: "absolute inset-x-0 top-0 h-6 bg-(--inv-surface)",
              style: FLAP_STYLE,
            }),
            h(
              "p",
              {
                key: "value",
                className: "relative text-[1.2rem] leading-snug break-words text-(color:--inv-ink)",
                style: TEXT_STYLE,
              },
              giftRegistry,
            ),
          ),
        ),
    featuresBlock,
    // 9 · The reply line: confirming attendance is the one thing a guest has to do, so it closes on its own
    // stitched card.
    rsvpContact === undefined
      ? null
      : h(
          "section",
          {
            "data-section": "rsvp",
            "aria-labelledby": `${idPrefix}-rsvp`,
            className: `${INSERT} text-center`,
            style: { ...PAPER_STYLE, ...INSERT_STYLE },
          },
          h("span", {
            "aria-hidden": "true",
            className:
              "pointer-events-none absolute inset-[7px] border border-dashed border-(--inv-decoration-one)",
          }),
          h(
            "h2",
            { id: `${idPrefix}-rsvp`, className: `${SECTION_TITLE} relative` },
            texts["invitation.rsvp"],
          ),
          h(
            "p",
            {
              className:
                "relative mt-3 text-[1.3rem] leading-snug break-words text-(color:--inv-ink)",
              style: TEXT_STYLE,
            },
            rsvpContact,
          ),
        ),
    // 10 · The closing seal: the initials on the wax, the thanks, and the signature of the suite.
    h(
      "section",
      {
        "data-section": "closing",
        "aria-labelledby": `${idPrefix}-closing`,
        className: `${INSERT} text-center`,
        style: { ...PAPER_STYLE, ...INSERT_STYLE },
      },
      initials === ""
        ? null
        : h(
            "span",
            {
              key: "seal",
              "aria-hidden": "true",
              className:
                "mx-auto grid size-[3.4rem] place-items-center bg-(--inv-accent) text-(color:--inv-on-accent)",
              style: WAX_STYLE,
            },
            h(
              "span",
              {
                style: {
                  ...displayFontStyle(theme),
                  fontSize: initials.length > 2 ? "0.9rem" : "1.1rem",
                },
              },
              initials,
            ),
          ),
      h(
        "h2",
        {
          id: `${idPrefix}-closing`,
          className: "mt-4 text-(color:--inv-accent)",
          style: scriptStyle(themeKey, "1.75rem", 1.1),
        },
        closingThanks,
      ),
      // The closing polaroids (S8): the gallery's next photographs, straight on the sheet, under the words.
      polaroids.length === 0
        ? null
        : h(
            "div",
            {
              key: "polaroids",
              "data-closing-photos": "",
              className: `mt-5 grid gap-3 ${polaroids.length > 1 ? "grid-cols-2" : "grid-cols-1"}`,
            },
            polaroids.map((photo, index) =>
              polaroid(photo, galleryPhotoAlt(photo.alt, locale), index),
            ),
          ),
      h(
        "p",
        {
          key: "signature",
          className: "mt-2 text-[1.2rem] break-words text-(color:--inv-ink)",
          style: TEXT_ITALIC_STYLE,
        },
        signature,
      ),
      h(
        "div",
        {
          key: "flourish",
          className: "mt-4 flex justify-center text-(color:--inv-decoration-one)",
        },
        h("span", { className: "block h-3.5 w-[7.25rem]" }, h(Flourish, {})),
      ),
    ),
    // The closing rule of the theme: its own ornament in a strip below the last sheet, where no text sits.
    h(DecorationZone, {
      theme: themeKey,
      part: "footer",
      illustrationClassName: "pointer-events-none -mb-6 block",
      fallback: {
        node: h(ElegantOrnament, { ornament: theme.ornament }),
        className:
          "pointer-events-none -mb-6 flex h-20 justify-center text-(color:--inv-decoration-one)",
      },
    }),
  );
}
