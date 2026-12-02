import { createElement, type ReactElement, useId } from "react";
import { baptismEventFacts } from "../../../../lib/invitation-features/event-facts.ts";
import {
  type InvitationFeatures,
  showsGiftRegistry,
} from "../../../../lib/invitation-features/invitation-features.ts";
import type { Locale } from "../../../../lib/i18n/locale.ts";
import {
  rendererClockTime,
  rendererLongDate,
  rendererTextsFor,
} from "../../../../lib/i18n/renderer-texts.ts";
import {
  parseBaptismClassicConfiguration,
  parseBaptismClassicContent,
} from "../../../../lib/renderers/baptism-classic-01.ts";
import { BAPTISM_THEME } from "../../../../lib/renderers/baptism-themes.ts";
import { hiddenFieldSet } from "../../../../lib/renderers/invitation-fields.ts";
import type { InvitationTheme } from "../../../../lib/renderers/theme-tokens.ts";
import { InvitationFeaturesBlock } from "../../invitation-features/invitation-features-block.ts";
import { TEXT_ITALIC_STYLE, TEXT_STRONG_STYLE } from "../elegant-arch/elegant-text.ts";
import { DecorationZone } from "../illustrations/decoration.ts";
import { CelebrationMotif } from "../themed/celebration-motif.ts";
import {
  BACKGROUND_LAYER,
  displayFontStyle,
  INVITATION_ROOT,
  themeStyle,
  titleStyle,
} from "../themed/theme.ts";

/*
 * The `baptism-classic-01` invitation — «Clásica» (T7c; S13), following the full-page form of
 * `design/celebration-themes/02-bautizo-tematico.html`: an accent band with the child's name and the date,
 * the parents and godparents, a place card for the ceremony and another for the reception (each with its
 * own address and time), the message, and the RSVP. The photo and the gift registry appear only when the
 * invitation has them. A server component with no client script: `.ts` + `createElement` because
 * `node --test` strips types but does not compile JSX. Every color comes from the theme through CSS
 * variables on the root, and the display font is used at the single weight it is loaded with.
 *
 * The polish (design/baptism-classic-polish/01-clasica-pulida.html) makes it a christening keepsake: the
 * name on a certificate with a double rule and sprigs in its corners, the parents and godparents written over
 * a signature line, the ceremony and the reception on one sheet as a timeline, and the photo in an arched
 * window.
 *
 * Decoration (I3a, I3e; S4): the theme opens the page as a paper-cut diorama above the band, cuts a torn strip
 * between the two place cards and the features block, and closes it with a footer strip; a theme without an
 * illustration keeps the motif strip this layout drew before, in the same place.
 */

export interface BaptismClassicRendererProps {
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

const SECTION_TITLE =
  "text-center text-xs font-medium uppercase tracking-[0.2em] text-(color:--inv-accent)";
const SMALL_LABEL =
  "text-[0.65rem] font-medium uppercase tracking-[0.2em] text-(color:--inv-accent)";

/** The certificate's two rules: the outer one in the accent, the inner one in the second decoration color. */
const CERTIFICATE_RULES = [
  { key: "outer", className: "inset-2 border-(color:--inv-accent)/35" },
  { key: "inner", className: "inset-3.5 border-(--inv-decoration-two)" },
] as const;

/** The certificate's corners, each a mirror of the same sprig. */
const CORNERS = [
  { key: "top-left", className: "top-1 left-1" },
  { key: "top-right", className: "top-1 right-1 -scale-x-100" },
  { key: "bottom-left", className: "bottom-1 left-1 -scale-y-100" },
  { key: "bottom-right", className: "right-1 bottom-1 -scale-100" },
] as const;

/** A small olive sprig, drawn in the first decoration color. */
function corner(key: string, className: string): ReactElement {
  return h(
    "svg",
    {
      key,
      "aria-hidden": "true",
      focusable: "false",
      "data-certificate-corner": "",
      viewBox: "0 0 30 30",
      className: `pointer-events-none absolute size-7.5 text-(color:--inv-decoration-one) ${className}`,
    },
    h("path", {
      d: "M4 26C4 14 10 6 26 4",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.5,
    }),
    h("ellipse", {
      cx: 10,
      cy: 12,
      rx: 5,
      ry: 2.4,
      transform: "rotate(-50 10 12)",
      fill: "currentColor",
    }),
    h("ellipse", {
      cx: 17,
      cy: 7,
      rx: 5,
      ry: 2.4,
      transform: "rotate(-25 17 7)",
      fill: "currentColor",
    }),
  );
}

/** One person line of the family: the role over a name written on a signature line. */
function familyLine(
  theme: InvitationTheme,
  key: string,
  label: string,
  value: string,
): ReactElement {
  return h(
    "div",
    { key, "data-family-line": "" },
    h("p", { className: SMALL_LABEL }, label),
    h(
      "p",
      {
        className:
          "mx-auto mt-1 w-[86%] border-b border-(color:--inv-accent)/35 pb-2 text-2xl leading-tight break-words text-(color:--inv-ink)",
        style: displayFontStyle(theme),
      },
      value,
    ),
  );
}

/** One stop of the day: the hour on the left, the place right of a beaded line. */
function placeStop(
  theme: InvitationTheme,
  key: string,
  idPrefix: string,
  label: string,
  place: string,
  address: string,
  time: string,
  locale: Locale | undefined,
): ReactElement {
  return h(
    "section",
    {
      key,
      "data-section": key,
      "aria-labelledby": `${idPrefix}-${key}`,
      className: "grid grid-cols-[5rem_1fr]",
    },
    h(
      "p",
      {
        className:
          "pt-3 pr-3 text-right text-[1.3rem] leading-tight whitespace-nowrap text-(color:--inv-accent)",
        style: TEXT_STRONG_STYLE,
      },
      h("time", { dateTime: time }, rendererClockTime(locale, time)),
    ),
    h(
      "div",
      { className: "relative min-w-0 border-l border-(color:--inv-accent)/35 pl-4" },
      h("span", {
        "aria-hidden": "true",
        "data-bead": "",
        className: "absolute top-1 -left-[5px] size-[9px] rounded-full bg-(--inv-surface)",
        style: { boxShadow: "0 0 0 1.5px var(--inv-accent)" },
      }),
      h("h2", { id: `${idPrefix}-${key}`, className: SMALL_LABEL }, label),
      h(
        "p",
        {
          className: "mt-1 text-[1.4rem] leading-tight break-words text-(color:--inv-ink)",
          style: TEXT_STRONG_STYLE,
        },
        place,
      ),
      h("p", { className: "mt-1 text-sm leading-snug text-(color:--inv-ink)" }, address),
    ),
  );
}

export function BaptismClassicRenderer({
  configuration,
  content,
  features,
  calendarHref,
  hiddenFields,
  locale,
}: BaptismClassicRendererProps): ReactElement {
  const { theme: themeKey } = parseBaptismClassicConfiguration(configuration);
  const data = parseBaptismClassicContent(content, hiddenFields);
  const hidden = hiddenFieldSet(hiddenFields);
  const theme = BAPTISM_THEME[themeKey];
  // The gift registry is rendered only when the API gated it on and the content carries a value (F7; S7);
  // with no features at all this is a preview, and the content alone decides, as it did before this batch.
  const giftRegistry = showsGiftRegistry(features, data.giftRegistry)
    ? data.giftRegistry
    : undefined;
  const idPrefix = useId();
  const texts = rendererTextsFor(locale);

  // After both place cards and before the photo: the ceremony, the reception, and how to reach them (S4).
  const featuresBlock =
    features === undefined
      ? null
      : h(InvitationFeaturesBlock, {
          features,
          facts: baptismEventFacts(data, hiddenFields, locale),
          ...(calendarHref === undefined ? {} : { calendarHref }),
          ...(locale === undefined ? {} : { locale }),
        });
  // The family card is one row per section, and it disappears when every row it holds is switched off (S8.3).
  const familyRows = [
    ...(hidden.has("parents")
      ? []
      : [familyLine(theme, "parents", texts["label.parents"], data.parents)]),
    ...(hidden.has("godparents")
      ? []
      : [familyLine(theme, "godparents", texts["label.godparents"], data.godparents)]),
    ...(giftRegistry === undefined
      ? []
      : [
          h(
            "p",
            { key: "gift-registry", "data-gift-registry": "" },
            h(
              "span",
              {
                className:
                  "inline-block rounded-2xl bg-(--inv-soft) px-5 py-2 text-sm font-medium break-words text-(color:--inv-accent)",
              },
              h("span", { className: `${SMALL_LABEL} block` }, texts["label.giftRegistry"]),
              giftRegistry,
            ),
          ),
        ]),
  ];
  const stops = [
    ...(hidden.has("ceremonyPlace")
      ? []
      : [
          placeStop(
            theme,
            "ceremony",
            idPrefix,
            texts["label.ceremony"],
            data.ceremonyPlace,
            data.ceremonyAddress,
            data.ceremonyTime,
            locale,
          ),
        ]),
    ...(hidden.has("receptionPlace")
      ? []
      : [
          placeStop(
            theme,
            "reception",
            idPrefix,
            texts["label.reception"],
            data.receptionPlace,
            data.receptionAddress,
            data.receptionTime,
            locale,
          ),
        ]),
  ];

  return h(
    "article",
    {
      "aria-label": `${texts["baptism.ariaInvitation"]} ${data.celebrantName}`,
      "data-component-key": "baptism-classic-01",
      "data-theme": themeKey,
      className: `${INVITATION_ROOT} gap-6 px-5 py-6`,
      style: themeStyle(theme),
    },
    // The theme background must paint the page, not only a centred column: the guest `<main>` is `isolate`,
    // so a viewport-sized layer at `-z-10` stays behind this invitation's content and above the site paper.
    h("div", {
      "aria-hidden": "true",
      "data-invitation-background": "",
      className: BACKGROUND_LAYER,
    }),
    // The motif is decoration: it sits in its own strip above the band, where no text can fall on it. The
    // theme illustration takes that place as a full-width diorama.
    h(DecorationZone, {
      theme: themeKey,
      part: "scene",
      illustrationClassName: "pointer-events-none block",
      fallback: {
        node: h(CelebrationMotif, { motif: theme.motif, tone: "paper" }),
        className: "pointer-events-none flex h-20 justify-center",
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
        {
          "data-certificate": "",
          className: "relative bg-(--inv-surface) px-7 pt-9 pb-8",
        },
        CERTIFICATE_RULES.map(({ key, className }) =>
          h("span", {
            key,
            "aria-hidden": "true",
            className: `pointer-events-none absolute border ${className}`,
          }),
        ),
        CORNERS.map(({ key, className }) => corner(key, className)),
        h("p", { className: SMALL_LABEL }, texts["baptism.kicker"]),
        h(
          "h1",
          {
            id: `${idPrefix}-hero`,
            className: "mt-2 break-words text-(color:--inv-accent)",
            style: titleStyle(theme),
          },
          data.celebrantName,
        ),
        h(
          "span",
          {
            "aria-hidden": "true",
            className:
              "my-3.5 flex items-center justify-center gap-2.5 text-(color:--inv-decoration-one)",
          },
          h("span", { className: "w-11 border-t border-(color:--inv-accent)/35" }),
          h(
            "svg",
            { focusable: "false", viewBox: "0 0 22 12", className: "h-3 w-5.5" },
            h("path", { d: "M1 6h20", stroke: "currentColor", strokeWidth: 1.3 }),
            h("ellipse", {
              cx: 7,
              cy: 3.6,
              rx: 3.6,
              ry: 1.7,
              transform: "rotate(-25 7 3.6)",
              fill: "currentColor",
            }),
            h("ellipse", {
              cx: 13,
              cy: 8.4,
              rx: 3.6,
              ry: 1.7,
              transform: "rotate(-25 13 8.4)",
              fill: "currentColor",
            }),
          ),
          h("span", { className: "w-11 border-t border-(color:--inv-accent)/35" }),
        ),
        h(
          "p",
          {
            className: "text-xl text-(color:--inv-ink)",
            style: TEXT_ITALIC_STYLE,
          },
          h("time", { dateTime: data.date }, rendererLongDate(locale, data.date)),
        ),
      ),
    ),
    familyRows.length === 0
      ? null
      : h(
          "section",
          { "data-section": "details", "aria-labelledby": `${idPrefix}-details` },
          h(
            "h2",
            { id: `${idPrefix}-details`, className: SECTION_TITLE },
            texts["invitation.family"],
          ),
          h("div", { className: "mt-4 grid gap-5 text-center" }, familyRows),
        ),
    stops.length === 0
      ? null
      : h(
          "div",
          {
            "data-day-sheet": "",
            className: "relative flex flex-col gap-6 bg-(--inv-surface) px-[1.125rem] py-6",
          },
          h("span", {
            "aria-hidden": "true",
            className:
              "pointer-events-none absolute inset-[7px] border border-(--inv-decoration-two)",
          }),
          stops,
        ),
    // The torn strip separates the two place cards from what follows, as in the other themed layouts.
    h(DecorationZone, {
      theme: themeKey,
      part: "divider",
      illustrationClassName: "pointer-events-none -mx-5 block",
    }),
    featuresBlock,
    data.mainPhoto === undefined
      ? null
      : h(
          "section",
          { "data-section": "photo", "aria-labelledby": `${idPrefix}-photo` },
          h("h2", { id: `${idPrefix}-photo`, className: SECTION_TITLE }, texts["babyShower.photo"]),
          h(
            "figure",
            { className: "mt-4" },
            h(
              "div",
              {
                "data-photo-window": "",
                className:
                  "mx-auto w-[min(100%,14.5rem)] rounded-t-full rounded-b-[0.625rem] bg-(--inv-surface) p-2",
                style: {
                  boxShadow:
                    "0 0 0 1px color-mix(in srgb, var(--inv-accent) 35%, transparent), 0 0 0 6px var(--inv-surface), 0 0 0 7px var(--inv-decoration-two)",
                },
              },
              h("img", {
                src: data.mainPhoto,
                alt: `${texts["invitation.photoAlt"]} ${data.celebrantName}`,
                decoding: "async",
                className: "block aspect-[4/5] w-full rounded-t-full rounded-b-md object-cover",
              }),
            ),
            h(
              "figcaption",
              {
                className: "mt-4 text-center text-lg text-(color:--inv-accent)",
                style: TEXT_ITALIC_STYLE,
              },
              texts["baptism.photoCaption"],
            ),
          ),
        ),
    hidden.has("message")
      ? null
      : h(
          "section",
          { "data-section": "message", "aria-labelledby": `${idPrefix}-message` },
          h(
            "h2",
            { id: `${idPrefix}-message`, className: SECTION_TITLE },
            texts["invitation.message"],
          ),
          h(
            "p",
            {
              className: "mt-3 px-2 text-center text-[1.4rem] leading-snug text-(color:--inv-ink)",
              style: TEXT_ITALIC_STYLE,
            },
            data.message,
          ),
        ),
    hidden.has("rsvpContact")
      ? null
      : h(
          "section",
          { "data-section": "rsvp", "aria-labelledby": `${idPrefix}-rsvp` },
          h("h2", { id: `${idPrefix}-rsvp`, className: SECTION_TITLE }, texts["invitation.rsvp"]),
          h(
            "div",
            {
              "data-rsvp-panel": "",
              className: "relative mt-3 bg-(--inv-accent) px-6 py-6 text-(color:--inv-on-accent)",
            },
            h("span", {
              "aria-hidden": "true",
              className:
                "pointer-events-none absolute inset-[7px] border border-(color:--inv-on-accent)/50",
            }),
            h(
              "p",
              { className: "relative text-center text-lg font-medium leading-snug break-words" },
              data.rsvpContact,
            ),
          ),
        ),
    h(DecorationZone, {
      theme: themeKey,
      part: "footer",
      illustrationClassName: "pointer-events-none -mx-5 -mb-6 block",
    }),
  );
}
