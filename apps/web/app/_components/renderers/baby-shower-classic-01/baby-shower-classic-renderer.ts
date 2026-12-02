import { createElement, type ReactElement, useId } from "react";
import { babyShowerEventFacts } from "../../../../lib/invitation-features/event-facts.ts";
import {
  type InvitationFeatures,
  showsGiftRegistry,
} from "../../../../lib/invitation-features/invitation-features.ts";
import type { Locale } from "../../../../lib/i18n/locale.ts";
import { rendererTextsFor } from "../../../../lib/i18n/renderer-texts.ts";
import {
  parseBabyShowerClassicConfiguration,
  parseBabyShowerClassicContent,
} from "../../../../lib/renderers/baby-shower-classic-01.ts";
import { BABY_SHOWER_THEME } from "../../../../lib/renderers/baby-shower-themes.ts";
import { hiddenFieldSet } from "../../../../lib/renderers/invitation-fields.ts";
import { InvitationFeaturesBlock } from "../../invitation-features/invitation-features-block.ts";
import { DecorationZone } from "../illustrations/decoration.ts";
import { calendarLeaf, clockTile } from "../themed/calendar-leaf.ts";
import { CelebrationMotif } from "../themed/celebration-motif.ts";
import {
  BACKGROUND_LAYER,
  displayFontStyle,
  INVITATION_ROOT,
  themeStyle,
  titleStyle,
} from "../themed/theme.ts";

/*
 * The `baby-shower-classic-01` invitation — «Clásica» (T7c; S13), following the full-page form of
 * `design/celebration-themes/01-baby-shower.html`: an accent band with the name and the date, the
 * information rows, and the place cards, with the gift registry, the gender reveal, and the photo only when
 * the invitation has them. A server component with no client script: `.ts` + `createElement` because
 * `node --test` strips types but does not compile JSX. Every color comes from the theme through CSS
 * variables on the root, and every title uses the theme's display font at the single weight it is loaded
 * with, never a synthetic bold.
 *
 * The polish (design/baby-shower-polish/01-clasica-pulida.html) dresses it as nursery textile: stitched
 * borders throughout, the name announced on a blanket with a scalloped hem, the date once as a calendar leaf
 * beside a clock, the place under a pin, the hosts, the reveal, and the registry on hang tags, and the photo
 * pegged to a clothesline.
 *
 * Decoration (I3a; S4): the theme opens the page as a paper-cut diorama above the band, cuts a torn strip
 * before the message, and closes it with a footer strip; a theme without an illustration keeps the motif
 * strip this layout drew before, in the same place.
 */

export interface BabyShowerClassicRendererProps {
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
  "text-center text-xs font-medium uppercase tracking-[0.18em] text-(color:--inv-accent)";
const SMALL_LABEL =
  "block text-[0.65rem] font-medium uppercase tracking-[0.18em] text-(color:--inv-accent)";

/** The running stitch of the nursery textile: a dashed seam inset from a panel's edge. */
const STITCH =
  "pointer-events-none absolute inset-[7px] rounded-[1rem] border-[1.5px] border-dashed border-(color:--inv-accent)/40";

/** The scalloped hem of the announcement blanket: half-circles of the paper under the card. */
const HEM_STYLE = {
  background:
    "radial-gradient(circle at 12px 0, var(--inv-surface) 12px, transparent 12.5px) 0 0 / 24px 16px repeat-x",
};

/** A stitched seam inside a panel, drawn as decoration. */
function stitch(className = STITCH): ReactElement {
  return h("span", { "aria-hidden": "true", "data-stitch": "", className });
}

/** A hang tag: a small label over its value, with the tag's punched hole on the left edge. */
function hangTag(
  key: string,
  label: string,
  value: string,
  wide = false,
  accentValue = false,
): ReactElement {
  return h(
    "div",
    {
      key,
      "data-hang-tag": "",
      className: `relative rounded-[0.375rem_0.875rem_0.875rem_0.375rem] py-3 pr-3 pl-7 ${wide ? "col-span-2" : ""}`,
      style: { backgroundColor: "color-mix(in srgb, var(--inv-soft) 60%, var(--inv-surface))" },
    },
    h("span", {
      "aria-hidden": "true",
      className:
        "absolute top-1/2 left-2.5 size-2 -translate-y-1/2 rounded-full bg-(--inv-surface)",
      style: { boxShadow: "0 0 0 1.5px color-mix(in srgb, var(--inv-accent) 40%, transparent)" },
    }),
    h("span", { className: SMALL_LABEL }, label),
    h(
      "span",
      {
        className: `mt-1 block text-[0.95rem] font-medium leading-snug break-words ${
          accentValue ? "text-(color:--inv-accent)" : "text-(color:--inv-ink)"
        }`,
      },
      value,
    ),
  );
}

export function BabyShowerClassicRenderer({
  configuration,
  content,
  features,
  calendarHref,
  hiddenFields,
  locale,
}: BabyShowerClassicRendererProps): ReactElement {
  const { theme: themeKey } = parseBabyShowerClassicConfiguration(configuration);
  const data = parseBabyShowerClassicContent(content, hiddenFields);
  const hidden = hiddenFieldSet(hiddenFields);
  const theme = BABY_SHOWER_THEME[themeKey];
  // The gift registry is rendered only when the API gated it on and the content carries a value (F7; S7);
  // with no features at all this is a preview, and the content alone decides, as it did before this batch.
  const giftRegistry = showsGiftRegistry(features, data.giftRegistry)
    ? data.giftRegistry
    : undefined;
  const idPrefix = useId();
  const texts = rendererTextsFor(locale);
  const headline = data.babyName ?? data.hosts;
  const photoAlt = `${texts["invitation.photoAlt"]} ${headline}`;

  // After the details and before the photo: the information rows, then what a guest can act on (S4).
  const featuresBlock =
    features === undefined
      ? null
      : h(InvitationFeaturesBlock, {
          features,
          facts: babyShowerEventFacts(data, hiddenFields, locale),
          ...(calendarHref === undefined ? {} : { calendarHref }),
          ...(locale === undefined ? {} : { locale }),
        });

  return h(
    "article",
    {
      "aria-label": `${
        data.babyName === undefined
          ? texts["babyShower.ariaInvitation"]
          : `${texts["babyShower.ariaInvitation"]} ${texts["babyShower.ariaOf"]} ${data.babyName}`
      }`,
      "data-component-key": "baby-shower-classic-01",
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
          "data-announcement": "",
          className: "relative rounded-t-[1.375rem] bg-(--inv-surface) px-5 pt-7 pb-7",
        },
        stitch(
          "pointer-events-none absolute inset-x-2 top-2 bottom-0.5 rounded-t-[1rem] border-[1.5px] border-b-0 border-dashed border-(color:--inv-accent)/40",
        ),
        h(
          "p",
          {
            className:
              "text-[0.7rem] font-medium uppercase tracking-[0.2em] text-(color:--inv-accent)",
          },
          data.babyName === undefined ? texts["babyShower.kicker"] : texts["babyShower.kickerOf"],
        ),
        h(
          "h1",
          {
            id: `${idPrefix}-hero`,
            className: "mt-1.5 break-words text-(color:--inv-accent)",
            style: titleStyle(theme),
          },
          headline,
        ),
        h(
          "span",
          {
            "aria-hidden": "true",
            className:
              "mt-3 flex items-center justify-center gap-2.5 text-(color:--inv-decoration-one)",
          },
          h("span", {
            className: "w-11 border-t-[1.5px] border-dashed border-(color:--inv-accent)/40",
          }),
          h(
            "svg",
            { focusable: "false", viewBox: "0 0 16 14", className: "h-3.5 w-4" },
            h("path", {
              d: "M8 13S1 8.6 1 4.4A3.4 3.4 0 0 1 8 3a3.4 3.4 0 0 1 7 1.4C15 8.6 8 13 8 13z",
              fill: "currentColor",
            }),
          ),
          h("span", {
            className: "w-11 border-t-[1.5px] border-dashed border-(color:--inv-accent)/40",
          }),
        ),
      ),
      h("div", { "aria-hidden": "true", "data-hem": "", className: "h-4", style: HEM_STYLE }),
    ),
    h(
      "section",
      { "data-section": "details", "aria-labelledby": `${idPrefix}-details` },
      h("h2", { id: `${idPrefix}-details`, className: SECTION_TITLE }, texts["babyShower.details"]),
      h(
        "div",
        { className: "relative mt-3 rounded-[1.25rem] bg-(--inv-surface) px-[1.125rem] py-5" },
        stitch(),
        h(
          "div",
          { className: "relative grid grid-cols-[6.5rem_1fr] gap-3" },
          calendarLeaf(locale, data.date, texts["label.date"], theme),
          clockTile(locale, data.time, texts["label.time"]),
        ),
        h(
          "div",
          { "data-place": "", className: "relative mt-5 grid grid-cols-[1.75rem_1fr] gap-2.5" },
          h(
            "svg",
            {
              "aria-hidden": "true",
              focusable: "false",
              viewBox: "0 0 26 32",
              className: "mt-0.5 h-8 w-6.5",
            },
            h("path", {
              d: "M13 31S2 19 2 12a11 11 0 0 1 22 0c0 7-11 19-11 19z",
              fill: "var(--inv-accent)",
            }),
            h("circle", { cx: 13, cy: 12, r: 4.5, fill: "var(--inv-surface)" }),
          ),
          h(
            "div",
            { className: "min-w-0" },
            h("span", { className: SMALL_LABEL }, texts["label.place"]),
            h(
              "p",
              { className: "mt-0.5 text-lg font-medium leading-tight break-words" },
              data.location,
            ),
            h(
              "p",
              { className: "mt-1 text-[0.95rem] leading-snug break-words" },
              h("span", { className: "sr-only" }, `${texts["label.address"]}: `),
              data.address,
            ),
          ),
        ),
        h(
          "div",
          { className: "relative mt-5 grid grid-cols-2 gap-2.5" },
          hangTag("hosts", texts["label.hosts"], data.hosts, data.genderReveal !== true),
          data.genderReveal === true
            ? hangTag(
                "gender-reveal",
                texts["label.genderReveal"],
                texts["babyShower.genderRevealValue"],
              )
            : null,
          giftRegistry === undefined
            ? null
            : hangTag("gift-registry", texts["label.giftRegistry"], giftRegistry, true, true),
        ),
      ),
    ),
    featuresBlock,
    data.mainPhoto === undefined
      ? null
      : h(
          "section",
          { "data-section": "photo", "aria-labelledby": `${idPrefix}-photo` },
          h("h2", { id: `${idPrefix}-photo`, className: SECTION_TITLE }, texts["babyShower.photo"]),
          h(
            "div",
            { "data-clothesline": "", className: "relative mt-2 pt-6" },
            h(
              "svg",
              {
                "aria-hidden": "true",
                focusable: "false",
                viewBox: "0 0 390 60",
                preserveAspectRatio: "none",
                className:
                  "pointer-events-none absolute inset-x-[-1.25rem] top-0 h-14 w-[calc(100%+2.5rem)]",
              },
              h("path", {
                d: "M0 8Q195 52 390 8",
                fill: "none",
                stroke: "var(--inv-accent)",
                strokeWidth: 1.5,
                opacity: 0.55,
                vectorEffect: "non-scaling-stroke",
              }),
            ),
            h(
              "figure",
              {
                className:
                  "relative mx-auto w-[min(100%,17rem)] rotate-[-1.5deg] bg-(--inv-surface) px-2.5 pt-2.5 pb-3 shadow-lg",
              },
              ["left-11", "right-11"].map((position) =>
                h("span", {
                  key: position,
                  "aria-hidden": "true",
                  "data-peg": "",
                  className: `absolute -top-3.5 ${position} h-8 w-3 rounded-[3px] bg-(--inv-decoration-one)`,
                  style: {
                    boxShadow:
                      "inset -3px 0 0 color-mix(in srgb, var(--inv-decoration-one) 70%, var(--inv-ink))",
                  },
                }),
              ),
              h("img", {
                src: data.mainPhoto,
                alt: photoAlt,
                decoding: "async",
                className: "block aspect-[4/3] w-full object-cover",
              }),
              h(
                "figcaption",
                {
                  className: "mt-2 text-center text-base text-(color:--inv-accent)",
                  style: displayFontStyle(theme),
                },
                texts["babyShower.expect"],
              ),
            ),
          ),
        ),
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
            "h2",
            { id: `${idPrefix}-message`, className: SECTION_TITLE },
            texts["invitation.message"],
          ),
          h(
            "div",
            { className: "relative mt-3 rounded-[1.375rem] bg-(--inv-soft) px-6 py-6" },
            stitch(
              "pointer-events-none absolute inset-[7px] rounded-[1rem] border-[1.5px] border-dashed border-(color:--inv-accent)/35",
            ),
            h(
              "p",
              {
                className: "relative text-center text-lg leading-relaxed text-(color:--inv-ink)",
              },
              data.message,
            ),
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
              className:
                "relative mt-3 rounded-[1.375rem] bg-(--inv-accent) px-6 py-6 text-(color:--inv-on-accent)",
            },
            stitch(
              "pointer-events-none absolute inset-[7px] rounded-[1rem] border-[1.5px] border-dashed border-(color:--inv-on-accent)/55",
            ),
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
