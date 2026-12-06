import { createElement, type ReactElement } from "react";

import { guestText } from "../../../lib/i18n/guest-texts.ts";
import type { Locale } from "../../../lib/i18n/locale.ts";
import {
  type CountdownParts,
  countdownGroups,
  countdownLabel,
} from "../../../lib/invitation-features/countdown.ts";
import { DISPLAY_FONT } from "../renderers/themed/theme.ts";
import { EDITORIAL_COUNTDOWN } from "./editorial-skin.ts";
import { SCENES_COUNTDOWN } from "./scenes-skin.ts";
import { type CountdownSkin, type FeatureSkin, STATIONERY_COUNTDOWN } from "./stationery-skin.ts";

/**
 * The countdown as markup (S3, S4), drawn once for the server render and again for every tick of the island.
 * Sharing the markup is what keeps the two in agreement: hydration replaces nothing, and a guest without
 * JavaScript reads exactly the numbers the server computed.
 *
 * The group carries the readable sentence as its accessible name and hides the numbers it repeats, so a
 * screen reader hears «Faltan 4 días, 4 horas y 30 minutos» and not a stream of digits. The layouts of the elegant
 * line ask for the countdown of their artboard through `skin`; every other layout keeps the look below.
 */

/** The look of the default countdown: three numbers and their units under the card's heading. */
const DEFAULT_COUNTDOWN: CountdownSkin = {
  root: "mt-3 flex flex-col items-center gap-2",
  note: "text-sm font-medium text-(color:--inv-ink)",
  groups: "flex flex-wrap items-end justify-center gap-3",
  cell: "flex min-w-11 flex-col items-center",
  value: "text-2xl leading-none font-medium text-(color:--inv-accent)",
  unit: "mt-1 text-[0.7rem] tracking-[0.12em] uppercase text-(color:--inv-ink)",
  // Every layout but the elegant line keeps the three units it has always shown (refine S2).
  seconds: false,
};

/**
 * The countdown look of the skin a layout asked for (S2): the designed cells of the elegant line, or today's look. The
 * island reads the same answer, because the look is what decides which units exist and how often the numbers change.
 */
export function countdownLookOf(skin: FeatureSkin | undefined): CountdownSkin {
  return skin === "stationery"
    ? STATIONERY_COUNTDOWN
    : skin === "editorial"
      ? EDITORIAL_COUNTDOWN
      : skin === "scenes"
        ? SCENES_COUNTDOWN
        : DEFAULT_COUNTDOWN;
}

export function countdownMarkup(
  parts: CountdownParts,
  locale: Locale = "es",
  skin?: FeatureSkin,
): ReactElement {
  const look = countdownLookOf(skin);
  const units = { seconds: look.seconds };
  const groups = countdownGroups(parts, locale, units);
  const note =
    parts.status === "today"
      ? guestText(locale, "countdown.today")
      : parts.status === "live"
        ? guestText(locale, "countdown.live")
        : parts.status === "passed"
          ? guestText(locale, "countdown.passed")
          : null;

  return createElement(
    "div",
    {
      role: "group",
      "aria-label": countdownLabel(parts, locale, units),
      "data-countdown": parts.status,
      className: look.root,
    },
    note === null
      ? null
      : createElement(
          "p",
          {
            "data-countdown-note": "",
            className: look.note,
          },
          note,
        ),
    groups.length === 0
      ? null
      : createElement(
          "div",
          { className: look.groups },
          groups.map((group) =>
            createElement(
              "span",
              {
                key: group.key,
                "aria-hidden": "true",
                "data-countdown-part": group.key,
                ...(skin === undefined ? {} : { "data-countdown-cell": group.key }),
                className: look.cell,
              },
              createElement(
                "b",
                {
                  className: look.value,
                  style: look.valueStyle ?? DISPLAY_FONT,
                },
                String(group.value),
              ),
              createElement(
                "small",
                {
                  className: look.unit,
                },
                group.unit,
              ),
            ),
          ),
        ),
  );
}
