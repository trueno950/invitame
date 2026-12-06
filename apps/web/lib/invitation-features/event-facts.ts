import {
  type BabyShowerContent,
  parseBabyShowerClassicContent,
} from "../renderers/baby-shower-classic-01.ts";
import { parseBaptismArchContent } from "../renderers/baptism-arch-01.ts";
import {
  type BaptismContent,
  parseBaptismClassicContent,
} from "../renderers/baptism-classic-01.ts";
import { parseBaptismOrnamentalContent } from "../renderers/baptism-ornamental-01.ts";
import type { BirthdayContent } from "../renderers/birthday-content.ts";
import { parseBirthdayMapContent } from "../renderers/birthday-map-01.ts";
import { parseBirthdayPosterContent } from "../renderers/birthday-poster-01.ts";
import { parseBirthdayStoryContent } from "../renderers/birthday-story-01.ts";
import { parseWeddingEditorialContent } from "../renderers/wedding-editorial-01.ts";
import { parseWeddingScenesContent } from "../renderers/wedding-scenes-01.ts";
import { parseWeddingStationeryContent } from "../renderers/wedding-stationery-01.ts";
import type { WeddingContent } from "../renderers/wedding-content.ts";
import type { XVContent } from "../renderers/xv-content.ts";
import { parseXVEditorialContent } from "../renderers/xv-editorial-01.ts";
import { parseXVScenesContent } from "../renderers/xv-scenes-01.ts";
import { parseXVStationeryContent } from "../renderers/xv-stationery-01.ts";
import { guestFormats, guestText } from "../i18n/guest-texts.ts";
import type { Locale } from "../i18n/locale.ts";

/**
 * The event facts of a layout (S4): the celebration's title, when it starts, and the places a guest can be
 * sent to. The features block needs them for the countdown, the calendar, and the map, and they are read
 * from the layout's own content — the address fields the invitation already shows — so no guest feature ever
 * asks the owner for the same data twice.
 *
 * `EVENT_FACTS` is the allow-listed `componentKey -> facts` map, the second place where a key becomes code
 * besides `lib/renderers/registry.ts`. Every entry is a pure function of one content snapshot: it parses that
 * snapshot with the layout's own parser, so a drifted invitation fails here exactly as it fails in the
 * renderer, and it returns fresh, frozen-in-spirit data without touching its input.
 */

/**
 * One place of the celebration, in the words the layout uses: «Lugar», «Ceremonia», «Recepción».
 *
 * `field` is the content property the address comes from — the schema's own name, `address` or one ending in
 * `Address` — so the stored point of that field travels with the place and both the links and the map read the
 * coordinates the owner confirmed (S1, S2). No layout name selects it: every mapping below names its own field.
 */
export interface EventPlace {
  readonly label: string;
  readonly field: string;
  readonly name: string;
  readonly address: string;
}

/** Everything a guest feature needs to know about the celebration itself. */
export interface EventFacts {
  /** The celebration's name, as the calendar and the WhatsApp greeting say it. */
  readonly title: string;
  /** The calendar day, as `YYYY-MM-DD`. */
  readonly date: string;
  /** The start time, as `HH:MM`, in the invitation's time zone. */
  readonly time: string;
  /** At least one place; a baptism has its ceremony and its reception. */
  readonly places: readonly EventPlace[];
}

/**
 * The facts function of one layout: pure, and it refuses content its layout cannot render. A layout reads the
 * fields of an omitted section into `hiddenFields` (S8.3), so the facts it answers name only the places that
 * stay shown, exactly like the renderer.
 */
export type EventFactsOf = (
  content: unknown,
  hiddenFields?: readonly string[],
  locale?: Locale,
) => EventFacts;

/** The two places of a celebration that announces a ceremony and a reception, read for the shown ones. */
function placeFactsOf(
  locale: Locale,
  content: {
    readonly ceremonyPlace: string;
    readonly ceremonyAddress: string;
    readonly ceremonyTime: string;
    readonly receptionPlace: string;
    readonly receptionAddress: string;
    readonly receptionTime: string;
  },
  hiddenFields: readonly string[],
): { time: string; places: EventPlace[] } {
  const hidden = new Set(hiddenFields);
  const showsCeremony = !hidden.has("ceremonyPlace");
  const showsReception = !hidden.has("receptionPlace");

  return {
    // The day starts with the first place that stays shown; with neither, the ceremony's empty hour.
    time: showsCeremony ? content.ceremonyTime : content.receptionTime,
    places: [
      ...(showsCeremony
        ? [
            {
              label: guestText(locale, "event.ceremony"),
              field: "ceremonyAddress",
              name: content.ceremonyPlace,
              address: content.ceremonyAddress,
            },
          ]
        : []),
      ...(showsReception
        ? [
            {
              label: guestText(locale, "event.reception"),
              field: "receptionAddress",
              name: content.receptionPlace,
              address: content.receptionAddress,
            },
          ]
        : []),
    ],
  };
}

/** The three birthday layouts share one content shape, so they share one mapping. */
function birthdayFacts(content: BirthdayContent, locale: Locale): EventFacts {
  return {
    title: guestFormats(locale).eventBirthdayTitle(content.celebrantName),
    date: content.date,
    time: content.time,
    places: [
      {
        label: guestText(locale, "event.place"),
        field: "address",
        name: content.location,
        address: content.address,
      },
    ],
  };
}

/** The facts of a stored `birthday-map-01` invitation. */
export function birthdayMapEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return birthdayFacts(parseBirthdayMapContent(content, hiddenFields), locale);
}

/** The facts of a stored `birthday-poster-01` invitation. */
export function birthdayPosterEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return birthdayFacts(parseBirthdayPosterContent(content, hiddenFields), locale);
}

/** The facts of a stored `birthday-story-01` invitation. */
export function birthdayStoryEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return birthdayFacts(parseBirthdayStoryContent(content, hiddenFields), locale);
}

/**
 * The facts of a stored `baby-shower-classic-01` invitation. A shower whose baby's name is a surprise is
 * named after the hosts, so the calendar and the greeting never say «Baby shower» alone.
 */
function babyShowerFacts(content: BabyShowerContent, locale: Locale): EventFacts {
  const celebration = content.babyName ?? content.hosts;

  return {
    title: guestFormats(locale).eventBabyShowerTitle(celebration),
    date: content.date,
    time: content.time,
    places: [
      {
        label: guestText(locale, "event.place"),
        field: "address",
        name: content.location,
        address: content.address,
      },
    ],
  };
}

/** The facts of a stored `baby-shower-classic-01` invitation. */
export function babyShowerEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return babyShowerFacts(parseBabyShowerClassicContent(content, hiddenFields), locale);
}

/**
 * The facts of a baptism: the ceremony starts the day, and the reception is the second place, so the map,
 * the calendar description, and the copy all carry both.
 */
function baptismFacts(
  content: BaptismContent,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return {
    title: guestFormats(locale).eventBaptismTitle(content.celebrantName),
    date: content.date,
    ...placeFactsOf(locale, content, hiddenFields),
  };
}

/** The facts of a stored `baptism-classic-01` invitation. */
export function baptismEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return baptismFacts(parseBaptismClassicContent(content, hiddenFields), hiddenFields, locale);
}

/**
 * The facts of an XV años (E3c; S4): it starts with the ceremony, the reception is the second place, and
 * the title names the celebrant.
 */
function xvFacts(
  content: XVContent,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return {
    title: guestFormats(locale).eventXvTitle(content.celebrantName),
    date: content.date,
    ...placeFactsOf(locale, content, hiddenFields),
  };
}

/** The facts of a wedding (E3c; S4): the title names the couple and the day starts with the ceremony. */
function weddingFacts(
  content: WeddingContent,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return {
    title: guestFormats(locale).eventWeddingTitle(content.coupleNameOne, content.coupleNameTwo),
    date: content.date,
    ...placeFactsOf(locale, content, hiddenFields),
  };
}

/** The facts of a stored `baptism-arch-01` invitation: the same content and facts as the themed baptism. */
export function baptismArchEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return baptismFacts(parseBaptismArchContent(content, hiddenFields), hiddenFields, locale);
}

/** The facts of a stored `baptism-ornamental-01` invitation, the same as the themed baptism's. */
export function baptismOrnamentalEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return baptismFacts(parseBaptismOrnamentalContent(content, hiddenFields), hiddenFields, locale);
}

// «Papelería en capas» (odd/tasks/elegant-stationery.md, T2), «Editorial de lujo»
// (odd/tasks/elegant-editorial.md, T2) and «Escenas inmersivas» (odd/tasks/elegant-scenes.md, T2) are the
// premium directions the catalog offers for weddings and XV años: each answers the wedding and XV content facts
// through its own parsers, so a refusal names the layout that refused the snapshot, while all of them read the
// one content contract of their occasion.

/** The facts of a stored `xv-stationery-01` invitation: the XV años facts, read through its parser. */
export function xvStationeryEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return xvFacts(parseXVStationeryContent(content, hiddenFields), hiddenFields, locale);
}

/** The facts of a stored `wedding-stationery-01` invitation: the wedding facts, read through its parser. */
export function weddingStationeryEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return weddingFacts(parseWeddingStationeryContent(content, hiddenFields), hiddenFields, locale);
}

/** The facts of a stored `xv-editorial-01` invitation: the XV años facts, read through its parser. */
export function xvEditorialEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return xvFacts(parseXVEditorialContent(content, hiddenFields), hiddenFields, locale);
}

/** The facts of a stored `wedding-editorial-01` invitation: the wedding facts, read through its parser. */
export function weddingEditorialEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return weddingFacts(parseWeddingEditorialContent(content, hiddenFields), hiddenFields, locale);
}

/** The facts of a stored `xv-scenes-01` invitation: the XV años facts, read through its parser. */
export function xvScenesEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return xvFacts(parseXVScenesContent(content, hiddenFields), hiddenFields, locale);
}

/** The facts of a stored `wedding-scenes-01` invitation: the wedding facts, read through its parser. */
export function weddingScenesEventFacts(
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts {
  return weddingFacts(parseWeddingScenesContent(content, hiddenFields), hiddenFields, locale);
}

/** The allow-listed facts functions, keyed by the `componentKey` they belong to. */
export const EVENT_FACTS: ReadonlyMap<string, EventFactsOf> = new Map<string, EventFactsOf>([
  ["birthday-map-01", birthdayMapEventFacts],
  ["birthday-poster-01", birthdayPosterEventFacts],
  ["birthday-story-01", birthdayStoryEventFacts],
  ["baby-shower-classic-01", babyShowerEventFacts],
  ["baptism-classic-01", baptismEventFacts],
  ["baptism-arch-01", baptismArchEventFacts],
  ["baptism-ornamental-01", baptismOrnamentalEventFacts],
  ["xv-stationery-01", xvStationeryEventFacts],
  ["wedding-stationery-01", weddingStationeryEventFacts],
  ["xv-editorial-01", xvEditorialEventFacts],
  ["wedding-editorial-01", weddingEditorialEventFacts],
  ["xv-scenes-01", xvScenesEventFacts],
  ["wedding-scenes-01", weddingScenesEventFacts],
]);

/** The facts of a stored invitation, or undefined for a key this map does not allow. */
export function eventFactsFor(
  componentKey: string,
  content: unknown,
  hiddenFields: readonly string[] = [],
  locale: Locale = "es",
): EventFacts | undefined {
  const facts = EVENT_FACTS.get(componentKey);

  return facts === undefined ? undefined : facts(content, hiddenFields, locale);
}
