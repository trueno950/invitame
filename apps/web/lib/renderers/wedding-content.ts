import { contentReader, isCalendarDate, isClockTime, isHttpUrl } from "./invitation-fields.ts";

/**
 * The wedding content contract of the elegant line (E3c; S4), from
 * `design/elegant-line/05-datos-por-ocasion.html`. A wedding announces the couple in two names and happens in
 * two places: the ceremony and the reception, each with its own place, address, and time. The dress code, the
 * message, and who confirms attendance are required. The two families, the wedding sponsors, the gift
 * registry, the main photo, and the hashtag are optional, and the lists are one bounded text field with one
 * name per line.
 *
 * The contract is neutral on purpose: it names no layout. «Papelería en capas» reads it through
 * `parseWeddingStationeryContent`, passing its own `componentKey`, so a refusal still names the layout that
 * refused the snapshot. Removing the «Arco y foto» and «Ornamental» wedding layouts changed no field
 * (T3; S4).
 */
export interface WeddingContent {
  readonly coupleNameOne: string;
  readonly coupleNameTwo: string;
  /** A calendar date as `YYYY-MM-DD`. */
  readonly date: string;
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
  /** The parents of one side of the couple, one name per line. */
  readonly firstFamilyParents?: string;
  /** The parents of the other side, one name per line. */
  readonly secondFamilyParents?: string;
  /** The wedding sponsors, one name per line. */
  readonly weddingSponsors?: string;
  readonly giftRegistry?: string;
  /** The one tag the couple wants beside the message, with its leading `#`. */
  readonly hashtag?: string;
  /** An http or https URL. */
  readonly mainPhoto?: string;
}

/** The typed content of a stored version, or a `RendererPropsError` naming every defect. */
export function parseWeddingContent(
  value: unknown,
  componentKey: string,
  hiddenFields: readonly string[] = [],
): WeddingContent {
  const reader = contentReader(componentKey, value, hiddenFields);

  const coupleNameOne = reader.text("coupleNameOne");
  const coupleNameTwo = reader.text("coupleNameTwo");
  const date = reader.formatted("date", isCalendarDate, "a calendar date as YYYY-MM-DD");
  const ceremonyPlace = reader.text("ceremonyPlace");
  const ceremonyAddress = reader.text("ceremonyAddress");
  const ceremonyTime = reader.formatted("ceremonyTime", isClockTime, "a time as HH:MM");
  const receptionPlace = reader.text("receptionPlace");
  const receptionAddress = reader.text("receptionAddress");
  const receptionTime = reader.formatted("receptionTime", isClockTime, "a time as HH:MM");
  const dressCode = reader.text("dressCode");
  const message = reader.text("message");
  const rsvpContact = reader.text("rsvpContact");
  const firstFamilyParents = reader.optionalText("firstFamilyParents");
  const secondFamilyParents = reader.optionalText("secondFamilyParents");
  const weddingSponsors = reader.optionalText("weddingSponsors");
  const giftRegistry = reader.optionalText("giftRegistry");
  const hashtag = reader.optionalText("hashtag");
  const mainPhoto = reader.optionalFormatted("mainPhoto", isHttpUrl, "an http or https URL");

  return reader.content(() => ({
    coupleNameOne,
    coupleNameTwo,
    date,
    ceremonyPlace,
    ceremonyAddress,
    ceremonyTime,
    receptionPlace,
    receptionAddress,
    receptionTime,
    dressCode,
    message,
    rsvpContact,
    ...(firstFamilyParents === undefined ? {} : { firstFamilyParents }),
    ...(secondFamilyParents === undefined ? {} : { secondFamilyParents }),
    ...(weddingSponsors === undefined ? {} : { weddingSponsors }),
    ...(giftRegistry === undefined ? {} : { giftRegistry }),
    ...(hashtag === undefined ? {} : { hashtag }),
    ...(mainPhoto === undefined ? {} : { mainPhoto }),
  }));
}
