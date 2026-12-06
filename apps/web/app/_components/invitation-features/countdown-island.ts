"use client";

import { createElement, type ReactElement, useEffect, useState } from "react";

import type { Locale } from "../../../lib/i18n/locale.ts";
import { type CountdownParts, countdownParts } from "../../../lib/invitation-features/countdown.ts";
import { countdownLookOf, countdownMarkup } from "./countdown-markup.ts";
import type { FeatureSkin } from "./stationery-skin.ts";

/**
 * The countdown island (S3, S4): the only client component of a guest invitation. It receives the parts the
 * server already computed, so the block reads its value before any JavaScript runs, and it recomputes them from the same
 * pure function: every second for the looks that count the seconds (refine S2), and every half minute for every other
 * one, which is all the numbers it shows can change by. There is no motion and no live region: the numbers change
 * quietly, and a guest with a screen reader is not interrupted while they read.
 *
 * The target instant travels as an ISO string and the parts as plain numbers, so everything crossing the
 * server/client boundary is serializable.
 */

const TICK_MS = 30_000;

export interface CountdownIslandProps {
  /** The start instant, as an ISO string. */
  readonly targetAt: string;
  /** The invitation's IANA time zone, which decides whether the celebration is today. */
  readonly timeZone: string;
  /** The parts the server computed for this request: the value shown before hydration. */
  readonly initial: CountdownParts;
  /** The locale the page renders (F14; L19.2): the units and the accessible name follow it, the numbers do not. */
  readonly locale: Locale;
  /** The presentation skin the layout asked for (S2): the designed cells of the stationery line, or today's look. */
  readonly skin?: FeatureSkin;
}

export function CountdownIsland({
  targetAt,
  timeZone,
  initial,
  locale,
  skin,
}: CountdownIslandProps): ReactElement {
  const [parts, setParts] = useState<CountdownParts>(initial);
  // The look the layout asked for decides which units exist, and a look with seconds is re-read every second.
  const seconds = countdownLookOf(skin).seconds;

  useEffect(() => {
    const target = new Date(targetAt);
    const tick = (): void => setParts(countdownParts(target, new Date(), timeZone));

    // The server answer can be a page-cached minute or two old, so correct it now and then keep it fresh.
    tick();

    if (seconds) {
      // Once the celebration has started there is nothing left to count every second, so the timer stops.
      const secondTimer = setInterval(() => {
        const next = countdownParts(target, new Date(), timeZone);

        setParts(next);
        if (next.status === "live" || next.status === "passed") {
          clearInterval(secondTimer);
        }
      }, 1_000);

      return () => clearInterval(secondTimer);
    }

    const timer = setInterval(tick, TICK_MS);

    return () => clearInterval(timer);
  }, [targetAt, timeZone, seconds]);

  return createElement(
    "div",
    { "data-countdown-target": targetAt, "data-countdown-zone": timeZone },
    countdownMarkup(parts, locale, skin),
  );
}
