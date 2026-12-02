import { createElement, type ReactElement } from "react";

import type { Locale } from "../../../../lib/i18n/locale.ts";
import {
  rendererClockTime,
  rendererDateParts,
  rendererLongDate,
} from "../../../../lib/i18n/renderer-texts.ts";
import type { InvitationTheme } from "../../../../lib/renderers/theme-tokens.ts";
import { displayFontStyle } from "./theme.ts";

/*
 * The date and the hour as paper objects (birthday and baby shower polish): a tear-off calendar leaf and a
 * clock tile, shared by the themed layouts that set the day apart from the hour. Every color comes from the
 * theme variables; the decoration colors only draw the clock hands, never text.
 */

const h = createElement;

const TILE_LABEL =
  "block text-[0.65rem] font-medium uppercase tracking-[0.18em] text-(color:--inv-accent)";

/**
 * The date as a tear-off calendar leaf: the month on an accent band, the day large, the weekday and the year
 * under it. Assistive technology reads the label and the long date once; a date the runtime cannot split
 * keeps that line instead.
 */
export function calendarLeaf(
  locale: Locale | undefined,
  date: string,
  label: string,
  theme: InvitationTheme,
): ReactElement {
  const parts = rendererDateParts(locale, date);
  const longDate = rendererLongDate(locale, date);

  if (parts === undefined) {
    return h(
      "div",
      { className: "rounded-xl bg-(--inv-soft) px-3 py-3" },
      h("small", { className: TILE_LABEL }, label),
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
          // Lining figures: a display face with old-style numerals would set «13» as a small «1» and a low «3».
          style: { ...displayFontStyle(theme), fontVariantNumeric: "lining-nums" },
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

/** The hour on a soft tile under a small clock face, with its label under the hour. */
export function clockTile(locale: Locale | undefined, time: string, label: string): ReactElement {
  return h(
    "div",
    {
      "data-clock-tile": "",
      className:
        "grid place-content-center justify-items-center gap-1.5 rounded-xl bg-(--inv-soft) px-3 py-3 text-center",
    },
    h(
      "svg",
      { "aria-hidden": "true", focusable: "false", viewBox: "0 0 34 34", className: "size-8" },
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
      { className: "text-xl font-medium leading-none text-(color:--inv-ink)" },
      h("time", { dateTime: time }, rendererClockTime(locale, time)),
    ),
    h("small", { className: TILE_LABEL }, label),
  );
}
