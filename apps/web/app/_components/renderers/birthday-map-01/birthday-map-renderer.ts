import { createElement, type ReactElement, useId } from "react";
import { birthdayMapEventFacts } from "../../../../lib/invitation-features/event-facts.ts";
import type { InvitationFeatures } from "../../../../lib/invitation-features/invitation-features.ts";
import type { Locale } from "../../../../lib/i18n/locale.ts";
import {
  type RendererTextKey,
  rendererAgeLabel,
  rendererAgeUnit,
  rendererClockTime,
  rendererLongDate,
  rendererTextsFor,
} from "../../../../lib/i18n/renderer-texts.ts";
import {
  parseBirthdayMapConfiguration,
  parseBirthdayMapContent,
} from "../../../../lib/renderers/birthday-map-01.ts";
import { BIRTHDAY_THEME } from "../../../../lib/renderers/birthday-themes.ts";
import { hiddenFieldSet } from "../../../../lib/renderers/invitation-fields.ts";
import { InvitationFeaturesBlock } from "../../invitation-features/invitation-features-block.ts";
import { Motif } from "../birthday/motif.ts";
import { photoTape } from "../birthday/paper.ts";
import {
  DISPLAY_FONT,
  displayFontStyle,
  INVITATION_ROOT,
  themeStyle,
  titleStyle,
} from "../birthday/theme.ts";
import { DecorationZone } from "../illustrations/decoration.ts";

/*
 * The `birthday-map-01` invitation — «Mapa de aventura» (T6b; S2, S7, S8), following
 * `design/birthday-adventure-v2/01-mapa-aventura.html`: a hero where the age is a compass rose and the name
 * is the destination, «La ruta de la fiesta» as numbered stops, and the message as the treasure at the end of
 * the trail. A server component with no client script: `.ts` + `createElement` because `node --test` strips
 * types but does not compile JSX. Every color comes from the theme through CSS variables on the root.
 *
 * The polish (design/birthday-polish/01-cumple-pulido.html): the kicker is a pennant, the compass carries
 * cardinal ticks and a needle, the photo is taped on, and the route is one map sheet — a dashed trail winds
 * between numbered pins and the last pin marks the spot — instead of three white cards.
 *
 * Decoration (I3a; S4): the theme opens the page as a paper-cut diorama above the hero, cuts a torn strip
 * between the route and what follows, and closes it with a footer strip; a theme without an illustration keeps
 * the motif strip this layout drew before, in the same place.
 */

export interface BirthdayMapRendererProps {
  /** The `TemplateVersion.configuration` snapshot; parsed here, so an invalid one throws. */
  readonly configuration: unknown;
  /** The invitation data that fits the version's schema; parsed here, so an invalid one throws. */
  readonly content: unknown;
  /** The features the API gated for this invitation; absent when it has none, which renders nothing. */
  readonly features?: InvitationFeatures;
  /** The `.ics` download the public page owns; absent leaves the Google Calendar link alone. */
  readonly calendarHref?: string;
  /** The content fields of the sections this customer switched off (S8.3); absent hides nothing. */
  readonly hiddenFields?: readonly string[];
  /** The locale the guest page renders (F14; L19.2); absent reads as Spanish. */
  readonly locale?: Locale;
}

const h = createElement;

const STOP_LABEL =
  "text-[0.7rem] font-medium uppercase tracking-[0.16em] text-(color:--inv-accent)";
const STOP_VALUE = "mt-0.5 text-xl font-medium leading-tight text-(color:--inv-ink)";

/** The pennant the kicker hangs on: swallow-tailed at both ends. */
const PENNANT_CLIP = "polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)";

/** The map sheet of the route: the soft color washed toward the paper, with a printed inner border. */
const MAP_SHEET_STYLE = {
  backgroundColor: "color-mix(in srgb, var(--inv-soft) 70%, var(--inv-surface))",
  boxShadow: "inset 0 0 0 1.5px color-mix(in srgb, var(--inv-accent) 25%, transparent)",
};

/** The scroll rods of the message: a rolled paper edge, lit from above. */
const SCROLL_ROD_STYLE = {
  backgroundImage:
    "linear-gradient(to bottom, color-mix(in srgb, var(--inv-decoration-two) 80%, var(--inv-surface)), color-mix(in srgb, var(--inv-accent) 55%, var(--inv-decoration-two)))",
};

/** The compass ticks on the four diagonals, between the cardinal letters. */
const COMPASS_DIAGONALS = "M134 34l-5 5M34 134l5-5M134 134l-5-5M34 34l5 5";
const SECTION_TITLE = "mb-4 text-center text-2xl font-medium text-(color:--inv-ink)";

/** The artboard's scroll rods: one rolled lip above the message and one below it. */
const SCROLL_RODS = ["-top-2", "-bottom-2"] as const;

/** The four cardinal knobs of the compass rose, lettered as the rendered locale letters them. */
const COMPASS_POINTS: ReadonlyArray<{
  readonly key: string;
  readonly letterKey: RendererTextKey;
  readonly cx: number;
  readonly cy: number;
}> = [
  { key: "north", letterKey: "birthday.compassNorth", cx: 84, cy: 17 },
  { key: "south", letterKey: "birthday.compassSouth", cx: 84, cy: 152 },
  { key: "east", letterKey: "birthday.compassEast", cx: 151, cy: 84 },
  { key: "west", letterKey: "birthday.compassWest", cx: 17, cy: 84 },
];

/** The compass rose: a decorative dial with the age at its centre, and the age label for screen readers. */
function Compass({
  age,
  locale,
}: {
  readonly age: number;
  readonly locale: Locale | undefined;
}): ReactElement {
  const texts = rendererTextsFor(locale);

  return h(
    "div",
    { className: "relative mx-auto mt-4 size-40" },
    h(
      "svg",
      {
        "aria-hidden": "true",
        focusable: "false",
        viewBox: "0 0 168 168",
        className: "absolute inset-0 size-full",
      },
      h("circle", { cx: 84, cy: 84, r: 80, fill: "var(--inv-surface)" }),
      h("circle", {
        cx: 84,
        cy: 84,
        r: 72,
        fill: "none",
        stroke: "var(--inv-accent)",
        strokeWidth: 3,
      }),
      h("circle", {
        cx: 84,
        cy: 84,
        r: 58,
        fill: "none",
        stroke: "var(--inv-decoration-two)",
        strokeWidth: 1.5,
        strokeDasharray: "2 5",
      }),
      h("path", {
        d: COMPASS_DIAGONALS,
        stroke: "var(--inv-accent)",
        strokeWidth: 2,
      }),
      // The needle points north, above the age.
      h("path", {
        "data-compass-needle": "",
        d: "M84 32l6 11H78z",
        fill: "var(--inv-decoration-one)",
      }),
      // The cardinal knobs are the surface-colored knockouts behind the letters: they punch through the dashed
      // ring, so no letter sits on a dash (the updated artboard draws them the same way).
      h(
        "g",
        { fill: "var(--inv-surface)" },
        COMPASS_POINTS.map(({ key, cx, cy }) =>
          h("circle", { key, "data-knockout": "", cx, cy, r: 11 }),
        ),
      ),
      h(
        "g",
        {
          fill: "var(--inv-accent)",
          fontSize: 13,
          fontWeight: 700,
          textAnchor: "middle",
          dominantBaseline: "central",
        },
        COMPASS_POINTS.map(({ key, letterKey, cx, cy }) =>
          h("text", { key, x: cx, y: cy }, texts[letterKey]),
        ),
      ),
    ),
    h(
      "p",
      {
        "aria-label": rendererAgeLabel(locale, age),
        className: "absolute inset-0 grid place-content-center text-center",
      },
      h(
        "b",
        {
          "aria-hidden": "true",
          className: "block text-7xl leading-none text-(color:--inv-accent)",
          style: DISPLAY_FONT,
        },
        String(age),
      ),
      h(
        "small",
        {
          "aria-hidden": "true",
          className: "block text-xs font-medium uppercase tracking-[0.14em]",
        },
        rendererAgeUnit(locale, age),
      ),
    ),
  );
}

export function BirthdayMapRenderer({
  configuration,
  content,
  features,
  calendarHref,
  hiddenFields,
  locale,
}: BirthdayMapRendererProps): ReactElement {
  const { theme: themeKey } = parseBirthdayMapConfiguration(configuration);
  const data = parseBirthdayMapContent(content, hiddenFields);
  const hidden = hiddenFieldSet(hiddenFields);
  const theme = BIRTHDAY_THEME[themeKey];
  const idPrefix = useId();
  const texts = rendererTextsFor(locale);

  // After the route and before the message: a guest reads where the party is, then acts on it (S4).
  const featuresBlock =
    features === undefined
      ? null
      : h(InvitationFeaturesBlock, {
          features,
          facts: birthdayMapEventFacts(data, hiddenFields, locale),
          ...(calendarHref === undefined ? {} : { calendarHref }),
          ...(locale === undefined ? {} : { locale }),
        });

  const stops = [
    {
      label: texts["birthday.when"],
      value: h("time", { dateTime: data.date }, rendererLongDate(locale, data.date)),
    },
    {
      label: texts["birthday.whenTime"],
      value: h("time", { dateTime: data.time }, rendererClockTime(locale, data.time)),
    },
    {
      label: texts["birthday.where"],
      value: data.location,
      extra: data.address,
    },
  ];

  return h(
    "article",
    {
      "aria-label": `${texts["birthday.ariaInvitation"]} ${data.celebrantName}`,
      "data-component-key": "birthday-map-01",
      "data-theme": themeKey,
      className: `${INVITATION_ROOT} gap-10 px-5 py-7`,
      style: {
        ...themeStyle(theme),
        backgroundImage:
          "radial-gradient(color-mix(in srgb, var(--inv-accent) 14%, transparent) 1.2px, transparent 1.3px)",
        backgroundSize: "22px 22px",
      },
    },
    // The theme background must paint the page, not only a centred column: the guest `<main>` is `isolate`,
    // so a viewport-sized layer at `-z-10` stays behind this invitation's content and above the site paper.
    h("div", {
      "aria-hidden": "true",
      "data-invitation-background": "",
      className: "pointer-events-none fixed inset-0 -z-10 bg-(--inv-background)",
    }),
    // The motif is decoration: it sits in its own strip above the hero, where no text can fall on it. The
    // theme illustration takes that place as a full-bleed diorama, bled over the article's own padding.
    h(DecorationZone, {
      theme: themeKey,
      part: "scene",
      illustrationClassName: "pointer-events-none -mx-5 -mt-7 block",
      fallback: {
        node: h(Motif, { motif: theme.motif, tone: "paper" }),
        className: "pointer-events-none flex h-24 justify-center",
      },
    }),
    h(
      "section",
      {
        "data-section": "hero",
        "aria-labelledby": `${idPrefix}-hero`,
        className: "text-center",
      },
      h(
        "div",
        { className: "relative flex flex-col items-center gap-4" },
        h(
          "p",
          {
            "data-pennant": "",
            className:
              "bg-(--inv-accent) px-7 py-1.5 text-sm font-medium text-(color:--inv-on-accent)",
            style: { clipPath: PENNANT_CLIP },
          },
          texts["birthday.kicker"],
        ),
        h(
          "h1",
          {
            id: `${idPrefix}-hero`,
            className: "break-words text-(color:--inv-ink)",
            style: titleStyle(theme),
          },
          data.celebrantName,
        ),
        data.age === undefined ? null : h(Compass, { age: data.age, locale }),
        data.mainPhoto === undefined
          ? null
          : h(
              "figure",
              {
                className:
                  "relative mt-8 w-[min(100%,17rem)] rotate-[-2deg] bg-(--inv-surface) px-2.5 pt-2.5 pb-3.5 shadow-lg",
              },
              ...photoTape(),
              h("img", {
                src: data.mainPhoto,
                alt: `${texts["invitation.photoAlt"]} ${data.celebrantName}`,
                decoding: "async",
                className: "block aspect-square w-full object-cover",
              }),
              h(
                "figcaption",
                {
                  className:
                    "absolute -right-3 -bottom-3.5 grid size-20 rotate-[10deg] place-content-center rounded-full border-[3px] border-dashed border-(--inv-surface) bg-(--inv-accent) text-center text-[0.7rem] font-medium leading-tight text-(color:--inv-on-accent)",
                },
                texts["birthday.sticker"],
              ),
            ),
      ),
    ),
    h(
      "section",
      { "data-section": "route", "aria-labelledby": `${idPrefix}-route` },
      h(
        "h2",
        { id: `${idPrefix}-route`, className: SECTION_TITLE, style: DISPLAY_FONT },
        texts["birthday.route"],
      ),
      h(
        "div",
        {
          "data-map-sheet": "",
          className: "relative rounded-3xl px-4 py-6",
          style: MAP_SHEET_STYLE,
        },
        h("span", {
          "aria-hidden": "true",
          className:
            "pointer-events-none absolute inset-2 rounded-2xl border-[1.5px] border-dashed border-(color:--inv-accent)/35",
        }),
        // The trail winds from the first pin to the last, behind them.
        h(
          "svg",
          {
            "aria-hidden": "true",
            focusable: "false",
            "data-map-trail": "",
            viewBox: "0 0 60 300",
            preserveAspectRatio: "none",
            className:
              "pointer-events-none absolute top-10 bottom-10 left-6 h-[calc(100%-5rem)] w-14",
          },
          h("path", {
            d: "M20 0C50 50-6 100 20 150S50 250 20 300",
            fill: "none",
            stroke: "var(--inv-accent)",
            strokeWidth: 2.5,
            strokeDasharray: "6 7",
            opacity: 0.55,
            vectorEffect: "non-scaling-stroke",
          }),
        ),
        h(
          "ol",
          { className: "relative flex flex-col gap-6" },
          stops.map((stop, index) =>
            h(
              "li",
              { key: stop.label, className: "grid grid-cols-[2.75rem_1fr] items-start gap-3" },
              h(
                "span",
                {
                  "aria-hidden": "true",
                  "data-map-pin": "",
                  className:
                    "ml-1 grid size-9 rotate-[-45deg] place-content-center rounded-[50%_50%_50%_0] bg-(--inv-accent)",
                  style: {
                    boxShadow: "0 3px 0 color-mix(in srgb, var(--inv-accent) 55%, var(--inv-ink))",
                  },
                },
                h(
                  "span",
                  {
                    className: "rotate-45 text-base leading-none text-(color:--inv-on-accent)",
                    style: displayFontStyle(theme),
                  },
                  // The last stop is the destination: the map marks it with an X.
                  index === stops.length - 1 ? "✕" : String(index + 1),
                ),
              ),
              h(
                "div",
                { className: "min-w-0" },
                h("p", { className: STOP_LABEL }, stop.label),
                h("p", { className: STOP_VALUE }, stop.value),
                stop.extra ? h("p", { className: "mt-1 text-sm leading-snug" }, stop.extra) : null,
              ),
            ),
          ),
        ),
      ),
    ),
    featuresBlock,
    h(DecorationZone, {
      theme: themeKey,
      part: "divider",
      illustrationClassName: "pointer-events-none -mx-5 block",
    }),
    hidden.has("message")
      ? null
      : h(
          "section",
          { "data-section": "message", "aria-labelledby": `${idPrefix}-message` },
          h(
            "p",
            {
              "aria-hidden": "true",
              className: "text-center text-3xl leading-none text-(color:--inv-accent)",
              style: DISPLAY_FONT,
            },
            "✕",
          ),
          h(
            "h2",
            { id: `${idPrefix}-message`, className: `mt-1 ${SECTION_TITLE}`, style: DISPLAY_FONT },
            texts["invitation.message"],
          ),
          h(
            "div",
            { className: "relative mx-2 bg-(--inv-soft) px-5 py-6" },
            SCROLL_RODS.map((position) =>
              h("span", {
                key: position,
                "aria-hidden": "true",
                "data-scroll-rod": "",
                className: `absolute -inset-x-2.5 ${position} h-4 rounded-full`,
                style: SCROLL_ROD_STYLE,
              }),
            ),
            h(
              "p",
              { className: "text-center text-lg leading-relaxed text-(color:--inv-ink)" },
              data.message,
            ),
          ),
        ),
    h(DecorationZone, {
      theme: themeKey,
      part: "footer",
      illustrationClassName: "pointer-events-none -mx-5 block",
    }),
  );
}
