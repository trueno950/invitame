import { deflateSync } from "node:zlib";

import type { Page } from "@playwright/test";

import { EDITOR_COPY, FEATURE_COPY, GUEST_COPY, MEDIA_COPY } from "../../lib/customer/copy.ts";
import { guestFormats } from "../../lib/i18n/guest-texts.ts";
import type { Locale } from "../../lib/i18n/locale.ts";
import { openEditorSection, waitForSaved } from "./customer.ts";
import type { InvitationDesign, PublishedInvitation } from "./invitation-fixture.ts";

/**
 * The fixture of the four presentation paths the browser proof covers (feature-assurance S3, L2): the default line
 * («Mapa», `birthday-map-01`), «Papelería en capas» (`wedding-stationery-01`), «Editorial de lujo»
 * (`xv-editorial-01`), and «Escenas inmersivas» (`wedding-scenes-01`).
 *
 * Each skin names the design it creates through the labels the chooser publishes, the content the design's own schema
 * requires, and the celebration facts its layout reads back: the two places the map points at, the title the calendar
 * names, and whether the countdown of that presentation counts the seconds. Nothing here selects a code path by a
 * renderer key: the catalog publishes the designs and these journeys only choose one of them.
 *
 * The features are configured the way an owner configures them: through the production editor's «Funciones» and
 * «Asistencia» tabs, one autosaved field at a time, and through the «Fotos» tab for the owner's own gallery. No test
 * reaches the API directly, so the package gate, the autosave, and the stored shape are part of what the proof covers.
 */

/** The zone every skin invitation stores: the one the countdown and the calendar read, and the one the tests expect. */
export const SKIN_TIME_ZONE = "America/Mexico_City";

/**
 * The day every skin celebration starts. It stays far enough ahead that the countdown keeps counting days for the whole
 * run of the suite, so the one assertion that reads its numbers never depends on how long the suite takes.
 */
export const SKIN_DATE = "2027-06-12";

/** One place of a celebration: the name and the address the map's two links are built from. */
export interface SkinPlace {
  readonly name: string;
  readonly address: string;
}

/** One presentation path the browser proof covers. */
export interface InvitationSkin {
  /** The name of the path, as the spec file and its describe block read it. */
  readonly name: string;
  /** The design the chooser creates, with every field its schema requires. */
  readonly design: InvitationDesign;
  /** The places the layout reads from that content: the map points at them and the calendar names the first one. */
  readonly places: readonly SkinPlace[];
  /** The title the calendar's `SUMMARY` carries, in the words the guest page's own facts build it. */
  readonly summary: string;
  /** The start hour of the celebration, as `HH:MM`. */
  readonly time: string;
  /**
   * Whether this presentation's countdown counts the seconds (refine S2): the three premium skins do, and the default
   * line keeps the days, hours, and minutes it has always shown.
   */
  readonly countsSeconds: boolean;
  /** The celebrant or the couple the opening animation's card prints. */
  readonly celebrant: string;
}

/** The Spanish locale every guest page of this suite renders, so the fixed words are read from the dictionary. */
export const SKIN_LOCALE: Locale = "es";

/** The words the guest features carry, read from the same dictionary the guest page reads. */
const formats = guestFormats(SKIN_LOCALE);

/** The default line's celebration: «Mapa», `birthday-map-01`, with the eight facts the birthday schema requires. */
const BIRTHDAY_PLACES: readonly SkinPlace[] = [
  { name: "Jardín Los Pinos", address: "Calle Reforma 123, Centro" },
];

/** The wedding content both premium wedding directions read: the couple, two places, and the details that follow. */
const WEDDING_CONTENT: readonly (readonly [string, string])[] = [
  ["coupleNameOne", "Ana"],
  ["coupleNameTwo", "Luis"],
  ["date", SKIN_DATE],
  ["ceremonyPlace", "Parroquia de San Miguel"],
  ["ceremonyAddress", "Calle Hidalgo 45, Centro"],
  ["ceremonyTime", "17:00"],
  ["receptionPlace", "Hacienda Los Pinos"],
  ["receptionAddress", "Camino Real 210, San Miguel"],
  ["receptionTime", "19:30"],
  ["dressCode", "Formal"],
  ["message", "Nos encantaría celebrar contigo."],
  ["rsvpContact", "Ana 55 1234 5678"],
  ["hashtag", "#AnaYLuis"],
];

const WEDDING_PLACES: readonly SkinPlace[] = [
  { name: "Parroquia de San Miguel", address: "Calle Hidalgo 45, Centro" },
  { name: "Hacienda Los Pinos", address: "Camino Real 210, San Miguel" },
];

/** The XV años content «Editorial de lujo» reads: the celebrant, her family, and the same two-place shape. */
const XV_CONTENT: readonly (readonly [string, string])[] = [
  ["celebrantName", "Valentina Ramírez"],
  ["date", SKIN_DATE],
  ["parents", "María Ramírez\nJosé Ramírez"],
  ["honorSponsors", "Ana Torres\nLuis Torres"],
  ["ceremonyPlace", "Parroquia de San Miguel"],
  ["ceremonyAddress", "Calle Hidalgo 45, Centro"],
  ["ceremonyTime", "17:00"],
  ["receptionPlace", "Hacienda Los Pinos"],
  ["receptionAddress", "Camino Real 210, San Miguel"],
  ["receptionTime", "19:30"],
  ["dressCode", "Formal"],
  ["message", "Acompáñanos a celebrar mis XV años."],
  ["rsvpContact", "María 55 1234 5678"],
  ["chambelanes", "Diego\nEmilio"],
];

const XV_PLACES: readonly SkinPlace[] = WEDDING_PLACES;

/** The default path: the birthday line's «Mapa», the first design the «Cumpleaños» occasion publishes. */
export const BIRTHDAY_MAP_SKIN: InvitationSkin = {
  name: "birthday-map-01 (default)",
  design: {
    occasion: "Cumpleaños",
    title: "Mapa",
    content: [
      ["celebrantName", "Lucía"],
      ["age", "7"],
      ["date", SKIN_DATE],
      ["time", "16:30"],
      ["location", BIRTHDAY_PLACES[0]?.name ?? ""],
      ["address", BIRTHDAY_PLACES[0]?.address ?? ""],
      ["mainPhoto", "https://example.com/invitacion-fixture.jpg"],
      ["message", "Ven a celebrar conmigo."],
    ],
  },
  places: BIRTHDAY_PLACES,
  summary: formats.eventBirthdayTitle("Lucía"),
  time: "16:30",
  countsSeconds: false,
  celebrant: "Lucía",
};

/** «Papelería en capas» of the wedding line: the suite of paper inserts, `wedding-stationery-01`. */
export const WEDDING_STATIONERY_SKIN: InvitationSkin = {
  name: "wedding-stationery-01 (stationery)",
  design: { occasion: "Boda", title: "Papelería en capas", content: WEDDING_CONTENT },
  places: WEDDING_PLACES,
  summary: formats.eventWeddingTitle("Ana", "Luis"),
  time: "17:00",
  countsSeconds: true,
  celebrant: "Ana y Luis",
};

/** «Editorial de lujo» of the XV años line: the magazine spread, `xv-editorial-01`. */
export const XV_EDITORIAL_SKIN: InvitationSkin = {
  name: "xv-editorial-01 (editorial)",
  design: { occasion: "XV años", title: "Editorial de lujo", content: XV_CONTENT },
  places: XV_PLACES,
  summary: formats.eventXvTitle("Valentina Ramírez"),
  time: "17:00",
  countsSeconds: true,
  celebrant: "Valentina Ramírez",
};

/** «Escenas inmersivas» of the wedding line: the full-screen scenes, `wedding-scenes-01`. */
export const WEDDING_SCENES_SKIN: InvitationSkin = {
  name: "wedding-scenes-01 (scenes)",
  design: { occasion: "Boda", title: "Escenas inmersivas", content: WEDDING_CONTENT },
  places: WEDDING_PLACES,
  summary: formats.eventWeddingTitle("Ana", "Luis"),
  time: "17:00",
  countsSeconds: true,
  celebrant: "Ana y Luis",
};

/**
 * Every guest feature's configured value, as one object so the assertions and the editor writes can never disagree:
 * the WhatsApp contact, the playlist, the plan of the day, the gift registry, the hotels, the stream, and the owner's
 * gallery photo. The CLABE is one a real transfer could use, with its control digit, because the API validates it.
 */
export const CONFIGURED_FEATURES = {
  whatsappPhone: "+525512345678",
  whatsappDigits: "525512345678",
  /** Apple Music publishes no oEmbed document, so storing the link costs the save no provider request (S2). */
  playlistUrl: "https://music.apple.com/mx/playlist/invitame-prueba/pl.u-8a9b7c6d5e",
  itinerary: {
    time: "17:00",
    title: "Misa",
    place: "Parroquia de San Miguel",
    address: "Calle Hidalgo 45, Centro",
  },
  giftRegistry: {
    storeName: "Liverpool",
    storeReference: "Evento 12345",
    storeUrl: "https://mesaderegalos.liverpool.com.mx/milistaderegalos/12345",
    bank: "BBVA",
    holder: "Ana y Luis",
    clabe: "012180000123456782",
    note: "Gracias por acompañarnos.",
  },
  lodging: {
    hotelName: "Hotel Centro",
    distance: "A 5 min",
    price: "Desde $1,450 por noche",
    groupCode: "BODA-AYL",
    bookingUrl: "https://hotel.example.com/reserva",
    address: "Av. Juárez 10, Centro",
    transport: "Camión a las 16:00 desde el hotel.",
  },
  livestream: {
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    videoId: "dQw4w9WgXcQ",
    note: "Inicia a las 17:00 h",
  },
  galleryAlt: "Foto de la galería del evento",
} as const;

/** The guest this proof reserves seats for: the one who confirms, shows the pass, and is registered at the door. */
export const CHECK_IN_GUEST = {
  name: "Ana Invitada",
  seats: "3",
  /** The table the owner assigns, which the pass prints (F5; L8.4). */
  tableLabel: "7",
  companions: ["Jorge", "Sofía"],
  /** Zero-based: the second companion is the child. */
  child: 1,
  dietary: "Sofía no come gluten.",
} as const;

/** The signature the guestbook journey leaves on the wall. */
export const GUESTBOOK_SIGNATURE = {
  name: "Ana Invitada",
  message: "¡Felicidades, Emilia!",
} as const;

/** The name the guest who uploads a photo leaves, which the album prints as the photo's alt text. */
export const ALBUM_UPLOADER = "Tía Rosa";

/** The worst case of one editor save or one owner write: a full round trip through the web and its API. */
const ACTION_TIMEOUT_MS = 30_000;

/**
 * One autosaved «Funciones» field: the editor mounts each control with the schema's own property as its `name`, keeps
 * one card open at a time, and saves the field when it loses focus. The wait is the editor's own stored answer, so a
 * field that was refused is never mistaken for one that was stored.
 */
async function setFeatureField(page: Page, name: string, value: string): Promise<void> {
  const field = page.locator(`[name="${name}"]`);

  await field.fill(value);
  await field.blur();
  await waitForSaved(page);
}

/** One switch of «Funciones»: pressing it saves at once, so the state of the switch is read back before moving on. */
async function switchOn(page: Page, name: RegExp): Promise<void> {
  const toggle = page.getByRole("switch", { name });

  if ((await toggle.getAttribute("aria-checked")) !== "true") {
    await toggle.click();
  }
  await waitForSaved(page);
}

/**
 * Configures every guest feature of one published Deluxe invitation through the production editor (feature-assurance
 * S3): the zone, the WhatsApp contact, the playlist, the plan of the day, the gift registry with its transfer, the
 * hotels, the stream, the opening animation, and the party limit of the personal answer. The four `GUEST_*` features
 * that need no data — the open answers, the guestbook, the album, the guest list, and the pass — are the package's own
 * gate and have nothing to configure.
 */
export async function configureGuestFeatures(page: Page): Promise<void> {
  await openEditorSection(page, EDITOR_COPY.tabs.funciones);

  await page.locator('[name="timeZone"]').selectOption(SKIN_TIME_ZONE);
  await page.locator('[name="timeZone"]').blur();
  await waitForSaved(page);

  await setFeatureField(page, "whatsappPhone", CONFIGURED_FEATURES.whatsappPhone);
  await setFeatureField(page, "playlistUrl", CONFIGURED_FEATURES.playlistUrl);

  // The plan of the day: one moment is enough to prove the card, and its title is what the guest page prints (F1).
  await page.getByRole("button", { name: FEATURE_COPY.itineraryAdd, exact: true }).click();
  await setFeatureField(page, "itinerary-0-time", CONFIGURED_FEATURES.itinerary.time);
  await setFeatureField(page, "itinerary-0-title", CONFIGURED_FEATURES.itinerary.title);
  await setFeatureField(page, "itinerary-0-place", CONFIGURED_FEATURES.itinerary.place);
  await setFeatureField(page, "itinerary-0-address", CONFIGURED_FEATURES.itinerary.address);

  // The gift registry, with the transfer that carries the CLABE the guest copies (F2).
  await page.getByRole("button", { name: FEATURE_COPY.giftRegistryAdd, exact: true }).click();
  await setFeatureField(page, "gift-registry-0-name", CONFIGURED_FEATURES.giftRegistry.storeName);
  await setFeatureField(
    page,
    "gift-registry-0-reference",
    CONFIGURED_FEATURES.giftRegistry.storeReference,
  );
  await setFeatureField(page, "gift-registry-0-url", CONFIGURED_FEATURES.giftRegistry.storeUrl);
  await setFeatureField(page, "gift-registry-transfer-bank", CONFIGURED_FEATURES.giftRegistry.bank);
  await setFeatureField(
    page,
    "gift-registry-transfer-holder",
    CONFIGURED_FEATURES.giftRegistry.holder,
  );
  await setFeatureField(
    page,
    "gift-registry-transfer-clabe",
    CONFIGURED_FEATURES.giftRegistry.clabe,
  );
  await page.locator('[name="gift-registry-envelopes"]').check();
  await page.locator('[name="gift-registry-envelopes"]').blur();
  await setFeatureField(page, "gift-registry-note", CONFIGURED_FEATURES.giftRegistry.note);

  // The hotel and the transport line (F4).
  await page.getByRole("button", { name: FEATURE_COPY.lodgingAdd, exact: true }).click();
  await setFeatureField(page, "lodging-0-name", CONFIGURED_FEATURES.lodging.hotelName);
  await setFeatureField(page, "lodging-0-distance", CONFIGURED_FEATURES.lodging.distance);
  await setFeatureField(page, "lodging-0-price", CONFIGURED_FEATURES.lodging.price);
  await setFeatureField(page, "lodging-0-groupCode", CONFIGURED_FEATURES.lodging.groupCode);
  await setFeatureField(page, "lodging-0-bookingUrl", CONFIGURED_FEATURES.lodging.bookingUrl);
  await setFeatureField(page, "lodging-0-address", CONFIGURED_FEATURES.lodging.address);
  await setFeatureField(page, "lodging-transport", CONFIGURED_FEATURES.lodging.transport);

  // The stream the player frames (F9), and the envelope the guest page draws before it (F10).
  await setFeatureField(page, "livestream-url", CONFIGURED_FEATURES.livestream.url);
  await setFeatureField(page, "livestream-note", CONFIGURED_FEATURES.livestream.note);
  await switchOn(page, new RegExp(`^${FEATURE_COPY.openingAnimationLabel}`));

  // The party limit of the personal answer, so a guest can confirm the seats the guest list gave them (G3).
  await openEditorSection(page, EDITOR_COPY.tabs.asistencia);
  await page.locator('[name="partyLimit"]').selectOption(CHECK_IN_GUEST.seats);
  await waitForSaved(page);
}

/**
 * Uploads one photo to the owner's gallery through the editor's «Fotos» tab (M8 S4), which is the owner's own directory
 * of photos the guest page draws before any guest's card. The photo is a real PNG built in the test process, because the
 * API decodes and re-encodes every upload and refuses bytes that are not an image.
 */
export async function uploadGalleryPhoto(page: Page): Promise<void> {
  await openEditorSection(page, EDITOR_COPY.tabs.fotos);

  await page.locator("#media-gallery-file").setInputFiles({
    name: "galeria-evento.png",
    mimeType: "image/png",
    buffer: solidPng(8, 8),
  });
  await page.locator("#media-gallery-alt").fill(CONFIGURED_FEATURES.galleryAlt);
  await page.getByRole("button", { name: MEDIA_COPY.galleryUploadSubmit }).click();
  await page.locator("[data-media-photo]").first().waitFor({ timeout: ACTION_TIMEOUT_MS });
}

/** The personal link the owner generates for one guest, as the address the guest's own page is served at. */
export interface GuestLink {
  readonly name: string;
  /** `/i/<slug>/g/<token>`, the guest's own page. */
  readonly path: string;
  /** The opaque token the page and the pass's check-in address are built from. */
  readonly token: string;
}

/**
 * Adds one guest to the invitation's guest list and reads the personal link the page reveals exactly once (M6 G4; S4).
 * The owner's page answers the link on the same visit, so the reveal is read before anything else navigates.
 */
export async function addGuest(
  page: Page,
  invitation: PublishedInvitation,
  guest: { readonly name: string; readonly seats: string; readonly tableLabel: string },
): Promise<GuestLink> {
  await page.goto(`/cuenta/invitaciones/${invitation.id}/asistencia`);
  await page.locator("#guest-add-name").fill(guest.name);
  await page.locator("#guest-add-seats").fill(guest.seats);
  await page.locator("#guest-add-table").fill(guest.tableLabel);
  await page.getByRole("button", { name: GUEST_COPY.add, exact: true }).click();

  // The one-time reveal names its own heading with the same words, so the link is read by its own control.
  const reveal = page.locator("#guest-personal-link");
  await reveal.waitFor({ timeout: ACTION_TIMEOUT_MS });

  const path = new URL(await reveal.inputValue()).pathname;
  const token = path.replace(/^\/i\/[^/]+\/g\//u, "");

  return { name: guest.name, path, token };
}

/**
 * A real PNG of one solid color, built here so no binary fixture is committed: the API decodes every upload with its own
 * image pipeline, so the bytes have to be a correct PNG and not a placeholder. One IHDR, one IDAT of `deflateSync`ed
 * scanlines, and one IEND, each with its CRC-32.
 */
export function solidPng(width: number, height: number): Buffer {
  const header = Buffer.alloc(13);

  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.writeUInt8(8, 8); // bit depth
  header.writeUInt8(2, 9); // color type: truecolor
  header.writeUInt8(0, 10); // compression
  header.writeUInt8(0, 11); // filter
  header.writeUInt8(0, 12); // interlace

  // One filter byte and three color bytes per pixel, in the only filter every decoder reads: none.
  const scanlines = Buffer.alloc(height * (1 + width * 3), 0x7a);

  for (let row = 0; row < height; row += 1) {
    scanlines[row * (1 + width * 3)] = 0;
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** One PNG chunk: its length, its type, its data, and the CRC-32 of the type and the data. */
function pngChunk(type: string, data: Buffer): Buffer {
  const typeBytes = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  const crc = Buffer.alloc(4);

  length.writeUInt32BE(data.length, 0);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);

  return Buffer.concat([length, typeBytes, data, crc]);
}

/** The CRC-32 table of the PNG specification, computed once. */
const CRC_TABLE = Array.from({ length: 256 }, (_unused, index) => {
  let value = index;

  for (let bit = 0; bit < 8; bit += 1) {
    value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }

  return value >>> 0;
});

/** The CRC-32 of one buffer, as PNG chaining reads it. */
function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;

  for (const byte of bytes) {
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}
