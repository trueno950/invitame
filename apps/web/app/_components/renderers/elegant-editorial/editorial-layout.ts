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
import { TEXT_ITALIC_STYLE, TEXT_STYLE } from "../elegant-arch/elegant-text.ts";
import type { ArchMessage, ArchNameRow, ArchPlace } from "../elegant-arch/arch-layout.ts";
import {
  BACKGROUND_LAYER,
  displayFontStyle,
  INVITATION_ROOT,
  themeStyle,
} from "../themed/theme.ts";
import { EditorialDressArt, EditorialStillLife, EditorialTiaraRoses } from "./editorial-art.ts";

/*
 * The editorial layout of the elegant line (T2; S1, S3, S5), «Editorial de lujo»: the invitation as a bridal
 * magazine spread. It opens on a full-bleed print — the client's own photograph, or our line drawing when the
 * invitation has none — with the names very large in the theme's display face, a thin date line, and the place
 * the day starts; then numbered chapters with hairline rules («01 — Nuestra historia», «02 — La celebración»…),
 * the message as an italic pull-quote, the family and padrinos as an aligned two-column list, the ceremony and
 * the reception, the dress code beside its small drawing, the gift registry, the shared features block, the
 * reply line, and a closing with the monogram and the thanks.
 *
 * The two formal occasions share this component because they share one visual direction; each keeps its own
 * folder, parser, and copy, and passes the same typed view model (S1). Every colour, the display font, and the
 * ornament come from the theme through CSS variables, so one layout serves all eight themes (S3).
 *
 * Two legibility rules of the line hold here: a theme whose display face is the script keeps the names and the
 * monogram only, never a tracked capital, and every numeral is set in lining figures, in the line's text face
 * when the display face is that script — a «15» in an old-style or script face reads as «I5» (S3). Decoration
 * is always its own `aria-hidden` block, so no ornament ever sits behind a letter, and there is no client
 * script: the page owns the opening animation, and this layout draws a still.
 */

const h = createElement;

/** The smallest text of the spread: the tracked small-caps kickers and labels the artboard sets (S1). */
const KICKER = "text-[0.62rem] font-medium uppercase tracking-[0.28em] text-(color:--inv-accent)";
/** A row label of the family list: the same words one step smaller, so the name column stays the loudest. */
const ROW_LABEL = "text-[0.56rem] font-medium uppercase tracking-[0.2em] text-(color:--inv-accent)";

/** The hairline every chapter, row, and flourish of the spread is drawn with: the theme's second decoration. */
const HAIRLINE_BG = "bg-(--inv-decoration-two)";
const HAIRLINE_BORDER = "border-(--inv-decoration-two)";

/** The soft wash behind the cover print when the invitation has no photograph: the theme's own soft colour. */
const PRINT_WASH: CSSProperties = {
  backgroundImage: [
    "radial-gradient(120% 90% at 24% 12%, color-mix(in srgb, var(--inv-decoration-one) 22%, transparent), transparent 58%)",
    "radial-gradient(110% 80% at 82% 24%, color-mix(in srgb, var(--inv-decoration-two) 34%, transparent), transparent 62%)",
    "radial-gradient(90% 70% at 50% 100%, color-mix(in srgb, var(--inv-accent) 14%, transparent), transparent 66%)",
  ].join(", "),
};

/** Which occasion the cover print belongs to (S1): a wedding's still life and rings, an XV's tiara and roses. */
export type EditorialCelebration = "couple" | "quinceanera";

/** The chapter titles of the spread, in the occasion's own words (S1). */
export interface EditorialChapters {
  /** «Nuestra historia» for a couple, «Mi historia» for the celebrant. */
  readonly story: string;
  /** «Las familias» for a wedding, «La familia» for an XV años. */
  readonly family: string;
  /** «La celebración»: the ceremony and the reception share it. */
  readonly celebration: string;
  /** «Los detalles»: the dress code. */
  readonly details: string;
  /** The gift registry's own label. */
  readonly gifts: string;
  /** The thanks of the closing. */
  readonly thanks: string;
}

export interface EditorialLayoutProperties {
  /** The allow-listed renderer key this view belongs to, as the markup exposes it. */
  readonly componentKey: string;
  readonly theme: ElegantTheme;
  /** The theme key, so the markup carries `data-theme` and a test can pin it. */
  readonly themeKey: ElegantThemeKey;
  /** Which occasion the cover print belongs to (S1). */
  readonly celebration: EditorialCelebration;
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
  /** The gift registry line, gated by the API like the other layouts' own block (F7; S7). */
  readonly giftRegistry?: string;
  /** The message, or absent when the customer switched that section off (S8.3). */
  readonly message?: ArchMessage;
  /** Who confirms attendance, or absent when the customer switched that section off (S8.3). */
  readonly rsvpContact?: string;
  readonly mainPhoto?: string;
  readonly chapters: EditorialChapters;
  readonly features?: InvitationFeatures;
  readonly facts: EventFacts;
  readonly calendarHref?: string;
  /** The locale the guest page renders (F14; L19.2); absent reads as Spanish. */
  readonly locale?: Locale;
}

/**
 * The one theme whose display face is cut for capitals: Cinzel Decorative has no true lowercase, so a name set
 * in it would open on one large initial and continue in small capitals. The spread sets such a name in full
 * capitals instead — a masthead a magazine would print (S3). A ninth theme states its choice here.
 */
const CAPS_DISPLAY_THEMES: ReadonlySet<ElegantThemeKey> = new Set<ElegantThemeKey>([
  "midnight-gold",
]);

/** The capital cut a theme's display face needs, or nothing when its face has a true lowercase. */
function capsStyle(themeKey: ElegantThemeKey): CSSProperties {
  return CAPS_DISPLAY_THEMES.has(themeKey) ? { textTransform: "uppercase" } : {};
}

/**
 * Whether the theme's display face is the line's script. A tracked capital in Great Vibes reads as a squiggle,
 * so that theme keeps its display face for the names and the monogram only, and the numerals and the closing
 * words take the line's text face (S3, the stationery layout's own rule).
 */
function displayFaceIsScript(theme: ElegantTheme, themeKey: ElegantThemeKey): boolean {
  return ORNAMENTAL_NAME_FONT[themeKey].fontVariable === theme.fontVariable;
}

/** The names of the cover: the theme's display face, very large, and no tracking when that face is a script. */
function namesStyle(theme: ElegantTheme, themeKey: ElegantThemeKey): CSSProperties {
  const script = displayFaceIsScript(theme, themeKey);
  const caps = CAPS_DISPLAY_THEMES.has(themeKey);

  return {
    ...displayFontStyle(theme),
    ...capsStyle(themeKey),
    // A capital cut is wider than a lowercase one, so its masthead takes the next size down and still fills
    // the cover's plate (S1, S3).
    fontSize: script
      ? "clamp(3.2rem, 15vw, 4.6rem)"
      : caps
        ? "clamp(2.4rem, 11vw, 3.4rem)"
        : "clamp(2.9rem, 12.6vw, 4rem)",
    lineHeight: script ? 1.02 : 0.96,
    letterSpacing: script ? "0" : "-0.01em",
    fontWeight: script ? 400 : undefined,
  };
}

/** The face of every numeral of the spread: the display face, or the text face in the script theme (S3). */
function numeralsStyle(theme: ElegantTheme, themeKey: ElegantThemeKey): CSSProperties {
  if (displayFaceIsScript(theme, themeKey)) {
    return {
      fontFamily: `var(${ELEGANT_TEXT_FONT.fontVariable}), ${ELEGANT_TEXT_FONT.fontFallback}`,
      fontWeight: 600,
      fontVariantNumeric: "lining-nums",
    };
  }

  // Lining figures always: the display faces of the line default to old-style ones, where a «15» reads «I5».
  return { ...displayFontStyle(theme), fontVariantNumeric: "lining-nums" };
}

/** The initials of the spread, as a stationer would engrave them: «V», or «A·D» for a couple. */
function monogramOf(names: readonly string[]): string {
  return names
    .map((name) => (name.trim().charAt(0) || "").toUpperCase())
    .filter((initial) => initial !== "")
    .join("·");
}

/**
 * The short date line of the cover, «15 · 05 · 2027», built from the content's own calendar day. The parser
 * already guaranteed a real `YYYY-MM-DD`, so the line never guesses; a value it cannot split keeps the long
 * date alone.
 */
function shortDateParts(date: string): { day: string; month: string; year: string } | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  return match === null
    ? undefined
    : { day: match[3] as string, month: match[2] as string, year: match[1] as string };
}

/** One numbered chapter: its number and hairline rule, its title, and its body (S1). */
function chapter(
  id: string,
  section: string | undefined,
  number: string,
  title: string,
  children: readonly (ReactElement | null)[],
  first: boolean,
): ReactElement {
  return h(
    "section",
    {
      "data-chapter": number,
      ...(section === undefined ? {} : { "data-section": section }),
      "aria-labelledby": id,
      className: first ? "px-6 pt-10 pb-2" : "px-6 pt-11 pb-2",
    },
    h(
      "header",
      { key: "head" },
      h(
        "p",
        { "aria-hidden": "true", className: "flex items-center gap-3" },
        h(
          "span",
          {
            "data-chapter-number": "",
            className: "text-[0.6rem] leading-none tracking-[0.26em]",
            style: { ...TEXT_STYLE, fontVariantNumeric: "lining-nums" },
          },
          number,
        ),
        h("span", { className: `h-px flex-1 ${HAIRLINE_BG}` }),
      ),
      h(
        "h2",
        {
          id,
          className: "mt-3 text-[1.7rem] leading-tight text-balance text-(color:--inv-ink)",
          style: TEXT_STYLE,
        },
        title,
      ),
    ),
    h("div", { key: "body", className: "mt-4" }, children),
  );
}

/** One place of the day: the label, the place, the address, and the hour, as an editorial row (S1). */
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
      className: first ? undefined : `mt-6 border-t pt-5 ${HAIRLINE_BORDER}`,
    },
    h("h3", { id: `${idPrefix}-${place.key}`, className: ROW_LABEL }, place.label),
    h(
      "p",
      {
        className: "mt-2 text-[1.5rem] leading-tight break-words text-(color:--inv-ink)",
        style: { ...TEXT_STYLE, fontWeight: 600 },
      },
      place.place,
    ),
    h(
      "address",
      {
        className:
          "mt-1 text-[0.95rem] leading-relaxed break-words not-italic text-(color:--inv-ink)",
        style: TEXT_STYLE,
      },
      place.address,
    ),
    h(
      "p",
      { className: "mt-1.5 text-[1rem] text-(color:--inv-accent)", style: TEXT_STYLE },
      h("time", { dateTime: place.time }, rendererClockTime(locale, place.time)),
    ),
  );
}

/** The dictionary of one locale, as the spread reads it. */
type EditorialTexts = ReturnType<typeof rendererTextsFor>;

/** One swatch of the dress code's palette: the colour, and the words a reader hears instead of it (S5). */
interface DressSwatch {
  readonly key: string;
  readonly name: string;
  readonly color: string;
}

/**
 * The palette of the dress code (S5): the celebration's own colours, taken from the theme the invitation already
 * carries, under the line that asks a guest to leave them free. A couple's spread adds the bride's white; the XV
 * años says the colours are the quinceañera's. Every swatch names its role and its palette, so the colour never
 * depends on being seen.
 */
function dressPalette(
  theme: ElegantTheme,
  celebration: EditorialCelebration,
  texts: EditorialTexts,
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
  // A wedding reserves white for the bride; `--inv-on-accent` is the line's own pure white, so no literal colour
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
          "block size-[1.05rem] rounded-full border border-[color-mix(in_srgb,var(--inv-ink)_22%,transparent)]",
        style: { backgroundColor: entry.color },
      }),
    );

  return h(
    "div",
    {
      key: "palette",
      "data-dress-palette": celebration,
      className: `mt-5 border-t pt-4 ${HAIRLINE_BORDER}`,
    },
    h("p", { key: "avoid", className: ROW_LABEL }, texts["dressCode.avoid"]),
    h(
      "ul",
      {
        key: "palette",
        role: "list",
        "aria-label": texts["dressCode.avoid"],
        className: "mt-2.5 flex flex-wrap items-center gap-2.5",
      },
      palette.map(swatch),
    ),
    h(
      "div",
      { key: "reserved", className: "mt-2.5 flex flex-wrap items-center gap-2" },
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
            "m-0 text-[0.6rem] font-medium tracking-[0.16em] uppercase text-(color:--inv-accent)",
        },
        celebration === "couple" ? texts["dressCode.bride"] : texts["dressCode.quinceanera"],
      ),
    ),
  );
}

/**
 * The torn paper edge of the photo band (S8): the photograph's own box clipped to an uneven zigzag, so the picture
 * reads as a sheet torn out of the spread at both ends. The teeth are computed, never random, so two renders of one
 * invitation are the same page, and the clip path carries no colour of its own.
 */
function tornPhotoStyle(): CSSProperties {
  const steps = 34;
  const top: string[] = [];
  const bottom: string[] = [];

  for (let index = 0; index <= steps; index += 1) {
    const x = ((index / steps) * 100).toFixed(2);
    // A tooth of two amplitudes, so the tear never reads as a saw: the sequence is fixed, never random.
    const tooth = (((index * 37) % 11) / 11) * 2.6;
    const under = (((index * 53) % 13) / 13) * 2.6;

    top.push(`${x}% ${tooth.toFixed(2)}%`);
    bottom.push(`${x}% ${(100 - under).toFixed(2)}%`);
  }

  return { clipPath: `polygon(${[...top, ...bottom.reverse()].join(", ")})` };
}

/** The full-bleed band of one gallery photograph, torn out of the page (S8). */
function photoBand(photo: GalleryPhoto, alt: string): ReactElement {
  return h(
    "figure",
    {
      "data-gallery-band": "",
      className: "relative m-0 w-full overflow-hidden bg-(--inv-soft)",
      style: tornPhotoStyle(),
    },
    h("img", {
      "data-gallery-band-photo": "",
      src: photo.url,
      alt,
      loading: "lazy",
      decoding: "async",
      className: "block w-full object-cover",
      style: { aspectRatio: "3 / 2" },
    }),
  );
}

/** The closing photograph of the spread (S8), framed on the page's own paper. */
function closingPhoto(photo: GalleryPhoto, alt: string): ReactElement {
  return h(
    "figure",
    {
      "data-closing-photo": "",
      className:
        "mx-auto mt-6 w-full max-w-[17rem] overflow-hidden border border-(--inv-decoration-one) bg-(--inv-soft)",
      style: { aspectRatio: "4 / 5" },
    },
    h("img", {
      src: photo.url,
      alt,
      loading: "lazy",
      decoding: "async",
      className: "size-full object-cover",
    }),
  );
}

/** One row of the family list: its label in the narrow column, its names aligned in the wide one (S1). */
function familyRow(row: ArchNameRow, first: boolean): ReactElement {
  return h(
    "div",
    {
      key: `${row.key}-row`,
      className: first
        ? "grid grid-cols-[5.4rem_1fr] items-baseline gap-x-3.5 py-3"
        : `grid grid-cols-[5.4rem_1fr] items-baseline gap-x-3.5 border-t py-3 ${HAIRLINE_BORDER}`,
    },
    h("dt", { key: `${row.key}-label`, className: ROW_LABEL }, row.label),
    h(
      "dd",
      { key: `${row.key}-value`, className: "m-0 flex flex-col gap-0.5" },
      row.values.map((value, line) =>
        h(
          "span",
          {
            key: `${row.key}-line-${line}`,
            "data-name-line": "",
            className: "block text-[1.05rem] leading-snug break-words text-(color:--inv-ink)",
            style: TEXT_STYLE,
          },
          value,
        ),
      ),
    ),
  );
}

export function EditorialLayout({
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
  chapters,
  features,
  facts,
  calendarHref,
  locale,
}: EditorialLayoutProperties): ReactElement {
  const idPrefix = useId();
  const texts = rendererTextsFor(locale);
  const initials = monogramOf(names);
  const signature = names.join(` ${texts["invitation.nameJoin"]} `);
  // A row of names the customer switched off arrives empty, and an empty row draws nothing (S8.3).
  const shownFamily = family.filter((row) => row.values.length > 0);
  const places = [ceremony, reception].filter((place): place is ArchPlace => place !== undefined);
  // The line under the date names where the day starts: the ceremony, or the reception when the ceremony is
  // switched off (S8.3). Nothing is invented when neither place stays shown.
  const startPlace = places[0];
  const shortParts = shortDateParts(date);
  const shortDate =
    shortParts === undefined
      ? rendererLongDate(locale, date)
      : `${shortParts.day} · ${shortParts.month} · ${shortParts.year}`;
  const longDate = rendererLongDate(locale, date);
  const weekday = rendererDateParts(locale, date)?.weekday;
  const script = displayFaceIsScript(theme, themeKey);

  /*
   * The chapters are numbered by what the guest sees, in order, so a hidden section never leaves a gap in the
   * magazine: 01 the story, 02 the family, 03 the celebration, 04 the details, 05 the gift registry (S1, S8.3).
   */
  let next = 0;
  const chapterNumber = (): string => {
    next += 1;
    return String(next).padStart(2, "0");
  };

  // Which photographs the gallery gave the spread (S8): the first as a full-bleed band between chapters, the second
  // as the closing photograph. The block's own gallery section stays where it is; these are the spread's frames.
  const gallery = features?.gallery ?? [];
  const band = gallery[0];
  const closingShot = gallery[1];

  // The block draws everything the API gated for this invitation in the spread's own language: one data and behaviour
  // path, and only the presentation changes (T1; S2, S4). The music is drawn on its own under the cover (S4), so the
  // rest of the block leaves it out.
  const blockOf = (selector: {
    readonly only?: readonly FeatureSectionId[];
    readonly exclude?: readonly FeatureSectionId[];
  }): ReactElement | null =>
    features === undefined
      ? null
      : h(InvitationFeaturesBlock, {
          features,
          facts,
          skin: "editorial",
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
      className: `${INVITATION_ROOT} bg-(--inv-background) pb-12`,
      style: themeStyle(theme),
    },
    // The paper paints the page, not only the centered column: the guest `<main>` is `isolate`, so a
    // viewport-sized layer at `-z-10` stays behind this invitation and above the site paper.
    h("div", {
      "aria-hidden": "true",
      "data-invitation-background": "",
      className: BACKGROUND_LAYER,
    }),
    // 1 · The cover: the folio, the full-bleed print, and the plate the names sit on (S1).
    h(
      "header",
      { "data-section": "cover", "aria-labelledby": `${idPrefix}-names` },
      h(
        "div",
        {
          key: "folio",
          className: `flex items-baseline justify-between gap-3 border-b px-6 pt-6 pb-3 ${HAIRLINE_BORDER}`,
        },
        h("p", { key: "folio", className: KICKER }, texts["editorial.folio"]),
        h(
          "p",
          {
            key: "monogram",
            "data-monogram": "",
            "aria-hidden": "true",
            className: "text-[0.8rem] leading-none text-(color:--inv-accent)",
            style: { ...displayFontStyle(theme), letterSpacing: script ? "0" : "0.08em" },
          },
          initials,
        ),
      ),
      // The print is full bleed: a photograph the client uploaded at a cover crop, or our own line art, on the
      // theme's soft wash. It is decoration when it is drawn and content when it is a photograph, so only the
      // photograph carries an image description (S1, S6).
      h(
        "div",
        {
          key: "print",
          "data-cover-print": "",
          className: "relative w-full overflow-hidden bg-(--inv-soft)",
          style: { ...PRINT_WASH, aspectRatio: "8 / 9" },
        },
        mainPhoto === undefined
          ? h(
              "span",
              { key: "art", className: "absolute inset-0 block", "aria-hidden": "true" },
              celebration === "couple" ? h(EditorialStillLife, {}) : h(EditorialTiaraRoses, {}),
            )
          : h("img", {
              key: "photo",
              "data-cover-photo": "",
              src: mainPhoto,
              alt: photoAlt,
              decoding: "async",
              className: "absolute inset-0 size-full object-cover",
            }),
      ),
      // The plate the names are set on, lifted over the print's edge as a magazine cover lifts its masthead.
      h(
        "div",
        {
          key: "plate",
          "data-cover-plate": "",
          className: "-mt-9 bg-(--inv-background) px-6 pt-12",
        },
        h("p", { key: "kicker", className: `${KICKER} text-center` }, kicker),
        h(
          "h1",
          {
            key: "names",
            id: `${idPrefix}-names`,
            "data-name-lockup": "",
            className: "mt-3 text-center text-balance text-(color:--inv-ink)",
            style: namesStyle(theme, themeKey),
          },
          ...(celebration === "couple"
            ? names.flatMap((name, index) => [
                index === 0
                  ? null
                  : h(
                      "span",
                      {
                        key: `join-${index}`,
                        "data-name-join": "",
                        "aria-hidden": "true",
                        className:
                          "my-1.5 block text-[0.34em] leading-none text-(color:--inv-accent)",
                        style: TEXT_ITALIC_STYLE,
                      },
                      texts["invitation.nameJoin"],
                    ),
                h(
                  "span",
                  { key: `name-${index}`, "data-name": "", className: "block break-words" },
                  name,
                ),
              ])
            : names.map((name, index) => {
                // An XV años sets the celebrant's name over her surname, as the artboard does: the given name
                // in the display face and the rest of the name in the text face's italic.
                const [given = name, ...rest] = name.trim().split(/\s+/);

                return h(
                  "span",
                  { key: `name-${index}`, "data-name": "", className: "block" },
                  h("span", { key: "given", className: "block break-words" }, given),
                  rest.length === 0
                    ? null
                    : h(
                        "span",
                        {
                          key: "rest",
                          className:
                            "mt-1.5 block text-[0.46em] leading-none text-(color:--inv-accent)",
                          style: TEXT_ITALIC_STYLE,
                        },
                        rest.join(" "),
                      ),
                );
              })),
        ),
        // The thin date line: «15 · 05 · 2027» between two hairlines, in lining figures. A reader hears the whole
        // long date once; the numerals are drawn for the eye (S1, S3, S6).
        h(
          "div",
          { key: "date", "data-date-line": "", className: "mt-6 flex items-center gap-3" },
          h("span", { "aria-hidden": "true", className: `h-px flex-1 ${HAIRLINE_BG}` }),
          h(
            "p",
            {
              className: "text-[0.95rem] tracking-[0.18em] text-(color:--inv-accent)",
              style: numeralsStyle(theme, themeKey),
            },
            h(
              "time",
              { dateTime: date },
              h("span", { className: "sr-only" }, longDate),
              h("span", { "aria-hidden": "true" }, shortDate),
            ),
          ),
          h("span", { "aria-hidden": "true", className: `h-px flex-1 ${HAIRLINE_BG}` }),
        ),
        // The place line: the day's own weekday and the place it starts at, in small caps (S1).
        h(
          "p",
          {
            key: "meta",
            "data-cover-place": "",
            className: `${KICKER} mt-3 flex flex-wrap items-center justify-center gap-x-2 text-balance`,
          },
          weekday === undefined ? null : h("span", { key: "weekday" }, weekday),
          startPlace === undefined ? null : h("span", { key: "place" }, `· ${startPlace.place}`),
        ),
      ),
    ),
    // 1b · The music, under the cover (S4): the spread opens on the names and then on the couple's song, drawn by the
    // shared block's own editorial skin and leaving the rest of the block alone.
    musicBlock === null ? null : h("div", { key: "music", className: "px-6 pt-10" }, musicBlock),
    // 2 · The story, as a pull-quote (chapter 01).
    message === undefined
      ? null
      : chapter(
          `${idPrefix}-story`,
          "message",
          chapterNumber(),
          chapters.story,
          [
            h(
              "div",
              { key: "pull", "data-pull-quote": "", className: `border-y py-6 ${HAIRLINE_BORDER}` },
              h(
                "span",
                {
                  key: "mark",
                  "aria-hidden": "true",
                  className:
                    "block h-4 text-[2.1rem] leading-[0.5] text-(color:--inv-decoration-one)",
                  style: numeralsStyle(theme, themeKey),
                },
                "“",
              ),
              h(
                "blockquote",
                {
                  key: "quote",
                  className:
                    "m-0 mt-3.5 text-[1.32rem] leading-snug text-balance break-words text-(color:--inv-ink)",
                  style: TEXT_ITALIC_STYLE,
                },
                h("p", { className: "m-0" }, message.text),
              ),
              h(
                "p",
                {
                  key: "signature",
                  className: "mt-4 text-[1.05rem] text-(color:--inv-accent)",
                  style: {
                    ...displayFontStyle(theme),
                    ...capsStyle(themeKey),
                    letterSpacing: script ? "0" : "0.03em",
                  },
                },
                message.signature,
              ),
              message.hashtag === undefined
                ? null
                : h(
                    "p",
                    {
                      key: "hashtag",
                      className: "mt-2 text-[0.72rem] tracking-[0.16em] text-(color:--inv-accent)",
                      style: TEXT_STYLE,
                    },
                    message.hashtag,
                  ),
            ),
          ],
          true,
        ),
    // 3 · The family and the padrinos, as an aligned two-column list (chapter 02).
    shownFamily.length === 0
      ? null
      : chapter(
          `${idPrefix}-family`,
          "family",
          chapterNumber(),
          chapters.family,
          [
            // The blessing above the rows (S7): one sentence, in the voice of the occasion.
            h(
              "p",
              {
                key: "blessing",
                "data-family-blessing": "",
                className:
                  "m-0 text-[1.08rem] leading-snug text-balance break-words text-(color:--inv-ink)",
                style: TEXT_ITALIC_STYLE,
              },
              celebration === "couple"
                ? texts["family.blessingCouple"]
                : texts["family.blessingXV"],
            ),
            h(
              "dl",
              {
                key: "list",
                "data-family-list": "",
                className: `mt-4 border-t ${HAIRLINE_BORDER}`,
              },
              shownFamily.map((row, index) => familyRow(row, index === 0)),
            ),
          ],
          message === undefined,
        ),
    // 3b · A gallery photograph, full bleed between chapters and torn out of the page (S8).
    band === undefined ? null : photoBand(band, galleryPhotoAlt(band.alt, locale)),
    // 4 · The celebration: the ceremony and the reception, one chapter (S1).
    places.length === 0
      ? null
      : chapter(
          `${idPrefix}-celebration`,
          undefined,
          chapterNumber(),
          chapters.celebration,
          places.map((place, index) => placeBlock(idPrefix, place, index === 0, locale)),
          message === undefined && shownFamily.length === 0,
        ),
    // 5 · The details: the dress code beside its own small drawing, and only what the owner wrote (chapter 03).
    dressCode === undefined
      ? null
      : chapter(
          `${idPrefix}-details`,
          "details",
          chapterNumber(),
          chapters.details,
          [
            h(
              "div",
              {
                key: "dress",
                "data-dress": "",
                className: `flex items-center gap-4 border-t pt-5 ${HAIRLINE_BORDER}`,
              },
              h(
                "span",
                {
                  key: "art",
                  "aria-hidden": "true",
                  className:
                    "block h-[4.5rem] w-[6.2rem] shrink-0 text-(color:--inv-decoration-one)",
                },
                h(EditorialDressArt, {}),
              ),
              h(
                "div",
                { key: "words", className: "min-w-0" },
                h("p", { className: ROW_LABEL }, texts["label.dressCode"]),
                h(
                  "p",
                  {
                    className:
                      "mt-1.5 text-[1.25rem] leading-snug break-words text-(color:--inv-ink)",
                    style: TEXT_STYLE,
                  },
                  dressCode,
                ),
              ),
            ),
            // The celebration's own colours, under the line that asks a guest to leave them free (S5).
            dressPalette(theme, celebration, texts),
          ],
          places.length === 0,
        ),
    // 6 · The gift registry, from the content and gated by the API (chapter 04; F7, S7).
    giftRegistry === undefined
      ? null
      : chapter(
          `${idPrefix}-gifts`,
          "gifts",
          chapterNumber(),
          chapters.gifts,
          [
            h(
              "div",
              {
                key: "registry",
                "data-gift-registry": "",
                className: `border-y px-4 py-5 text-center ${HAIRLINE_BORDER}`,
              },
              h(
                "p",
                {
                  className: "text-[1.15rem] leading-snug break-words text-(color:--inv-ink)",
                  style: TEXT_STYLE,
                },
                giftRegistry,
              ),
            ),
          ],
          places.length === 0 && dressCode === undefined,
        ),
    // The features the API gated for this invitation keep the layout's language through the block's own skin
    // (T1; S2). They close the spread's chapters, before the reply line, on the same 24px page margin as the chapters.
    featuresBlock === null ? null : h("div", { className: "px-6" }, featuresBlock),
    // 7 · The reply line: confirming attendance is the one thing a guest has to do.
    rsvpContact === undefined
      ? null
      : h(
          "section",
          {
            "data-section": "rsvp",
            "aria-labelledby": `${idPrefix}-rsvp`,
            className: `mx-6 mt-10 border-t pt-6 ${HAIRLINE_BORDER}`,
          },
          h("h2", { id: `${idPrefix}-rsvp`, className: ROW_LABEL }, texts["invitation.rsvp"]),
          h(
            "p",
            {
              className: "mt-2 text-[1.2rem] leading-snug break-words text-(color:--inv-ink)",
              style: TEXT_STYLE,
            },
            rsvpContact,
          ),
        ),
    // 8 · The closing: the monogram, the thanks, and the signature of the spread (S1).
    h(
      "section",
      {
        "data-section": "closing",
        "aria-labelledby": `${idPrefix}-closing`,
        className: "mt-10 px-6 text-center",
      },
      initials === ""
        ? null
        : h(
            "span",
            {
              key: "monogram",
              "data-monogram": "",
              "aria-hidden": "true",
              className:
                "mx-auto grid size-[3.4rem] place-items-center rounded-full border border-(--inv-decoration-one) text-(color:--inv-accent)",
              style: {
                ...displayFontStyle(theme),
                fontSize: initials.length > 2 ? "0.95rem" : "1.15rem",
                letterSpacing: script ? "0" : "0.06em",
              },
            },
            initials,
          ),
      h(
        "h2",
        {
          id: `${idPrefix}-closing`,
          className: "mt-4 text-[1.35rem] leading-snug text-balance text-(color:--inv-ink)",
          style: TEXT_ITALIC_STYLE,
        },
        chapters.thanks,
      ),
      // The closing photograph (S8): the gallery's second frame, when the invitation has one.
      closingShot === undefined
        ? null
        : closingPhoto(closingShot, galleryPhotoAlt(closingShot.alt, locale)),
      h(
        "p",
        {
          key: "signature",
          className: "mt-2 text-[1.15rem] break-words text-(color:--inv-accent)",
          style: {
            ...displayFontStyle(theme),
            ...capsStyle(themeKey),
            letterSpacing: script ? "0" : "0.03em",
          },
        },
        signature,
      ),
      h("span", {
        key: "rule",
        "aria-hidden": "true",
        className: `mx-auto mt-6 block h-px w-16 ${HAIRLINE_BG}`,
      }),
    ),
  );
}
