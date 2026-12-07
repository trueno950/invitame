import { createElement, type ReactElement, type ReactNode, useId } from "react";

import { guestFormats, guestText, type GuestTextKey } from "../../../lib/i18n/guest-texts.ts";
import type { Locale } from "../../../lib/i18n/locale.ts";
import { calendarEventFor, googleCalendarUrl } from "../../../lib/invitation-features/calendar.ts";
import {
  GIFT_REGISTRY_VIEW_STORE_ARROW,
  type GiftRegistry,
  type GiftRegistryStore,
  clabeGroups,
} from "../../../lib/invitation-features/gift-registry.ts";
import { countdownParts } from "../../../lib/invitation-features/countdown.ts";
import type { EventFacts, EventPlace } from "../../../lib/invitation-features/event-facts.ts";
import { type GalleryPhoto, galleryPhotoAlt } from "../../../lib/invitation-features/gallery.ts";
import {
  GUEST_ALBUM_ACCEPT,
  GUEST_ALBUM_UPLOADER_NAME_MAX_LENGTH,
  guestAlbumCount,
  guestAlbumPhotoAlt,
} from "../../../lib/invitation-features/guest-album.ts";
import {
  type FeaturePreviewMark,
  type FeatureSectionId,
  type GuestAlbumBlockView,
  type GuestbookBlockView,
  type GuestPassBlockView,
  type GuestRsvpBlockView,
  hasAnyFeature,
  type InvitationFeatures,
  PREVIEW_FORM_NOTE,
  type RsvpBlockView,
} from "../../../lib/invitation-features/invitation-features.ts";
import {
  type ItineraryMoment,
  itineraryDirectionsUrl,
} from "../../../lib/invitation-features/itinerary.ts";
import {
  type Livestream,
  livestreamEmbedUrl,
  livestreamHasContent,
} from "../../../lib/invitation-features/livestream.ts";
import {
  type Lodging,
  type LodgingHotel,
  lodgingDirectionsUrl,
  lodgingHasContent,
} from "../../../lib/invitation-features/lodging.ts";
import {
  googleMapsUrl,
  type MapPlace,
  wazeUrl,
} from "../../../lib/invitation-features/map-links.ts";
import { musicButtonLabel } from "../../../lib/invitation-features/music.ts";
import { storedPlaceOf } from "../../../lib/invitation-features/place-point.ts";
import {
  companionChildField,
  companionNameField,
  RSVP_COMPANION_NAME_MAX_LENGTH,
  RSVP_COMPANIONS_MAX,
  RSVP_DIETARY_NOTES_MAX_LENGTH,
  type RsvpCompanionValue,
} from "../../../lib/public/rsvp-companions.ts";
import { formatRsvpDeadline } from "../../../lib/invitation-features/rsvp-deadline.ts";
import { startInstant } from "../../../lib/invitation-features/start-instant.ts";
import { whatsappUrl } from "../../../lib/invitation-features/whatsapp.ts";
import { guestPassDataUrl, guestPassUrl } from "../../../lib/server/guest-pass-qr.ts";
import { DISPLAY_FONT } from "../renderers/themed/theme.ts";
import { CompanionRowsIsland } from "./companion-rows-island.ts";
import { CopyClabeIsland } from "./copy-clabe-island.ts";
import { EDITORIAL } from "./editorial-skin.ts";
import { SCENES } from "./scenes-skin.ts";
import { LivestreamPlayerIsland } from "./livestream-player-island.ts";
import { CountdownIsland } from "./countdown-island.ts";
import { monthCalendar } from "./month-calendar.ts";
import { type MapMarker, PlaceMapIsland } from "./place-map-island.ts";
import {
  type FeatureLook,
  type FeatureSkin,
  type FeaturesPresentation,
  type GiftQrLook,
  plainLook,
  STATIONERY,
} from "./stationery-skin.ts";

export type { FeatureSkin } from "./stationery-skin.ts";

/**
 * The features block of a guest invitation (S3, S4, S7): the countdown, «Cómo llegar», «Agregar al calendario»,
 * «Escribir por WhatsApp», and «Escucha nuestra playlist», each shown only when the API gated it for this
 * invitation. One block serves every layout, so the designs show the same behavior, and every color comes from
 * the theme through the CSS variables the layout already sets on its root — the block carries no palette of its
 * own. The gift registry is not here: each layout draws its own block, gated by `features.giftRegistry` (F7).
 *
 * It is a server component (`.ts` + `createElement`, because `node --test` strips types but does not compile
 * JSX) and the countdown is its only client island. `now` exists for tests and for a caller that already
 * knows the request time; without it the block reads the clock once, at render time.
 */

export interface InvitationFeaturesBlockProps {
  /** The features the API decided for this invitation; all off renders nothing at all. */
  readonly features: InvitationFeatures;
  /** The celebration the features describe, read from the layout's own content. */
  readonly facts: EventFacts;
  /** The `.ics` download the public page owns; without it the block offers only the Google Calendar link. */
  readonly calendarHref?: string;
  /** The instant the countdown is read from; defaults to now, so a caller never computes one by accident. */
  readonly now?: Date;
  /** The locale the guest page renders (F14; L19.2); absent reads as Spanish. */
  readonly locale?: Locale;
  /**
   * The presentation skin the layout asks for (S2): the inserts of the «Papelería en capas» suite, the chapters of
   * «Editorial de lujo», or, absent, exactly the markup every other layout has always rendered. The data, the links,
   * the forms, and the islands never change.
   */
  readonly skin?: FeatureSkin | undefined;
  /**
   * The sections this slot carries, in the block's own order (refine S10). A layout that hangs one card near the hero
   * renders `{ only: ["music"] }` there and the rest of the block with `{ exclude: ["music"] }` below it. A part render
   * draws the named sections and nothing else: no block heading of its own, so one page never reads two of them.
   */
  readonly only?: readonly FeatureSectionId[] | undefined;
  /**
   * Every section except the named ones (refine S10). The block keeps its own heading, because this render still is the
   * features block of the page; a section whose id is not named here is never removed, so the guest's own cards stay.
   */
  readonly exclude?: readonly FeatureSectionId[] | undefined;
}

const h = createElement;

const CARD = "rounded-2xl p-4 shadow-sm";
const FEATURE_TITLE =
  "text-[0.7rem] font-medium uppercase tracking-[0.16em] text-(color:--inv-accent)";
const SECTION_TITLE = "text-center text-2xl font-medium text-(color:--inv-ink)";
const HINT = "mt-1 text-sm text-(color:--inv-ink)";
const PLACE_LABEL =
  "text-[0.7rem] font-medium uppercase tracking-[0.12em] text-(color:--inv-accent)";
const PLACE_NAME = "mt-1 text-lg leading-tight font-medium break-words text-(color:--inv-ink)";
const PLACE_ADDRESS = "mt-0.5 text-sm text-(color:--inv-ink)";
const ACTIONS = "mt-3 flex flex-wrap gap-2";
/** Every action is a 44 px tap target on the theme's accent surface, with its contrast partner as ink. */
const ACTION =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-(--inv-accent) px-5 text-sm font-medium text-(color:--inv-on-accent)";
/** The counters sit on the softer theme surface so they read as a highlight, not as another card. */
const COUNTDOWN_CARD = `${CARD} bg-(--inv-soft)`;
/** The ticket's own type scale: an uppercase label, a large value, and the accent for the table (F5; L8.4). */
const PASS_LABEL = "text-[0.7rem] font-medium uppercase tracking-[0.16em] text-(color:--inv-ink)";
const PASS_VALUE = "mt-0.5 text-2xl font-semibold text-(color:--inv-ink)";
const PASS_TABLE_VALUE = "mt-0.5 text-4xl font-semibold text-(color:--inv-accent)";
// The negative inline margin lets the dashed line reach both edges of the card, as the artboard draws it.
const PASS_TEAR = "mt-5 -mx-4 border-t-2 border-dashed border-(--inv-decoration-one) pb-3";
const SURFACE_CARD = `${CARD} bg-(--inv-surface)`;
/** The playlist cover: square, rounded like the card, and never wider than the card itself (S2). */
const MUSIC_COVER = "mt-3 aspect-square w-full max-w-[18rem] rounded-xl object-cover";
/** The playlist title the provider named, in the card's own ink (S2). */
const MUSIC_TITLE = "mt-2 text-lg leading-tight font-medium break-words text-(color:--inv-ink)";

// The gift registry card (F2; L4.5): one row per store on the theme's soft surface, the link in the accent with a 44 px
// tap target, and the transfer rows on the card itself, separated by a dashed line in the theme's decoration color.
const STORE_LIST = "mt-3 flex flex-col gap-2.5";
const STORE_ROW =
  "flex items-center justify-between gap-3 rounded-xl bg-(--inv-soft) px-4 py-3.5 ring-1 ring-inset ring-(--inv-soft)";
const STORE_NAME = "text-base leading-tight font-medium break-words text-(color:--inv-ink)";
const STORE_REFERENCE = "mt-0.5 text-sm break-words text-(color:--inv-ink)";
const STORE_LINK =
  "inline-flex min-h-11 min-w-11 shrink-0 items-center text-sm font-medium text-(color:--inv-accent) underline underline-offset-4";
const TRANSFER_BLOCK = "mt-4 border-t border-dashed border-(--inv-decoration-one) pt-4";
const TRANSFER_TITLE = "text-center text-xl font-medium text-(color:--inv-ink)";
const TRANSFER_ROW = "flex items-baseline justify-between gap-3 py-1.5 text-sm";
const TRANSFER_LABEL = "text-(color:--inv-ink)";
const TRANSFER_VALUE = "text-right font-medium break-words text-(color:--inv-ink)";
/** The CLABE reads in groups of four; the number is the value the copy button hands over. */
const TRANSFER_CLABE = "text-right font-medium break-all text-(color:--inv-ink) tabular-nums";
const NOTE = "mt-4 text-sm leading-6 break-words text-(color:--inv-ink)";

// The lodging cards (F4; L7.5): the name and its distance badge on one line, the address and price under it, the group
// code on the theme's soft surface, and the two actions as pills — the accent one for the booking link and the outlined
// one for the maps search, exactly the artboard's pair.
const HOTEL_NAME = "text-base leading-tight font-medium break-words text-(color:--inv-ink)";
/** The distance badge: the accent on the soft surface, never the only cue for anything (L7.5). */
const HOTEL_BADGE =
  "shrink-0 rounded-full bg-(--inv-soft) px-2.5 py-0.5 text-[0.7rem] font-medium text-(color:--inv-accent)";
const HOTEL_LINE = "mt-1.5 text-sm leading-6 break-words text-(color:--inv-ink)";
const HOTEL_GROUP_CODE =
  "mt-2.5 flex items-baseline justify-between gap-3 rounded-xl bg-(--inv-background) px-3 py-2 text-sm text-(color:--inv-ink)";
const HOTEL_GROUP_CODE_VALUE = "font-medium tracking-[0.06em] break-all text-(color:--inv-ink)";
const HOTEL_ACTIONS = "mt-3 flex flex-wrap gap-2";
const HOTEL_BOOK_ACTION =
  "inline-flex min-h-11 min-w-11 flex-1 items-center justify-center rounded-full bg-(--inv-accent) px-5 text-sm font-medium text-(color:--inv-on-accent)";
const HOTEL_DIRECTIONS_ACTION =
  "inline-flex min-h-11 min-w-11 flex-1 items-center justify-center rounded-full px-5 text-sm font-medium text-(color:--inv-accent) ring-2 ring-inset ring-(--inv-accent)";

// The timeline of the day (F1; L3.5): the time in the display face, the dot on the theme's accent, and the connector
// in the theme's decoration color. The grid keeps the three columns aligned on every row, so a long title wraps
// without pushing the time or the line away.
const TIMELINE = "mt-3 flex flex-col gap-4";
const TIMELINE_ROW = "grid grid-cols-[3.25rem_1rem_1fr] items-start gap-3";
const TIMELINE_TIME =
  "text-right text-lg leading-tight font-medium text-(color:--inv-ink) tabular-nums";
const TIMELINE_RAIL = "flex flex-col items-center self-stretch";
const TIMELINE_DOT = "size-3 shrink-0 rounded-full bg-(--inv-surface) ring-2 ring-(--inv-accent)";
/** The filled dot of the first moment: the timeline's start, named for a reader that cannot see the fill. */
const TIMELINE_DOT_FIRST = "size-3 shrink-0 rounded-full bg-(--inv-accent)";
const TIMELINE_LINE = "mt-1 w-px flex-1 bg-(--inv-decoration-one)";
const TIMELINE_TITLE = "text-base leading-tight font-medium break-words text-(color:--inv-ink)";
const TIMELINE_PLACE = "mt-0.5 text-sm text-(color:--inv-ink)";
/** The directions link keeps the theme's accent and a 44 px tap target, so it reads as an action, not as body text. */
const TIMELINE_LINK =
  "mt-1 inline-flex min-h-11 min-w-11 items-center text-sm font-medium text-(color:--inv-accent) underline underline-offset-4";

// The RSVP form (M6 G3; S4): one card of the block, its fields drawn only with the theme's variables, and its
// submit the same 44 px accent pill as every other action of the block. It needs no client script at all.
const FORM = "mt-3 flex flex-col gap-3";
const FIELD_LABEL = "block text-sm font-medium text-(color:--inv-ink)";
const FIELD =
  "mt-1.5 block w-full rounded-lg border-[1.5px] border-(--inv-accent) bg-(--inv-surface) px-3 py-2.5 text-base text-(color:--inv-ink) focus:outline-2 focus:outline-offset-2 focus:outline-(--inv-accent)";
const RADIO_LABEL = "flex min-h-11 items-center gap-2 text-base text-(color:--inv-ink)";
const RADIO = "size-4 accent-(--inv-accent)";
const TEXT_AREA = `${FIELD} min-h-24 resize-y`;
/** A field a person never fills: off the screen, out of the tab order, and never autofilled. */
const HONEYPOT = "absolute -left-[9999px] h-px w-px overflow-hidden";

// The wall of messages (F7; L10.5): one card per signature on the theme's soft surface, the guest's words in the ink,
// and the signature in the theme's own display face on the accent — the artboard's script line, drawn with the only font
// the invitation owns. The form below the notes is the same field pair as the RSVP card, so it needs no client script.
const GUESTBOOK_NOTE_LIST = "mt-3 flex flex-col gap-2.5";
const GUESTBOOK_NOTE = "rounded-xl bg-(--inv-soft) px-4 py-3.5";
const GUESTBOOK_MESSAGE =
  "text-sm leading-6 whitespace-pre-line break-words text-(color:--inv-ink)";
const GUESTBOOK_SIGNATURE = "mt-1 text-xl leading-tight text-(color:--inv-accent)";

// The companion rows of F3 (L6.3): one row per extra person, the name on the theme's surface and the «Niño» mark on its
// own line, so a phone never has to fit both in one line. The rows the party does not cover are hidden and disabled by
// the island once the page is interactive; without script they all stay visible and the answer keeps the ones it needs.
const COMPANION_FIELDSET =
  "mt-1 flex flex-col gap-2 border-t border-dashed border-(--inv-decoration-one) pt-3";
const COMPANION_ROW = "grid gap-1.5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-3";
const COMPANION_CHILD = `${RADIO_LABEL} whitespace-nowrap`;
const DIETARY_AREA = `${FIELD} min-h-16 resize-y`;

// The preview marks of the chooser's example invitation (S5): the plan badge above an included section and the compact
// card that replaces a section the chosen plan does not include. Both draw with the theme's own variables, like every
// other card of the block, and both state the plan in words, never in color alone.
const PREVIEW_SECTION = "flex flex-col gap-2";
const PREVIEW_BADGE =
  "inline-flex items-center gap-1.5 self-end rounded-full bg-(--inv-surface) px-2.5 py-1 text-[0.7rem] font-semibold tracking-[0.06em] uppercase text-(color:--inv-accent) ring-1 ring-inset ring-(--inv-accent)";
const PREVIEW_LOCKED_CARD = "rounded-2xl bg-(--inv-soft) p-4 ring-1 ring-inset ring-(--inv-accent)";
const PREVIEW_LOCKED_HEAD = "flex items-start justify-between gap-3";
const PREVIEW_LOCKED_NAME = "text-lg leading-tight font-medium break-words text-(color:--inv-ink)";
const PREVIEW_LOCKED_BADGE =
  "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-(color:--inv-ink) px-2.5 py-1 text-[0.7rem] font-semibold tracking-[0.06em] uppercase text-(color:--inv-ink)";
const PREVIEW_LOCKED_ACTION =
  "mt-3 inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-(--inv-accent) px-5 text-sm font-medium text-(color:--inv-on-accent)";
/** The note of a preview card: the fields are a sample, and the card says so instead of pretending to accept one. */
const PREVIEW_NOTE =
  "text-[0.7rem] font-medium uppercase tracking-[0.16em] text-(color:--inv-accent)";

/**
 * The default presentation of the block: the very strings, cards, and headings every layout of the product renders
 * today. The block reads this table unless a layout asks for a skin, which is what keeps a guest page byte-identical
 * while one data and behaviour path serves both looks (S2).
 */
const DEFAULT_PRESENTATION: FeaturesPresentation = {
  kind: undefined,
  block: {
    className: "flex flex-col gap-4",
    attrs: {},
    titleClassName: SECTION_TITLE,
    titleStyle: DISPLAY_FONT,
    decoration: null,
  },
  card: (options, ...children) => {
    const card = options.soft === true ? COUNTDOWN_CARD : SURFACE_CARD;
    const className = options.extra === undefined ? card : `${card} ${options.extra}`;

    return h(
      "div",
      { key: options.key, "data-feature": options.feature, ...options.attrs, className },
      ...children,
    );
  },
  heading: {
    title: (text) => h("h3", { className: FEATURE_TITLE }, text),
    sectionTitle: (text) =>
      h("h3", { className: "text-center text-2xl font-medium text-(color:--inv-ink)" }, text),
    spacedTitle: (text) =>
      h("h3", { className: "mt-1 text-center text-2xl font-medium text-(color:--inv-ink)" }, text),
    name: (text) =>
      h(
        "h3",
        {
          className: "mt-1 text-center text-2xl font-medium text-(color:--inv-ink)",
          style: DISPLAY_FONT,
        },
        text,
      ),
    lockedName: (text) => h("h3", { className: PREVIEW_LOCKED_NAME }, text),
    kicker: (text) => h("p", { className: FEATURE_TITLE }, text),
  },
  text: {
    hintClassName: HINT,
    hintStyle: {},
    noteClassName: NOTE,
    noteStyle: {},
    actionsClassName: ACTIONS,
  },
  action: (_primary, extra) => ({
    className: extra === undefined ? ACTION : `${ACTION} ${extra}`,
    attrs: {},
    style: {},
    arrow: null,
  }),
  form: {
    className: FORM,
    labelClassName: FIELD_LABEL,
    labelStyle: {},
    fieldClassName: FIELD,
    fieldStyle: {},
    textAreaClassName: TEXT_AREA,
    dietaryAreaClassName: DIETARY_AREA,
    radioLabelClassName: RADIO_LABEL,
    radioClassName: RADIO,
    honeypotClassName: HONEYPOT,
    choiceFieldsetClassName: "flex flex-col gap-1",
    companionFieldsetClassName: COMPANION_FIELDSET,
    companionRowClassName: COMPANION_ROW,
    companionChildClassName: COMPANION_CHILD,
    frame: () => null,
    choice: (options) =>
      h(
        "label",
        { className: RADIO_LABEL, htmlFor: options.id },
        h("input", {
          id: options.id,
          name: "attending",
          type: "radio",
          value: options.value,
          ...(options.required ? { required: true } : {}),
          ...(options.checked ? { defaultChecked: true } : {}),
          className: RADIO,
        }),
        options.label,
      ),
  },
  itinerary: {
    listClassName: TIMELINE,
    rowClassName: TIMELINE_ROW,
    timeClassName: TIMELINE_TIME,
    timeStyle: {},
    railClassName: TIMELINE_RAIL,
    lineClassName: TIMELINE_LINE,
    bodyClassName: "flex flex-col",
    titleClassName: TIMELINE_TITLE,
    titleStyle: {},
    placeClassName: TIMELINE_PLACE,
    placeStyle: {},
    linkClassName: TIMELINE_LINK,
    linkArrow: null,
    fold: () => null,
    dot: (options) =>
      options.index === 0
        ? h("span", {
            "aria-label": options.firstLabel,
            role: "img",
            className: TIMELINE_DOT_FIRST,
          })
        : h("span", { "aria-hidden": "true", className: TIMELINE_DOT }),
  },
  gift: {
    listClassName: STORE_LIST,
    rowClassName: STORE_ROW,
    rowStyle: () => ({}),
    nameClassName: STORE_NAME,
    nameStyle: {},
    monogram: undefined,
    referenceClassName: STORE_REFERENCE,
    referenceStyle: {},
    storeLink: plainLook(STORE_LINK),
    transferClassName: TRANSFER_BLOCK,
    transferTitleClassName: TRANSFER_TITLE,
    rowStyleClass: TRANSFER_ROW,
    labelClassName: TRANSFER_LABEL,
    valueClassName: TRANSFER_VALUE,
    clabeClassName: TRANSFER_CLABE,
    stampedCopy: false,
    outlinedCopy: false,
    scenesCopy: false,
    qr: undefined,
  },
  // The default look draws the calendar card it has always drawn: only the three premium skins fill this (refine S3).
  month: undefined,
  lodging: {
    listClassName: "mt-3 flex flex-col gap-2.5",
    listAttrs: () => ({}),
    cardClassName: "rounded-2xl bg-(--inv-soft) p-4",
    cardStyle: () => ({}),
    figure: undefined,
    bodyClassName: "",
    nameClassName: HOTEL_NAME,
    nameStyle: {},
    badgeClassName: HOTEL_BADGE,
    lineClassName: HOTEL_LINE,
    lineStyle: {},
    groupClassName: HOTEL_GROUP_CODE,
    groupValueClassName: HOTEL_GROUP_CODE_VALUE,
    actionsClassName: HOTEL_ACTIONS,
    bookAction: () => plainLook(HOTEL_BOOK_ACTION),
    directionsAction: plainLook(HOTEL_DIRECTIONS_ACTION),
    transportClassName: "mt-2.5 rounded-2xl bg-(--inv-surface) p-4",
    transportTitleClassName: "text-xl font-medium text-(color:--inv-ink)",
    stamp: () => null,
  },
  livestream: { matteClassName: null, matteInnerClassName: "" },
  music: {
    sleeveClassName: null,
    sleeveInnerClassName: "",
    coverClassName: MUSIC_COVER,
    titleClassName: MUSIC_TITLE,
    titleStyle: {},
    disc: () => null,
    strip: undefined,
    action: plainLook(ACTION),
  },
  whatsapp: {
    action: plainLook(ACTION),
  },
  gallery: {
    gridClassName: "mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3",
    gridAttrs: () => ({}),
    tileClassName: "block overflow-hidden rounded-lg ring-1 ring-(--inv-soft)",
    tileStyle: () => ({}),
    imageClassName: "h-auto w-full",
    tape: () => null,
  },
  pass: {
    labelClassName: PASS_LABEL,
    valueClassName: PASS_VALUE,
    tableValueClassName: PASS_TABLE_VALUE,
    valueStyle: DISPLAY_FONT,
    tearClassName: PASS_TEAR,
    imageClassName: "h-auto w-full rounded-lg p-1 ring-1 ring-(--inv-soft)",
    gridClassName: "mt-3 grid grid-cols-[7.5rem_1fr] items-center gap-4",
    hintClassName: "text-center text-xs text-(color:--inv-ink)",
    hintStyle: {},
    cardExtra: "overflow-hidden",
    perforation: () => [],
  },
  guestbook: {
    listClassName: GUESTBOOK_NOTE_LIST,
    noteClassName: GUESTBOOK_NOTE,
    noteStyle: () => ({}),
    messageClassName: GUESTBOOK_MESSAGE,
    messageStyle: {},
    signatureClassName: GUESTBOOK_SIGNATURE,
    signatureStyle: DISPLAY_FONT,
  },
  album: {
    gridClassName: "mt-3 grid grid-cols-3 gap-1.5",
    tileClassName: "overflow-hidden rounded-lg",
    imageClassName: "aspect-square w-full object-cover ring-1 ring-(--inv-soft) rounded-lg",
  },
  map: {
    listClassName: "mt-3 flex flex-col gap-3",
    labelClassName: PLACE_LABEL,
    nameClassName: PLACE_NAME,
    nameStyle: DISPLAY_FONT,
    addressClassName: PLACE_ADDRESS,
    addressStyle: {},
  },
  preview: {
    sectionClassName: PREVIEW_SECTION,
    badgeClassName: PREVIEW_BADGE,
    badgeStyle: {},
    lockedCard: (options, ...children) =>
      h(
        "div",
        {
          key: options.key,
          "data-feature": options.feature,
          ...options.attrs,
          className: PREVIEW_LOCKED_CARD,
        },
        ...children,
      ),
    headClassName: PREVIEW_LOCKED_HEAD,
    badgeLockedClassName: PREVIEW_LOCKED_BADGE,
    unlock: plainLook(PREVIEW_LOCKED_ACTION),
    noteClassName: PREVIEW_NOTE,
  },
};

/** The presentation table of every skin a layout may ask for, keyed by the name the layout passes. */
const PRESENTATIONS: Readonly<Record<FeatureSkin, FeaturesPresentation>> = {
  stationery: STATIONERY,
  editorial: EDITORIAL,
  scenes: SCENES,
};

/**
 * The two answers of the reply card, in the words of the skin the layout asked for (S2, T6c): a skin states its own pair
 * and the default table keeps today's words, so the same form asks the same question in every design.
 */
const ATTENDING_COPY: Readonly<
  Record<FeatureSkin, { readonly yes: GuestTextKey; readonly no: GuestTextKey }>
> = {
  stationery: { yes: "skin.attendingYes", no: "skin.attendingNo" },
  editorial: { yes: "skin.editorialYes", no: "skin.editorialNo" },
  scenes: { yes: "skin.scenesYes", no: "skin.scenesNo" },
};

/** The two answers of one skin, in the locale the page renders. */
function attendingCopy(
  skin: FeaturesPresentation,
  locale: Locale,
): { readonly yes: string; readonly no: string } {
  if (skin.kind === undefined) {
    return {
      yes: guestText(locale, "rsvp.attendingYes"),
      no: guestText(locale, "rsvp.attendingNo"),
    };
  }
  const keys = ATTENDING_COPY[skin.kind];

  return { yes: guestText(locale, keys.yes), no: guestText(locale, keys.no) };
}

/**
 * The presentation table of the skin a layout asked for: the default one unless it names a known skin, so a value
 * that reaches the block at runtime without a table still renders today's look instead of failing.
 */
function presentationOf(skin: FeatureSkin | undefined): FeaturesPresentation {
  return (skin === undefined ? undefined : PRESENTATIONS[skin]) ?? DEFAULT_PRESENTATION;
}

/**
 * The children of one action: its words and, when the skin marks an outbound step, the arrow it draws beside them. A
 * skin that draws no arrow adds no child, which is what keeps the default look's actions byte for byte as they were.
 */
function actionContent(look: FeatureLook, label: ReactNode): ReactNode[] {
  return arrowContent(look.arrow, label);
}

/** The same pair of children for the one link a skin styles with a class instead of a whole look (a stop's directions). */
function arrowContent(arrow: ReactElement | null, label: ReactNode): ReactNode[] {
  return arrow === null ? [label] : [label, arrow];
}

/** The check of an included section's badge: decorative, because the badge's own label is the text that must be read. */
function previewCheckIcon(): ReactElement {
  return h(
    "svg",
    {
      viewBox: "0 0 16 16",
      "aria-hidden": "true",
      focusable: "false",
      className: "size-3.5 shrink-0",
    },
    h("path", {
      d: "M3 8.5l3 3 7-7",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.9,
      strokeLinecap: "round",
      strokeLinejoin: "round",
    }),
  );
}

/** The lock of a locked card, drawn like the artboard's: decorative, so a reader hears the words only. */
function previewLockIcon(): ReactElement {
  return h(
    "svg",
    {
      viewBox: "0 0 16 16",
      "aria-hidden": "true",
      focusable: "false",
      className: "size-3.5 shrink-0",
    },
    h("rect", {
      x: 3.2,
      y: 7,
      width: 9.6,
      height: 6.6,
      rx: 1.7,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.5,
    }),
    h("path", {
      d: "M5.4 7V5.5a2.6 2.6 0 015.2 0V7",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.5,
    }),
  );
}

/**
 * The address of one outbound action. A guest page renders the action as the real link it is; a preview
 * (`features.preview`) renders it with no address at all, because the sample invitation must never send a visitor to a
 * maps search, a messaging service, or a music provider. The words and the 44 px target stay either way.
 */
function linkHref(href: string, preview: boolean): Record<string, string> {
  return preview ? { "data-preview-demo": "" } : { href };
}

/**
 * The form of one card. A guest page renders it exactly as its server action posts it; a preview keeps every field on
 * screen, disables them under a fieldset, and drops the address, so a sample card can never submit anything anywhere.
 * The note above the fields says what the card is.
 */
function featureForm(
  skin: FeaturesPresentation,
  attributes: Record<string, unknown>,
  preview: boolean,
  ...children: ReactNode[]
): ReactElement {
  if (!preview) {
    return h("form", attributes, ...children);
  }

  const inert: Record<string, unknown> = { ...attributes };
  delete inert.action;
  delete inert.method;
  delete inert.encType;

  return h(
    "form",
    { ...inert, "data-preview-form": "" },
    h(
      "p",
      { key: "preview-note", "data-preview-note": "", className: skin.preview.noteClassName },
      PREVIEW_FORM_NOTE,
    ),
    h(
      "fieldset",
      {
        key: "preview-fields",
        disabled: true,
        className: "m-0 flex min-w-0 flex-col gap-3 border-0 p-0",
      },
      ...children,
    ),
  );
}

/**
 * One section of the example invitation with its plan mark (S5): the plan badge above the section it keeps, or the
 * compact card that replaces a section the chosen plan lacks. The unlock action is a real link, so a visitor who wants
 * the feature changes plan instead of the sample pretending to have it.
 */
function previewMarkedSection(
  skin: FeaturesPresentation,
  id: FeatureSectionId,
  mark: FeaturePreviewMark,
  section: ReactElement,
): ReactElement {
  if (mark.locked === true) {
    const unlock = skin.preview.unlock;

    return skin.preview.lockedCard(
      { key: id, feature: id, tab: "", attrs: { "data-preview-locked": "" } },
      h(
        "div",
        { className: skin.preview.headClassName },
        skin.heading.lockedName(mark.name),
        h("span", { className: skin.preview.badgeLockedClassName }, previewLockIcon(), mark.label),
      ),
      h("p", { className: skin.text.hintClassName, style: skin.text.hintStyle }, mark.unlockLabel),
      h(
        "a",
        {
          "data-preview-unlock": "",
          ...linkHref(mark.unlockHref, false),
          "aria-label": `${mark.unlockActionLabel}: ${mark.name}`,
          ...unlock.attrs,
          className: unlock.className,
          ...unlock.style,
        },
        previewLockIcon(),
        ...actionContent(unlock, mark.unlockActionLabel),
      ),
    );
  }

  return h(
    "div",
    { key: id, "data-preview-mark": id, className: skin.preview.sectionClassName },
    h(
      "p",
      {
        "data-preview-badge": "",
        className: skin.preview.badgeClassName,
        style: skin.preview.badgeStyle,
      },
      previewCheckIcon(),
      mark.label,
    ),
    section,
  );
}

/** One section of the block with the id a preview mark names it by, or no id for a block no catalog feature owns. */
interface FeatureSection {
  readonly id: FeatureSectionId | null;
  readonly section: ReactElement;
}

/**
 * The companion rows of one RSVP card (F3; S2.3, L6.1, L6.3): the names of the people who come with the guest and, next
 * to each one, whether they are a child — which is what the creator's totals and exports count apart. The rows are
 * rendered up to the party's own limit, and every one of them is labelled, so the card is usable with no client script
 * and with a screen reader. A row keeps the answer the guest already gave when there is one.
 */
function companionRows(
  skin: FeaturesPresentation,
  key: "rsvp" | "guest",
  covered: number,
  idPrefix: string,
  current: readonly RsvpCompanionValue[],
  locale: Locale,
): ReactElement | null {
  if (covered < 1) {
    return null;
  }
  const rows = Array.from(
    { length: Math.min(covered, RSVP_COMPANIONS_MAX) },
    (_unused, index) => index + 1,
  );

  return h(
    "fieldset",
    {
      key: `${key}-companions`,
      id: `${idPrefix}-${key}-companions`,
      "data-companion-rows": "",
      className: skin.form.companionFieldsetClassName,
    },
    h(
      "legend",
      { className: skin.form.labelClassName },
      guestText(locale, "rsvp.companionsLegend"),
    ),
    h(
      "p",
      { className: skin.text.hintClassName, style: skin.text.hintStyle },
      guestText(locale, "rsvp.companionsHint"),
    ),
    ...rows.map((row) => {
      const nameId = `${idPrefix}-${key}-companion-${row}-name`;
      const childId = `${idPrefix}-${key}-companion-${row}-child`;

      return h(
        "div",
        { key: row, "data-companion-row": row, className: skin.form.companionRowClassName },
        h(
          "div",
          null,
          h(
            "label",
            { className: skin.form.labelClassName, htmlFor: nameId },
            guestFormats(locale).companionRow(row),
          ),
          h("input", {
            id: nameId,
            name: companionNameField(row),
            type: "text",
            maxLength: RSVP_COMPANION_NAME_MAX_LENGTH,
            autoComplete: "off",
            placeholder: guestText(locale, "rsvp.companionPlaceholder"),
            defaultValue: current[row - 1]?.name ?? "",
            className: skin.form.fieldClassName,
            style: skin.form.fieldStyle,
          }),
        ),
        h(
          "label",
          { className: skin.form.companionChildClassName, htmlFor: childId },
          h("input", {
            id: childId,
            name: companionChildField(row),
            type: "checkbox",
            defaultChecked: current[row - 1]?.child === true,
            className: skin.form.radioClassName,
          }),
          guestText(locale, "rsvp.companionChild"),
        ),
      );
    }),
  );
}

/** The dietary restrictions of the party (F3; L6.1): one bounded text, prefilled with the last answer. */
function dietaryNotesField(
  skin: FeaturesPresentation,
  idPrefix: string,
  key: "rsvp" | "guest",
  value: string,
  locale: Locale,
): ReactElement {
  const id = `${idPrefix}-${key}-dietary-notes`;

  return h(
    "div",
    { key: `${key}-dietary`, className: "mt-3" },
    h(
      "label",
      { className: skin.form.labelClassName, htmlFor: id },
      guestText(locale, "rsvp.dietaryLabel"),
    ),
    h("textarea", {
      id,
      name: "dietaryNotes",
      maxLength: RSVP_DIETARY_NOTES_MAX_LENGTH,
      rows: 2,
      defaultValue: value,
      className: skin.form.dietaryAreaClassName,
      style: skin.form.fieldStyle,
    }),
    h(
      "p",
      { className: skin.text.hintClassName, style: skin.text.hintStyle },
      guestText(locale, "rsvp.dietaryHint"),
    ),
  );
}

/**
 * The one sentence about the deadline: when answers close, or that they already closed (S4). A card closed without a
 * deadline — an expired invitation, whose own deadline may still be ahead — still says the answers closed (S2, T5).
 */
function deadlineSentence(
  rsvp: { readonly deadline: string | null; readonly closed: boolean },
  timeZone: string,
  locale: Locale,
): string | undefined {
  const closedGeneric = guestText(locale, "rsvp.closedGeneric");

  if (rsvp.deadline === null) {
    return rsvp.closed ? closedGeneric : undefined;
  }
  const text = formatRsvpDeadline(rsvp.deadline, timeZone, locale);

  if (text === undefined) {
    return rsvp.closed ? closedGeneric : undefined;
  }
  const formats = guestFormats(locale);

  return rsvp.closed ? formats.closedNote(text) : formats.deadlineNote(text);
}

/**
 * The «Confirma tu asistencia» card of one invitation (M6 G3; S1, S4). It shows the form while the invitation
 * accepts open answers and the closing note once its deadline passed. The honeypot is the one field no person
 * sees: a bot that fills it makes the API answer success without storing anything, and the guest never learns a
 * difference. Everything here is server-rendered, so the form works with no JavaScript at all.
 */
function rsvpSection(
  skin: FeaturesPresentation,
  rsvp: RsvpBlockView,
  timeZone: string,
  idPrefix: string,
  locale: Locale,
  preview: boolean,
): ReactElement {
  const sentence = deadlineSentence(rsvp, timeZone, locale);
  const attendingLegend = guestText(locale, "rsvp.attendingLegend");
  const attending = attendingCopy(skin, locale);
  const submit = skin.action(true, "self-start border-0");
  const replyFrame = skin.form.frame();

  return skin.card(
    { key: "rsvp", feature: "rsvp", tab: guestText(locale, "skin.tab.rsvp") },
    ...(replyFrame === null ? [] : [replyFrame]),
    skin.heading.title(guestText(locale, "rsvp.title")),
    // The invitation to answer only makes sense while answering is possible.
    ...(rsvp.closed
      ? []
      : [
          h(
            "p",
            { key: "hint", className: skin.text.hintClassName, style: skin.text.hintStyle },
            guestText(locale, "rsvp.hint"),
          ),
        ]),
    ...(sentence === undefined
      ? []
      : [
          h(
            "p",
            { key: "deadline", className: skin.text.hintClassName, style: skin.text.hintStyle },
            sentence,
          ),
        ]),
    ...(rsvp.closed
      ? []
      : [
          featureForm(
            skin,
            {
              key: "form",
              "data-rsvp-form": "",
              action: rsvp.action,
              className: skin.form.className,
            },
            preview,
            h("input", { type: "hidden", name: "slug", value: rsvp.slug }),
            h(
              "div",
              { "aria-hidden": "true", className: skin.form.honeypotClassName },
              h(
                "label",
                { htmlFor: `${idPrefix}-rsvp-honeypot` },
                guestText(locale, "rsvp.honeypot"),
              ),
              h("input", {
                id: `${idPrefix}-rsvp-honeypot`,
                name: "honeypot",
                type: "text",
                tabIndex: -1,
                autoComplete: "off",
                "aria-hidden": "true",
              }),
            ),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-rsvp-name` },
                guestText(locale, "rsvp.nameLabel"),
              ),
              h("input", {
                id: `${idPrefix}-rsvp-name`,
                name: "name",
                type: "text",
                required: true,
                maxLength: 80,
                autoComplete: "name",
                placeholder: guestText(locale, "rsvp.namePlaceholder"),
                className: skin.form.fieldClassName,
                style: skin.form.fieldStyle,
              }),
            ),
            h(
              "fieldset",
              { className: skin.form.choiceFieldsetClassName },
              h("legend", { className: skin.form.labelClassName }, attendingLegend),
              skin.form.choice({
                id: `${idPrefix}-rsvp-yes`,
                value: "si",
                label: attending.yes,
                required: true,
                checked: false,
              }),
              skin.form.choice({
                id: `${idPrefix}-rsvp-no`,
                value: "no",
                label: attending.no,
                required: false,
                checked: false,
              }),
            ),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-rsvp-party` },
                guestText(locale, "rsvp.partyLabel"),
              ),
              h(
                "select",
                {
                  id: `${idPrefix}-rsvp-party`,
                  name: "partySize",
                  defaultValue: "1",
                  className: skin.form.fieldClassName,
                  style: skin.form.fieldStyle,
                },
                Array.from({ length: rsvp.partyLimit }, (_unused, index) =>
                  h("option", { key: index + 1, value: String(index + 1) }, String(index + 1)),
                ),
              ),
              h(
                "p",
                { className: skin.text.hintClassName, style: skin.text.hintStyle },
                guestText(locale, "rsvp.partyHint"),
              ),
            ),
            h(
              "p",
              { className: skin.text.hintClassName, style: skin.text.hintStyle },
              guestFormats(locale).partyLimitNote(rsvp.partyLimit),
            ),
            companionRows(skin, "rsvp", rsvp.partyLimit - 1, idPrefix, [], locale),
            dietaryNotesField(skin, idPrefix, "rsvp", "", locale),
            h(CompanionRowsIsland, {
              selectId: `${idPrefix}-rsvp-party`,
              rowsId: `${idPrefix}-rsvp-companions`,
            }),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-rsvp-phone` },
                guestText(locale, "rsvp.phoneLabel"),
              ),
              h("input", {
                id: `${idPrefix}-rsvp-phone`,
                name: "phone",
                type: "tel",
                inputMode: "tel",
                autoComplete: "tel",
                maxLength: 32,
                className: skin.form.fieldClassName,
                style: skin.form.fieldStyle,
              }),
              h(
                "p",
                { className: skin.text.hintClassName, style: skin.text.hintStyle },
                guestText(locale, "rsvp.phoneHint"),
              ),
            ),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-rsvp-message` },
                guestText(locale, "rsvp.messageLabel"),
              ),
              h("textarea", {
                id: `${idPrefix}-rsvp-message`,
                name: "message",
                maxLength: 280,
                rows: 3,
                className: skin.form.textAreaClassName,
                style: skin.form.fieldStyle,
              }),
              h(
                "p",
                { className: skin.text.hintClassName, style: skin.text.hintStyle },
                guestText(locale, "rsvp.messageHint"),
              ),
            ),
            h(
              "div",
              { className: skin.text.actionsClassName },
              h(
                "button",
                { type: "submit", ...submit.attrs, className: submit.className, ...submit.style },
                ...actionContent(submit, guestText(locale, "rsvp.submit")),
              ),
            ),
          ),
        ]),
  );
}

/** The answer the guest last gave, as one sentence above their card (G4; S4). */
function guestAnswerSentence(rsvp: GuestRsvpBlockView, locale: Locale): string {
  if (rsvp.answer === null) {
    return guestText(locale, "guestPage.answerPending");
  }
  return rsvp.answer.attending
    ? guestFormats(locale).answerCurrentYes(rsvp.answer.partySize)
    : guestText(locale, "guestPage.answerCurrentNo");
}

/**
 * The attendance card of one guest's personal page (M6 G4; S1, S4). It is the open form's card with two differences
 * that matter: it never asks for a name or a phone — the guest record already holds them and the API ignores them in
 * the body — and the party it offers stops at the guest's own seats. There is no honeypot here either: the API counts
 * this answer against the guest's own link, so there is nothing for a bot to fill. Once the deadline passed, the card
 * keeps its place and shows the closing note instead of the form, with the answer the guest already gave.
 */
function guestRsvpSection(
  skin: FeaturesPresentation,
  rsvp: GuestRsvpBlockView,
  timeZone: string,
  idPrefix: string,
  locale: Locale,
  preview: boolean,
): ReactElement {
  const sentence = deadlineSentence(rsvp, timeZone, locale);
  const attendingLegend = guestText(locale, "rsvp.attendingLegend");
  const attending = attendingCopy(skin, locale);
  const replyFrame = skin.form.frame();
  const submit = skin.action(true, "self-start border-0");

  return skin.card(
    { key: "guest-rsvp", feature: "guest-rsvp", tab: guestText(locale, "skin.tab.rsvp") },
    ...(replyFrame === null ? [] : [replyFrame]),
    skin.heading.title(guestText(locale, "guestPage.answerTitle")),
    h(
      "p",
      { key: "current", className: skin.text.hintClassName, style: skin.text.hintStyle },
      guestAnswerSentence(rsvp, locale),
    ),
    ...(rsvp.closed
      ? []
      : [
          h(
            "p",
            { key: "hint", className: skin.text.hintClassName, style: skin.text.hintStyle },
            guestText(locale, "guestPage.answerHint"),
          ),
        ]),
    ...(sentence === undefined
      ? []
      : [
          h(
            "p",
            { key: "deadline", className: skin.text.hintClassName, style: skin.text.hintStyle },
            sentence,
          ),
        ]),
    ...(rsvp.closed
      ? []
      : [
          featureForm(
            skin,
            {
              key: "form",
              "data-guest-rsvp-form": "",
              action: rsvp.action,
              className: skin.form.className,
            },
            preview,
            h("input", { type: "hidden", name: "slug", value: rsvp.slug }),
            h("input", { type: "hidden", name: "token", value: rsvp.token }),
            h(
              "fieldset",
              { className: skin.form.choiceFieldsetClassName },
              h("legend", { className: skin.form.labelClassName }, attendingLegend),
              skin.form.choice({
                id: `${idPrefix}-guest-yes`,
                value: "si",
                label: attending.yes,
                required: true,
                checked: rsvp.answer?.attending === true,
              }),
              skin.form.choice({
                id: `${idPrefix}-guest-no`,
                value: "no",
                label: attending.no,
                required: false,
                checked: rsvp.answer?.attending === false,
              }),
            ),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-guest-party` },
                guestText(locale, "guestPage.partyLabel"),
              ),
              h(
                "select",
                {
                  id: `${idPrefix}-guest-party`,
                  name: "partySize",
                  defaultValue:
                    rsvp.answer?.attending === true ? String(rsvp.answer.partySize) : "1",
                  className: skin.form.fieldClassName,
                  style: skin.form.fieldStyle,
                },
                rsvp.partySizes.map((party) =>
                  h("option", { key: party, value: String(party) }, String(party)),
                ),
              ),
            ),
            h(
              "p",
              { className: skin.text.hintClassName, style: skin.text.hintStyle },
              guestFormats(locale).partyLimitNote(rsvp.seats),
            ),
            companionRows(skin, "guest", rsvp.seats - 1, idPrefix, rsvp.companions, locale),
            dietaryNotesField(skin, idPrefix, "guest", rsvp.dietaryNotes, locale),
            h(CompanionRowsIsland, {
              selectId: `${idPrefix}-guest-party`,
              rowsId: `${idPrefix}-guest-companions`,
            }),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-guest-message` },
                guestText(locale, "guestPage.messageLabel"),
              ),
              h("textarea", {
                id: `${idPrefix}-guest-message`,
                name: "message",
                maxLength: 280,
                rows: 3,
                defaultValue: rsvp.message,
                className: skin.form.textAreaClassName,
                style: skin.form.fieldStyle,
              }),
              h(
                "p",
                { className: skin.text.hintClassName, style: skin.text.hintStyle },
                guestText(locale, "guestPage.messageHint"),
              ),
            ),
            h(
              "div",
              { className: skin.text.actionsClassName },
              h(
                "button",
                { type: "submit", ...submit.attrs, className: submit.className, ...submit.style },
                ...actionContent(submit, guestText(locale, "guestPage.submit")),
              ),
            ),
          ),
        ]),
  );
}

/**
 * The gallery of one invitation (M8 S3, S4): a responsive grid — two columns on a phone, three from the small
 * breakpoint up — of the photos the API answered, in the creator's order. Every image reserves the dimensions the API
 * stored, so the page does not jump while the photos load, and it loads lazily and decodes off the main thread. Each
 * photo links to its full image in a new tab without handing the opener to the other document, and there is no client
 * script at all: the grid is plain markup over the theme's own variables.
 */
function gallerySection(
  skin: FeaturesPresentation,
  photos: readonly GalleryPhoto[],
  locale: Locale,
  preview: boolean,
): ReactElement {
  const tape = skin.gallery.tape();

  return skin.card(
    { key: "gallery", feature: "gallery", tab: guestText(locale, "skin.tab.gallery") },
    skin.heading.title(guestText(locale, "gallery.title")),
    h(
      "p",
      { className: skin.text.hintClassName, style: skin.text.hintStyle },
      guestText(locale, "gallery.hint"),
    ),
    h(
      "div",
      {
        "data-gallery-grid": "",
        className: skin.gallery.gridClassName,
        ...skin.gallery.gridAttrs(guestText(locale, "skin.carousel.gallery")),
      },
      photos.map((photo, index) =>
        h(
          "a",
          {
            key: photo.url,
            ...linkHref(photo.url, preview),
            target: "_blank",
            rel: "noopener noreferrer",
            ...(skin.kind === "stationery" ? { "data-polaroid": "" } : {}),
            className: skin.gallery.tileClassName,
            style: skin.gallery.tileStyle(index),
          },
          tape === null ? null : tape,
          h("img", {
            src: photo.url,
            alt: galleryPhotoAlt(photo.alt, locale),
            width: photo.width,
            height: photo.height,
            loading: "lazy",
            decoding: "async",
            className: skin.gallery.imageClassName,
          }),
        ),
      ),
    ),
  );
}

/**
 * The access pass of a confirmed guest (M6 G4; S4; F5): the artboard's ticket. The QR is drawn on the server and handed
 * to an `<img>` as a data URL, so the page injects no markup and the image document cannot run script; on the other
 * side the ticket prints «Mesa» with the assigned table in the theme's accent and «Personas» with the confirmed party.
 * The table is a labelled text, never a color: a guest who cannot see the accent still reads «Mesa 7». A guest without
 * a table prints only the people count, and a pass whose URL cannot be drawn is not shown at all, instead of breaking
 * the guest's page.
 */
function guestPassSection(
  skin: FeaturesPresentation,
  pass: GuestPassBlockView,
  venue: string | undefined,
  locale: Locale,
): ReactElement | null {
  let source: string;

  try {
    source = guestPassDataUrl(pass.checkInUrl);
  } catch {
    return null;
  }

  const ticketFacts: ReactElement[] = [];

  if (pass.tableLabel !== null) {
    ticketFacts.push(
      h(
        "div",
        { key: "table" },
        h("dt", { className: skin.pass.labelClassName }, guestText(locale, "guestPage.passTable")),
        h(
          "dd",
          { className: skin.pass.tableValueClassName, style: skin.pass.valueStyle },
          pass.tableLabel,
        ),
      ),
    );
  }
  ticketFacts.push(
    h(
      "div",
      { key: "people" },
      h("dt", { className: skin.pass.labelClassName }, guestText(locale, "guestPage.passPeople")),
      h(
        "dd",
        { className: skin.pass.valueClassName, style: skin.pass.valueStyle },
        String(pass.people),
      ),
    ),
  );

  return skin.card(
    {
      key: "pass",
      feature: "pass",
      tab: guestText(locale, "skin.tab.pass"),
      extra: skin.pass.cardExtra,
      ...(skin.kind === "stationery" ? { attrs: { "data-ticket": "" } } : {}),
    },
    ...skin.pass.perforation(),
    skin.heading.kicker(guestText(locale, "guestPage.passKicker")),
    skin.heading.name(pass.name),
    h(
      "div",
      { className: skin.pass.gridClassName },
      h("img", {
        src: source,
        alt: guestText(locale, "guestPage.passAlt"),
        width: 224,
        height: 224,
        className: skin.pass.imageClassName,
      }),
      h("dl", { className: "flex flex-col gap-2.5" }, ticketFacts),
    ),
    // The dashed tear line of the artboard separates the ticket from what it asks the guest to do.
    h("div", { "aria-hidden": "true", className: skin.pass.tearClassName }),
    h(
      "p",
      { className: skin.pass.hintClassName, style: skin.pass.hintStyle },
      venue === undefined
        ? guestText(locale, "guestPage.passHint")
        : guestFormats(locale).passVenueHint(venue),
    ),
  );
}

/**
 * The lodging and transport (F4; L7.5): one card per hotel, in the order the owner stored, with the distance as a badge,
 * the address and the price line, the group code on its own row, and the two actions — «Reservar» opens the booking link
 * in a new tab without handing the opener over, and «Cómo llegar» searches the address in Google Maps. Then the
 * transport card, which a transport line alone still shows. Every text is React's own text node, so the owner's words
 * are escaped and nothing they typed can become markup.
 */
function lodgingSection(
  skin: FeaturesPresentation,
  lodging: Lodging,
  locale: Locale,
  preview: boolean,
): ReactElement {
  const hotelCards = lodging.hotels.map((hotel, index) =>
    lodgingHotelCard(skin, hotel, index, locale, preview),
  );

  return skin.card(
    { key: "lodging", feature: "lodging", tab: guestText(locale, "skin.tab.lodging") },
    skin.heading.kicker(guestText(locale, "lodging.kicker")),
    skin.heading.spacedTitle(guestText(locale, "lodging.title")),
    h(
      "p",
      { className: skin.text.hintClassName, style: skin.text.hintStyle },
      guestText(locale, "lodging.hint"),
    ),
    hotelCards.length === 0
      ? null
      : h(
          "div",
          {
            className: skin.lodging.listClassName,
            ...skin.lodging.listAttrs(guestText(locale, "skin.carousel.lodging")),
          },
          hotelCards,
        ),
    lodging.transport === null
      ? null
      : h(
          "div",
          {
            key: "lodging-transport",
            "data-feature": "lodging-transport",
            className: skin.lodging.transportClassName,
          },
          h(
            "h4",
            { className: skin.lodging.transportTitleClassName, style: skin.lodging.nameStyle },
            guestText(locale, "lodging.transportTitle"),
          ),
          h(
            "p",
            { className: skin.text.hintClassName, style: skin.text.hintStyle },
            lodging.transport,
          ),
        ),
  );
}

/** One hotel card of the lodging section: the badge, the address and price line, the code, and the two actions. */
function lodgingHotelCard(
  skin: FeaturesPresentation,
  hotel: LodgingHotel,
  index: number,
  locale: Locale,
  preview: boolean,
): ReactElement {
  const formats = guestFormats(locale);
  const addressAndPrice = [hotel.address, hotel.price].filter(
    (text): text is string => text !== undefined,
  );
  const actions: ReactElement[] = [];

  if (hotel.bookingUrl !== undefined) {
    const book = skin.lodging.bookAction(index === 0);

    actions.push(
      h(
        "a",
        {
          key: "book",
          ...linkHref(hotel.bookingUrl, preview),
          target: "_blank",
          rel: "noopener noreferrer",
          "aria-label": formats.hotelBookAria(hotel.name),
          ...book.attrs,
          className: book.className,
          ...book.style,
        },
        ...actionContent(book, guestText(locale, "lodging.book")),
      ),
    );
  }
  if (hotel.address !== undefined) {
    const directions = skin.lodging.directionsAction;

    actions.push(
      h(
        "a",
        {
          key: "directions",
          ...linkHref(lodgingDirectionsUrl(hotel.address), preview),
          target: "_blank",
          rel: "noopener noreferrer",
          "aria-label": formats.hotelDirectionsAria(hotel.name),
          ...directions.attrs,
          className: directions.className,
          ...directions.style,
        },
        ...actionContent(directions, guestText(locale, "itinerary.directions")),
      ),
    );
  }

  const cardFields: ReactNode[] = [
    h(
      "div",
      { key: "head", className: "flex items-baseline justify-between gap-3" },
      h("p", { className: skin.lodging.nameClassName, style: skin.lodging.nameStyle }, hotel.name),
      hotel.distance === undefined
        ? null
        : h("span", { className: skin.lodging.badgeClassName }, hotel.distance),
    ),
    addressAndPrice.length === 0
      ? null
      : h(
          "p",
          {
            key: "line",
            className: skin.lodging.lineClassName,
            style: skin.lodging.lineStyle,
          },
          addressAndPrice.join(" · "),
        ),
    hotel.groupCode === undefined
      ? null
      : h(
          "div",
          {
            key: "group",
            className: skin.lodging.groupClassName,
            "data-hotel-group-code": hotel.groupCode,
          },
          h("span", null, guestText(locale, "lodging.groupCode")),
          h("span", { className: skin.lodging.groupValueClassName }, hotel.groupCode),
        ),
    actions.length === 0
      ? null
      : h("div", { key: "actions", className: skin.lodging.actionsClassName }, actions),
  ];
  const stamp = skin.lodging.stamp();
  const figure = skin.lodging.figure?.({ index }) ?? null;
  const cardBody =
    figure === null && skin.kind !== "stationery"
      ? cardFields
      : h("div", { className: skin.lodging.bodyClassName }, ...cardFields);

  return h(
    "div",
    {
      key: `${index}-${hotel.name}`,
      "data-hotel": hotel.name,
      ...(skin.kind === "stationery" ? { "data-postcard": "" } : {}),
      className: skin.lodging.cardClassName,
      style: skin.lodging.cardStyle(index),
    },
    ...(figure === null ? [] : [figure]),
    cardBody,
    stamp,
  );
}

/**
 * The livestream (F9; L12.3, L12.5): «Míralo en vivo» with the artboard's player. A YouTube link is embedded through the
 * click-to-load facade, so nothing reaches the provider until the guest taps it and the fallback link always works; any
 * other link shows only the action that opens the transmission in a new tab. The owner's note sits under the player, and
 * every text is React's own text node, so nothing the owner typed can become markup.
 */
function livestreamSection(
  skin: FeaturesPresentation,
  livestream: Livestream,
  locale: Locale,
  preview: boolean,
): ReactElement {
  const embedUrl = livestreamEmbedUrl(livestream.videoId);
  const open = skin.action(true);
  const player =
    embedUrl === null
      ? h(
          "div",
          { className: skin.text.actionsClassName },
          h(
            "a",
            {
              ...linkHref(livestream.url, preview),
              target: "_blank",
              rel: "noopener noreferrer",
              "aria-label": guestFormats(locale).livestreamOpenAria(),
              ...open.attrs,
              className: open.className,
              ...open.style,
            },
            ...actionContent(open, guestText(locale, "livestream.open")),
          ),
        )
      : h(LivestreamPlayerIsland, {
          url: livestream.url,
          embedUrl,
          note: livestream.note,
          locale,
          ...(skin.kind === undefined ? {} : { skin: skin.kind }),
        });

  return skin.card(
    { key: "livestream", feature: "livestream", tab: guestText(locale, "skin.tab.livestream") },
    skin.heading.sectionTitle(guestText(locale, "livestream.title")),
    skin.livestream.matteClassName === null
      ? player
      : h(
          "div",
          { "data-matte": "", className: skin.livestream.matteClassName },
          h("div", { className: skin.livestream.matteInnerClassName }, player),
        ),
    embedUrl === null && livestream.note !== null
      ? h("p", { className: skin.text.hintClassName, style: skin.text.hintStyle }, livestream.note)
      : null,
  );
}

/**
 * The plan of the day (F1; L3.5): one row per moment, in the order the owner stored, with the first moment's dot filled
 * so the timeline has a start. A moment with an address offers «Cómo llegar» as a Google Maps search of that address;
 * a moment without one offers no link, because a title is not a destination anyone can navigate to.
 */
function itinerarySection(
  skin: FeaturesPresentation,
  moments: readonly ItineraryMoment[],
  locale: Locale,
  preview: boolean,
): ReactElement {
  const fold = skin.itinerary.fold();

  return skin.card(
    { key: "itinerary", feature: "itinerary", tab: guestText(locale, "skin.tab.itinerary") },
    skin.heading.title(guestText(locale, "itinerary.title")),
    h(
      "p",
      { className: skin.text.hintClassName, style: skin.text.hintStyle },
      guestText(locale, "itinerary.hint"),
    ),
    fold,
    h(
      "ol",
      { className: skin.itinerary.listClassName },
      moments.map((moment, index) =>
        h(
          "li",
          {
            key: `${index}-${moment.time}`,
            "data-moment": moment.time,
            className: skin.itinerary.rowClassName,
          },
          h(
            "time",
            {
              className: skin.itinerary.timeClassName,
              style: skin.itinerary.timeStyle,
              dateTime: moment.time,
            },
            moment.time,
          ),
          h(
            "span",
            { className: skin.itinerary.railClassName },
            skin.itinerary.dot({
              index,
              firstLabel: guestText(locale, "countdown.firstMoment"),
            }),
            // The last row ends the line: nothing follows it, so the connector stops at the last dot.
            index === moments.length - 1
              ? null
              : h("span", { "aria-hidden": "true", className: skin.itinerary.lineClassName }),
          ),
          h(
            "div",
            { className: skin.itinerary.bodyClassName },
            h(
              "p",
              { className: skin.itinerary.titleClassName, style: skin.itinerary.titleStyle },
              moment.title,
            ),
            moment.place === undefined
              ? null
              : h(
                  "p",
                  { className: skin.itinerary.placeClassName, style: skin.itinerary.placeStyle },
                  moment.place,
                ),
            moment.address === undefined
              ? null
              : h(
                  "p",
                  { className: skin.itinerary.placeClassName, style: skin.itinerary.placeStyle },
                  moment.address,
                ),
            moment.address === undefined
              ? null
              : h(
                  "a",
                  {
                    ...linkHref(itineraryDirectionsUrl(moment.address), preview),
                    target: "_blank",
                    rel: "noopener noreferrer",
                    "aria-label": guestFormats(locale).itineraryDirectionsAria(moment.title),
                    className: skin.itinerary.linkClassName,
                  },
                  ...arrowContent(
                    skin.itinerary.linkArrow,
                    guestText(locale, "itinerary.directions"),
                  ),
                ),
          ),
        ),
      ),
    ),
  );
}

/**
 * The guestbook wall of one invitation (F7; S2.7, L10.5): the title and its invitation to sign, then one note per
 * visible message with the signature in the theme's display face, then the form of «Firmar el libro». The form is the
 * page's own field pair plus the hidden honeypot, so the wall works with no client script; an expired invitation keeps
 * the notes and replaces the form with the closing note (S2). Every message is React's own text node, so a guest's words
 * are escaped and a URL they typed is never made clickable (L10.3).
 */
function guestbookSection(
  skin: FeaturesPresentation,
  guestbook: GuestbookBlockView,
  idPrefix: string,
  locale: Locale,
  preview: boolean,
): ReactElement {
  const notes =
    guestbook.entries.length === 0
      ? null
      : h(
          "ul",
          { "data-guestbook-notes": "", className: skin.guestbook.listClassName },
          guestbook.entries.map((entry, index) =>
            h(
              "li",
              {
                key: `${index}-${entry.authorName}`,
                "data-guestbook-note": "",
                ...(skin.kind === "stationery" ? { "data-signature": "" } : {}),
                className: skin.guestbook.noteClassName,
                style: skin.guestbook.noteStyle(index),
              },
              h(
                "p",
                {
                  className: skin.guestbook.messageClassName,
                  style: skin.guestbook.messageStyle,
                },
                entry.message,
              ),
              h(
                "p",
                {
                  className: skin.guestbook.signatureClassName,
                  style: skin.guestbook.signatureStyle,
                },
                entry.authorName,
              ),
            ),
          ),
        );
  const submit = skin.action(true, "self-start border-0");

  return skin.card(
    { key: "guestbook", feature: "guestbook", tab: guestText(locale, "skin.tab.guestbook") },
    skin.heading.title(guestText(locale, "guestbook.title")),
    h(
      "p",
      { className: skin.text.hintClassName, style: skin.text.hintStyle },
      guestText(locale, "guestbook.hint"),
    ),
    notes ??
      h(
        "p",
        { className: skin.text.hintClassName, style: skin.text.hintStyle },
        guestText(locale, "guestbook.empty"),
      ),
    ...(guestbook.closed
      ? [
          h(
            "p",
            { key: "closed", className: skin.text.hintClassName, style: skin.text.hintStyle },
            guestText(locale, "guestbook.closed"),
          ),
        ]
      : [
          featureForm(
            skin,
            {
              key: "form",
              "data-guestbook-form": "",
              action: guestbook.action,
              className: skin.form.className,
            },
            preview,
            h("input", { type: "hidden", name: "slug", value: guestbook.slug }),
            h(
              "div",
              { "aria-hidden": "true", className: skin.form.honeypotClassName },
              h(
                "label",
                { htmlFor: `${idPrefix}-guestbook-honeypot` },
                guestText(locale, "guestbook.honeypot"),
              ),
              h("input", {
                id: `${idPrefix}-guestbook-honeypot`,
                name: "honeypot",
                type: "text",
                tabIndex: -1,
                autoComplete: "off",
                "aria-hidden": "true",
              }),
            ),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-guestbook-name` },
                guestText(locale, "guestbook.nameLabel"),
              ),
              h("input", {
                id: `${idPrefix}-guestbook-name`,
                name: "authorName",
                type: "text",
                required: true,
                maxLength: 60,
                autoComplete: "name",
                placeholder: guestText(locale, "guestbook.namePlaceholder"),
                className: skin.form.fieldClassName,
                style: skin.form.fieldStyle,
              }),
            ),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-guestbook-message` },
                guestText(locale, "guestbook.messageLabel"),
              ),
              h("textarea", {
                id: `${idPrefix}-guestbook-message`,
                name: "message",
                required: true,
                maxLength: 500,
                rows: 3,
                placeholder: guestText(locale, "guestbook.messagePlaceholder"),
                className: skin.form.textAreaClassName,
                style: skin.form.fieldStyle,
              }),
              h(
                "p",
                { className: skin.text.hintClassName, style: skin.text.hintStyle },
                guestText(locale, "guestbook.messageHint"),
              ),
            ),
            h(
              "div",
              { className: skin.text.actionsClassName },
              h(
                "button",
                { type: "submit", ...submit.attrs, className: submit.className, ...submit.style },
                ...actionContent(submit, guestText(locale, "guestbook.submit")),
              ),
            ),
          ),
        ]),
  );
}

/**
 * The album of the guests' photos (F8; S2.8, L11.5): the artboard's «Nuestras fotos» card. «Subir mis fotos» is a plain
 * multipart form posting to the page's server action, so it works with no client script; below it the grid of the
 * photos the owner published, each announced by the name its uploader left; and the count line states the album's total.
 * An album the invitation's expiry closed keeps its photos and replaces the form with a note (S2), and an album with
 * nothing published invites its first photo instead of drawing an empty grid. Every text is React's own text node, so a
 * name that looks like markup stays the characters the guest typed.
 */
function guestAlbumSection(
  skin: FeaturesPresentation,
  album: GuestAlbumBlockView,
  idPrefix: string,
  locale: Locale,
  preview: boolean,
): ReactElement {
  const grid =
    album.photos.length === 0
      ? h(
          "p",
          { className: skin.text.hintClassName, style: skin.text.hintStyle },
          guestText(locale, "album.empty"),
        )
      : h(
          "ul",
          {
            "data-guest-album-grid": "",
            className: skin.album.gridClassName,
          },
          album.photos.map((photo, index) =>
            h(
              "li",
              { key: `${index}-${photo.url}`, className: skin.album.tileClassName },
              h(
                "a",
                {
                  ...linkHref(photo.url, preview),
                  target: "_blank",
                  rel: "noopener noreferrer",
                  className: "block",
                },
                h("img", {
                  src: photo.url,
                  alt: guestAlbumPhotoAlt(photo.uploaderName, locale),
                  width: 320,
                  height: 320,
                  loading: "lazy",
                  decoding: "async",
                  className: skin.album.imageClassName,
                }),
              ),
            ),
          ),
        );
  const submit = skin.action(true, "self-start border-0");

  return skin.card(
    {
      key: "guestAlbum",
      feature: "guestAlbum",
      tab: guestText(locale, "skin.tab.album"),
      ...(skin.kind === "stationery" ? { attrs: { "data-album": "" } } : {}),
    },
    skin.heading.title(guestText(locale, "album.title")),
    h(
      "p",
      { className: skin.text.hintClassName, style: skin.text.hintStyle },
      guestText(locale, "album.hint"),
    ),
    ...(album.closed
      ? [
          h(
            "p",
            { key: "closed", className: skin.text.hintClassName, style: skin.text.hintStyle },
            guestText(locale, "album.closed"),
          ),
        ]
      : [
          featureForm(
            skin,
            {
              key: "form",
              "data-guest-album-form": "",
              action: album.action,
              // Upper case, as React writes it for a server action on the server: a lower-case value made the browser render
              // disagree with the server one (a hydration warning).
              method: "POST",
              encType: "multipart/form-data",
              className: skin.form.className,
            },
            preview,
            h("input", { type: "hidden", name: "slug", value: album.slug }),
            // A guest's own page gets its upload back on that page, so the token travels with the form (F8; L11.5).
            album.guestToken === undefined
              ? null
              : h("input", { type: "hidden", name: "guestToken", value: album.guestToken }),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-guest-album-file` },
                guestText(locale, "album.fileLabel"),
              ),
              h("input", {
                id: `${idPrefix}-guest-album-file`,
                name: "file",
                type: "file",
                required: true,
                accept: GUEST_ALBUM_ACCEPT,
                className: skin.form.fieldClassName,
                style: skin.form.fieldStyle,
              }),
              h(
                "p",
                { className: skin.text.hintClassName, style: skin.text.hintStyle },
                guestText(locale, "album.fileHint"),
              ),
            ),
            h(
              "div",
              null,
              h(
                "label",
                { className: skin.form.labelClassName, htmlFor: `${idPrefix}-guest-album-name` },
                guestText(locale, "album.uploaderLabel"),
              ),
              h("input", {
                id: `${idPrefix}-guest-album-name`,
                name: "uploaderName",
                type: "text",
                maxLength: GUEST_ALBUM_UPLOADER_NAME_MAX_LENGTH,
                autoComplete: "name",
                placeholder: guestText(locale, "album.uploaderPlaceholder"),
                className: skin.form.fieldClassName,
                style: skin.form.fieldStyle,
              }),
              h(
                "p",
                { className: skin.text.hintClassName, style: skin.text.hintStyle },
                guestText(locale, "album.uploaderHint"),
              ),
            ),
            h(
              "div",
              { className: skin.text.actionsClassName },
              h(
                "button",
                { type: "submit", ...submit.attrs, className: submit.className, ...submit.style },
                ...actionContent(submit, guestText(locale, "album.upload")),
              ),
            ),
          ),
        ]),
    grid,
    h(
      "p",
      {
        "data-guest-album-count": "",
        className: skin.text.hintClassName,
        style: skin.text.hintStyle,
      },
      guestAlbumCount(album.count, locale),
    ),
  );
}

/**
 * The QR of one store (refine S6): the code of its link, drawn on the server by the same encoder that draws a guest's
 * pass, on its own plate so it scans on any paper. It is an image and never a second link — a preview renders it and
 * sends nobody anywhere — and it says in words which registry it opens.
 */
function giftStoreQr(
  look: GiftQrLook | undefined,
  store: GiftRegistryStore,
  locale: Locale,
): ReactElement | null {
  // The encoder accepts an absolute http(s) URL and nothing else; a link it would refuse draws no code at all.
  if (look === undefined || guestPassUrl(store.url) === undefined) {
    return null;
  }

  return h(
    "div",
    { key: "qr", className: look.rootClassName },
    h(
      "span",
      { key: "frame", className: look.frameClassName },
      h("img", {
        src: guestPassDataUrl(store.url),
        "data-gift-qr": "",
        width: 96,
        height: 96,
        loading: "lazy",
        alt: guestFormats(locale).giftQrAlt(store.name),
        className: look.imageClassName,
      }),
    ),
    h(
      "p",
      { key: "note", className: look.noteClassName, style: look.noteStyle },
      guestText(locale, "giftRegistry.qrNote"),
    ),
  );
}

/**
 * The gift registry (F2; L4.5): one row per store, in the order the owner stored, with its reference and the «Ver mesa →»
 * link that opens it in a new tab without handing the opener over; then the transfer block with the bank, the holder,
 * and the CLABE grouped for reading next to its «Copiar CLABE» button; the envelopes line when the owner switched it
 * on; and the note. Every text is React's own text node, so the owner's words are escaped and nothing they typed can
 * become markup.
 */
function giftRegistrySection(
  skin: FeaturesPresentation,
  registry: GiftRegistry,
  idPrefix: string,
  locale: Locale,
  preview: boolean,
): ReactElement {
  const formats = guestFormats(locale);
  const transfer = registry.transfer;
  const clabeId = `${idPrefix}-gift-clabe`;
  const storeLink = skin.gift.storeLink;
  const stores =
    registry.stores.length === 0
      ? null
      : h(
          "ul",
          { "data-gift-stores": "", className: skin.gift.listClassName },
          registry.stores.map((store, index) => {
            const monogram = skin.gift.monogram?.(store.name) ?? null;

            return h(
              "li",
              {
                key: `${index}-${store.url}`,
                "data-gift-store": store.name,
                ...(skin.kind === "stationery" ? { "data-store-tile": "" } : {}),
                className: skin.gift.rowClassName,
                style: skin.gift.rowStyle(index),
              },
              monogram,
              h(
                "div",
                { className: "flex min-w-0 flex-col" },
                h(
                  "p",
                  { className: skin.gift.nameClassName, style: skin.gift.nameStyle },
                  store.name,
                ),
                store.reference === undefined
                  ? null
                  : h(
                      "p",
                      {
                        className: skin.gift.referenceClassName,
                        style: skin.gift.referenceStyle,
                      },
                      store.reference,
                    ),
              ),
              h(
                "a",
                {
                  ...linkHref(store.url, preview),
                  target: "_blank",
                  rel: "noopener noreferrer",
                  "aria-label": formats.storeLinkAria(store.name),
                  ...storeLink.attrs,
                  className: storeLink.className,
                  ...storeLink.style,
                },
                ...actionContent(
                  storeLink,
                  `${guestText(locale, "giftRegistry.viewStore")} ${GIFT_REGISTRY_VIEW_STORE_ARROW}`,
                ),
              ),
              giftStoreQr(skin.gift.qr, store, locale),
            );
          }),
        );

  return skin.card(
    {
      key: "gift-registry",
      feature: "gift-registry",
      tab: guestText(locale, "skin.tab.giftRegistry"),
    },
    skin.heading.title(guestText(locale, "giftRegistry.title")),
    h(
      "p",
      { className: skin.text.hintClassName, style: skin.text.hintStyle },
      guestText(locale, "giftRegistry.hint"),
    ),
    stores,
    transfer === null
      ? null
      : h(
          "div",
          { "data-gift-transfer": "", className: skin.gift.transferClassName },
          h(
            "h4",
            { className: skin.gift.transferTitleClassName, style: skin.gift.nameStyle },
            guestText(locale, "giftRegistry.transferTitle"),
          ),
          h(
            "dl",
            { className: "mt-1" },
            h(
              "div",
              { className: skin.gift.rowStyleClass },
              h(
                "dt",
                { className: skin.gift.labelClassName, style: skin.gift.referenceStyle },
                guestText(locale, "giftRegistry.bank"),
              ),
              h(
                "dd",
                { className: skin.gift.valueClassName, style: skin.gift.referenceStyle },
                transfer.bank,
              ),
            ),
            h(
              "div",
              { className: skin.gift.rowStyleClass },
              h(
                "dt",
                { className: skin.gift.labelClassName, style: skin.gift.referenceStyle },
                guestText(locale, "giftRegistry.holder"),
              ),
              h(
                "dd",
                { className: skin.gift.valueClassName, style: skin.gift.referenceStyle },
                transfer.holder,
              ),
            ),
            h(
              "div",
              { className: skin.gift.rowStyleClass },
              h(
                "dt",
                { className: skin.gift.labelClassName, style: skin.gift.referenceStyle },
                guestText(locale, "giftRegistry.clabe"),
              ),
              h(
                "dd",
                {
                  id: clabeId,
                  className: skin.gift.clabeClassName,
                  style: skin.gift.referenceStyle,
                  // The compact digits the copy button hands over, which the row above shows grouped for reading.
                  "data-clabe": transfer.clabe,
                },
                clabeGroups(transfer.clabe),
              ),
            ),
          ),
          // The island takes the compact digits and the id of the element it selects, so both travel as plain strings.
          h(CopyClabeIsland, {
            clabe: transfer.clabe,
            clabeId,
            locale,
            ...(skin.gift.stampedCopy ? { stamped: true } : {}),
            ...(skin.gift.outlinedCopy ? { outlined: true } : {}),
            ...(skin.gift.scenesCopy ? { scenes: true } : {}),
          }),
        ),
    registry.envelopes
      ? h(
          "p",
          { className: skin.text.noteClassName, style: skin.text.noteStyle },
          guestText(locale, "giftRegistry.envelopes"),
        )
      : null,
    registry.note === null
      ? null
      : h("p", { className: skin.text.noteClassName, style: skin.text.noteStyle }, registry.note),
  );
}

/**
 * The place as the links and the map read it: the layout's words plus the point the owner confirmed for that address
 * field, when there is one (S1, S2). A place whose field stored no point keeps exactly the text links it had.
 */
function mapPlace(place: EventPlace, places: InvitationFeatures["places"]): MapPlace {
  const point = storedPlaceOf(places, place.field);

  return point === undefined
    ? place
    : { name: place.name, address: place.address, lat: point.lat, lng: point.lng };
}

/** The two «Cómo llegar» actions of one place, each with the accessible name that names its service. */
function placeLinks(
  skin: FeaturesPresentation,
  place: MapPlace,
  locale: Locale,
  preview: boolean,
  filled: boolean,
): ReactElement {
  const formats = guestFormats(locale);
  const maps = guestText(locale, "map.googleMaps");
  const waze = guestText(locale, "map.waze");
  const primary = skin.action(filled);
  const secondary = skin.action(false);

  return h(
    "div",
    { className: skin.text.actionsClassName },
    h(
      "a",
      {
        ...linkHref(googleMapsUrl(place), preview),
        target: "_blank",
        rel: "noopener noreferrer",
        "aria-label": formats.mapDirectionsAria(place.name, maps),
        ...primary.attrs,
        className: primary.className,
        ...primary.style,
      },
      ...actionContent(primary, maps),
    ),
    h(
      "a",
      {
        ...linkHref(wazeUrl(place), preview),
        target: "_blank",
        rel: "noopener noreferrer",
        "aria-label": formats.mapDirectionsAria(place.name, waze),
        ...secondary.attrs,
        className: secondary.className,
        ...secondary.style,
      },
      ...actionContent(secondary, waze),
    ),
  );
}

export function InvitationFeaturesBlock({
  features,
  facts,
  calendarHref,
  now,
  locale = "es",
  skin: requestedSkin,
  only,
  exclude,
}: InvitationFeaturesBlockProps): ReactElement | null {
  // Read the id before the early return, so the hook count never depends on the feature flags.
  const idPrefix = useId();

  if (!hasAnyFeature(features)) {
    return null;
  }

  // The presentation table of the skin the layout asked for: today's markup, or the paper inserts of the suite.
  const skin = presentationOf(requestedSkin);

  const start =
    features.countdown || features.calendar
      ? startInstant(facts.date, facts.time, features.timeZone)
      : undefined;
  // A preview marks every section with the plan that includes it (S5). A guest page carries no preview field at all,
  // so each block below is collected with the id a mark names it by and rendered exactly as it always was.
  const preview = features.preview === true;
  const sections: FeatureSection[] = [];
  const addSection = (id: FeatureSectionId | null, section: ReactElement): void => {
    sections.push({ id, section });
  };

  if (features.countdown && start !== undefined) {
    addSection(
      "countdown",
      skin.card(
        {
          key: "countdown",
          feature: "countdown",
          tab: guestText(locale, "skin.tab.countdown"),
          soft: true,
        },
        skin.heading.title(guestText(locale, "countdown.title")),
        h(CountdownIsland, {
          targetAt: start.toISOString(),
          timeZone: features.timeZone,
          initial: countdownParts(start, now ?? new Date(), features.timeZone),
          locale,
          ...(requestedSkin === undefined ? {} : { skin: requestedSkin }),
        }),
      ),
    );
  }

  // The plan of the day comes right after the countdown: what is left to wait for, and then what happens when it starts.
  if (features.itinerary !== undefined && features.itinerary.length > 0) {
    addSection("itinerary", itinerarySection(skin, features.itinerary, locale, preview));
  }

  // The gift registry follows the plan: where to look once a guest knows when the celebration starts (F2; L4.5).
  if (features.giftRegistryDetails !== undefined) {
    addSection(
      "gift-registry",
      giftRegistrySection(skin, features.giftRegistryDetails, idPrefix, locale, preview),
    );
  }

  // The lodging follows the gifts: where to sleep and how to move, once a guest knows the day and the presents (F4).
  if (features.lodging !== undefined && lodgingHasContent(features.lodging)) {
    addSection("lodging", lodgingSection(skin, features.lodging, locale, preview));
  }

  // The livestream follows: the one part of the day a guest who cannot attend still joins (F9; L12.5).
  if (features.livestream !== undefined && livestreamHasContent(features.livestream)) {
    addSection("livestream", livestreamSection(skin, features.livestream, locale, preview));
  }

  if (features.map) {
    const places = facts.places.map((place) => mapPlace(place, features.places));
    // One marker per place that has a confirmed point. A package without a point renders no map at all, and the links
    // stay the only way to the place, exactly as before this slice (S1, S2).
    const markers: MapMarker[] = facts.places.flatMap((place, index) => {
      const point = places[index];

      return point?.lat === undefined || point.lng === undefined
        ? []
        : [{ label: place.label, name: place.name, lat: point.lat, lng: point.lng }];
    });

    addSection(
      "map",
      skin.card(
        { key: "map", feature: "map", tab: guestText(locale, "skin.tab.map") },
        skin.heading.title(guestText(locale, "map.title")),
        h(
          "ul",
          { className: skin.map.listClassName },
          facts.places.map((place, index) =>
            h(
              "li",
              {
                key: `${place.label}-${place.name}`,
                "data-place": place.label,
                className: "flex flex-col",
              },
              h("p", { className: skin.map.labelClassName }, place.label),
              h("p", { className: skin.map.nameClassName, style: skin.map.nameStyle }, place.name),
              h(
                "p",
                { className: skin.map.addressClassName, style: skin.map.addressStyle },
                place.address,
              ),
              placeLinks(skin, places[index] ?? place, locale, preview, index === 0),
            ),
          ),
        ),
        markers.length === 0
          ? null
          : h(PlaceMapIsland, {
              places: markers,
              locale,
              ...(requestedSkin === undefined ? {} : { skin: requestedSkin }),
            }),
      ),
    );
  }

  if (features.calendar && start !== undefined) {
    const primary = skin.action(true);
    const secondary = skin.action(false);
    // The three premium skins open the calendar with the month of the celebration and a heart on its day (refine S3);
    // every other layout draws the card it has always drawn, because its look has no month calendar at all.
    const month = skin.month === undefined ? null : monthCalendar(facts.date, locale, skin.month);

    addSection(
      "calendar",
      skin.card(
        { key: "calendar", feature: "calendar", tab: guestText(locale, "skin.tab.calendar") },
        skin.heading.title(
          guestText(locale, month === null ? "calendar.title" : "calendar.grandDay"),
        ),
        month,
        h(
          "p",
          { className: skin.text.hintClassName, style: skin.text.hintStyle },
          guestText(locale, "calendar.hint"),
        ),
        h(
          "div",
          { className: skin.text.actionsClassName },
          h(
            "a",
            {
              ...linkHref(googleCalendarUrl(calendarEventFor(facts, start)), preview),
              target: "_blank",
              rel: "noopener noreferrer",
              ...primary.attrs,
              className: primary.className,
              ...primary.style,
            },
            ...actionContent(primary, guestText(locale, "calendar.google")),
          ),
          calendarHref === undefined || calendarHref === ""
            ? null
            : h(
                "a",
                {
                  ...linkHref(calendarHref, preview),
                  ...secondary.attrs,
                  className: secondary.className,
                  ...secondary.style,
                },
                ...actionContent(secondary, guestText(locale, "calendar.download")),
              ),
        ),
      ),
    );
  }

  if (features.whatsapp !== null) {
    const primary = skin.whatsapp.action;

    addSection(
      "whatsapp",
      skin.card(
        { key: "whatsapp", feature: "whatsapp", tab: guestText(locale, "skin.tab.whatsapp") },
        skin.heading.title(guestText(locale, "whatsapp.title")),
        h(
          "p",
          { className: skin.text.hintClassName, style: skin.text.hintStyle },
          guestText(locale, "whatsapp.hint"),
        ),
        h(
          "div",
          { className: skin.text.actionsClassName },
          h(
            "a",
            {
              ...linkHref(whatsappUrl(features.whatsapp.phone, facts.title, locale), preview),
              target: "_blank",
              rel: "noopener noreferrer",
              "aria-label": guestFormats(locale).whatsappAria(facts.title),
              ...primary.attrs,
              className: primary.className,
              ...primary.style,
            },
            ...actionContent(primary, guestText(locale, "whatsapp.action")),
          ),
        ),
      ),
    );
  }

  if (features.music !== null) {
    // One external link that names the service, never an embedded player: the guest page loads no third-party
    // script and the playlists a guest already owns keep their own session (S7). The cover the API stored is a plain
    // image the browser loads lazily from the provider's CDN, with no referrer (`referrerPolicy`), and no
    // cover renders today's card unchanged (S2). The elegant line hangs the same image on a record sleeve or on the
    // slim strip of its artboard, which is presentation and nothing else.
    const cover = features.music.coverUrl;
    const title = features.music.title;
    const primary = skin.music.action;
    const coverImage =
      cover === undefined
        ? null
        : h("img", {
            key: "cover",
            src: cover,
            // The dimensions a provider cover has, so the card reserves its space before the image arrives.
            width: 300,
            height: 300,
            loading: "lazy",
            alt: title ?? guestText(locale, "music.coverAlt"),
            // React's camel-case property for the `referrerpolicy` attribute: the CDN learns nothing about where
            // the guest came from (S2).
            referrerPolicy: "no-referrer",
            className: skin.music.coverClassName,
          });
    const sleeve = skin.music.sleeveClassName;
    const inside =
      coverImage ??
      (title === undefined
        ? h(
            "span",
            {
              key: "note",
              "aria-hidden": "true",
              className: "text-[2rem] leading-none text-(color:--inv-accent)",
            },
            "♪",
          )
        : h(
            "p",
            {
              key: "sleeve-title",
              className: skin.music.titleClassName,
              style: skin.music.titleStyle,
            },
            title,
          ));
    // A sleeve without a cover already carries the playlist's name, so it is not printed a second time under it.
    const titleLine =
      title === undefined || (sleeve !== null && cover === undefined)
        ? null
        : h(
            "p",
            { key: "title", className: skin.music.titleClassName, style: skin.music.titleStyle },
            title,
          );
    const openAction = h(
      "a",
      {
        ...linkHref(features.music.url, preview),
        target: "_blank",
        rel: "noopener noreferrer",
        ...primary.attrs,
        className: primary.className,
        ...primary.style,
      },
      ...actionContent(primary, musicButtonLabel(features.music.provider, locale)),
    );
    const strip = skin.music.strip;

    addSection(
      "music",
      skin.card(
        { key: "music", feature: "music", tab: guestText(locale, "skin.tab.music") },
        skin.heading.title(guestText(locale, "music.title")),
        ...(strip === undefined
          ? [
              ...(sleeve === null
                ? [coverImage]
                : [
                    h(
                      "div",
                      { key: "sleeve", "data-sleeve": "", className: sleeve },
                      skin.music.disc(),
                      h("div", { className: skin.music.sleeveInnerClassName }, inside),
                    ),
                  ]),
              titleLine,
              h(
                "p",
                { className: skin.text.hintClassName, style: skin.text.hintStyle },
                guestText(locale, "music.hint"),
              ),
              h("div", { className: skin.text.actionsClassName }, openAction),
            ]
          : [
              strip({ cover: coverImage, title, action: openAction }),
              h(
                "p",
                { className: skin.text.hintClassName, style: skin.text.hintStyle },
                guestText(locale, "music.hint"),
              ),
            ]),
      ),
    );
  }

  // The creator's own photos, before the guest's own cards: nothing to decide, so they never push an action away.
  if (features.gallery !== undefined && features.gallery.length > 0) {
    addSection("gallery", gallerySection(skin, features.gallery, locale, preview));
  }

  // The guest's own block first: their greeting and their seats, before anything else the invitation shows (G4). A
  // guest's personal link is not a catalog feature, so this block carries no plan mark.
  if (features.guest !== undefined) {
    addSection(
      null,
      skin.card(
        { key: "guest", feature: "guest", tab: guestText(locale, "skin.tab.guest") },
        h(
          "p",
          { className: skin.text.hintClassName, style: skin.text.hintStyle },
          features.guest.seats,
        ),
      ),
    );
  }

  // The guest's own cards come last, after everything they might need to decide: the answer first (M6 G3; S4), and the
  // wall of messages after it (F7; L10.5).
  if (features.rsvp !== undefined) {
    addSection(
      "rsvp",
      rsvpSection(skin, features.rsvp, features.timeZone, idPrefix, locale, preview),
    );
  }
  if (features.guest?.rsvp !== undefined) {
    addSection(
      null,
      guestRsvpSection(skin, features.guest.rsvp, features.timeZone, idPrefix, locale, preview),
    );
  }
  if (features.guest?.pass !== undefined) {
    // The venue is the last place the invitation shows: the reception when there is one, the only place otherwise.
    const pass = guestPassSection(
      skin,
      features.guest.pass,
      facts.places[facts.places.length - 1]?.name,
      locale,
    );

    if (pass !== null) {
      addSection("pass", pass);
    }
  }

  // The guests' own photos come next: the grid and its upload form, before the wall that closes the block (F8; L11.5).
  if (features.guestAlbum !== undefined) {
    addSection(
      "guestAlbum",
      guestAlbumSection(skin, features.guestAlbum, idPrefix, locale, preview),
    );
  }

  // Last of all: the wall of messages, which closes the block with its notes and its form (F7; L10.5).
  if (features.guestbook !== undefined) {
    addSection("guestbook", guestbookSection(skin, features.guestbook, idPrefix, locale, preview));
  }

  // One page can carry the features in more than one slot (S10): a layout hangs the playlist beside the hero with
  // `only`, and renders the rest with `exclude`. Naming nothing keeps every section, and a section the caller could not
  // name — the guest's own greeting and their answer card — is never dropped by `exclude`.
  const chosen =
    only === undefined && exclude === undefined
      ? sections
      : sections.filter((entry) => {
          if (only !== undefined && (entry.id === null || !only.includes(entry.id))) {
            return false;
          }

          return entry.id === null || exclude === undefined || !exclude.includes(entry.id);
        });

  // The one place the preview marks are applied (S5): a section with no mark, and every block of a render that carries
  // no marks at all, is passed through untouched, which is what keeps the guest page byte for byte as it was.
  const marks = features.previewMarks;
  const renderedSections =
    marks === undefined
      ? chosen.map((entry) => entry.section)
      : chosen.map((entry) => {
          const mark = entry.id === null ? undefined : marks[entry.id];

          return mark === undefined || entry.id === null
            ? entry.section
            : previewMarkedSection(skin, entry.id, mark, entry.section);
        });

  // A slot that ends up with nothing draws nothing at all, so a layout never leaves an empty block between two sections.
  if (renderedSections.length === 0) {
    return null;
  }

  // A part render is a group of sections, not a second features block: it draws no heading and no block decoration, so
  // the page reads one title over the whole block and the layout is free to place the part wherever its design wants.
  // The layouts of the elegant line place this part beside the hero, which is why it keeps a section marker of its own.
  if (only !== undefined) {
    return h(
      "div",
      {
        "data-section": "features-part",
        ...skin.block.attrs,
        className: skin.block.className,
      },
      ...renderedSections,
    );
  }

  return h(
    "section",
    {
      "data-section": "features",
      "aria-labelledby": `${idPrefix}-features`,
      ...skin.block.attrs,
      className: skin.block.className,
    },
    h(
      "h2",
      {
        id: `${idPrefix}-features`,
        className: skin.block.titleClassName,
        style: skin.block.titleStyle,
      },
      features.guest?.greeting ?? guestText(locale, "block.heading"),
    ),
    skin.block.decoration,
    renderedSections,
  );
}
