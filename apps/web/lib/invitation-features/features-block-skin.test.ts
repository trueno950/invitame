import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  type FeatureSkin,
  InvitationFeaturesBlock,
} from "../../app/_components/invitation-features/invitation-features-block.ts";
import type { EventFacts } from "./event-facts.ts";
import type {
  FeaturePreviewMark,
  InvitationFeatures,
  RsvpFormAction,
} from "./invitation-features.ts";

/*
 * The stationery skin of the shared features block (S2, S3, S6). One layout of the «Papelería en capas» line asks the
 * block for its inserts; every other layout keeps exactly the markup it ships today. The skin is presentation only: the
 * features, the links, the forms, the field names and the islands are the same ones, so a test compares the fields of
 * both renders instead of trusting that they still line up.
 */

const SKIN: FeatureSkin = "stationery";
const FEATURES_DIRECTORY = fileURLToPath(
  new URL("../../app/_components/invitation-features/", import.meta.url),
);
const NOW = new Date("2027-04-01T18:00:00Z");
const CALENDAR_HREF = "/i/boda-ana-luis/calendario.ics";
const SLUG = "invitacion-k7m2qx";
const RSVP_ACTION = "/i/invitacion-k7m2qx/rsvp" as unknown as RsvpFormAction;
const GUEST_RSVP_ACTION = "/i/invitacion-k7m2qx/rsvp/AbCdEf" as unknown as RsvpFormAction;
const GUESTBOOK_ACTION = "/i/invitacion-k7m2qx/libro" as unknown as RsvpFormAction;
const ALBUM_ACTION = "/i/invitacion-k7m2qx/album" as unknown as RsvpFormAction;

const FACTS: EventFacts = {
  title: "Boda de Ana y Luis",
  date: "2027-05-15",
  time: "17:00",
  places: [
    {
      label: "Ceremonia",
      field: "ceremonyAddress",
      name: "Parroquia de Santa Ana",
      address: "Av. Juárez 120, Centro, Querétaro",
    },
    {
      label: "Recepción",
      field: "receptionAddress",
      name: "Hacienda San Gabriel",
      address: "Camino a la Hacienda 8, Querétaro",
    },
  ],
};

const CEREMONY_POINT = {
  label: "Av. Juárez 120, Centro, Querétaro",
  lat: 20.588793,
  lng: -100.389888,
};

/** Every feature the block draws, switched on, so one render proves the whole suite of inserts (S2). */
const RICH: InvitationFeatures = {
  timeZone: "America/Mexico_City",
  countdown: true,
  map: true,
  calendar: true,
  whatsapp: { phone: "+525512345678" },
  music: {
    url: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
    provider: "spotify",
    title: "Nuestra boda",
    coverUrl: "https://i.scdn.co/image/cover.jpg",
  },
  giftRegistry: true,
  giftRegistryDetails: {
    stores: [
      {
        name: "Liverpool",
        reference: "Evento 51234567",
        url: "https://mesaderegalos.liverpool.com.mx/milestaderegalos/51234567",
      },
      { name: "Amazon", url: "https://www.amazon.com.mx/wedding/ana-y-luis" },
    ],
    transfer: { bank: "BBVA", holder: "Ana Martínez", clabe: "012180000123456782" },
    envelopes: true,
    note: null,
  },
  gallery: [
    {
      url: "https://cdn.invitame.mx/foto-1.jpg",
      width: 1200,
      height: 800,
      alt: "Los novios en el jardín",
    },
    { url: "https://cdn.invitame.mx/foto-2.jpg", width: 800, height: 1200, alt: null },
    { url: "https://cdn.invitame.mx/foto-3.jpg", width: 1000, height: 1000, alt: null },
  ],
  itinerary: [
    {
      time: "17:00",
      title: "Misa",
      place: "Parroquia de Santa Ana",
      address: "Av. Juárez 120, Centro, Querétaro",
    },
    { time: "18:30", title: "Sesión de fotos", place: "Jardín de la parroquia" },
    { time: "19:30", title: "Recepción y cóctel", address: "Camino a la Hacienda 8" },
  ],
  lodging: {
    hotels: [
      {
        name: "Hotel Misión",
        distance: "A 5 min",
        price: "Desde $1,450 por noche",
        groupCode: "BODA-AYL",
        bookingUrl: "https://hotelmision.example.com/reserva",
        address: "Av. Juárez 120, Centro",
      },
    ],
    transport: "Habrá camión del hotel Misión al salón a las 19:00.",
  },
  livestream: {
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    videoId: "dQw4w9WgXcQ",
    note: "Inicia a las 17:00 h",
  },
  places: { ceremonyAddress: CEREMONY_POINT },
  rsvp: { slug: SLUG, partyLimit: 4, deadline: null, closed: false, action: RSVP_ACTION },
  guest: {
    greeting: "Hola, Ana",
    seats: "Tienes 3 lugares reservados a tu nombre.",
    rsvp: {
      slug: SLUG,
      token: "AbCdEfGhIjKlMnOpQrStUv",
      seats: 3,
      partySizes: [1, 2, 3],
      answer: { attending: true, partySize: 3 },
      companions: [
        { name: "Jorge", child: false },
        { name: "Sofía", child: true },
      ],
      dietaryNotes: "Sin nueces",
      message: "",
      deadline: null,
      closed: false,
      action: GUEST_RSVP_ACTION,
    },
    pass: {
      checkInUrl: `http://localhost:3000/cuenta/acceso/${SLUG}/AbCdEfGhIjKlMnOpQrStUv`,
      name: "Familia Gómez",
      tableLabel: "7",
      people: 3,
    },
  },
  guestAlbum: {
    slug: SLUG,
    photos: [{ url: "https://cdn.invitame.mx/album-1.jpg", uploaderName: "Tía Rosa" }],
    count: 4,
    closed: false,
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

/** The inserts of the rich render, in the block's own order (S2). */
const INSERT_IDS = [
  "countdown",
  "itinerary",
  "gift-registry",
  "lodging",
  "livestream",
  "map",
  "calendar",
  "whatsapp",
  "music",
  "gallery",
  "guest",
  "rsvp",
  "guest-rsvp",
  "pass",
  "guestAlbum",
  "guestbook",
];

/** The tab the suite hangs on each insert, in Spanish (the page's own copy). */
const TABS: ReadonlyArray<readonly [string, string]> = [
  ["countdown", "Faltan"],
  ["itinerary", "Programa"],
  ["gift-registry", "Regalos"],
  ["lodging", "Hospedaje"],
  ["livestream", "En vivo"],
  ["map", "Mapa"],
  ["calendar", "Agenda"],
  ["whatsapp", "Contacto"],
  ["music", "Música"],
  ["gallery", "Fotos"],
  ["guest", "Tus lugares"],
  ["rsvp", "R.S.V.P."],
  ["guest-rsvp", "R.S.V.P."],
  ["pass", "Acceso"],
  ["guestAlbum", "Álbum"],
  ["guestbook", "Firmas"],
];

function render(
  features: InvitationFeatures,
  options: { readonly skin?: FeatureSkin | undefined; readonly locale?: "es" | "en" } = {},
): string {
  return renderToStaticMarkup(
    createElement(InvitationFeaturesBlock, {
      features,
      facts: FACTS,
      calendarHref: CALENDAR_HREF,
      now: NOW,
      ...options,
    }),
  );
}

function stationery(features: InvitationFeatures = RICH, locale: "es" | "en" = "es"): string {
  return render(features, { skin: SKIN, locale });
}

/** How many times a piece of markup appears in a render. */
function count(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

function attributeOf(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

/** The name of every control of a render, in document order: the fields one path gives both skins. */
function controlNames(html: string): string[] {
  return (html.match(/<(?:input|select|textarea)\b[^>]*>/g) ?? []).map(
    (tag) => attributeOf(tag, "name") ?? "",
  );
}

/** The feature ids the block renders in default markup, which is the order the skin has to keep. */
function sectionOrder(html: string): string[] {
  return [...html.matchAll(/data-feature="([^"]+)"/g)]
    .map((match) => match[1] ?? "")
    .filter((id) => id !== "lodging-transport");
}

/** One insert's slice of a stationery render: from its marker to the next insert. */
function insertSlices(html: string): Map<string, string> {
  const markers = [...html.matchAll(/data-insert="([^"]+)"/g)].map((match) => ({
    id: match[1] ?? "",
    at: match.index ?? 0,
  }));
  const slices = new Map<string, string>();

  for (const [index, marker] of markers.entries()) {
    const end = markers[index + 1]?.at ?? html.length;

    slices.set(marker.id, html.slice(marker.at, end));
  }

  return slices;
}

describe("the stationery skin of the features block (S2, S3, S6)", () => {
  it("leaves the default markup exactly as it was", () => {
    assert.equal(SKIN, "stationery");
    assert.equal(render(RICH), render(RICH, { skin: undefined }));
    assert.doesNotMatch(render(RICH), /data-skin|data-insert|data-tab|data-frame/);
  });

  it("marks the block and every insert it draws as stationery paper", () => {
    const html = stationery();

    assert.match(html, /<section[^>]*data-section="features"[^>]*data-skin="stationery"/);
    for (const id of INSERT_IDS) {
      assert.match(
        html,
        new RegExp(`data-feature="${id}"[^>]*data-skin="stationery"[^>]*data-insert="${id}"`),
        id,
      );
    }
    assert.deepEqual(
      [...html.matchAll(/data-insert="([^"]+)"/g)].map((match) => match[1]),
      INSERT_IDS,
    );
  });

  it("keeps one data path: the same sections in the same order", () => {
    assert.deepEqual(sectionOrder(stationery()), sectionOrder(render(RICH)));
    assert.deepEqual(
      [...stationery().matchAll(/data-insert="([^"]+)"/g)].map((match) => match[1]),
      sectionOrder(render(RICH)),
    );
  });

  it("hangs a small tab with its own words on every insert", () => {
    const html = stationery();

    assert.equal(count(html, "data-tab="), INSERT_IDS.length);
    for (const [id, tab] of TABS) {
      const slice = insertSlices(html).get(id) ?? "";

      assert.ok(slice.includes(`data-tab=""`), `${id} carries a tab`);
      assert.ok(slice.includes(`>${tab}</p>`), `${id} reads «${tab}»`);
    }
  });

  it("frames every insert with the suite's double hairline and its paper shadow", () => {
    const html = stationery();

    assert.equal(count(html, 'data-frame="outer"'), INSERT_IDS.length);
    assert.equal(count(html, 'data-frame="inner"'), INSERT_IDS.length);
    assert.match(html, /box-shadow:0 1px 0 color-mix\(in srgb, var\(--inv-ink\) 6%, transparent\)/);
    // The frame never takes a tap and never carries text: it is decoration.
    for (const frame of html.match(/<span[^>]*data-frame="[^"]*"[^>]*>/g) ?? []) {
      assert.equal(attributeOf(frame, "aria-hidden"), "true");
    }
  });

  it("draws engraved headings with their flourishes", () => {
    const html = stationery();
    const headings = html.match(/<h3[^>]*>[\s\S]*?<\/h3>/g) ?? [];

    assert.ok(headings.length >= 10, String(headings.length));
    for (const heading of headings) {
      assert.match(heading, /data-flourish="left"/);
      assert.match(heading, /data-flourish="right"/);
    }
  });

  it("sets every insert heading in the text face, never in the theme's display face", () => {
    // The suite's headings are letterspaced capitals, and a script display face turns them into an illegible ribbon
    // («C O N F I R M A T U A S I S T E N C I A»): a script face is never letterspaced. The block's own title and every
    // engraved label therefore take the line's text face, whatever theme the invitation wears.
    const html = stationery();
    const tag = (match: string): string => match.slice(0, match.indexOf(">") + 1);
    const headings = html.match(/<h3[^>]*>[\s\S]*?<\/h3>/g) ?? [];
    const nameHeadings = headings.filter((heading) => heading.includes('data-heading="name"'));
    const labelHeadings = headings.filter((heading) => !heading.includes('data-heading="name"'));

    assert.ok(labelHeadings.length >= 9, String(labelHeadings.length));
    for (const heading of labelHeadings) {
      const style = attributeOf(tag(heading), "style") ?? "";

      assert.match(style, /font-family:var\(--font-cormorant-garamond\)/, heading);
      assert.doesNotMatch(style, /var\(--inv-display\)/, heading);
    }

    const blockTitle = html.match(/<h2[^>]*id="[^"]*-features"[^>]*>/) ?? [];

    assert.equal(blockTitle.length, 1);
    assert.match(
      attributeOf(blockTitle[0] ?? "", "style") ?? "",
      /var\(--font-cormorant-garamond\)/,
    );

    // The one heading the suite still sets in the display face is a guest's own name, and it is never letterspaced.
    assert.equal(nameHeadings.length, 1);
    for (const heading of nameHeadings) {
      assert.match(attributeOf(tag(heading), "style") ?? "", /var\(--inv-display\)/);
      assert.doesNotMatch(attributeOf(tag(heading), "class") ?? "", /uppercase|tracking-/);
    }
  });

  it("draws the countdown as designed numeral cells and keeps its island", () => {
    const html = stationery();

    assert.match(html, /data-countdown="upcoming"/);
    assert.match(html, /data-countdown-target="2027-05-15T23:00:00.000Z"/);
    assert.match(html, /data-countdown-zone="America\/Mexico_City"/);
    for (const part of ["days", "hours", "minutes", "seconds"]) {
      assert.equal(count(html, `data-countdown-cell="${part}"`), 1, part);
    }
    assert.match(html, />días</);
    assert.match(html, />horas</);
    assert.match(html, />minutos</);
    // The suite counts the seconds too, so the insert never stands still while a guest watches it (S2).
    assert.match(html, />segundos</);
  });

  it("sets the countdown in lining figures of the text face, except in the look that ships today", () => {
    // A script display face reads «252» as a squiggle: the suite's cells take the line's text face with lining
    // figures, as the artboard's numerals rule does. The default look keeps the theme's display face.
    const numerals = (html: string, marker: string): string[] =>
      (html.match(new RegExp(`data-countdown-${marker}="[^"]+"[^>]*><b[^>]*>`, "g")) ?? []).map(
        (cell) => cell.slice(cell.indexOf("<b")),
      );
    const suite = numerals(stationery(), "cell");

    assert.equal(suite.length, 4);
    for (const cell of suite) {
      assert.match(cell, /var\(--font-cormorant-garamond\)/, cell);
      assert.match(cell, /lining-nums/, cell);
      assert.doesNotMatch(cell, /var\(--inv-display\)/, cell);
    }

    const today = numerals(render(RICH), "part");

    assert.equal(today.length, 3);
    for (const cell of today) {
      assert.match(cell, /var\(--inv-display\)/, cell);
    }
  });

  it("folds the itinerary into a programme and marks each stop with its own glyph", () => {
    const html = stationery();

    assert.match(html, /data-fold=""/);
    assert.equal(count(html, "data-stop-icon="), 3);
    assert.deepEqual(
      [...html.matchAll(/<time[^>]*>([^<]+)<\/time>/g)].map((match) => match[1]),
      ["17:00", "18:30", "19:30"],
    );
    // The first moment stays named for a reader that cannot see the glyphs.
    assert.match(html, /Primer momento/);
    // The two addresses of the programme keep their directions link.
    const programme = insertSlices(html).get("itinerary") ?? "";

    assert.equal(count(programme, "Cómo llegar a "), 2);
  });

  it("draws the map insert with a scalloped edge and keeps its island", () => {
    const html = stationery();

    assert.match(html, /data-scallop=""/);
    assert.match(html, /data-place-map/);
    assert.match(html, /© OpenStreetMap contributors/);
    assert.match(html, /data-place="Ceremonia"/);
  });

  it("draws the registry as straight tiles with a stamped copy label", () => {
    const html = stationery();

    assert.equal(count(html, 'data-store-tile=""'), 2);
    assert.equal(count(html, 'data-gift-store="'), 2);
    // Owner decision (refine L2): no tile is tilted any more, every row sits aligned to the paper (S1).
    for (const tile of html.match(/<li[^>]*data-store-tile=""[^>]*>/g) ?? []) {
      assert.doesNotMatch(tile, /rotate|transform/, tile);
    }
    assert.match(html, /data-copy-clabe="012180000123456782"/);
    assert.match(html, /data-copy-stamp=""/);
    assert.match(html, /data-gift-transfer=""/);
    // The CLABE stays grouped for reading and compact for copying.
    assert.match(html, /0121 8000 0123 4567 82/);
  });

  it("sends the lodging as postcards with a stamp box", () => {
    const html = stationery();

    assert.equal(count(html, 'data-postcard=""'), 1);
    assert.equal(count(html, 'data-stamp=""'), 1);
    assert.match(html, /data-hotel-group-code="BODA-AYL"/);
    assert.match(html, /Hotel Misión/);
    assert.match(html, /data-feature="lodging-transport"/);
  });

  it("frames the livestream behind a mat", () => {
    const html = stationery();

    assert.match(html, /data-matte=""/);
    assert.match(html, /data-livestream-player/);
    assert.match(html, /Inicia a las 17:00 h/);
  });

  it("draws the playlist as a record sleeve that keeps its cover metadata", () => {
    const html = stationery();
    const [cover] = html.match(/<img[^>]*src="https:\/\/i\.scdn\.co[^>]*>/g) ?? [];

    assert.match(html, /data-sleeve=""/);
    assert.ok(cover !== undefined, "the sleeve carries the provider's cover");
    assert.equal(attributeOf(cover, "width"), "300");
    assert.equal(attributeOf(cover, "height"), "300");
    assert.equal(attributeOf(cover, "alt"), "Nuestra boda");
    assert.match(cover, /referrerpolicy="no-referrer"/i);
    assert.match(html, />Abrir en Spotify</);
  });

  it("keeps the sleeve compact and the vinyl inside the paper", () => {
    // The artboard's sleeve is a small square beside its record, not a full-width empty page: about 60 % of the
    // insert's content width, with the disc peeking to its right and never crossing the paper's own edge.
    const playlist = insertSlices(stationery()).get("music") ?? "";
    const sleeve = /<div[^>]*data-sleeve=""[^>]*>/.exec(playlist)?.[0] ?? "";
    const sleeveClass = attributeOf(sleeve, "class") ?? "";

    assert.match(sleeveClass, /w-\[6[0-5]%\]/, sleeve);
    assert.match(sleeveClass, /aspect-square/, sleeve);
    assert.doesNotMatch(sleeveClass, /w-full/, sleeve);

    const disc = /<span[^>]*rounded-full[^>]*>/.exec(playlist)?.[0] ?? "";
    const discClass = attributeOf(disc, "class") ?? "";

    assert.match(disc, /aria-hidden="true"/, disc);
    assert.match(discClass, /size-full/, disc);
    // The disc stands to the right of the sleeve and stays there: no negative offset pushes it past the paper.
    assert.match(discClass, /left-\[\d+%\]/, disc);
    assert.doesNotMatch(discClass, /-right-|right-\[/, disc);
  });

  it("hangs the gallery as taped polaroids, one per photo", () => {
    const html = stationery();

    assert.equal(count(html, 'data-polaroid=""'), 3);
    assert.equal(count(html, 'data-tape=""'), 3);
    assert.equal(
      [...html.matchAll(/<img[^>]*src="https:\/\/cdn\.invitame\.mx\/foto-\d\.jpg"/g)].length,
      3,
    );
    // Each photo keeps its own page: the link and its reserved size are the ones the API answered.
    const first = /<a[^>]*data-polaroid=""[^>]*><span[^>]*data-tape[^>]*><\/span><img[^>]*>/.exec(
      html,
    )?.[0];
    assert.ok(first !== undefined, "a polaroid is a link with a strip of tape");
    assert.equal(attributeOf(first, "target"), "_blank");
    assert.equal(attributeOf(first, "rel"), "noopener noreferrer");
  });

  it("answers the RSVP as a reply card with two large choice chips", () => {
    const html = stationery();

    // Both reply cards (the invitation's and the guest's own) carry the two chips.
    assert.equal(count(html, 'data-choice="si"'), 2);
    assert.equal(count(html, 'data-choice="no"'), 2);
    assert.match(html, />Acepta con gusto</);
    assert.match(html, />Declina con pesar</);
    assert.doesNotMatch(html, />Sí, asistiré</);
    // The chips are the same radios: same names, same values, still required on the open card.
    const yes = html.match(/<input[^>]*name="attending"[^>]*value="si"[^>]*>/g) ?? [];

    assert.equal(yes.length, 2);
    assert.equal(attributeOf(yes[0] ?? "", "type"), "radio");
    assert.match(yes[0] ?? "", /required=""/);
    assert.equal(attributeOf(yes[1] ?? "", "value"), "si");
    assert.match(html, /data-reply=""/);
  });

  it("hides the native circle of an answer and shows the choice on its chip", () => {
    // The card drew both the browser's radio circle and the skin's glyph. The real radio keeps its field, its name and
    // its value, is invisible, and covers its whole chip so the pointer, the keyboard and the focus ring still land on
    // it; the chosen answer is the chip's accent hairline and tinted paper with the glyph at full strength, and the
    // focused answer is an outline around the chip, so a guest never confuses the two states.
    const html = stationery();
    const chips = html.match(/<label[^>]*data-choice="[^"]+"[^>]*>/g) ?? [];
    const radios = html.match(/<input[^>]*name="attending"[^>]*>/g) ?? [];
    const glyphs = html.match(/<span[^>]*data-choice-glyph=""[^>]*>/g) ?? [];

    assert.equal(chips.length, 4);
    for (const chip of chips) {
      const chipClass = attributeOf(chip, "class") ?? "";

      assert.match(chipClass, /has-checked:border-\(--inv-accent\)/, chip);
      assert.match(chipClass, /has-checked:bg-/, chip);
      assert.match(chipClass, /has-\[\:focus-visible\]:outline-2/, chip);
    }

    assert.equal(radios.length, 4);
    for (const radio of radios) {
      const radioClass = attributeOf(radio, "class") ?? "";

      assert.equal(attributeOf(radio, "type"), "radio");
      assert.equal(attributeOf(radio, "name"), "attending");
      assert.ok(["si", "no"].includes(attributeOf(radio, "value") ?? ""), radio);
      assert.match(radioClass, /appearance-none/, radio);
      assert.match(radioClass, /opacity-0/, radio);
      assert.match(radioClass, /absolute inset-0/, radio);
      assert.doesNotMatch(radioClass, /size-4/, radio);
    }

    assert.equal(glyphs.length, 4);
    for (const glyph of glyphs) {
      assert.equal(attributeOf(glyph, "aria-hidden"), "true");
      assert.match(attributeOf(glyph, "class") ?? "", /group-has-checked:opacity-100/, glyph);
    }
  });

  it("writes the warm answer in both languages and leaves the default copy alone", () => {
    assert.match(stationery(RICH, "en"), />Joyfully accepts</);
    assert.match(stationery(RICH, "en"), />Regretfully declines</);
    assert.match(stationery(RICH, "en"), />R\.S\.V\.P\.</);
    assert.match(stationery(RICH, "en"), />Gifts</);
    // The default skin keeps today's words (React escapes the apostrophe of the English copy).
    assert.match(render(RICH, { locale: "en" }), />Yes, I&#x27;ll be there</);
    assert.match(render(RICH, { locale: "en" }), />Gift registry</);
  });

  it("keeps every form's action and every field name in the skin", () => {
    const html = stationery();
    const forms = html.match(/<form\b[^>]*>/g) ?? [];
    const actionOf = (marker: string): string | undefined => {
      const form = forms.find((tag) => tag.includes(marker));

      return form === undefined ? undefined : attributeOf(form, "action");
    };

    assert.equal(actionOf("data-rsvp-form"), RSVP_ACTION);
    assert.equal(actionOf("data-guest-rsvp-form"), GUEST_RSVP_ACTION);
    assert.equal(actionOf("data-guestbook-form"), GUESTBOOK_ACTION);
    assert.equal(actionOf("data-guest-album-form"), ALBUM_ACTION);
    assert.match(html, /method="POST"/);
    assert.match(html, /encType="multipart\/form-data"/i);
    assert.deepEqual(controlNames(html), controlNames(render(RICH)));
    // The three islands the forms rely on are the same ones.
    assert.match(html, /data-companion-rows=""/);
    assert.match(html, /data-companion-row="1"/);
    assert.match(html, /name="dietaryNotes"/);
    assert.match(html, /name="partySize"/);
  });

  it("keeps the guest's pass a perforated ticket with its QR and its table", () => {
    const html = stationery();

    assert.match(html, /data-ticket=""/);
    assert.equal(count(html, 'data-perforation=""'), 2);
    assert.match(html, /src="data:image\/svg\+xml/);
    assert.match(html, /<dt[^>]*>Mesa<\/dt>/);
    assert.match(html, /<dd[^>]*>7<\/dd>/);
    assert.match(html, /<dt[^>]*>Personas<\/dt>/);
    assert.match(html, /Familia Gómez/);
  });

  it("draws the guestbook notes as handwritten signatures", () => {
    const html = stationery();

    assert.equal(count(html, 'data-signature=""'), 2);
    assert.match(html, /¡Que este día sea tan hermoso como tú!/);
    assert.match(html, />Tía Rosa</);
    assert.match(html, /data-guestbook-form/);
  });

  it("draws the guests' album as a small insert that keeps its count and its upload", () => {
    const html = stationery();

    assert.match(html, /data-album=""/);
    assert.match(html, /4 fotos publicadas/);
    assert.match(html, /Subir mis fotos/);
    assert.match(html, /alt="Foto que subió Tía Rosa"/);
  });

  it("keeps one filled action per insert and turns the rest into stamped labels", () => {
    const html = stationery();
    const slices = insertSlices(html);

    for (const [id, slice] of slices) {
      const primaries = count(slice, 'data-action="primary"');

      assert.ok(primaries <= 1, `${id} draws ${primaries} filled actions`);
    }
    assert.ok(count(html, 'data-action="primary"') >= 6);
    assert.ok(count(html, 'data-action="secondary"') >= 4);
    // No insert repeats the generic dark pill of the other layouts.
    assert.doesNotMatch(html, /rounded-full bg-\(--inv-accent\)/);
    for (const action of html.match(/<(?:a|button)[^>]*data-action="[^"]*"[^>]*>/g) ?? []) {
      assert.ok((attributeOf(action, "class") ?? "").includes("min-h-11"), action);
      assert.ok((attributeOf(action, "class") ?? "").includes("min-w-11"), action);
    }
  });

  it("ships no script, no inline handler and no new client island", () => {
    const html = stationery();

    assert.doesNotMatch(html, /<script/i);
    assert.doesNotMatch(html, /\son[a-z]+=/);
    const sources = readdirSync(FEATURES_DIRECTORY, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
      .map((entry) => readFileSync(join(entry.parentPath, entry.name), "utf8"));

    assert.equal(sources.filter((source) => /^\s*["']use client["'];?/m.test(source)).length, 6);
    const skinSource = readFileSync(
      new URL("../../app/_components/invitation-features/stationery-skin.ts", import.meta.url),
      "utf8",
    );

    assert.doesNotMatch(skinSource, /^\s*["']use client["'];?/m);
  });

  it("draws every colour from the theme's own variables", () => {
    const html = stationery();

    assert.match(html, /--inv-accent/);
    assert.match(html, /--inv-ink/);
    assert.match(html, /--inv-decoration-one/);
    assert.match(html, /--inv-surface/);
    assert.doesNotMatch(html, /style="[^"]*#[0-9a-fA-F]{3,8}/);
    for (const [, style] of html.matchAll(/style="([^"]*)"/g)) {
      assert.doesNotMatch(style ?? "", /\b(?:rgb|rgba|hsl|hsla)\(/);
    }
    assert.doesNotMatch(
      html,
      /class="[^"]*\b(?:text|bg|border|ring|fill|stroke)-(?:white|black|gray|slate|stone|neutral|zinc)\b/,
    );
  });

  it("keeps the preview mode and the preview marks working in the skin", () => {
    const locked: FeaturePreviewMark = {
      name: "Galería de fotos",
      label: "Deluxe",
      locked: true,
      unlockLabel: "Disponible en Deluxe",
      unlockHref: "/crear?paquete=pkg-deluxe",
      unlockActionLabel: "Agregar",
    };
    const included: FeaturePreviewMark = {
      name: "Música",
      label: "Incluido en Premium",
      locked: false,
    };
    const html = stationery({
      ...RICH,
      preview: true,
      previewMarks: { gallery: locked, music: included },
    });

    assert.match(html, /data-preview-demo=""/);
    assert.match(html, /data-preview-form=""/);
    assert.match(html, /data-preview-locked=""/);
    assert.match(html, /data-preview-mark="music"/);
    assert.match(html, /data-preview-badge=""/);
    assert.match(html, /data-preview-unlock=""/);
    // The locked insert is paper too, and the section it replaces is gone.
    assert.match(html, /data-preview-locked=""[^>]*data-skin="stationery"/);
    assert.doesNotMatch(html, /data-polaroid/);
    // The block itself sends nothing to another service: every address it draws is inert in a preview. The livestream
    // island keeps its own link, which is the one thing this block never rewrites (F9; L12.4).
    assert.doesNotMatch(html, /<form[^>]*action=/);
    assert.ok(count(html, 'data-preview-demo=""') > 0);
  });
});
