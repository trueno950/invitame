import { type CSSProperties, createElement, type ReactElement, useId } from "react";

import type { EventFacts } from "../../../../lib/invitation-features/event-facts.ts";
import type { InvitationFeatures } from "../../../../lib/invitation-features/invitation-features.ts";
import type { Locale } from "../../../../lib/i18n/locale.ts";
import {
  rendererClockTime,
  rendererLongDate,
  rendererTextsFor,
} from "../../../../lib/i18n/renderer-texts.ts";
import {
  ARCH_SCRIM_INK_PERCENT,
  type ElegantTheme,
} from "../../../../lib/renderers/elegant-themes.ts";
import { InvitationFeaturesBlock } from "../../invitation-features/invitation-features-block.ts";
import { DecorationZone } from "../illustrations/decoration.ts";
import {
  BACKGROUND_LAYER,
  displayFontStyle,
  INVITATION_ROOT,
  themeStyle,
  titleStyle,
} from "../themed/theme.ts";
import { ElegantOrnament } from "./elegant-ornament.ts";
import { TEXT_ITALIC_STYLE, TEXT_STRONG_STYLE, TEXT_STYLE } from "./elegant-text.ts";

/*
 * The one arch layout of the elegant line (E3c; S3, S4), «Arco y foto»: the photo opens the invitation in
 * an arch, the name sits over a measured scrim, and the rest of the invitation reads as sheets of stationery
 * with a double rule — the family, the day as one itinerary, and the details on the first; the message on
 * its own; and the confirmation closing on the theme's accent (design/elegant-polish). The
 * three occasions share this component because they share one visual direction; each keeps its own folder,
 * parser, and copy, and passes the same typed view model here.
 *
 * Every color, the display font, and the ornament come from the theme through CSS variables, so one layout
 * serves all eight themes. The name is the on-accent white over a scrim of the theme's ink at
 * `ARCH_SCRIM_INK_PERCENT`; without a photo the arch is a light engraving with the theme's ornament in its
 * upper half and the name in the theme's ink, and the engraving fades out before it reaches the name. The
 * theme's display face sets only the names, the seal, and the signature; every text a guest reads at length
 * is set in the line's shared text face (`elegant-text.ts`). Decoration lives in its own zones — never inside the flow of
 * a text section — and no client script is involved.
 */

const h = createElement;

/** The smallest text of the arch, at the tracked sizes the board uses. */
const KICKER = "text-[0.62rem] font-medium uppercase tracking-[0.32em]";
const SECTION_TITLE =
  "text-center text-[0.66rem] font-medium uppercase tracking-[0.3em] text-(color:--inv-accent)";
const ROW_LABEL = "text-[0.6rem] font-medium uppercase tracking-[0.24em] text-(color:--inv-accent)";

/** One sheet of paper: the surface, a double rule inset in it, and a paper shadow of the theme's ink. */
const SHEET = "relative bg-(--inv-surface) px-5 py-8";
const SHEET_STYLE: CSSProperties = {
  boxShadow:
    "0 1px 0 color-mix(in srgb, var(--inv-ink) 5%, transparent), 0 18px 40px -24px color-mix(in srgb, var(--inv-ink) 45%, transparent)",
};

/** The scrim over a photo: the theme's ink, strongest under the name and fading towards the top of the arch. */
const SCRIM_STYLE: CSSProperties = {
  backgroundImage: [
    `linear-gradient(to top, color-mix(in srgb, var(--inv-ink) ${ARCH_SCRIM_INK_PERCENT}%, transparent) 0%`,
    `color-mix(in srgb, var(--inv-ink) ${ARCH_SCRIM_INK_PERCENT}%, transparent) 24%`,
    "color-mix(in srgb, var(--inv-ink) 56%, transparent) 48%",
    "color-mix(in srgb, var(--inv-ink) 24%, transparent) 68%",
    "transparent 92%)",
  ].join(", "),
};

/**
 * The light that stands in for the photo: the surface at the top of the arch, settling into the theme's soft
 * color. The name sits on it in the theme's ink, which reaches 4.5:1 on every one of these colors.
 */
const WASH_STYLE: CSSProperties = {
  backgroundImage:
    "radial-gradient(120% 70% at 50% 18%, var(--inv-surface) 0%, var(--inv-background) 62%, var(--inv-soft) 100%)",
};

/** The engraving fades out above the name, so no line of it ever runs behind a letter. */
const ENGRAVING_STYLE: CSSProperties = {
  maskImage: "linear-gradient(to bottom, #000 0%, #000 42%, transparent 58%)",
  WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 42%, transparent 58%)",
};

/** One row of the family card: a Spanish label and its names, one per line. */
export interface ArchNameRow {
  readonly key: string;
  readonly label: string;
  readonly values: readonly string[];
}

/** One card of the family block, dressed by the shared layout. */
export type ArchPlaceKey = "ceremony" | "reception";

/** One place of the day: its label, its name and address, and the hour it starts. */
export interface ArchPlace {
  readonly key: ArchPlaceKey;
  /** «Misa», «Ceremonia», or «Recepción». */
  readonly label: string;
  readonly place: string;
  readonly address: string;
  /** A time as `HH:MM`. */
  readonly time: string;
}

/** One label/value pair of the details card: the dress code and the gift registry. */
export interface ArchDetail {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}

/** The message card, with the signature and the wedding's hashtag when the couple has one. */
export interface ArchMessage {
  readonly text: string;
  readonly signature: string;
  readonly hashtag?: string;
}

export interface ArchLayoutProperties {
  /** The allow-listed renderer key this view belongs to, as the markup exposes it. */
  readonly componentKey: string;
  readonly theme: ElegantTheme;
  /** The theme key, so the markup carries `data-theme` and a test can pin it. */
  readonly themeKey: string;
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
  readonly details: readonly ArchDetail[];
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

/** The initials of the lockup, as the wax seal shows them: «V», or «A·D» for a couple. */
function monogramOf(names: readonly string[]): string {
  return names
    .map((name) => (name.trim().charAt(0) || "").toUpperCase())
    .filter((initial) => initial !== "")
    .join("·");
}

/** The lockup's names: one line for a celebration, two lines joined by the locale's own «y»/«and» for a couple. */
function nameLockup(
  theme: ElegantTheme,
  id: string,
  names: readonly string[],
  join: string,
): ReactElement {
  const children: ReactElement[] = [];

  names.forEach((name, index) => {
    if (index > 0) {
      // The join is set in the italic of the text face, as a stationer joins two names.
      children.push(
        h(
          "span",
          {
            key: `join-${index}`,
            "data-name-join": "",
            className: "my-1 block text-[0.56em] leading-none",
            style: TEXT_ITALIC_STYLE,
          },
          join,
        ),
      );
    }
    children.push(h("span", { key: `name-${index}`, className: "block break-words" }, name));
  });

  return h("h1", { id, className: "mt-3", style: titleStyle(theme) }, children);
}

/**
 * The engraving of an arch without a photo: three nested arches in fine line, the outer two in the theme's two
 * decoration colors. It is decoration for a screen reader, and it fades out before the name.
 */
function ArchEngraving(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-arch-engraving": "",
      viewBox: "0 0 390 512",
      preserveAspectRatio: "xMidYMin slice",
      fill: "none",
      className: "absolute inset-0 size-full",
      style: ENGRAVING_STYLE,
    },
    h("path", {
      key: "outer",
      d: "M40 512V196a155 155 0 0 1 310 0v316",
      stroke: "var(--inv-decoration-two)",
      strokeWidth: 1,
    }),
    h("path", {
      key: "middle",
      d: "M56 512V200a139 139 0 0 1 278 0v312",
      stroke: "var(--inv-decoration-one)",
      strokeWidth: 0.8,
    }),
    h("path", {
      key: "inner",
      d: "M96 512V210a99 99 0 0 1 198 0v302",
      stroke: "var(--inv-decoration-two)",
      strokeWidth: 0.7,
      strokeDasharray: "1 5",
      strokeLinecap: "round",
    }),
  );
}

/** The small lozenge between two blocks of the sheet, flanked by hairlines: decoration, hidden from a reader. */
function lozengeDivider(key: string): ReactElement {
  return h(
    "span",
    {
      key,
      "aria-hidden": "true",
      "data-divider": "",
      className:
        "my-7 flex items-center justify-center gap-3 text-(color:--inv-decoration-one) before:h-px before:w-16 before:bg-current after:h-px after:w-16 after:bg-current",
    },
    h(
      "svg",
      { viewBox: "0 0 12 12", className: "block size-2.5", focusable: "false" },
      h("path", { d: "M6 0 12 6 6 12 0 6z", fill: "currentColor" }),
    ),
  );
}

/** One stop of the day: the hour on the left, then the label, the place, and the address along the line. */
function placeStop(
  idPrefix: string,
  place: ArchPlace,
  last: boolean,
  locale: Locale | undefined,
): ReactElement {
  return h(
    "section",
    {
      key: place.key,
      "data-section": place.key,
      "aria-labelledby": `${idPrefix}-${place.key}`,
      className: `grid grid-cols-[3.6rem_1fr] gap-x-3 ${last ? "" : "pb-6"}`,
    },
    // The hour, and the little church or glass under it, on the left of the line.
    h(
      "div",
      { className: "flex flex-col items-end gap-2" },
      h(
        "p",
        {
          className: "text-lg leading-none text-(color:--inv-accent)",
          style: TEXT_STRONG_STYLE,
        },
        h("time", { dateTime: place.time }, rendererClockTime(locale, place.time)),
      ),
      h(
        "span",
        { className: "block text-(color:--inv-decoration-one)" },
        h(PlaceIcon, { place: place.key }),
      ),
    ),
    h(
      "div",
      {
        className: `relative pl-4 ${last ? "" : "border-l border-(--inv-decoration-two)"}`,
      },
      // The bead of the line: an open ring on the hour's baseline, so the stops read as one sequence.
      h("span", {
        "aria-hidden": "true",
        className:
          "absolute top-0.5 -left-[5px] size-[9px] rounded-full border border-(--inv-decoration-one) bg-(--inv-surface)",
      }),
      h("h2", { id: `${idPrefix}-${place.key}`, className: `${ROW_LABEL} pt-0.5` }, place.label),
      h(
        "p",
        {
          className: "mt-1.5 text-[1.4rem] leading-tight break-words text-(color:--inv-ink)",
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
    ),
  );
}

/** The little church or glass of a place: decoration, so it is hidden from assistive technology. */
function PlaceIcon({ place }: { place: ArchPlaceKey }): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      viewBox: "0 0 34 34",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "data-place-icon": place,
      className: "block size-6",
    },
    place === "ceremony"
      ? [
          h("path", { key: "walls", d: "M4 31V14L17 4l13 10v17" }),
          h("path", { key: "door", d: "M10 31V19a7 7 0 0 1 14 0v12" }),
          h("path", { key: "floor", d: "M4 31h26" }),
          h("path", { key: "cross", d: "M17 8v5M15 10.5h4" }),
        ]
      : [
          h("path", { key: "bowl", d: "M10 4h10l-1.4 10a3.6 3.6 0 0 1-7.2 0z" }),
          h("path", { key: "stem", d: "M15 18v11M11 29h8" }),
          h("path", { key: "pitch", d: "M23 8c4 2 6 6 6 10 0 3-2 5-4 5" }),
          h("path", { key: "fizz", d: "M25 14c2 1 3 3 3 5" }),
        ],
  );
}

/** The double rule of a sheet: two hairlines inset past its padding, the outer one in each decoration color. */
function sheetRules(): ReactElement[] {
  return [
    h("span", {
      key: "rule-outer",
      "aria-hidden": "true",
      "data-sheet-rule": "outer",
      className: "pointer-events-none absolute inset-2 border border-(--inv-decoration-two)",
    }),
    h("span", {
      key: "rule-inner",
      "aria-hidden": "true",
      "data-sheet-rule": "inner",
      className:
        "pointer-events-none absolute inset-[11px] border border-[color-mix(in_srgb,var(--inv-decoration-one)_55%,transparent)]",
    }),
  ];
}

export function ArchLayout({
  componentKey,
  theme,
  themeKey,
  ariaLabel,
  kicker,
  names,
  date,
  photoAlt,
  ceremony,
  reception,
  family,
  details,
  message,
  rsvpContact,
  mainPhoto,
  features,
  facts,
  calendarHref,
  locale,
}: ArchLayoutProperties): ReactElement {
  const idPrefix = useId();
  const texts = rendererTextsFor(locale);
  const monogram = monogramOf(names);
  const hasPhoto = mainPhoto !== undefined;
  // A row of names the customer switched off arrives empty, and an empty row draws nothing (S8.3).
  const shownFamily = family.filter((row) => row.values.length > 0);
  const places = [ceremony, reception].filter((place): place is ArchPlace => place !== undefined);

  // After the day and the details and before the message: the ceremony, the reception, and how to reach them,
  // then what a guest can act on (S4).
  const featuresBlock =
    features === undefined
      ? null
      : h(InvitationFeaturesBlock, {
          features,
          facts,
          ...(calendarHref === undefined ? {} : { calendarHref }),
          ...(locale === undefined ? {} : { locale }),
        });

  // The first sheet holds the family, the day, and the details, with a lozenge between each pair of blocks.
  const sheetBlocks: ReactElement[] = [];
  const addBlock = (block: ReactElement) => {
    if (sheetBlocks.length > 0) {
      sheetBlocks.push(lozengeDivider(`divider-${sheetBlocks.length}`));
    }
    sheetBlocks.push(block);
  };

  if (shownFamily.length > 0) {
    addBlock(
      h(
        "section",
        {
          key: "family",
          "data-section": "family",
          "aria-labelledby": `${idPrefix}-family`,
          className: "relative text-center",
        },
        h("h2", { id: `${idPrefix}-family`, className: SECTION_TITLE }, texts["invitation.family"]),
        h(
          "dl",
          { className: "mt-5 flex flex-col gap-4" },
          shownFamily.map((row) =>
            h(
              "div",
              { key: `${row.key}-row` },
              h("dt", { key: `${row.key}-label`, className: ROW_LABEL }, row.label),
              h(
                "dd",
                { key: `${row.key}-value`, className: "m-0 mt-1.5 text-(color:--inv-ink)" },
                row.values.map((value, line) =>
                  h(
                    "span",
                    {
                      key: `${row.key}-line-${line}`,
                      "data-name-line": "",
                      className: "block text-[1.3rem] leading-snug break-words",
                      style: TEXT_STYLE,
                    },
                    value,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  if (places.length > 0) {
    addBlock(
      h(
        "div",
        { key: "day", "data-itinerary": "", className: "relative" },
        places.map((place, index) =>
          placeStop(idPrefix, place, index === places.length - 1, locale),
        ),
      ),
    );
  }

  if (details.length > 0) {
    addBlock(
      h(
        "section",
        {
          key: "details",
          "data-section": "details",
          "aria-labelledby": `${idPrefix}-details`,
          className: "relative text-center",
        },
        h(
          "h2",
          { id: `${idPrefix}-details`, className: SECTION_TITLE },
          texts["invitation.details"],
        ),
        // One detail under the other: a gift registry line is free text, and two columns broke it into four lines.
        h(
          "div",
          { className: "mt-5 flex flex-col gap-4" },
          details.map((detail, index) =>
            h(
              "div",
              {
                key: detail.key,
                className: index === 0 ? undefined : "border-t border-(--inv-decoration-two) pt-4",
              },
              h("p", { className: ROW_LABEL }, detail.label),
              h(
                "p",
                {
                  className: "mt-1.5 text-[1.2rem] leading-snug break-words text-(color:--inv-ink)",
                  style: TEXT_STYLE,
                },
                detail.value,
              ),
            ),
          ),
        ),
      ),
    );
  }

  return h(
    "article",
    {
      "aria-label": ariaLabel,
      "data-component-key": componentKey,
      "data-theme": themeKey,
      className: `${INVITATION_ROOT} gap-6 px-5 py-6`,
      style: themeStyle(theme),
    },
    // The theme background paints the page, not only the centred column: the guest `<main>` is `isolate`, so
    // a viewport-sized layer at `-z-10` stays behind this invitation and above the site paper.
    h("div", {
      "aria-hidden": "true",
      "data-invitation-background": "",
      className: BACKGROUND_LAYER,
    }),
    // The arch takes the whole width of the sheet, so it hangs outside the root's padding. With a photo, the
    // name is the on-accent white over the measured scrim; without one, the arch is a light engraving with the
    // theme's ornament at the top and the name in the theme's ink, where no line of the engraving reaches.
    h(
      "section",
      {
        "data-section": "hero",
        "aria-labelledby": `${idPrefix}-hero`,
        className: "-mx-5 -mt-6",
      },
      h(
        "figure",
        {
          className: hasPhoto
            ? "relative m-0 h-[32rem] overflow-hidden rounded-t-[10rem] rounded-b-2xl bg-(--inv-soft)"
            : "relative m-0 h-[32rem] overflow-hidden rounded-b-[1.75rem] bg-(--inv-soft)",
        },
        hasPhoto
          ? h("img", {
              key: "photo",
              "data-hero-photo": "",
              src: mainPhoto,
              alt: photoAlt,
              decoding: "async",
              className: "absolute inset-0 size-full object-cover",
            })
          : h("div", {
              key: "wash",
              "aria-hidden": "true",
              "data-hero-wash": "",
              className: "absolute inset-0",
              style: WASH_STYLE,
            }),
        hasPhoto ? null : h(ArchEngraving, { key: "engraving" }),
        hasPhoto
          ? null
          : h(
              "div",
              {
                key: "ornament",
                "aria-hidden": "true",
                className:
                  "pointer-events-none absolute inset-x-28 top-16 h-28 text-(color:--inv-decoration-one)",
              },
              h(ElegantOrnament, { ornament: theme.ornament }),
            ),
        hasPhoto
          ? h("span", {
              key: "scrim",
              "aria-hidden": "true",
              "data-arch-scrim": "",
              className: "absolute inset-0",
              style: SCRIM_STYLE,
            })
          : null,
        hasPhoto
          ? h("span", {
              key: "inset",
              "aria-hidden": "true",
              className:
                "pointer-events-none absolute inset-3 rounded-t-[8.75rem] rounded-b-xl border border-(--inv-decoration-two)",
            })
          : null,
        h(
          "div",
          {
            key: "lockup",
            "data-lockup": "",
            className: hasPhoto
              ? "absolute inset-x-7 bottom-12 text-center text-(color:--inv-on-accent)"
              : "absolute inset-x-7 bottom-16 text-center text-(color:--inv-ink)",
          },
          h("p", { className: hasPhoto ? KICKER : `${KICKER} text-(color:--inv-accent)` }, kicker),
          nameLockup(theme, `${idPrefix}-hero`, names, texts["invitation.nameJoin"]),
          h(
            "p",
            {
              className: hasPhoto
                ? "mt-5 text-[1.15rem] leading-snug"
                : "mt-5 text-[1.15rem] leading-snug text-(color:--inv-accent)",
              style: TEXT_ITALIC_STYLE,
            },
            h("time", { dateTime: date }, rendererLongDate(locale, date)),
          ),
        ),
      ),
    ),
    // The wax seal overlaps the arch, as a stamp would; it is decoration for a screen reader. The initials are
    // the on-accent white on the accent, the one pairing every theme measures at 4.5:1.
    monogram === ""
      ? null
      : h(
          "div",
          {
            "data-seal": "",
            "aria-hidden": "true",
            className:
              "relative z-10 mx-auto -mt-[3.75rem] grid size-[4.75rem] place-items-center rounded-full bg-(--inv-accent) text-[1.6rem] leading-none text-(color:--inv-on-accent) shadow-md",
            style: displayFontStyle(theme),
          },
          h("span", {
            key: "ring",
            className:
              "pointer-events-none absolute inset-[5px] rounded-full border border-(--inv-decoration-one)",
          }),
          h("span", { key: "monogram", className: "pb-0.5" }, monogram),
        ),
    sheetBlocks.length === 0
      ? null
      : h(
          "div",
          { "data-sheet": "", className: SHEET, style: SHEET_STYLE },
          ...sheetRules(),
          ...sheetBlocks,
        ),
    featuresBlock,
    message === undefined
      ? null
      : h(
          "div",
          { "data-sheet": "", className: SHEET, style: SHEET_STYLE },
          ...sheetRules(),
          h(
            "section",
            {
              "data-section": "message",
              "aria-labelledby": `${idPrefix}-message`,
              className: "relative text-center",
            },
            h(
              "h2",
              { id: `${idPrefix}-message`, className: SECTION_TITLE },
              texts["invitation.message"],
            ),
            h(
              "p",
              {
                className:
                  "mt-4 text-[1.35rem] leading-snug text-balance break-words text-(color:--inv-ink)",
                style: TEXT_ITALIC_STYLE,
              },
              message.text,
            ),
            message.hashtag === undefined
              ? null
              : h(
                  "p",
                  {
                    className:
                      "mt-4 text-xs font-medium tracking-[0.08em] text-(color:--inv-accent)",
                  },
                  message.hashtag,
                ),
            h(
              "p",
              {
                className: "mt-4 text-xl text-(color:--inv-accent)",
                style: displayFontStyle(theme),
              },
              message.signature,
            ),
          ),
        ),
    // The closing action: confirming attendance is what a guest has to do, so it is the one block set on the
    // accent, with the on-accent white every theme measures at 4.5:1.
    rsvpContact === undefined
      ? null
      : h(
          "section",
          {
            "data-section": "rsvp",
            "aria-labelledby": `${idPrefix}-rsvp`,
            className:
              "relative bg-(--inv-accent) px-6 py-7 text-center text-(color:--inv-on-accent)",
          },
          h("span", {
            "aria-hidden": "true",
            className:
              "pointer-events-none absolute inset-[7px] border border-[color-mix(in_srgb,var(--inv-decoration-one)_70%,transparent)]",
          }),
          h(
            "h2",
            {
              id: `${idPrefix}-rsvp`,
              className: "relative text-[0.6rem] font-medium uppercase tracking-[0.26em]",
            },
            texts["invitation.rsvp"],
          ),
          h(
            "p",
            {
              className: "relative mt-3 text-[1.3rem] leading-snug break-words",
              style: TEXT_STYLE,
            },
            rsvpContact,
          ),
        ),
    // The closing rule of the theme: its own ornament in a strip below the last block, where no text sits.
    h(DecorationZone, {
      theme: themeKey,
      part: "footer",
      illustrationClassName: "pointer-events-none -mx-5 -mb-6 block",
      fallback: {
        node: h(ElegantOrnament, { ornament: theme.ornament }),
        className:
          "pointer-events-none -mx-5 -mb-6 flex h-20 justify-center text-(color:--inv-decoration-one)",
      },
    }),
  );
}
