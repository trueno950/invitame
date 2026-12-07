import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { InvitationFeaturesBlock } from "../../app/_components/invitation-features/invitation-features-block.ts";
import { guestText } from "../i18n/guest-texts.ts";
import type { Locale } from "../i18n/locale.ts";
import { BABY_SHOWER_THEMES } from "../renderers/baby-shower-themes.ts";
import { BAPTISM_THEMES } from "../renderers/baptism-themes.ts";
import { BIRTHDAY_THEMES } from "../renderers/birthday-themes.ts";
import { ELEGANT_THEMES } from "../renderers/elegant-themes.ts";
import { findRenderer, listRendererKeys } from "../renderers/registry.ts";
import { type EventFacts, eventFactsFor } from "./event-facts.ts";
import { guestAlbumCount } from "./guest-album.ts";
import {
  FEATURE_SECTION_IDS,
  type InvitationFeatures,
  type RsvpFormAction,
} from "./invitation-features.ts";
import { type ItineraryMoment, itineraryDirectionsUrl } from "./itinerary.ts";
import { type LodgingHotel, lodgingDirectionsUrl } from "./lodging.ts";
import { googleMapsUrl, wazeUrl } from "./map-links.ts";
import type { StoredPlaces } from "./place-point.ts";
import { whatsappUrl } from "./whatsapp.ts";

/*
 * The fast matrix of the feature assurance (S2, S5): every renderer key the registry publishes, rendered through the
 * registry itself with every guest feature switched on, in Spanish and in English. One render per key per locale proves
 * that the layout draws each section `FEATURE_SECTION_IDS` names, that the reply, guestbook, and album forms carry the
 * same actions and field names as the default skin, that every external link points at the owner's own values, and that
 * the render throws nothing and prints no React warning (a duplicate `key` is the one this matrix exists to catch).
 *
 * The fixture is deliberately rich — countdown, plan of the day, structured gift registry with a store, a transfer, and
 * envelopes, lodging with transport, a livestream with and without a video id, a map with confirmed points, calendar,
 * WhatsApp, playlist, gallery, the open reply card, a guest's own page with their pass, the guestbook, and the album —
 * because a feature that only works when it is alone is a feature that breaks on a real invitation.
 */

const LOCALES: readonly Locale[] = ["es", "en"];

const SLUG = "invitacion-k7m2qx";
const GUEST_TOKEN = "AbCdEfGhIjKlMnOpQrStUv";
const CALENDAR_HREF = `/i/${SLUG}/calendario.ics`;
const NOW = new Date("2026-12-01T18:00:00Z");
const PHONE = "+525512345678";

// The four server actions of the fixture, cast the way the guest page hands them to a form: the matrix compares the
// attribute each skin prints, so a value here is the action the browser would post to.
const RSVP_ACTION = `/i/${SLUG}/rsvp` as unknown as RsvpFormAction;
const GUEST_RSVP_ACTION = `/i/${SLUG}/rsvp/${GUEST_TOKEN}` as unknown as RsvpFormAction;
const GUESTBOOK_ACTION = `/i/${SLUG}/libro` as unknown as RsvpFormAction;
const ALBUM_ACTION = `/i/${SLUG}/album` as unknown as RsvpFormAction;

const PLAYLIST_URL = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M";
const GALLERY_PHOTOS = [
  { url: "https://cdn.invitame.mx/foto-1.jpg", width: 1200, height: 800, alt: "Los anfitriones" },
  { url: "https://cdn.invitame.mx/foto-2.jpg", width: 800, height: 1200, alt: null },
  { url: "https://cdn.invitame.mx/foto-3.jpg", width: 1000, height: 1000, alt: null },
] as const;
const ALBUM_PHOTO = {
  url: "https://cdn.invitame.mx/album-1.jpg",
  uploaderName: "Tía Rosa",
} as const;
const ALBUM_COUNT = 4;
const GIFT_STORES = [
  {
    name: "Liverpool",
    reference: "Evento 51234567",
    url: "https://mesaderegalos.liverpool.com.mx/milestaderegalos/51234567",
  },
  { name: "Amazon", url: "https://www.amazon.com.mx/wedding/ana-y-luis" },
] as const;
const CLABE = "012180000123456782";
const HOTELS: readonly LodgingHotel[] = [
  {
    name: "Hotel Misión",
    distance: "A 5 min",
    price: "Desde $1,450 por noche",
    groupCode: "BODA-AYL",
    bookingUrl: "https://hotelmision.example.com/reserva",
    address: "Av. Juárez 120, Centro",
  },
  { name: "Hotel Jardín", distance: "A 10 min", address: "Calle Hidalgo 45, Centro" },
];
const LIVESTREAM_URL = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const LIVESTREAM_VIDEO_ID = "dQw4w9WgXcQ";
const LIVESTREAM_WITHOUT_VIDEO_URL = "https://stream.example.com/en-vivo";
const THIRD_MOMENT_ADDRESS = "Salón Jardín Las Rosas, Ciudad de México";

// One content snapshot per occasion, the shape each renderer's own parser reads. The gift registry text is absent on
// purpose: the API withholds it while the structured registry shows (F2; L4.3), so the card the block draws is the one
// a published invitation carries.
const BIRTHDAY_CONTENT = {
  celebrantName: "Mateo",
  age: 7,
  date: "2027-05-15",
  time: "16:30",
  location: "Jardín Los Arcos",
  address: "Av. de las Flores 214, Ciudad de México",
  mainPhoto: "https://example.com/mateo.jpg",
  message: "¡Ven a celebrar conmigo!",
};

const BABY_SHOWER_CONTENT = {
  hosts: "Mariana y Lucía Ruiz",
  babyName: "Sofía",
  genderReveal: true,
  date: "2027-05-15",
  time: "12:00",
  location: "Jardín Las Palmas",
  address: "Av. de los Cedros 88, Ciudad de México",
  rsvpContact: "Confirma con Mariana al 55 1234 5678",
  message: "¡Te esperamos para celebrar la llegada de Sofía!",
  mainPhoto: "https://example.com/sofia.jpg",
};

const BAPTISM_CONTENT = {
  celebrantName: "Emilia",
  date: "2027-05-15",
  parents: "Diego y Valentina Ortiz",
  godparents: "Andrés Ortiz y Camila Reyes",
  ceremonyPlace: "Parroquia San Miguel",
  ceremonyAddress: "Calle Hidalgo 45, Centro, Querétaro",
  ceremonyTime: "11:00",
  receptionPlace: "Casa de los abuelos",
  receptionAddress: "Av. de los Fresnos 210, Querétaro",
  receptionTime: "13:30",
  rsvpContact: "Confirma con Valentina al 55 9876 5432",
  message: "Acompáñanos a dar la bienvenida a Emilia.",
  mainPhoto: "https://example.com/emilia.jpg",
};

const XV_CONTENT = {
  celebrantName: "Valentina Ramírez",
  date: "2027-05-15",
  parents: "Miguel Ramírez Alcántara\nAdriana Solís de Ramírez",
  honorSponsors: "Joaquín Esquivel del Valle\nMariana Robles de Esquivel",
  ceremonyPlace: "Parroquia de San Agustín",
  ceremonyAddress: "Calle de los Fresnos 132, Ciudad de México",
  ceremonyTime: "18:00",
  receptionPlace: "Jardín de los Olivos",
  receptionAddress: "Camino Real a Santa Fe 41, Ciudad de México",
  receptionTime: "20:30",
  dressCode: "Formal · etiqueta",
  message: "Hay días que se esperan toda una vida.",
  rsvpContact: "Adriana Solís · 55 8120 4471",
  mainPhoto: "https://example.com/valentina.jpg",
};

const WEDDING_CONTENT = {
  coupleNameOne: "Ana Sofía",
  coupleNameTwo: "Daniel",
  date: "2027-05-15",
  firstFamilyParents: "Roberto Sánchez y Elena Vargas",
  secondFamilyParents: "Jorge Medina y Lucía Peña",
  ceremonyPlace: "Parroquia de Santa Ana",
  ceremonyAddress: "Av. Juárez 120, Centro, Querétaro",
  ceremonyTime: "17:00",
  receptionPlace: "Hacienda San Gabriel",
  receptionAddress: "Camino a la Hacienda 8, Querétaro",
  receptionTime: "19:30",
  dressCode: "Formal",
  message: "Nos encantaría celebrar contigo.",
  rsvpContact: "Confirma con Ana Sofía al 55 1234 5678",
  mainPhoto: "https://example.com/boda.svg",
};

/** One renderer of the registry, with the content its parser reads and the theme the matrix renders it with. */
interface RendererCase {
  readonly key: string;
  readonly theme: string;
  readonly content: Record<string, unknown>;
  /**
   * Whether the layout asks the block for one of the three premium skins. Those directions hang the playlist in its own
   * part beside the hero (refine S4, S10), so their page carries the second section marker and the music moves up.
   */
  readonly musicPart: boolean;
}

const CASES: readonly RendererCase[] = [
  {
    key: "birthday-map-01",
    theme: BIRTHDAY_THEMES[0],
    content: BIRTHDAY_CONTENT,
    musicPart: false,
  },
  {
    key: "birthday-poster-01",
    theme: BIRTHDAY_THEMES[0],
    content: BIRTHDAY_CONTENT,
    musicPart: false,
  },
  {
    key: "birthday-story-01",
    theme: BIRTHDAY_THEMES[0],
    content: BIRTHDAY_CONTENT,
    musicPart: false,
  },
  {
    key: "baby-shower-classic-01",
    theme: BABY_SHOWER_THEMES[0],
    content: BABY_SHOWER_CONTENT,
    musicPart: false,
  },
  {
    key: "baptism-classic-01",
    theme: BAPTISM_THEMES[0],
    content: BAPTISM_CONTENT,
    musicPart: false,
  },
  { key: "baptism-arch-01", theme: ELEGANT_THEMES[0], content: BAPTISM_CONTENT, musicPart: false },
  {
    key: "baptism-ornamental-01",
    theme: ELEGANT_THEMES[0],
    content: BAPTISM_CONTENT,
    musicPart: false,
  },
  { key: "xv-editorial-01", theme: ELEGANT_THEMES[0], content: XV_CONTENT, musicPart: true },
  {
    key: "wedding-editorial-01",
    theme: ELEGANT_THEMES[0],
    content: WEDDING_CONTENT,
    musicPart: true,
  },
  { key: "xv-stationery-01", theme: ELEGANT_THEMES[0], content: XV_CONTENT, musicPart: true },
  {
    key: "wedding-stationery-01",
    theme: ELEGANT_THEMES[0],
    content: WEDDING_CONTENT,
    musicPart: true,
  },
  { key: "xv-scenes-01", theme: ELEGANT_THEMES[0], content: XV_CONTENT, musicPart: true },
  { key: "wedding-scenes-01", theme: ELEGANT_THEMES[0], content: WEDDING_CONTENT, musicPart: true },
];

/**
 * The celebration one renderer shows, read through that renderer's own facts function in the language the page
 * renders: the greeting of the WhatsApp link and the places' labels follow it, so both locales are read here.
 */
function factsOf(entry: RendererCase, locale: Locale = "es"): EventFacts {
  const facts = eventFactsFor(entry.key, entry.content, [], locale);

  assert.ok(facts !== undefined, `${entry.key} has event facts`);

  return facts;
}

/**
 * The confirmed point of every address field the celebration names (S1, S2), so both map links ask for coordinates and
 * the map island draws a marker. The label is the text the field holds, which is the pair the API confirms.
 */
function pointsOf(facts: EventFacts): StoredPlaces {
  const places: Record<
    string,
    { readonly label: string; readonly lat: number; readonly lng: number }
  > = {};

  facts.places.forEach((place, index) => {
    places[place.field] = {
      label: place.address,
      lat: 20.5 + index / 100,
      lng: -100.3 - index / 100,
    };
  });

  return places;
}

/** The plan of the day: the two places of the celebration and a third moment that carries only its address. */
function momentsOf(facts: EventFacts): readonly ItineraryMoment[] {
  const [first, second] = facts.places;

  return [
    ...(first === undefined
      ? []
      : [{ time: "17:00", title: "Bienvenida", place: first.name, address: first.address }]),
    { time: "18:30", title: "Fotos y brindis" },
    ...(second === undefined
      ? [{ time: "19:30", title: "Recepción", address: THIRD_MOMENT_ADDRESS }]
      : [
          { time: "19:00", title: "Recepción", place: second.name, address: second.address },
          { time: "21:00", title: "Fiesta", address: THIRD_MOMENT_ADDRESS },
        ]),
  ];
}

/** Every guest-visible feature of the product, switched on, for one celebration (S2). */
function richFeatures(facts: EventFacts): InvitationFeatures {
  return {
    timeZone: "America/Mexico_City",
    countdown: true,
    map: true,
    calendar: true,
    whatsapp: { phone: PHONE },
    music: {
      url: PLAYLIST_URL,
      provider: "spotify",
      title: "Nuestra lista",
      coverUrl: "https://i.scdn.co/image/ab67706f00000002f04528c743e20039ac4eff07",
    },
    giftRegistry: true,
    giftRegistryDetails: {
      stores: [...GIFT_STORES],
      transfer: { bank: "BBVA", holder: "Ana Martínez", clabe: CLABE },
      envelopes: true,
      note: "Gracias por acompañarnos.",
    },
    gallery: [...GALLERY_PHOTOS],
    itinerary: momentsOf(facts),
    lodging: {
      hotels: [...HOTELS],
      transport: "Habrá transporte del hotel al evento y de regreso.",
    },
    livestream: {
      url: LIVESTREAM_URL,
      videoId: LIVESTREAM_VIDEO_ID,
      note: "La transmisión empieza a la misma hora que la ceremonia.",
    },
    places: pointsOf(facts),
    rsvp: {
      slug: SLUG,
      partyLimit: 4,
      deadline: null,
      closed: false,
      action: RSVP_ACTION,
    },
    guest: {
      greeting: "Hola, Ana",
      seats: "Tienes 3 lugares reservados a tu nombre.",
      rsvp: {
        slug: SLUG,
        token: GUEST_TOKEN,
        seats: 3,
        partySizes: [1, 2, 3],
        answer: { attending: true, partySize: 2 },
        companions: [{ name: "Jorge", child: false }],
        dietaryNotes: "Sin nueces",
        message: "",
        deadline: null,
        closed: false,
        action: GUEST_RSVP_ACTION,
      },
      pass: {
        checkInUrl: `http://localhost:3000/cuenta/acceso/${SLUG}/${GUEST_TOKEN}`,
        name: "Familia Gómez",
        tableLabel: "7",
        people: 2,
      },
    },
    guestAlbum: {
      slug: SLUG,
      photos: [ALBUM_PHOTO],
      count: ALBUM_COUNT,
      closed: false,
      guestToken: GUEST_TOKEN,
      action: ALBUM_ACTION,
    },
    guestbook: {
      slug: SLUG,
      entries: [
        { authorName: "Tía Rosa", message: "¡Que este día sea tan hermoso como tú!" },
        { authorName: "Sofía y Jorge", message: "Nos vemos en la pista." },
      ],
      closed: false,
      action: GUESTBOOK_ACTION,
    },
  };
}

/** The URLs the fixture stores, as the browser reads them back from the markup. */
function expectedUrls(facts: EventFacts, locale: Locale): readonly string[] {
  const points = pointsOf(facts);
  const placeLinks = facts.places.flatMap((place) => {
    const point = points[place.field];
    const mapPlace =
      point === undefined
        ? { name: place.name, address: place.address }
        : { name: place.name, address: place.address, lat: point.lat, lng: point.lng };

    return [googleMapsUrl(mapPlace), wazeUrl(mapPlace)];
  });

  return [
    CALENDAR_HREF,
    whatsappUrl(PHONE, facts.title, locale),
    PLAYLIST_URL,
    LIVESTREAM_URL,
    ...GALLERY_PHOTOS.map((photo) => photo.url),
    ALBUM_PHOTO.url,
    ...GIFT_STORES.map((store) => store.url),
    ...HOTELS.flatMap((hotel) => [
      ...(hotel.bookingUrl === undefined ? [] : [hotel.bookingUrl]),
      ...(hotel.address === undefined ? [] : [lodgingDirectionsUrl(hotel.address)]),
    ]),
    ...momentsOf(facts).flatMap((moment) =>
      moment.address === undefined ? [] : [itineraryDirectionsUrl(moment.address)],
    ),
    ...placeLinks,
  ];
}

/** One attribute of a static tag, read case-insensitively the way a browser reads it. */
function attributeOf(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag)?.[1];
}

/** How many times a piece of markup appears in a render. */
function count(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

/** The `data-feature` ids in document order, without the transport card that belongs to the lodging section. */
function featureOrder(html: string): string[] {
  return [...html.matchAll(/data-feature="([^"]+)"/g)]
    .map((match) => match[1] ?? "")
    .filter((id) => id !== "lodging-transport");
}

/** One section's slice of a render: from its own marker to the next one. */
function sectionSlices(html: string): Map<string, string> {
  const markers = [...html.matchAll(/data-feature="([^"]+)"/g)].map((match) => ({
    id: match[1] ?? "",
    at: match.index ?? 0,
  }));
  const slices = new Map<string, string>();

  for (const [index, marker] of markers.entries()) {
    if (slices.has(marker.id)) {
      continue;
    }
    slices.set(marker.id, html.slice(marker.at, markers[index + 1]?.at ?? html.length));
  }

  return slices;
}

/** Every `href` of a render, with the entities React escaped so it can be compared to the stored URL. */
function hrefsOf(html: string): string[] {
  return [...html.matchAll(/href="([^"]*)"/g)].map((match) =>
    (match[1] ?? "")
      .replaceAll("&quot;", '"')
      .replaceAll("&#x27;", "'")
      .replaceAll("&#39;", "'")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&amp;", "&"),
  );
}

/** The name of every control of one form, in document order. */
function controlNames(markup: string): readonly string[] {
  return (markup.match(/<(?:input|select|textarea)\b[^>]*>/g) ?? []).map(
    (tag) => attributeOf(tag, "name") ?? "",
  );
}

interface FormFacts {
  readonly action: string | undefined;
  readonly names: readonly string[];
}

/** Every form of a render with its action and the field names it posts, keyed by the marker that names it. */
function formsOf(html: string): ReadonlyArray<readonly [string, FormFacts]> {
  const forms = new Map<string, FormFacts>();

  for (const match of html.matchAll(/<form\b[^>]*data-([a-z-]+)-form[^>]*>[\s\S]*?<\/form>/g)) {
    const markup = match[0];
    const open = markup.slice(0, markup.indexOf(">") + 1);

    forms.set(match[1] ?? "", { action: attributeOf(open, "action"), names: controlNames(markup) });
  }

  return [...forms.entries()].sort(([first], [second]) => first.localeCompare(second));
}

interface Rendered {
  readonly html: string;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

/**
 * One render with `console.error` and `console.warn` captured: React reports an invalid DOM property, an unknown prop,
 * and every other warning a guest page must never print through them (S2, S5). React 19's server renderer does not
 * emit the client-side duplicate-`key` warning, so that class is covered by the two assertions beside this capture: the
 * markup must draw each named section and each list item exactly as many times as the fixture stores them.
 */
function renderQuietly(label: string, element: ReactElement): Rendered {
  const errors: string[] = [];
  const warnings: string[] = [];
  const consoleError = console.error;
  const consoleWarn = console.warn;

  console.error = (...args: unknown[]) => {
    errors.push(args.map((argument) => String(argument)).join(" "));
  };
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map((argument) => String(argument)).join(" "));
  };
  try {
    return { html: renderToStaticMarkup(element), errors, warnings };
  } catch (cause) {
    throw new Error(`${label} threw while rendering`, { cause });
  } finally {
    console.error = consoleError;
    console.warn = consoleWarn;
  }
}

/** The same features through the default skin of the block: the baseline the premium skins must not drift from. */
function defaultSkin(entry: RendererCase, features: InvitationFeatures, locale: Locale): string {
  return renderToStaticMarkup(
    createElement(InvitationFeaturesBlock, {
      features,
      facts: factsOf(entry),
      calendarHref: CALENDAR_HREF,
      now: NOW,
      locale,
    }),
  );
}

/** The renderer the registry publishes for one fixture, which is the only path a published page takes. */
function rendererOf(
  entry: RendererCase,
): (props: {
  readonly configuration: unknown;
  readonly content: unknown;
  readonly features?: InvitationFeatures;
  readonly calendarHref?: string;
  readonly locale?: Locale;
}) => ReactElement {
  const Renderer = findRenderer(entry.key);

  assert.ok(Renderer !== undefined, `${entry.key} is a registered renderer`);

  return Renderer;
}

describe("the guest feature matrix of every renderer (S2, S5)", () => {
  it("checks exactly the renderer keys the registry publishes", () => {
    assert.deepEqual(CASES.map((entry) => entry.key).sort(), [...listRendererKeys()].sort());
  });

  for (const entry of CASES) {
    it(`${entry.key} draws every guest feature with working links and forms in es and en`, () => {
      const Renderer = rendererOf(entry);
      const baselineOrder = featureOrder(
        defaultSkin(entry, richFeatures(factsOf(entry)), "es"),
      ).filter((id) => id !== "music");

      for (const locale of LOCALES) {
        const label = `${entry.key} (${locale})`;
        const facts = factsOf(entry, locale);
        const features = richFeatures(facts);
        const { html, errors, warnings } = renderQuietly(
          label,
          createElement(Renderer, {
            configuration: { componentKey: entry.key, theme: entry.theme },
            content: entry.content,
            features,
            calendarHref: CALENDAR_HREF,
            locale,
          }),
        );

        assert.deepEqual(errors, [], `${label}: React errors`);
        assert.deepEqual(warnings, [], `${label}: React warnings`);

        // Every section the product names, exactly once: a duplicate would mean two slots drew the same feature, and a
        // dropped one would mean a guest never sees it.
        for (const id of FEATURE_SECTION_IDS) {
          assert.equal(count(html, `data-feature="${id}"`), 1, `${label}: ${id}`);
        }
        assert.equal(count(html, 'data-feature="guest"'), 1, `${label}: guest card`);
        assert.equal(count(html, 'data-feature="guest-rsvp"'), 1, `${label}: guest answer card`);

        // The block itself is one section of the page, and the premium directions give the playlist its own part.
        assert.equal(count(html, 'data-section="features"'), 1, `${label}: features block`);
        assert.equal(
          count(html, 'data-section="features-part"'),
          entry.musicPart ? 1 : 0,
          `${label}: music part`,
        );
        const featuresAt = html.indexOf('data-section="features"');
        const musicAt = html.indexOf('data-feature="music"');
        assert.ok(musicAt >= 0, `${label}: music`);
        if (entry.musicPart) {
          assert.ok(
            html.indexOf('data-section="features-part"') < musicAt && musicAt < featuresAt,
            `${label}: the playlist is drawn once, beside the hero`,
          );
        } else {
          assert.ok(featuresAt < musicAt, `${label}: the playlist stays inside the block`);
        }

        // The rest of the block keeps the order and the sections of the default skin.
        assert.deepEqual(
          featureOrder(html).filter((id) => id !== "music"),
          baselineOrder,
          `${label}: section order`,
        );

        // The forms a guest acts with: the same actions and the same field names as the default skin, pinned so a skin
        // that renames a field or drops an action fails here instead of on a published invitation.
        const forms = formsOf(html);
        assert.deepEqual(forms, formsOf(defaultSkin(entry, features, locale)), `${label}: forms`);
        const actions = new Map(forms.map(([id, form]) => [id, form.action]));
        assert.equal(actions.get("rsvp"), RSVP_ACTION, `${label}: reply action`);
        assert.equal(actions.get("guest-rsvp"), GUEST_RSVP_ACTION, `${label}: guest reply action`);
        assert.equal(actions.get("guestbook"), GUESTBOOK_ACTION, `${label}: guestbook action`);
        assert.equal(actions.get("guest-album"), ALBUM_ACTION, `${label}: album action`);
        // The fields each card posts, pinned absolutely: the reply names the party and its companions, the guest's
        // answer names their token, the book and the album carry their own fields, in the order the API reads them.
        const fieldNames = new Map(forms.map(([id, form]) => [id, form.names]));
        assert.deepEqual(
          fieldNames.get("rsvp"),
          [
            "slug",
            "honeypot",
            "name",
            "attending",
            "attending",
            "partySize",
            "companionName-1",
            "companionChild-1",
            "companionName-2",
            "companionChild-2",
            "companionName-3",
            "companionChild-3",
            "dietaryNotes",
            "phone",
            "message",
          ],
          `${label}: reply fields`,
        );
        assert.deepEqual(
          fieldNames.get("guest-rsvp"),
          [
            "slug",
            "token",
            "attending",
            "attending",
            "partySize",
            "companionName-1",
            "companionChild-1",
            "companionName-2",
            "companionChild-2",
            "dietaryNotes",
            "message",
          ],
          `${label}: guest reply fields`,
        );
        assert.deepEqual(
          fieldNames.get("guestbook"),
          ["slug", "honeypot", "authorName", "message"],
          `${label}: guestbook fields`,
        );
        assert.deepEqual(
          fieldNames.get("guest-album"),
          ["slug", "guestToken", "file", "uploaderName"],
          `${label}: album fields`,
        );

        // The page mounts the block in one slot, or in two on the premium directions: no DOM id may repeat, and every
        // label must point at the control it names, so the forms work with a screen reader and with no client script.
        const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1] ?? "");
        assert.equal(new Set(ids).size, ids.length, `${label}: duplicate DOM ids`);
        const labelled = [...html.matchAll(/<label[^>]*\sfor="([^"]+)"/g)].map(
          (match) => match[1] ?? "",
        );
        assert.ok(labelled.length >= 10, `${label}: labelled controls`);
        for (const target of labelled) {
          assert.ok(ids.includes(target), `${label}: label for ${target}`);
        }

        // Every external link points at the value the fixture stores, in the language of the page.
        const hrefs = new Set(hrefsOf(html));
        for (const url of expectedUrls(facts, locale)) {
          assert.ok(hrefs.has(url), `${label}: missing ${url}`);
        }
        assert.ok(
          [...hrefs].some((href) =>
            href.startsWith("https://calendar.google.com/calendar/render?action=TEMPLATE&text="),
          ),
          `${label}: Google Calendar link`,
        );

        // The cards around the links: the registry, the hotels, the timeline, the map, the gallery, the wall, the album,
        // and the guest's own pass each draw the data the API gated.
        const sections = sectionSlices(html);
        assert.equal(count(html, "data-gift-store="), GIFT_STORES.length, `${label}: stores`);
        assert.equal(count(html, "data-gift-transfer"), 1, `${label}: transfer`);
        assert.ok(html.includes(`data-clabe="${CLABE}"`), `${label}: CLABE`);
        assert.ok(html.includes(`data-copy-clabe="${CLABE}"`), `${label}: copy button`);
        assert.ok(
          html.includes(guestText(locale, "giftRegistry.envelopes")),
          `${label}: envelopes`,
        );
        assert.equal(count(html, "data-hotel="), HOTELS.length, `${label}: hotels`);
        assert.equal(count(html, 'data-feature="lodging-transport"'), 1, `${label}: transport`);
        assert.equal(count(html, "data-moment="), momentsOf(facts).length, `${label}: moments`);
        assert.equal(
          count(sections.get("map") ?? "", 'data-place="'),
          facts.places.length,
          `${label}: places`,
        );
        assert.equal(count(html, "data-place-map"), 1, `${label}: map island`);
        assert.equal(count(html, "data-gallery-grid"), 1, `${label}: gallery`);
        assert.equal(count(html, 'data-guestbook-note=""'), 2, `${label}: guestbook notes`);
        assert.equal(count(html, "data-guest-album-grid"), 1, `${label}: album grid`);
        assert.ok(html.includes(guestAlbumCount(ALBUM_COUNT, locale)), `${label}: album count`);

        // The pass: the QR is drawn on the server, and the ticket prints the table and the people in words.
        const pass = sections.get("pass") ?? "";
        assert.ok(pass.includes('src="data:image/svg+xml,'), `${label}: pass QR`);
        assert.ok(pass.includes("Familia Gómez"), `${label}: pass name`);
        assert.ok(pass.includes(guestText(locale, "guestPage.passTable")), `${label}: pass table`);
        assert.ok(
          pass.includes(guestText(locale, "guestPage.passPeople")),
          `${label}: pass people`,
        );
        assert.ok(html.includes("Tienes 3 lugares reservados a tu nombre."), `${label}: seats`);
      }
    });

    it(`${entry.key} draws the livestream as the facade with a video id and as a link without one, in es and en`, () => {
      const Renderer = rendererOf(entry);

      for (const locale of LOCALES) {
        const label = `${entry.key} (${locale}) livestream`;
        const base = richFeatures(factsOf(entry, locale));

        // A YouTube link the API resolved draws the click-to-load facade, and nothing is framed before the tap.
        const framed = renderQuietly(
          label,
          createElement(Renderer, {
            configuration: { componentKey: entry.key, theme: entry.theme },
            content: entry.content,
            features: base,
            calendarHref: CALENDAR_HREF,
            locale,
          }),
        );
        const withPlayer = framed.html;

        assert.deepEqual(framed.errors, [], `${label}: React errors`);
        assert.deepEqual(framed.warnings, [], `${label}: React warnings`);
        assert.equal(count(withPlayer, 'data-feature="livestream"'), 1, `${label}: section`);
        assert.equal(count(withPlayer, 'data-livestream-player="facade"'), 1, `${label}: facade`);
        assert.doesNotMatch(withPlayer, /<iframe/i, `${label}: nothing framed before the tap`);
        assert.ok(hrefsOf(withPlayer).includes(LIVESTREAM_URL), `${label}: stream link`);

        // A link this deployment does not embed keeps the card and offers only the action.
        const linked = renderQuietly(
          label,
          createElement(Renderer, {
            configuration: { componentKey: entry.key, theme: entry.theme },
            content: entry.content,
            features: {
              ...base,
              livestream: {
                url: LIVESTREAM_WITHOUT_VIDEO_URL,
                videoId: null,
                note: null,
              },
            },
            calendarHref: CALENDAR_HREF,
            locale,
          }),
        );
        const withoutPlayer = linked.html;

        assert.deepEqual(linked.errors, [], `${label}: React errors`);
        assert.deepEqual(linked.warnings, [], `${label}: React warnings`);
        assert.equal(count(withoutPlayer, 'data-feature="livestream"'), 1, `${label}: section`);
        assert.doesNotMatch(withoutPlayer, /data-livestream-player/, `${label}: no facade`);
        assert.doesNotMatch(withoutPlayer, /<iframe/i, `${label}: no frame`);
        assert.ok(
          hrefsOf(withoutPlayer).includes(LIVESTREAM_WITHOUT_VIDEO_URL),
          `${label}: stream link`,
        );
      }
    });
  }
});
