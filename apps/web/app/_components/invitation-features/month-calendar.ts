import { createElement, type ReactElement } from "react";

import { guestFormats, type GuestFormats } from "../../../lib/i18n/guest-texts.ts";
import type { Locale } from "../../../lib/i18n/locale.ts";
import type { MonthCalendarLook } from "./stationery-skin.ts";

/*
 * «El gran día» (refine S3): the month of the celebration, drawn on the server, with the day of the event inside a heart.
 * The three premium skins ask for it and state how their own paper sets it (`MonthCalendarLook`); every other layout
 * draws the calendar card it has always drawn, because the block only calls this module when a look exists.
 *
 * It is a `.ts` file with `createElement` for the reason the block is: `node --test` strips types but does not compile
 * JSX. Nothing here fetches, measures, or waits: the date arrives as the `YYYY-MM-DD` day the invitation already stores,
 * the month names come from the typed guest dictionary, and the whole grid is one server render.
 */

/** The heart around the celebration's day: our own line drawing, filled or outlined by the skin's own class. */
const HEART_PATH =
  "M12 20.6S2.6 14.4 2.6 7.9A5.3 5.3 0 0 1 12 4.3a5.3 5.3 0 0 1 9.4 3.6c0 6.5-9.4 12.7-9.4 12.7z";

/** One calendar day, already read from the `YYYY-MM-DD` the invitation stores. */
export interface MonthCalendarDate {
  readonly year: number;
  /** The month, from 1 to 12. */
  readonly month: number;
  readonly day: number;
}

/**
 * The day of `date`, or undefined when the value is not a `YYYY-MM-DD` day. The content parser already refuses anything
 * else, so this is the second gate a renderer needs when it draws a value it did not parse itself: a malformed day
 * draws no calendar instead of a grid of guesses.
 */
export function monthCalendarDate(date: string): MonthCalendarDate | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);

  if (match === null) {
    return undefined;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // A day the month does not have (31 de febrero) is refused too, so a drawn calendar always marks its day.
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  if (month < 1 || month > 12 || day < 1 || day > daysInMonth) {
    return undefined;
  }

  return { year, month, day };
}

/**
 * The weeks of one month as the locale's week runs: `null` for a cell the month does not have. The first week opens on
 * the locale's own first weekday — Monday in Spanish, Sunday in English — and both ends are padded, so the month reads
 * as whole weeks of seven cells instead of a ragged run of numbers.
 */
export function monthCalendarWeeks(
  year: number,
  month: number,
  weekStart: 0 | 1,
): readonly (readonly (number | null)[])[] {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (firstWeekday - weekStart + 7) % 7;
  const cells: (number | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const weeks: (number | null)[][] = [];

  for (let start = 0; start < cells.length; start += 7) {
    weeks.push(cells.slice(start, start + 7));
  }

  return weeks;
}

/** The grid's own cells: a blank, the celebration's day inside its heart, or a plain number. */
function dayCells(
  weeks: readonly (readonly (number | null)[])[],
  eventDay: number,
  monthName: string,
  formats: GuestFormats,
  look: MonthCalendarLook,
): ReactElement[] {
  return weeks.flatMap((week, weekIndex) =>
    week.map((day, dayIndex) => {
      const key = `${weekIndex}-${dayIndex}`;

      if (day === null) {
        return createElement("span", {
          key,
          "data-month-blank": "",
          "aria-hidden": "true",
          className: look.dayClassName,
        });
      }

      if (day !== eventDay) {
        return createElement(
          "span",
          { key, "data-month-day": "", className: look.dayClassName },
          String(day),
        );
      }

      return createElement(
        "span",
        {
          key,
          "data-month-day": "",
          "data-month-event": "",
          className: `${look.dayClassName} ${look.eventDayClassName}`,
        },
        createElement(
          "svg",
          {
            key: "heart",
            "data-month-heart": "",
            "aria-hidden": "true",
            focusable: "false",
            viewBox: "0 0 24 22",
            preserveAspectRatio: "none",
            className: look.heartClassName,
          },
          createElement("path", {
            d: HEART_PATH,
            fill: "none",
            stroke: "currentColor",
            strokeWidth: "1.4",
            strokeLinejoin: "round",
            strokeLinecap: "round",
          }),
        ),
        // The heart is decoration; the day is not. A reader who cannot see the drawing hears the sentence the heart
        // says, in the words of the page's own language.
        createElement(
          "span",
          { key: "number", "aria-hidden": "true", className: look.numberClassName },
          String(day),
        ),
        createElement(
          "span",
          { key: "alt", className: "sr-only" },
          formats.calendarEventDay(day, monthName),
        ),
      );
    }),
  );
}

/**
 * The month calendar of one celebration (S3): its month and year, the weekdays of the page's language, and every day of
 * that month, with the celebration's own day inside a heart. Nothing renders for a day the content parser could not have
 * stored, so a malformed value leaves the calendar out instead of drawing the wrong month.
 */
export function monthCalendar(
  date: string,
  locale: Locale,
  look: MonthCalendarLook,
): ReactElement | null {
  const parsed = monthCalendarDate(date);

  if (parsed === undefined) {
    return null;
  }

  const formats = guestFormats(locale);
  const monthName = formats.calendarMonthName(parsed.month);

  if (monthName === "") {
    return null;
  }

  const weeks = monthCalendarWeeks(
    parsed.year,
    parsed.month,
    formats.calendarWeekStartsOnMonday() ? 1 : 0,
  );

  return createElement(
    "div",
    {
      "data-month-calendar": "",
      role: "group",
      "aria-label": formats.calendarLabel(monthName, parsed.year),
      className: look.rootClassName,
      ...(look.rootStyle === undefined ? {} : { style: look.rootStyle }),
    },
    createElement(
      "p",
      { key: "head", "data-month-head": "", className: look.headClassName },
      createElement(
        "span",
        { key: "month", "data-month-name": "", className: look.monthClassName },
        monthName,
      ),
      createElement(
        "span",
        { key: "year", "data-month-year": "", className: look.yearClassName },
        String(parsed.year),
      ),
    ),
    createElement(
      "div",
      { key: "grid", className: look.gridClassName },
      formats.calendarWeekdays().map((weekday, index) =>
        createElement(
          "span",
          {
            key: `weekday-${index}`,
            "data-month-weekday": "",
            "aria-hidden": "true",
            className: look.weekdayClassName,
          },
          weekday,
        ),
      ),
      ...dayCells(weeks, parsed.day, monthName, formats, look),
    ),
  );
}
