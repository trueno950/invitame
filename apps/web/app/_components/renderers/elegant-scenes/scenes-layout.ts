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
import { TEXT_ITALIC_STYLE, TEXT_STYLE, TEXT_STRONG_STYLE } from "../elegant-arch/elegant-text.ts";
import type { ArchMessage, ArchNameRow, ArchPlace } from "../elegant-arch/arch-layout.ts";
import {
  BACKGROUND_LAYER,
  displayFontStyle,
  INVITATION_ROOT,
  themeStyle,
} from "../themed/theme.ts";
import {
  ScenesArch,
  ScenesCue,
  ScenesDiamond,
  ScenesDress,
  ScenesEnvelope,
  ScenesOlive,
  ScenesPetals,
  ScenesRings,
  ScenesTiara,
} from "./scenes-art.ts";

/*
 * The scenes layout of the elegant line (T2; S1, S3, S5), «Escenas inmersivas»: the invitation read as a
 * sequence of scenes, each about one phone screen tall, and each with its own background drawn from the theme.
 * Deep scenes (`--inv-ink`, `--inv-accent`) alternate with light ones (`--inv-background`, `--inv-soft`), a
 * monogram medallion or a gold thread marks every boundary, and the guest moves from the sealed envelope to
 * the arch with the names, the message, the family, the celebration, the dress code, the gift registry, the
 * shared features, the reply line, and the closing.
 *
 * The two formal occasions share this component because they share one visual direction; each keeps its own
 * folder, parser, and copy, and passes the same typed view model (S1). Every colour, the display face, and the
 * gold of the scenes come from the theme through CSS variables, so one layout serves all eight themes (S3).
 *
 * Three rules of the line hold here. A theme whose display face is the script keeps it for the names and the
 * monogram only, and a theme whose display face is cut for capitals sets the names in full capitals, never as
 * a tracked capital; every numeral is set in lining figures (S3). Every boundary changes the background — the
 * tone of each scene is assigned in render order, so a scene the customer switched off never leaves two equal
 * backgrounds side by side. And there is no client script and no hidden content: the only motion is the cover's
 * scroll cue through `motion-safe:animate-bounce`, so a guest who asks for reduced motion reads every scene and
 * nothing moves (S5).
 */

const h = createElement;

/** Which celebration the hero's art belongs to (S1): a wedding's rings and olive, an XV's tiara and petals. */
export type ScenesCelebration = "couple" | "quinceanera";

/**
 * The background role of one scene. Deep scenes (`ink`, `accent`) carry their text in the theme's `surface`
 * and `background`; light scenes (`background`, `soft`) carry theirs in `ink` with `accent` for the small
 * labels. `tokens.test` measures each pair at 4.5:1 or better in all eight themes (S3).
 */
type SceneTone = "accent" | "ink" | "background" | "soft";

/** Every scene of the layout, in the order the guest reads them (S1). */
type SceneKey =
  | "opening"
  | "hero"
  | "music"
  | "message"
  | "family"
  | "photos"
  | "celebration"
  | "details"
  | "gifts"
  | "features"
  | "rsvp"
  | "closing";

/** Whether a scene wants a deep background or a light one; the concrete tone is then assigned in render order. */
const SCENE_DEPTH: Readonly<Record<SceneKey, "deep" | "light">> = {
  opening: "deep",
  hero: "deep",
  music: "light",
  message: "light",
  family: "light",
  photos: "light",
  celebration: "deep",
  details: "light",
  gifts: "deep",
  features: "light",
  rsvp: "deep",
  closing: "deep",
};

const SCENE_ORDER: readonly SceneKey[] = [
  "opening",
  "hero",
  "music",
  "message",
  "family",
  "photos",
  "celebration",
  "details",
  "gifts",
  "features",
  "rsvp",
  "closing",
];

/** The background of a tone, as the theme variable a seam paints its gradient with. */
const TONE_VARIABLE: Readonly<Record<SceneTone, string>> = {
  accent: "var(--inv-accent)",
  ink: "var(--inv-ink)",
  background: "var(--inv-background)",
  soft: "var(--inv-soft)",
};

/** The deep tones and the light tones, in the order the counters walk them, so two neighbours never match. */
const DEEP_TONES = ["accent", "ink"] as const;
const LIGHT_TONES = ["background", "soft"] as const;

function isDeep(tone: SceneTone): boolean {
  return tone === "accent" || tone === "ink";
}

/**
 * The tones of the scenes that stay shown, in render order: every deep scene takes the next deep tone and
 * every light scene the next light one, so a boundary always changes the background and a hidden scene leaves
 * no pair of equal backgrounds behind (S1, S8.3).
 */
function tonesOf(keys: readonly SceneKey[]): ReadonlyMap<SceneKey, SceneTone> {
  let deep = 0;
  let light = 0;
  const tones = new Map<SceneKey, SceneTone>();

  for (const key of keys) {
    if (SCENE_DEPTH[key] === "deep") {
      tones.set(key, DEEP_TONES[deep % DEEP_TONES.length] ?? "ink");
      deep += 1;
    } else {
      tones.set(key, LIGHT_TONES[light % LIGHT_TONES.length] ?? "background");
      light += 1;
    }
  }

  return tones;
}

/** The paper and the text of one scene: the seven theme colours, never a literal (S3, S6). */
function toneClass(tone: SceneTone): string {
  switch (tone) {
    case "accent":
      return "bg-(--inv-accent) text-(color:--inv-surface)";
    case "ink":
      return "bg-(--inv-ink) text-(color:--inv-surface)";
    case "soft":
      return "bg-(--inv-soft) text-(color:--inv-ink)";
    case "background":
      return "bg-(--inv-background) text-(color:--inv-ink)";
  }
}

/** The second colour of a scene: the label or the quiet line under the loud one. */
function quietClass(tone: SceneTone): string {
  return isDeep(tone) ? "text-(color:--inv-background)" : "text-(color:--inv-accent)";
}

/** The gold of a scene: the first decoration, the thread every rule and every ornament is drawn with. */
const GOLD_BG = "bg-(--inv-decoration-one)";
const GOLD_BORDER = "border-(--inv-decoration-one)";

/** A tracked small-caps line: the kicker of a cover, the label of a scene, the head of a detail. */
const KICKER = "text-[0.62rem] font-medium uppercase tracking-[0.3em]";
/** The head of a scene: the words the guest reads before the scene's own content. */
const SCENE_HEAD = "text-[0.66rem] font-medium uppercase tracking-[0.3em]";

/** The chapter titles of the scenes, in the occasion's own words (S1). */
export interface ScenesHeadings {
  /** «Un mensaje»: the message scene. */
  readonly message: string;
  /** «Con la bendición de» for a wedding, «Con el amor de» for an XV años. */
  readonly family: string;
  /** «La celebración»: the ceremony and the reception share it. */
  readonly celebration: string;
  /** «Código de vestir»: the dress code. */
  readonly dressCode: string;
  /** The thanks of the closing scene. */
  readonly thanks: string;
}

export interface ScenesLayoutProperties {
  /** The allow-listed renderer key this view belongs to, as the markup exposes it. */
  readonly componentKey: string;
  readonly theme: ElegantTheme;
  /** The theme key, so the markup carries `data-theme` and a test can pin it. */
  readonly themeKey: ElegantThemeKey;
  /** Which occasion the hero's art belongs to (S1). */
  readonly celebration: ScenesCelebration;
  readonly ariaLabel: string;
  /** The cover's kicker: «Nuestra boda», «Mis XV años». */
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
  readonly headings: ScenesHeadings;
  readonly features?: InvitationFeatures;
  readonly facts: EventFacts;
  readonly calendarHref?: string;
  /** The locale the guest page renders (F14; L19.2); absent reads as Spanish. */
  readonly locale?: Locale;
}

/**
 * The one theme whose display face is cut for capitals: Cinzel Decorative has no true lowercase, so a name set
 * in it would open on one large initial and continue in small capitals. The scenes set such a name in full
 * capitals instead (S3). A ninth theme states its choice here.
 */
const CAPS_DISPLAY_THEMES: ReadonlySet<ElegantThemeKey> = new Set<ElegantThemeKey>([
  "midnight-gold",
]);

/**
 * Whether the theme's display face is the line's script. A tracked capital in Great Vibes reads as a squiggle,
 * so that theme keeps its display face for the names and the monogram only, and the numerals take the line's
 * text face (S3, the stationery layout's own rule).
 */
function displayFaceIsScript(theme: ElegantTheme, themeKey: ElegantThemeKey): boolean {
  return ORNAMENTAL_NAME_FONT[themeKey].fontVariable === theme.fontVariable;
}

/** The names of the hero: the theme's display face, very large, and no tracking when that face is a script. */
function namesStyle(theme: ElegantTheme, themeKey: ElegantThemeKey): CSSProperties {
  const script = displayFaceIsScript(theme, themeKey);
  const caps = CAPS_DISPLAY_THEMES.has(themeKey);

  return {
    ...displayFontStyle(theme),
    // A capital cut is wider than a lowercase one, so its masthead takes the next size down and still fills
    // the arch (S1, S3).
    ...(caps ? { textTransform: "uppercase" as const } : {}),
    fontSize: script
      ? "clamp(3.4rem, 16vw, 5rem)"
      : caps
        ? "clamp(2.3rem, 10.4vw, 3.3rem)"
        : "clamp(2.8rem, 12.4vw, 4rem)",
    lineHeight: script ? 1.02 : 0.98,
    letterSpacing: script ? "0" : "-0.005em",
    fontWeight: script ? 400 : undefined,
  };
}

/** The face of every numeral of the invitation: the display face, or the text face in the script theme (S3). */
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

/** The initials of the invitation, as a stationer would engrave them: «V», or «A·D» for a couple. */
function monogramOf(names: readonly string[]): string {
  return names
    .map((name) => (name.trim().charAt(0) || "").toUpperCase())
    .filter((initial) => initial !== "")
    .join("·");
}

/**
 * The short date of the cover, «15 · 05 · 2027», built from the content's own calendar day. The parser already
 * guaranteed a real `YYYY-MM-DD`, so the line never guesses.
 */
function shortDateOf(date: string): string | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  return match === null
    ? undefined
    : `${match[3] as string} · ${match[2] as string} · ${match[1] as string}`;
}

/** The gold ornament that closes a scene head: two hairlines around a small diamond (S1). */
function ornament(): ReactElement {
  return h(
    "span",
    {
      key: "ornament",
      "aria-hidden": "true",
      "data-ornament": "",
      className: "flex items-center justify-center gap-2",
    },
    h("span", { key: "left", className: `h-px w-10 ${GOLD_BG}` }),
    h("span", { key: "diamond", className: "block size-1.5" }, h(ScenesDiamond, {})),
    h("span", { key: "right", className: `h-px w-10 ${GOLD_BG}` }),
  );
}

/** The head of a scene: its tracked words and its gold ornament, never a line behind a letter (S1). */
function sceneHead(id: string, tone: SceneTone, words: string): ReactElement {
  return h(
    "div",
    { key: "head", className: "flex flex-col items-center gap-3" },
    h(
      "h2",
      { id, className: `${SCENE_HEAD} text-center ${quietClass(tone)}`, style: TEXT_STYLE },
      words,
    ),
    ornament(),
  );
}

/** One scene: its paper, its tone, and the section a test can find it by (S1). */
function scene(
  key: SceneKey,
  tone: SceneTone,
  attributes: Record<string, string>,
  className: string,
  children: readonly (ReactElement | null)[],
): ReactElement {
  return h(
    "section",
    {
      "data-inv-scene": key,
      "data-inv-scene-bg": tone,
      ...attributes,
      className: `relative isolate flex flex-col overflow-hidden ${toneClass(tone)} ${className}`,
    },
    ...children,
  );
}

/**
 * A boundary between two scenes (S1): the two backgrounds meet on a 3.5 rem band and a monogram medallion or a
 * gold thread sits on the seam. Decoration only, so it is `aria-hidden` and carries no information a guest
 * needs.
 */
function seam(
  from: SceneTone,
  to: SceneTone,
  initials: string,
  medallion: boolean,
  theme: ElegantTheme,
  themeKey: ElegantThemeKey,
  boundary: string,
): ReactElement {
  const script = displayFaceIsScript(theme, themeKey);

  return h(
    "div",
    {
      // Keyed by the two scenes it joins: tone pairs repeat along the rotation, scene pairs never do.
      key: `seam-${boundary}`,
      "data-inv-seam": medallion ? "medallion" : "thread",
      "data-inv-from": from,
      "data-inv-to": to,
      "aria-hidden": "true",
      className: "relative grid h-14 place-items-center",
      style: {
        backgroundImage: `linear-gradient(to bottom, ${TONE_VARIABLE[from]} 0 50%, ${TONE_VARIABLE[to]} 50% 100%)`,
      },
    },
    medallion
      ? h(
          "span",
          { key: "medallion", "data-medallion": "", className: "relative grid place-items-center" },
          h("span", {
            key: "halo",
            className: `absolute size-[4rem] rounded-full border opacity-30 ${GOLD_BORDER}`,
          }),
          h(
            "span",
            {
              key: "disc",
              className: `grid size-[3.1rem] place-items-center rounded-full border bg-(--inv-accent) text-(color:--inv-surface) ${GOLD_BORDER}`,
              style: {
                ...displayFontStyle(theme),
                fontSize: initials.length > 2 ? "0.85rem" : "1rem",
                letterSpacing: script ? "0" : "0.06em",
              },
            },
            initials,
          ),
        )
      : h(
          "span",
          { key: "thread", className: "relative grid place-items-center" },
          h("span", { key: "rule", className: `h-px w-[7.5rem] ${GOLD_BG}` }),
          h(
            "span",
            {
              key: "bead",
              className: "absolute block size-[0.4rem]",
            },
            h(ScenesDiamond, {}),
          ),
        ),
  );
}

/**
 * The end of the run of scenes the shared block draws (S1, S2). Every band of the block takes its background from the
 * feature it holds, so the colour the run ends on is whichever feature the API gated last: the ink of the guestbook, the
 * accent of the gifts, the background of the album. The layout cannot know it, so the block's own scene closes on paper
 * of the scene's tone with the gold thread laid on the boundary, and the seam that follows starts from that same tone —
 * the junction then reads as a designed seam on every combination of features, never as a stray edge or two equal
 * backgrounds. Decoration only, so it is `aria-hidden` and carries no information a guest needs.
 */
function featuresClose(tone: SceneTone): ReactElement {
  return h(
    "div",
    {
      key: "features-end",
      "data-inv-seam": "features-end",
      "aria-hidden": "true",
      className: `relative flex h-10 w-full items-center justify-center ${toneClass(tone)}`,
    },
    // The hairline the skin draws between two of its own bands, so the end of the run is marked in the block's own
    // language and never reads as a stray edge, with no second ornament next to the seam that follows.
    h("span", {
      key: "thread",
      className:
        "absolute inset-x-0 top-0 h-px bg-[linear-gradient(to_right,transparent,var(--inv-decoration-one),transparent)]",
    }),
  );
}

/** One place of the day: its label, the place, the address, and the hour (S1). */
function placeBlock(
  idPrefix: string,
  place: ArchPlace,
  tone: SceneTone,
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
        ? "flex flex-col items-center gap-2 py-6 text-center"
        : `flex flex-col items-center gap-2 border-t py-6 text-center ${GOLD_BORDER}`,
    },
    h(
      "h3",
      {
        id: `${idPrefix}-${place.key}`,
        className: `${KICKER} ${quietClass(tone)}`,
        style: TEXT_STYLE,
      },
      place.label,
    ),
    h(
      "p",
      {
        className: "text-[1.55rem] leading-tight break-words text-balance",
        style: TEXT_STRONG_STYLE,
      },
      place.place,
    ),
    h(
      "address",
      {
        className: `text-[0.9rem] leading-relaxed break-words not-italic ${quietClass(tone)}`,
        style: TEXT_STYLE,
      },
      place.address,
    ),
    h(
      "p",
      { className: "text-[1.05rem]", style: numeralsStyleForText() },
      h("time", { dateTime: place.time }, rendererClockTime(locale, place.time)),
    ),
  );
}

/** The clock of a place: the line's text face, in lining figures, so an hour never reads as «I8». */
function numeralsStyleForText(): CSSProperties {
  return { ...TEXT_STYLE, fontVariantNumeric: "lining-nums" };
}

/** One row of the family list: its label and its names, centred as the artboard sets them (S1). */
function familyRow(row: ArchNameRow, tone: SceneTone, first: boolean): ReactElement {
  return h(
    "div",
    {
      key: `${row.key}-row`,
      className: first
        ? "flex flex-col items-center gap-1.5"
        : `flex flex-col items-center gap-1.5 border-t pt-5 ${GOLD_BORDER}`,
    },
    h(
      "dt",
      { key: `${row.key}-label`, className: `${KICKER} ${quietClass(tone)}`, style: TEXT_STYLE },
      row.label,
    ),
    h(
      "dd",
      { key: `${row.key}-value`, className: "m-0 flex flex-col items-center gap-0.5" },
      row.values.map((value, line) =>
        h(
          "span",
          {
            key: `${row.key}-line-${line}`,
            "data-name-line": "",
            className: "block text-[1.2rem] leading-snug break-words",
            style: TEXT_STYLE,
          },
          value,
        ),
      ),
    ),
  );
}

/** The dictionary of one locale, as the scenes read it. */
type ScenesTexts = ReturnType<typeof rendererTextsFor>;

/** One swatch of the dress code's palette: the colour, and the words a reader hears instead of it (S5). */
interface DressSwatch {
  readonly key: string;
  readonly name: string;
  readonly color: string;
}

/**
 * The palette of the dress code (S5): the celebration's own colours, taken from the theme the invitation already
 * carries, under the line that asks a guest to leave them free. A couple's invitation adds the bride's white; the XV
 * años says the colours are the quinceañera's. Every swatch names its role and its palette, so the colour never
 * depends on being seen.
 */
function dressPalette(
  theme: ElegantTheme,
  celebration: ScenesCelebration,
  tone: SceneTone,
  texts: ScenesTexts,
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
          "block size-[1.15rem] rounded-full border border-[color-mix(in_srgb,var(--inv-ink)_22%,transparent)]",
        style: { backgroundColor: entry.color },
      }),
    );

  return h(
    "div",
    { "data-dress-palette": celebration, className: "flex w-full flex-col items-center gap-2.5" },
    h(
      "p",
      { key: "avoid", className: `${KICKER} text-center ${quietClass(tone)}` },
      texts["dressCode.avoid"],
    ),
    h(
      "ul",
      {
        key: "palette",
        role: "list",
        "aria-label": texts["dressCode.avoid"],
        className: "flex flex-wrap items-center justify-center gap-2.5",
      },
      palette.map(swatch),
    ),
    h(
      "div",
      { key: "reserved", className: "flex flex-wrap items-center justify-center gap-2" },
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
          className: `m-0 text-center text-[0.62rem] font-medium tracking-[0.16em] uppercase ${quietClass(tone)}`,
        },
        celebration === "couple" ? texts["dressCode.bride"] : texts["dressCode.quinceanera"],
      ),
    ),
  );
}

/**
 * The torn paper edge of the photo scene (S8): the photograph's own box clipped to an uneven zigzag, so the picture
 * reads as a sheet torn out of the page at both ends. The teeth are computed, never random, so two renders of one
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

/** The full-bleed photograph of the photo scene, torn out of the page (S8). */
function tornPhoto(photo: GalleryPhoto, alt: string): ReactElement {
  return h(
    "figure",
    {
      "data-gallery-band": "",
      className: "relative m-0 w-full overflow-hidden",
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

/** The closing photograph of the invitation (S8), framed in the scene's gold. */
function closingPhoto(photo: GalleryPhoto, alt: string): ReactElement {
  return h(
    "figure",
    {
      "data-closing-photo": "",
      className: `m-0 w-full max-w-[15rem] overflow-hidden border bg-(--inv-surface) p-1.5 ${GOLD_BORDER}`,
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

export function ScenesLayout({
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
  headings,
  features,
  facts,
  calendarHref,
  locale,
}: ScenesLayoutProperties): ReactElement {
  const idPrefix = useId();
  const texts = rendererTextsFor(locale);
  const initials = monogramOf(names);
  const signature = names.join(` ${texts["invitation.nameJoin"]} `);
  const script = displayFaceIsScript(theme, themeKey);
  // A row of names the customer switched off arrives empty, and an empty row draws nothing (S8.3).
  const shownFamily = family.filter((row) => row.values.length > 0);
  const places = [ceremony, reception].filter((place): place is ArchPlace => place !== undefined);
  // The hero's place line names where the day starts: the ceremony, or the reception when the ceremony is
  // switched off (S8.3). Nothing is invented when neither place stays shown.
  const startPlace = places[0];
  const shortDate = shortDateOf(date) ?? rendererLongDate(locale, date);
  const longDate = rendererLongDate(locale, date);
  const badge = places
    .map((place) => `${place.label} ${rendererClockTime(locale, place.time)}`)
    .join(" · ");

  // The scenes that stay shown, in render order, and the tone each one takes (S1, S8.3). A hidden section
  // removes its whole scene, and the tones are assigned over what remains, so two equal backgrounds never meet.
  // The photographs the gallery gave the invitation (S8) have their own scene and the closing's own frame; without
  // one, neither is drawn.
  const gallery = features?.gallery ?? [];
  const band = gallery[0];
  const closingShot = gallery[1];
  const music = features !== undefined && features.music !== null;
  const shown: Readonly<Record<SceneKey, boolean>> = {
    opening: true,
    hero: true,
    music,
    message: message !== undefined,
    family: shownFamily.length > 0,
    photos: band !== undefined,
    celebration: places.length > 0,
    details: dressCode !== undefined,
    gifts: giftRegistry !== undefined,
    features: features !== undefined,
    rsvp: rsvpContact !== undefined,
    closing: true,
  };
  const shownScenes = SCENE_ORDER.filter((key) => shown[key]);
  const tones = tonesOf(shownScenes);
  const toneOf = (key: SceneKey): SceneTone => tones.get(key) ?? "ink";

  // The block draws everything the API gated for this invitation in the scenes' own language: one data and behaviour
  // path, and only the presentation changes (T1; S2, S4). The music has its own scene right after the hero (S4), so the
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
          skin: "scenes",
          ...selector,
          ...(calendarHref === undefined ? {} : { calendarHref }),
          ...(locale === undefined ? {} : { locale }),
        });
  const featuresBlock = blockOf({ exclude: ["music"] });
  const musicBlock = music ? blockOf({ only: ["music"] }) : null;

  // 1 · The opening: the sealed envelope, the kicker, and the date (S1).
  const opening = scene(
    "opening",
    toneOf("opening"),
    { "data-section": "opening", "aria-labelledby": `${idPrefix}-opening` },
    "min-h-[85svh] items-center justify-center gap-8 px-6 py-16",
    [
      // The cover's own heading: the invitation names itself in words before the guest reads the envelope.
      h("h2", { key: "heading", id: `${idPrefix}-opening`, className: "sr-only" }, ariaLabel),
      h(
        "span",
        { key: "ornament", "aria-hidden": "true", className: "block size-2" },
        h(ScenesDiamond, {}),
      ),
      h(
        "p",
        {
          key: "kicker",
          className: `text-center ${KICKER} text-(color:--inv-surface)`,
          style: TEXT_STYLE,
        },
        kicker,
      ),
      h(
        "div",
        { key: "envelope", className: "w-[15rem] max-w-full" },
        h(ScenesEnvelope, { initials }),
      ),
      h(
        "p",
        {
          key: "date",
          "data-cover-date": "",
          className: "text-[0.95rem] tracking-[0.24em] text-(color:--inv-background)",
          style: numeralsStyle(theme, themeKey),
        },
        h(
          "time",
          { dateTime: date },
          h("span", { className: "sr-only" }, longDate),
          h("span", { "aria-hidden": "true" }, shortDate),
        ),
      ),
      // The gentle scroll cue (S5): the only motion of the invitation, and it is off under reduced motion.
      h(
        "p",
        {
          key: "cue",
          "aria-hidden": "true",
          "data-scroll-cue": "",
          className:
            "flex flex-col items-center gap-2 text-[0.58rem] font-medium tracking-[0.28em] text-(color:--inv-background) uppercase",
          style: TEXT_STYLE,
        },
        h("span", { key: "arrow", className: "motion-safe:animate-bounce" }, h(ScenesCue, {})),
        texts["scenes.scrollCue"],
      ),
    ],
  );

  // 2 · The hero: the arch, the occasion's art or the client's framed print, the names, the date, and the
  // badge with the day's two places (S1).
  const hero = scene(
    "hero",
    toneOf("hero"),
    { "data-section": "hero", "aria-labelledby": `${idPrefix}-names` },
    "min-h-[85svh] items-center justify-center gap-5 px-6 py-20",
    [
      h(ScenesArch, { key: "arch" }),
      celebration === "quinceanera" && mainPhoto === undefined
        ? h(
            "span",
            {
              key: "petals",
              "aria-hidden": "true",
              className: "pointer-events-none absolute right-0 bottom-6 -z-10 w-24 opacity-70",
            },
            h(ScenesPetals, {}),
          )
        : null,
      // The print inside the arch: the client's own photograph, framed in gold, or the occasion's line art.
      h(
        "div",
        {
          key: "print",
          "data-arch-print": "",
          className: "relative z-10 flex w-full flex-col items-center",
        },
        mainPhoto === undefined
          ? h(
              "span",
              {
                key: "art",
                "aria-hidden": "true",
                className: "block w-[8.5rem] text-(color:--inv-decoration-one)",
              },
              celebration === "couple" ? h(ScenesRings, {}) : h(ScenesTiara, {}),
            )
          : h(
              "span",
              {
                key: "frame",
                "data-scenes-photo": "",
                className: `block w-[12.5rem] border bg-(--inv-surface) p-2 ${GOLD_BORDER}`,
              },
              h("img", {
                src: mainPhoto,
                alt: photoAlt,
                decoding: "async",
                className: "block aspect-[4/5] w-full object-cover",
              }),
            ),
        celebration === "couple" && mainPhoto === undefined
          ? h(
              "span",
              {
                key: "olive",
                "aria-hidden": "true",
                className: "mt-4 block w-[10.5rem] text-(color:--inv-decoration-one) opacity-90",
              },
              h(ScenesOlive, {}),
            )
          : null,
      ),
      h(
        "h1",
        {
          key: "names",
          id: `${idPrefix}-names`,
          "data-name-lockup": "",
          className: "text-center text-balance",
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
                      className: "my-1.5 block text-[0.32em] leading-none",
                      style: {
                        ...TEXT_ITALIC_STYLE,
                        color: "var(--inv-background)",
                      },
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
              // An XV años sets the celebrant's name over her surname, as the artboard does: the given name in
              // the display face and the rest of the name in the text face's italic.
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
                        className: "mt-1.5 block text-[0.42em] leading-none",
                        style: {
                          ...TEXT_ITALIC_STYLE,
                          color: "var(--inv-background)",
                        },
                      },
                      rest.join(" "),
                    ),
              );
            })),
      ),
      ornament(),
      h(
        "p",
        {
          key: "date",
          "data-hero-date": "",
          className: "text-center text-[1.15rem] break-words",
          style: TEXT_ITALIC_STYLE,
        },
        h("time", { dateTime: date }, longDate),
      ),
      startPlace === undefined
        ? null
        : h(
            "p",
            {
              key: "place",
              "data-hero-place": "",
              className: `text-center text-[0.68rem] tracking-[0.18em] uppercase ${quietClass("ink")}`,
              style: TEXT_STYLE,
            },
            startPlace.place,
          ),
      badge === ""
        ? null
        : h(
            "p",
            {
              key: "badge",
              "data-places-badge": "",
              className: `inline-flex max-w-full items-center justify-center border px-4 py-2 text-center text-[0.78rem] break-words ${GOLD_BORDER}`,
              style: { ...TEXT_STYLE, color: "var(--inv-background)" },
            },
            badge,
          ),
    ],
  );

  // 2b · The music, as the scene right after the hero (S4): the block's own player band, closed on the layout's seam
  // so the junction with the next scene always reads.
  const musicScene =
    musicBlock === null
      ? null
      : h(
          "section",
          {
            key: "music",
            "data-inv-scene": "music",
            "data-inv-scene-bg": toneOf("music"),
            className: `relative isolate flex flex-col overflow-hidden ${toneClass(toneOf("music"))}`,
          },
          musicBlock,
          featuresClose(toneOf("music")),
        );

  // 3 · The message, as a pull-quote (S1).
  const messageScene =
    message === undefined
      ? null
      : scene(
          "message",
          toneOf("message"),
          { "data-section": "message", "aria-labelledby": `${idPrefix}-message` },
          "justify-center gap-6 px-6 py-20",
          [
            sceneHead(`${idPrefix}-message`, toneOf("message"), headings.message),
            h(
              "blockquote",
              { key: "quote", className: "m-0 flex flex-col items-center gap-3" },
              h(
                "span",
                {
                  key: "mark",
                  "aria-hidden": "true",
                  className: "block text-[3.2rem] leading-none text-(color:--inv-decoration-one)",
                  style: displayFontStyle(theme),
                },
                "“",
              ),
              h(
                "p",
                {
                  className: "m-0 text-center text-[1.4rem] leading-snug text-balance break-words",
                  style: TEXT_ITALIC_STYLE,
                },
                message.text,
              ),
            ),
            message.hashtag === undefined
              ? null
              : h(
                  "p",
                  {
                    key: "hashtag",
                    className: `text-center text-[0.78rem] tracking-[0.16em] ${quietClass("background")}`,
                    style: TEXT_STYLE,
                  },
                  message.hashtag,
                ),
            h(
              "p",
              {
                key: "signature",
                className: "text-center text-[1.3rem] text-(color:--inv-accent)",
                style: {
                  ...displayFontStyle(theme),
                  ...(CAPS_DISPLAY_THEMES.has(themeKey)
                    ? { textTransform: "uppercase" as const }
                    : {}),
                  ...(script ? { fontWeight: 400 } : {}),
                  letterSpacing: script ? "0" : "0.03em",
                },
              },
              message.signature,
            ),
          ],
        );

  // 4 · The family and the padrinos, as the artboard's centred list (S1).
  const familyScene =
    shownFamily.length === 0
      ? null
      : scene(
          "family",
          toneOf("family"),
          { "data-section": "family", "aria-labelledby": `${idPrefix}-family` },
          "justify-center gap-7 px-6 py-20",
          [
            sceneHead(`${idPrefix}-family`, toneOf("family"), headings.family),
            // The blessing above the rows (S7): one sentence, in the voice of the occasion.
            h(
              "p",
              {
                key: "blessing",
                "data-family-blessing": "",
                className: `m-0 text-center text-[1.1rem] leading-snug text-balance break-words`,
                style: TEXT_ITALIC_STYLE,
              },
              celebration === "couple"
                ? texts["family.blessingCouple"]
                : texts["family.blessingXV"],
            ),
            h(
              "dl",
              { key: "list", "data-family-list": "", className: "flex flex-col gap-5" },
              shownFamily.map((row, index) => familyRow(row, toneOf("family"), index === 0)),
            ),
          ],
        );

  // 4b · A gallery photograph, full bleed and torn out of the page (S8).
  const photosScene =
    band === undefined
      ? null
      : scene("photos", toneOf("photos"), {}, "justify-center p-0", [
          tornPhoto(band, galleryPhotoAlt(band.alt, locale)),
        ]);

  // 5 · The celebration: the ceremony and the reception as one deep scene (S1).
  const celebrationScene =
    places.length === 0
      ? null
      : scene(
          "celebration",
          toneOf("celebration"),
          { "data-section": "celebration", "aria-labelledby": `${idPrefix}-celebration` },
          "justify-center gap-4 px-6 py-20",
          [
            sceneHead(`${idPrefix}-celebration`, toneOf("celebration"), headings.celebration),
            h(
              "div",
              { key: "places", "data-places": "", className: "flex flex-col" },
              places.map((place, index) =>
                placeBlock(idPrefix, place, toneOf("celebration"), index === 0, locale),
              ),
            ),
          ],
        );

  // 6 · The dress code beside its own drawing (S1).
  const detailsScene =
    dressCode === undefined
      ? null
      : scene(
          "details",
          toneOf("details"),
          { "data-section": "details", "aria-labelledby": `${idPrefix}-details` },
          "justify-center gap-6 px-6 py-20",
          [
            sceneHead(`${idPrefix}-details`, toneOf("details"), headings.dressCode),
            h(
              "div",
              { key: "dress", "data-dress": "", className: "flex flex-col items-center gap-5" },
              h(
                "span",
                {
                  key: "art",
                  "aria-hidden": "true",
                  className: "block w-[10rem] text-(color:--inv-decoration-one)",
                },
                h(ScenesDress, {}),
              ),
              h(
                "p",
                {
                  className: "text-center text-[1.5rem] leading-snug break-words",
                  style: TEXT_STRONG_STYLE,
                },
                dressCode,
              ),
            ),
            // The celebration's own colours, under the line that asks a guest to leave them free (S5).
            dressPalette(theme, celebration, toneOf("details"), texts),
          ],
        );

  // 7 · The gift registry, from the content and gated by the API: a light tile on the deep scene (S1; F7, S7).
  const giftsScene =
    giftRegistry === undefined
      ? null
      : scene(
          "gifts",
          toneOf("gifts"),
          { "data-section": "gifts", "aria-labelledby": `${idPrefix}-gifts` },
          "justify-center gap-6 px-6 py-20",
          [
            sceneHead(`${idPrefix}-gifts`, toneOf("gifts"), texts["label.giftRegistry"]),
            h(
              "div",
              {
                key: "registry",
                "data-gift-registry": "",
                className: `border bg-(--inv-surface) px-6 py-6 text-center text-(color:--inv-ink) ${GOLD_BORDER}`,
              },
              h(
                "p",
                { className: "text-[1.2rem] leading-snug break-words", style: TEXT_STYLE },
                giftRegistry,
              ),
            ),
          ],
        );

  // 8 · The features the API gated for this invitation, in the block's own scenes skin (T1; S2). The skin draws
  // its own phone-wide scenes and its own gold seams, so this scene adds the light band the block's heading sits
  // on and no inner margin: a scene of the shared block is full bleed, exactly like one of the layout's own.
  const featuresScene =
    featuresBlock === null
      ? null
      : h(
          "div",
          {
            key: "features",
            "data-inv-scene": "features",
            "data-inv-scene-bg": toneOf("features"),
            className: `flex flex-col ${toneClass(toneOf("features"))}`,
          },
          featuresBlock,
          featuresClose(toneOf("features")),
        );

  // 9 · The reply line: confirming attendance is the one thing a guest has to do (S1).
  const rsvpScene =
    rsvpContact === undefined
      ? null
      : scene(
          "rsvp",
          toneOf("rsvp"),
          { "data-section": "rsvp", "aria-labelledby": `${idPrefix}-rsvp` },
          "justify-center gap-6 px-6 py-20",
          [
            sceneHead(`${idPrefix}-rsvp`, toneOf("rsvp"), texts["invitation.rsvp"]),
            h(
              "p",
              {
                key: "contact",
                "data-rsvp-contact": "",
                className: "text-center text-[1.25rem] leading-snug break-words",
                style: TEXT_STYLE,
              },
              rsvpContact,
            ),
          ],
        );

  // 10 · The closing: the monogram medallion, the thanks, the signature, and the date (S1).
  const closingScene = scene(
    "closing",
    toneOf("closing"),
    { "data-section": "closing", "aria-labelledby": `${idPrefix}-closing` },
    "min-h-[70svh] items-center justify-center gap-5 px-6 py-20",
    [
      initials === ""
        ? null
        : h(
            "span",
            {
              key: "monogram",
              "data-monogram": "",
              className: `grid size-[3.6rem] place-items-center rounded-full border bg-(--inv-accent) text-(color:--inv-surface) ${GOLD_BORDER}`,
              style: {
                ...displayFontStyle(theme),
                fontSize: initials.length > 2 ? "0.95rem" : "1.2rem",
                letterSpacing: script ? "0" : "0.06em",
              },
            },
            initials,
          ),
      h(
        "h2",
        {
          id: `${idPrefix}-closing`,
          className: "text-center text-[1.7rem] leading-snug text-balance",
          style: {
            ...displayFontStyle(theme),
            ...(CAPS_DISPLAY_THEMES.has(themeKey)
              ? { textTransform: "uppercase" as const, fontSize: "1.35rem" }
              : {}),
          },
        },
        headings.thanks,
      ),
      // The closing photograph (S8): the gallery's second frame, when the invitation has one.
      closingShot === undefined
        ? null
        : closingPhoto(closingShot, galleryPhotoAlt(closingShot.alt, locale)),
      h(
        "p",
        {
          key: "signature",
          className: "text-center text-[1.2rem] break-words",
          style: {
            ...displayFontStyle(theme),
            ...(CAPS_DISPLAY_THEMES.has(themeKey) ? { textTransform: "uppercase" as const } : {}),
            ...(script ? { fontWeight: 400 } : {}),
            letterSpacing: script ? "0" : "0.03em",
            color: "var(--inv-background)",
          },
        },
        signature,
      ),
      ornament(),
      h(
        "p",
        {
          key: "date",
          className: "text-[0.72rem] tracking-[0.26em] text-(color:--inv-background)",
          style: numeralsStyle(theme, themeKey),
        },
        h(
          "time",
          { dateTime: date },
          h("span", { className: "sr-only" }, longDate),
          h("span", { "aria-hidden": "true" }, shortDate),
        ),
      ),
    ],
  );

  // The scenes in render order, each preceded by the seam that bridges it with the scene before it (S1).
  const nodes: Readonly<Record<SceneKey, ReactElement | null>> = {
    opening,
    hero,
    music: musicScene,
    message: messageScene,
    family: familyScene,
    photos: photosScene,
    celebration: celebrationScene,
    details: detailsScene,
    gifts: giftsScene,
    features: featuresScene,
    rsvp: rsvpScene,
    closing: closingScene,
  };
  const content = shownScenes.flatMap((key, index) => {
    const node = nodes[key];

    if (node === null) {
      return [];
    }
    if (index === 0) {
      return [node];
    }

    const previous = shownScenes[index - 1] ?? "opening";

    return [
      seam(
        toneOf(previous),
        toneOf(key),
        initials,
        index % 2 === 1,
        theme,
        themeKey,
        `${previous}-${key}`,
      ),
      node,
    ];
  });

  return h(
    "article",
    {
      "aria-label": ariaLabel,
      "data-component-key": componentKey,
      "data-theme": themeKey,
      className: `${INVITATION_ROOT} overflow-hidden bg-(--inv-background)`,
      style: themeStyle(theme),
    },
    // The paper paints the page, not only the centered column: the guest `<main>` is `isolate`, so a
    // viewport-sized layer at `-z-10` stays behind this invitation and above the site paper.
    h("div", {
      "aria-hidden": "true",
      "data-invitation-background": "",
      className: BACKGROUND_LAYER,
    }),
    ...content,
  );
}
