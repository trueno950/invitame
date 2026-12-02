import { createElement, type ReactElement, useId } from "react";
import { birthdayStoryEventFacts } from "../../../../lib/invitation-features/event-facts.ts";
import type { InvitationFeatures } from "../../../../lib/invitation-features/invitation-features.ts";
import type { Locale } from "../../../../lib/i18n/locale.ts";
import {
  rendererAgeUnit,
  rendererClockTime,
  rendererDateParts,
  rendererLongDate,
  rendererTextsFor,
} from "../../../../lib/i18n/renderer-texts.ts";
import {
  parseBirthdayStoryConfiguration,
  parseBirthdayStoryContent,
} from "../../../../lib/renderers/birthday-story-01.ts";
import { BIRTHDAY_THEME } from "../../../../lib/renderers/birthday-themes.ts";
import { hiddenFieldSet } from "../../../../lib/renderers/invitation-fields.ts";
import { InvitationFeaturesBlock } from "../../invitation-features/invitation-features-block.ts";
import { Motif } from "../birthday/motif.ts";
import {
  DISPLAY_FONT,
  displayFontStyle,
  INVITATION_ROOT,
  themeStyle,
  titleStyle,
} from "../birthday/theme.ts";
import { DecorationZone } from "../illustrations/decoration.ts";

/*
 * The `birthday-story-01` invitation — «Cuento ilustrado» (T6b; S2, S7, S8), following
 * `design/birthday-adventure-v2/03-cuento-ilustrado.html`: one book page with the photo in an arch, the
 * celebrant introduced as the hero of a story, and the details and the message as numbered chapters. A
 * server component with no client script: `.ts` + `createElement` because `node --test` strips types but
 * does not compile JSX.
 *
 * The polish (design/birthday-polish/01-cumple-pulido.html): the arch photo has a double frame, every
 * chapter opens with a numbered medallion, the date is a tear-off calendar leaf beside a clock, and the
 * message opens with a large quotation mark instead of a side rule.
 *
 * Decoration (I3a; S4): the theme's paper-cut diorama opens the page sheet above the photo, a torn strip
 * separates the chapters that hold the details from the message, and a footer strip closes the sheet; a theme
 * without an illustration keeps the motif strip this layout drew before, at the foot of the sheet.
 */

export interface BirthdayStoryRendererProps {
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

const CHAPTER = "text-[0.7rem] font-medium uppercase tracking-[0.18em] text-(color:--inv-accent)";
const CHAPTER_TITLE = "mt-0.5 text-2xl leading-tight text-(color:--inv-ink)";
const WHEN_LABEL =
  "block text-[0.65rem] font-medium uppercase tracking-[0.18em] text-(color:--inv-accent)";

/** The medallion each chapter opens with: its number, set as a book sets a chapter. */
function ChapterMedallion({ numeral }: { readonly numeral: string }): ReactElement {
  return h(
    "span",
    {
      "aria-hidden": "true",
      "data-chapter-medallion": "",
      className:
        "grid size-10 shrink-0 place-content-center rounded-full bg-(--inv-accent) text-base leading-none text-(color:--inv-on-accent)",
      style: {
        ...DISPLAY_FONT,
        boxShadow: "0 0 0 3px var(--inv-surface), 0 0 0 4.5px var(--inv-decoration-two)",
      },
    },
    numeral,
  );
}

/** A chapter heading: the medallion beside the chapter label and, when it has one, its title. */
function chapterHeading(
  numeral: string,
  label: ReactElement,
  title: ReactElement | null,
): ReactElement {
  return h(
    "div",
    { className: "grid grid-cols-[2.5rem_1fr] items-center gap-3" },
    h(ChapterMedallion, { numeral }),
    h("div", { className: "min-w-0" }, label, title),
  );
}

/** The chapter marker: a hairline with a small star in the middle, hidden from assistive technology. */
function Divider(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      viewBox: "0 0 120 16",
      className: "mx-auto my-6 block w-32",
    },
    h("path", {
      d: "M2 8h44M74 8h44",
      stroke: "var(--inv-accent)",
      strokeWidth: 1.5,
      strokeLinecap: "round",
    }),
    h("path", {
      d: "M60 1l3 5 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L51 7l6-1z",
      fill: "var(--inv-accent)",
    }),
  );
}

/**
 * The date as a tear-off calendar leaf: the month on an accent band, the day large, the weekday and the year
 * under it. Assistive technology reads the long date once; a date the runtime cannot split keeps that line.
 */
function calendarLeaf(
  locale: Locale | undefined,
  date: string,
  label: string,
  theme: (typeof BIRTHDAY_THEME)[keyof typeof BIRTHDAY_THEME],
): ReactElement {
  const parts = rendererDateParts(locale, date);
  const longDate = rendererLongDate(locale, date);

  if (parts === undefined) {
    return h(
      "div",
      { className: "rounded-xl bg-(--inv-soft) px-3 py-3" },
      h("small", { className: WHEN_LABEL }, label),
      h(
        "b",
        { className: "text-base font-medium leading-snug" },
        h("time", { dateTime: date }, longDate),
      ),
    );
  }

  return h(
    "div",
    {
      "data-calendar-leaf": "",
      className: "overflow-hidden rounded-xl bg-(--inv-surface) text-center",
      style: {
        boxShadow:
          "0 0 0 1.5px color-mix(in srgb, var(--inv-accent) 30%, transparent), 0 4px 0 var(--inv-soft)",
      },
    },
    h("small", { className: "sr-only" }, label),
    h("time", { dateTime: date, className: "sr-only" }, longDate),
    h(
      "span",
      { "aria-hidden": "true", className: "block" },
      h(
        "span",
        {
          className:
            "block bg-(--inv-accent) py-1 text-[0.65rem] font-medium uppercase tracking-[0.18em] text-(color:--inv-on-accent)",
        },
        parts.month,
      ),
      h(
        "span",
        {
          className: "block pt-1.5 text-5xl leading-none text-(color:--inv-ink)",
          style: displayFontStyle(theme),
        },
        parts.day,
      ),
      h("span", { className: "block text-sm italic" }, parts.weekday),
      h(
        "span",
        {
          className:
            "block pb-2 text-[0.7rem] font-medium tracking-[0.14em] text-(color:--inv-accent)",
        },
        parts.year,
      ),
    ),
  );
}

export function BirthdayStoryRenderer({
  configuration,
  content,
  features,
  calendarHref,
  hiddenFields,
  locale,
}: BirthdayStoryRendererProps): ReactElement {
  const { theme: themeKey } = parseBirthdayStoryConfiguration(configuration);
  const data = parseBirthdayStoryContent(content, hiddenFields);
  const hidden = hiddenFieldSet(hiddenFields);
  const theme = BIRTHDAY_THEME[themeKey];
  const idPrefix = useId();
  const texts = rendererTextsFor(locale);

  // Chapter 2 ends with the place, so the features follow it as the practical chapter of the story (S4).
  const featuresBlock =
    features === undefined
      ? null
      : h(InvitationFeaturesBlock, {
          features,
          facts: birthdayStoryEventFacts(data, hiddenFields, locale),
          ...(calendarHref === undefined ? {} : { calendarHref }),
          ...(locale === undefined ? {} : { locale }),
        });

  return h(
    "article",
    {
      "aria-label": `${texts["birthday.ariaInvitation"]} ${data.celebrantName}`,
      "data-component-key": "birthday-story-01",
      "data-theme": themeKey,
      className: `${INVITATION_ROOT} px-4 py-6`,
      style: themeStyle(theme),
    },
    // The theme background must paint the page, not only a centred column: the guest `<main>` is `isolate`,
    // so a viewport-sized layer at `-z-10` stays behind this invitation's content and above the site paper.
    h("div", {
      "aria-hidden": "true",
      "data-invitation-background": "",
      className: "pointer-events-none fixed inset-0 -z-10 bg-(--inv-background)",
    }),
    h(
      "div",
      {
        className: "relative bg-(--inv-surface) px-6 pt-10 pb-8 shadow-xl",
        style: { borderRadius: "0.375rem 0.375rem 1.75rem 1.75rem" },
      },
      // The scalloped top edge of the artboard's book page: half-circles of the page color above the sheet.
      h("div", {
        "aria-hidden": "true",
        className: "pointer-events-none absolute inset-x-0 -top-3 h-3.5",
        style: {
          background:
            "radial-gradient(circle at 12px 14px, var(--inv-surface) 12px, transparent 12.5px) 0 0 / 24px 14px repeat-x",
        },
      }),
      // The diorama opens the page inside the sheet, bled over the sheet's own padding and clipped to its
      // rounded corners, so the scene is a printed band on the paper and never a layer under the text.
      h(DecorationZone, {
        theme: themeKey,
        part: "scene",
        illustrationClassName:
          "pointer-events-none -mx-6 -mt-10 block overflow-hidden rounded-t-lg",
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
          { className: "relative" },
          data.mainPhoto === undefined
            ? null
            : h(
                "div",
                {
                  "data-photo-arch": "",
                  className:
                    "mx-auto h-64 w-52 overflow-hidden rounded-t-[6.5rem] rounded-b-lg border-[6px] border-(--inv-surface)",
                  style: {
                    boxShadow:
                      "0 0 0 2px var(--inv-decoration-two), 0 0 0 7px var(--inv-surface), 0 0 0 8.5px color-mix(in srgb, var(--inv-accent) 35%, transparent)",
                  },
                },
                h("img", {
                  src: data.mainPhoto,
                  alt: `${texts["invitation.photoAlt"]} ${data.celebrantName}`,
                  decoding: "async",
                  className: "size-full object-cover",
                }),
              ),
          h(
            "p",
            { className: "mt-5 text-lg italic text-(color:--inv-ink)" },
            texts["birthday.storyOpener"],
          ),
          h(
            "h1",
            {
              id: `${idPrefix}-hero`,
              className: "my-1 break-words text-(color:--inv-accent)",
              style: titleStyle(theme),
            },
            data.celebrantName,
          ),
          h(
            "p",
            { className: "mx-auto max-w-[30ch] text-base text-(color:--inv-ink)" },
            ...(data.age === undefined
              ? [texts["birthday.storyNoAge"]]
              : [
                  texts["birthday.storyTurns"],
                  " ",
                  h(
                    "b",
                    { key: "age", className: "text-(color:--inv-accent)" },
                    `${data.age} ${rendererAgeUnit(locale, data.age)}`,
                  ),
                  texts["birthday.storyExclaim"],
                ]),
          ),
        ),
      ),
      h(Divider),
      h(
        "section",
        { "data-section": "details", "aria-labelledby": `${idPrefix}-details` },
        chapterHeading(
          "I",
          h(
            "h2",
            { id: `${idPrefix}-details`, className: CHAPTER },
            texts["birthday.chapterDetails"],
          ),
          h(
            "h3",
            { className: CHAPTER_TITLE, style: displayFontStyle(theme) },
            texts["birthday.bigDay"],
          ),
        ),
        h(
          "div",
          { className: "mt-4 grid grid-cols-[7rem_1fr] gap-3" },
          calendarLeaf(locale, data.date, texts["label.date"], theme),
          h(
            "div",
            {
              "data-story-clock": "",
              className:
                "grid place-content-center justify-items-center gap-1.5 rounded-xl bg-(--inv-soft) px-3 py-3 text-center",
            },
            h(
              "svg",
              {
                "aria-hidden": "true",
                focusable: "false",
                viewBox: "0 0 34 34",
                className: "size-8",
              },
              h("circle", {
                cx: 17,
                cy: 17,
                r: 15,
                fill: "var(--inv-surface)",
                stroke: "var(--inv-accent)",
                strokeWidth: 2,
              }),
              h("path", {
                d: "M17 8v9l6 4",
                fill: "none",
                stroke: "var(--inv-decoration-one)",
                strokeWidth: 2.5,
                strokeLinecap: "round",
              }),
            ),
            h(
              "b",
              {
                className: "text-xl font-medium leading-none text-(color:--inv-ink)",
              },
              h("time", { dateTime: data.time }, rendererClockTime(locale, data.time)),
            ),
            h("small", { className: WHEN_LABEL }, texts["label.time"]),
          ),
        ),
      ),
      h(
        "section",
        { "data-section": "place", "aria-labelledby": `${idPrefix}-place`, className: "mt-7" },
        chapterHeading(
          "II",
          h("h2", { id: `${idPrefix}-place`, className: CHAPTER }, texts["birthday.chapterPlace"]),
          h("h3", { className: CHAPTER_TITLE, style: displayFontStyle(theme) }, data.location),
        ),
        h("p", { className: "mt-2 pl-[3.25rem] text-base text-(color:--inv-ink)" }, data.address),
      ),
      featuresBlock,
      h(DecorationZone, {
        theme: themeKey,
        part: "divider",
        illustrationClassName: "pointer-events-none -mx-6 block",
      }),
      hidden.has("message")
        ? null
        : h(
            "section",
            {
              "data-section": "message",
              "aria-labelledby": `${idPrefix}-message`,
              className: "mt-7",
            },
            chapterHeading(
              "III",
              h(
                "h2",
                { id: `${idPrefix}-message`, className: CHAPTER },
                texts["birthday.chapterMessage"],
              ),
              null,
            ),
            h(
              "div",
              { className: "relative mt-3 pl-[3.25rem]" },
              h(
                "span",
                {
                  "aria-hidden": "true",
                  "data-quote-mark": "",
                  className:
                    "pointer-events-none absolute top-0 left-1 text-6xl leading-none text-(color:--inv-decoration-one)",
                  style: DISPLAY_FONT,
                },
                "“",
              ),
              h(
                "p",
                { className: "text-xl italic leading-relaxed text-(color:--inv-ink)" },
                data.message,
              ),
            ),
          ),
      h(
        "p",
        {
          className: "mt-8 text-center text-xl italic text-(color:--inv-ink)",
          style: DISPLAY_FONT,
        },
        texts["birthday.storyContinues"],
      ),
      // Decoration stays inside the page sheet and below every line of text.
      h(DecorationZone, {
        theme: themeKey,
        part: "footer",
        illustrationClassName: "pointer-events-none -mx-6 mt-6 block",
        fallback: {
          node: h(Motif, { motif: theme.motif, tone: "paper" }),
          className: "pointer-events-none mt-6 flex h-20 justify-center",
        },
      }),
    ),
  );
}
