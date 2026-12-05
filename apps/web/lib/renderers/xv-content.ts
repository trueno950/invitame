import { contentReader, isCalendarDate, isClockTime, isHttpUrl } from "./invitation-fields.ts";

/**
 * The XV años content contract of the elegant line (E3c; S4), from
 * `design/elegant-line/05-datos-por-ocasion.html`. A fifteenth birthday announces the celebrant (never the
 * age, which is always fifteen), the parents and the honor sponsors, and happens in two places: the ceremony
 * and the reception, each with its own place, address, and time. The dress code, the message, and who
 * confirms attendance are required; the chambelanes, the gift registry, and the main photo are optional, and
 * the lists are one bounded text field with one name per line.
 *
 * The contract is neutral on purpose: it names no layout. «Papelería en capas» reads it through
 * `parseXVStationeryContent`, passing its own `componentKey`, so a refusal still names the layout that refused
 * the snapshot. Removing the «Arco y foto» and «Ornamental» XV años layouts changed no field (T3; S4).
 */
export interface XVContent {
  readonly celebrantName: string;
  /** A calendar date as `YYYY-MM-DD`. */
  readonly date: string;
  /** The parents, one name per line. */
  readonly parents: string;
  /** The honor sponsors, one name per line. */
  readonly honorSponsors: string;
  readonly ceremonyPlace: string;
  readonly ceremonyAddress: string;
  /** A time as `HH:MM`. */
  readonly ceremonyTime: string;
  readonly receptionPlace: string;
  readonly receptionAddress: string;
  /** A time as `HH:MM`. */
  readonly receptionTime: string;
  readonly dressCode: string;
  readonly message: string;
  readonly rsvpContact: string;
  /** The chambelanes, one name per line. */
  readonly chambelanes?: string;
  readonly giftRegistry?: string;
  /** An http or https URL. */
  readonly mainPhoto?: string;
}

/** The typed content of a stored version, or a `RendererPropsError` naming every defect. */
export function parseXVContent(
  value: unknown,
  componentKey: string,
  hiddenFields: readonly string[] = [],
): XVContent {
  const reader = contentReader(componentKey, value, hiddenFields);

  const celebrantName = reader.text("celebrantName");
  const date = reader.formatted("date", isCalendarDate, "a calendar date as YYYY-MM-DD");
  const parents = reader.text("parents");
  const honorSponsors = reader.text("honorSponsors");
  const ceremonyPlace = reader.text("ceremonyPlace");
  const ceremonyAddress = reader.text("ceremonyAddress");
  const ceremonyTime = reader.formatted("ceremonyTime", isClockTime, "a time as HH:MM");
  const receptionPlace = reader.text("receptionPlace");
  const receptionAddress = reader.text("receptionAddress");
  const receptionTime = reader.formatted("receptionTime", isClockTime, "a time as HH:MM");
  const dressCode = reader.text("dressCode");
  const message = reader.text("message");
  const rsvpContact = reader.text("rsvpContact");
  const chambelanes = reader.optionalText("chambelanes");
  const giftRegistry = reader.optionalText("giftRegistry");
  const mainPhoto = reader.optionalFormatted("mainPhoto", isHttpUrl, "an http or https URL");

  return reader.content(() => ({
    celebrantName,
    date,
    parents,
    honorSponsors,
    ceremonyPlace,
    ceremonyAddress,
    ceremonyTime,
    receptionPlace,
    receptionAddress,
    receptionTime,
    dressCode,
    message,
    rsvpContact,
    ...(chambelanes === undefined ? {} : { chambelanes }),
    ...(giftRegistry === undefined ? {} : { giftRegistry }),
    ...(mainPhoto === undefined ? {} : { mainPhoto }),
  }));
}
