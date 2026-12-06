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
 * The editorial skin of the shared features block (S2, S3, S5). The second layout of the elegant line asks the block
 * for the chapters of «Editorial de lujo»: the same features, the same forms, the same islands, and only the
 * presentation changes. The suite proves the three things that make the seam safe — the default look keeps the markup
 * it ships today, the stationery skin keeps its own, and the editorial skin is a magazine spread of the same data.
 */

const SKIN: FeatureSkin = "editorial";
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

/** Every feature the block draws, switched on, so one render proves the whole spread of chapters (S2). */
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
  // Five photos, which is the one count that fills the artboard's two-then-three mosaic.
  gallery: [
    {
      url: "https://cdn.invitame.mx/foto-1.jpg",
      width: 1200,
      height: 800,
      alt: "Los novios en el jardín",
    },
    { url: "https://cdn.invitame.mx/foto-2.jpg", width: 800, height: 1200, alt: null },
    { url: "https://cdn.invitame.mx/foto-3.jpg", width: 1000, height: 1000, alt: null },
    { url: "https://cdn.invitame.mx/foto-4.jpg", width: 1000, height: 1000, alt: null },
    { url: "https://cdn.invitame.mx/foto-5.jpg", width: 1000, height: 1000, alt: null },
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
    // Two hotels, so the section proves it keeps exactly one filled action and turns the second booking into a text
    // action with an arrow, as the artboard does.
    hotels: [
      {
        name: "Hotel Misión",
        distance: "A 5 min",
        price: "Desde $1,450 por noche",
        groupCode: "BODA-AYL",
        bookingUrl: "https://hotelmision.example.com/reserva",
        address: "Av. Juárez 120, Centro",
      },
      {
        name: "Hotel Real de Minas",
        distance: "A 10 min",
        price: "Desde $1,980 por noche",
        bookingUrl: "https://hotelreal.example.com/reserva",
        address: "Camino Real 8, Centro",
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

/** The chapters of the rich render, in the block's own order (S2). */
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

/** The kicker each chapter carries, in Spanish (the page's own copy). */
const KICKERS: ReadonlyArray<readonly [string, string]> = [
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

function editorial(features: InvitationFeatures = RICH, locale: "es" | "en" = "es"): string {
  return render(features, { skin: SKIN, locale });
}

/** How many times a piece of markup appears in a render. */
function count(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

function attributeOf(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

/** The entities React escapes into an attribute value, decoded so a class can be compared as it was written. */
function unescapeHtml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

/** The name of every control of a render, in document order: the fields one path gives every skin. */
function controlNames(html: string): string[] {
  return (html.match(/<(?:input|select|textarea)\b[^>]*>/g) ?? []).map(
    (tag) => attributeOf(tag, "name") ?? "",
  );
}

/** The feature ids the block renders in default markup, which is the order every skin has to keep. */
function sectionOrder(html: string): string[] {
  return [...html.matchAll(/data-feature="([^"]+)"/g)]
    .map((match) => match[1] ?? "")
    .filter((id) => id !== "lodging-transport");
}

/** One chapter's slice of an editorial render: from its marker to the next chapter. */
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

/** The opening tag of every action of a render, so one test counts what a section spends on them. */
function actionTags(html: string, kind: "primary" | "secondary"): string[] {
  return html.match(new RegExp(`<(?:a|button)\\b[^>]*data-action="${kind}"[^>]*>`, "g")) ?? [];
}

/** One action's whole element, children included. */
function actionElements(html: string, kind: "primary" | "secondary"): string[] {
  return (
    html.match(
      new RegExp(`<(?:a|button)\\b[^>]*data-action="${kind}"[^>]*>[\\s\\S]*?</(?:a|button)>`, "g"),
    ) ?? []
  );
}

describe("the editorial skin of the features block (S2, S3, S5)", () => {
  it("draws an editorial chapter for every insert without touching the other skins", () => {
    const html = editorial();

    assert.equal(SKIN, "editorial");
    assert.match(html, /<section[^>]*data-section="features"[^>]*data-skin="editorial"/);
    for (const id of INSERT_IDS) {
      assert.match(
        html,
        new RegExp(`data-feature="${id}"[^>]*data-skin="editorial"[^>]*data-insert="${id}"`),
        id,
      );
    }
    assert.deepEqual(
      [...html.matchAll(/data-insert="([^"]+)"/g)].map((match) => match[1]),
      INSERT_IDS,
    );
    // One data path: the same chapters in the same order as the markup every other layout renders.
    assert.deepEqual(sectionOrder(html), sectionOrder(render(RICH)));
    // The look that ships today and the stationery suite are not editorial paper.
    assert.doesNotMatch(render(RICH), /data-skin|data-insert|data-action-arrow/);
    assert.doesNotMatch(
      render(RICH, { skin: "stationery" }),
      /data-skin="editorial"|data-store-monogram/,
    );
  });

  it("adds no arrow to the two looks that drew none", () => {
    // The arrow is the editorial line's mark of an outbound text action. Adding it to the shared action table must not
    // leak into the default look or into the stamped labels of the stationery suite. Two editorial text actions bring
    // their own arrow in their words — the registry's «Ver mesa →» — so they carry no second one.
    const actions = actionElements(editorial(), "secondary");
    const withoutArrow = actions.filter((action) => !action.includes("data-action-arrow"));

    assert.equal(withoutArrow.length, 2);
    for (const action of withoutArrow) {
      assert.match(action, /Ver mesa →/, action.slice(0, 160));
    }
    assert.doesNotMatch(render(RICH), /data-action-arrow/);
    assert.doesNotMatch(render(RICH, { skin: "stationery" }), /data-action-arrow/);
  });

  it("heads every chapter with a small-caps kicker and a hairline rule", () => {
    const html = editorial();

    assert.equal(count(html, "data-tab="), INSERT_IDS.length);
    for (const [id, kicker] of KICKERS) {
      const slice = insertSlices(html).get(id) ?? "";

      assert.ok(slice.includes(`data-tab=""`), `${id} carries a kicker`);
      assert.ok(slice.includes(`>${kicker}</p>`), `${id} reads «${kicker}»`);
    }
    const kickers = html.match(/<p[^>]*data-tab=""[^>]*>/g) ?? [];

    assert.equal(kickers.length, INSERT_IDS.length);
    for (const kicker of kickers) {
      const kickerClass = attributeOf(kicker, "class") ?? "";

      assert.match(kickerClass, /uppercase/, kicker);
      assert.match(kickerClass, /tracking-\[0\.3em\]/, kicker);
      // The hairline that runs from the kicker to the edge of the page.
      assert.match(kickerClass, /after:h-px/, kicker);
      assert.match(attributeOf(kicker, "aria-hidden") ?? "", /true/, kicker);
    }
  });

  it("sets every heading in the elegant text face, never in a script display face", () => {
    // The same rule the stationery suite learned: a script face is never letterspaced and never sets a heading a guest
    // has to read. The editorial line keeps the display face for the layout's own art; inside the block every heading
    // is the line's text face.
    const html = editorial();
    const headings = html.match(/<h[234][^>]*>[^<]*<\/h[234]>/g) ?? [];

    assert.ok(headings.length >= 12, String(headings.length));
    for (const heading of headings) {
      const tag = heading.slice(0, heading.indexOf(">") + 1);
      const style = attributeOf(tag, "style") ?? "";

      assert.match(style, /font-family:var\(--font-cormorant-garamond\)/, heading);
      assert.doesNotMatch(style, /var\(--inv-display\)/, heading);
    }
    // A chapter's own title is set in sentence case: only the kickers and the small labels are capitals.
    for (const heading of html.match(/<h3[^>]*>/g) ?? []) {
      assert.doesNotMatch(attributeOf(heading, "class") ?? "", /uppercase/, heading);
    }
    // Nothing the editorial block draws borrows the theme's display face at all.
    assert.doesNotMatch(html, /var\(--inv-display\)/);
  });

  it("draws the countdown in very large lining numerals with small labels", () => {
    const html = editorial();

    assert.match(html, /data-countdown="upcoming"/);
    assert.match(html, /data-countdown-target="2027-05-15T23:00:00.000Z"/);
    for (const part of ["days", "hours", "minutes", "seconds"]) {
      assert.equal(count(html, `data-countdown-cell="${part}"`), 1, part);
    }
    const numerals = html.match(/data-countdown-cell="[^"]+"[^>]*><b[^>]*>/g) ?? [];

    assert.equal(numerals.length, 4);
    for (const cell of numerals) {
      assert.match(cell, /text-\[2\.\d+rem\]/, cell);
      assert.match(cell, /lining-nums/, cell);
      assert.match(cell, /var\(--font-cormorant-garamond\)/, cell);
    }
    for (const unit of html.match(
      /data-countdown-cell="[^"]+"[^>]*><b[^>]*>[^<]*<\/b><small[^>]*>/g,
    ) ?? []) {
      assert.match(unit, /uppercase/, unit);
      assert.match(unit, /tracking-\[0\.2em\]/, unit);
    }
  });

  it("keeps every form's action and every field name in the editorial skin", () => {
    const html = editorial();
    const forms = html.match(/<form\b[^>]*>/g) ?? [];
    const actionOf = (marker: string): string | undefined => {
      const form = forms.find((tag) => tag.includes(marker));

      return form === undefined ? undefined : attributeOf(form, "action");
    };

    assert.equal(actionOf("data-rsvp-form"), RSVP_ACTION);
    assert.equal(actionOf("data-guest-rsvp-form"), GUEST_RSVP_ACTION);
    assert.equal(actionOf("data-guestbook-form"), GUESTBOOK_ACTION);
    assert.equal(actionOf("data-guest-album-form"), ALBUM_ACTION);
    assert.match(html, /method="post"/);
    assert.match(html, /enctype="multipart\/form-data"/i);
    assert.deepEqual(controlNames(html), controlNames(render(RICH)));
    // The islands the forms lean on are the same three, and no island was added.
    assert.match(html, /data-companion-rows=""/);
    assert.match(html, /name="dietaryNotes"/);
    assert.match(html, /name="partySize"/);
  });

  it("answers the reply card with large choice chips built on the real radios", () => {
    const html = editorial();
    const chips = html.match(/<label[^>]*data-choice="[^"]+"[^>]*>/g) ?? [];
    const radios = html.match(/<input[^>]*name="attending"[^>]*>/g) ?? [];

    assert.equal(chips.length, 4);
    for (const chip of chips) {
      const chipClass = attributeOf(chip, "class") ?? "";

      assert.match(chipClass, /min-h-\[3\.[4-9]rem\]/, chip);
      assert.match(chipClass, /has-checked:border-\(--inv-accent\)/, chip);
      assert.match(chipClass, /has-checked:bg-/, chip);
      assert.match(chipClass, /has-\[:focus-visible\]:outline-2/, chip);
      assert.match(chipClass, /has-\[:focus-visible\]:outline-offset-2/, chip);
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
      // The real radio keeps its place in the tab order, its name, and its own focus ring.
      assert.equal(attributeOf(radio, "disabled"), undefined);
      assert.equal(attributeOf(radio, "tabindex"), undefined);
      assert.equal(attributeOf(radio, "hidden"), undefined);
      assert.equal(attributeOf(radio, "aria-hidden"), undefined);
      // The open card still asks for an answer: the «sí» radio of each card is the required one.
      if (attributeOf(radio, "value") === "si") {
        assert.match(radio, /required=""/, radio);
      } else {
        assert.doesNotMatch(radio, /required/, radio);
      }
    }
    assert.match(html, />Sí, ahí estaré</);
    assert.match(html, />No podré ir</);
    // The stationery suite keeps its own warm pair of answers.
    assert.doesNotMatch(html, />Acepta con gusto</);
  });

  it("keeps at most one filled action per chapter and draws the rest as text actions with an arrow", () => {
    const html = editorial();
    const slices = insertSlices(html);
    const filled = new Set<string>();

    for (const [id, slice] of slices) {
      const primaries = actionTags(slice, "primary").length;

      assert.ok(primaries <= 1, `${id} draws ${primaries} filled actions`);
      if (primaries === 1) {
        filled.add(id);
      }
    }
    // Every chapter with an action spends one filled accent on it, except the three the artboard keeps quiet.
    assert.ok(filled.size >= 7, [...filled].join(", "));
    assert.deepEqual(
      ["gift-registry", "whatsapp", "music"].filter((id) => filled.has(id)),
      [],
    );
    assert.ok(actionTags(html, "secondary").length >= 6);

    for (const action of actionElements(html, "secondary")) {
      const text = action.slice(0, 200);

      // The registry's links carry their own arrow in their words; every other text action draws ours.
      assert.ok(
        action.includes("data-action-arrow") || action.includes("Ver mesa →"),
        "a text action carries an arrow",
      );
      assert.doesNotMatch(text, /rounded-full bg-\(--inv-accent\)/, text);
    }
    for (const action of [
      ...actionElements(html, "primary"),
      ...actionElements(html, "secondary"),
    ]) {
      const actionClass = attributeOf(action.slice(0, action.indexOf(">") + 1), "class") ?? "";

      assert.match(actionClass, /min-h-1[12]/, action.slice(0, 120));
      assert.match(actionClass, /min-w-11/, action.slice(0, 120));
    }
    // No chapter repeats the generic dark pill of the other layouts.
    assert.doesNotMatch(html, /rounded-full bg-\(--inv-accent\)/);
    for (const arrow of html.match(/<svg[^>]*data-action-arrow[^>]*>/g) ?? []) {
      assert.equal(attributeOf(arrow, "aria-hidden"), "true");
    }
  });

  it("writes the editorial answer and the kickers in both languages", () => {
    assert.match(editorial(RICH, "en"), />I&#x27;ll be there</);
    assert.match(editorial(RICH, "en"), />I won&#x27;t be able to make it</);
    assert.match(editorial(RICH, "en"), />Programme</);
    assert.match(editorial(RICH, "en"), />Gifts</);
    // The default look keeps its own words.
    assert.match(render(RICH, { locale: "en" }), />Yes, I&#x27;ll be there</);
    assert.doesNotMatch(editorial(RICH, "en"), />Yes, I&#x27;ll be there</);
  });

  it("draws the programme with thin line icons and display-face times", () => {
    const html = editorial();
    const icons = html.match(/<span[^>]*data-stop-icon=""[^>]*>/g) ?? [];

    assert.equal(icons.length, 3);
    assert.match(icons[0] ?? "", /role="img"/);
    assert.match(icons[0] ?? "", /aria-label="Primer momento"/);
    for (const icon of icons.slice(1)) {
      assert.equal(attributeOf(icon, "aria-hidden"), "true");
    }
    assert.deepEqual(
      [...html.matchAll(/<time[^>]*>([^<]+)<\/time>/g)].map((match) => match[1]),
      ["17:00", "18:30", "19:30"],
    );
    for (const time of html.match(/<time[^>]*>/g) ?? []) {
      assert.match(attributeOf(time, "class") ?? "", /text-\[1\.1\d*rem\]/, time);
      assert.match(attributeOf(time, "style") ?? "", /tabular-nums/, time);
      assert.match(attributeOf(time, "style") ?? "", /font-cormorant-garamond/, time);
    }
    // The programme's own hairline runs between the stops, never as a card border.
    const rails =
      (insertSlices(html).get("itinerary") ?? "").match(
        /<span aria-hidden="true" class="[^"]*flex-1[^"]*"><\/span>/g,
      ) ?? [];

    assert.equal(rails.length, 2);
    for (const rail of rails) {
      assert.match(rail, /w-px/, rail);
    }
    // The stop's directions link is a text action with the line's arrow, as every outbound one is.
    assert.equal(count(insertSlices(html).get("itinerary") ?? "", "data-action-arrow"), 2);
  });

  it("gives each store a monogram tile", () => {
    const html = editorial();
    const monograms = html.match(/<span[^>]*data-store-monogram=""[^>]*>([^<]*)<\/span>/g) ?? [];

    assert.equal(monograms.length, 2);
    assert.match(monograms[0] ?? "", />L</);
    assert.match(monograms[1] ?? "", />A</);
    for (const monogram of monograms) {
      assert.equal(
        attributeOf(monogram.slice(0, monogram.indexOf(">") + 1), "aria-hidden"),
        "true",
      );
      assert.match(
        attributeOf(monogram.slice(0, monogram.indexOf(">") + 1), "class") ?? "",
        /rounded-full/,
      );
    }
    // The registry keeps its transfer block and the copy action, outlined rather than stamped.
    assert.match(html, /data-copy-clabe="012180000123456782"/);
    assert.match(html, /data-copy-outline=""/);
    assert.doesNotMatch(html, /data-copy-stamp=""/);
  });

  it("draws the lodging as feature cards with an illustration block", () => {
    const html = editorial();
    const slices = insertSlices(html).get("lodging") ?? "";
    const figures = slices.match(/<div[^>]*data-hotel-figure=""[^>]*>/g) ?? [];

    assert.equal(figures.length, 2);
    for (const figure of figures) {
      assert.equal(attributeOf(figure, "aria-hidden"), "true");
    }
    assert.match(slices, /data-hotel="Hotel Misión"/);
    assert.match(slices, /data-hotel="Hotel Real de Minas"/);
    // One filled booking — the first hotel's — and a text action with an arrow for the second.
    assert.equal(actionTags(slices, "primary").length, 1);
    assert.ok(actionTags(slices, "secondary").length >= 3);
    assert.doesNotMatch(html, /data-postcard/);
    assert.doesNotMatch(html, /data-stamp/);
  });

  it("frames the livestream in a screen of its own", () => {
    const html = editorial();

    assert.match(html, /data-matte=""/);
    assert.match(html, /data-livestream-player/);
    assert.match(html, /Inicia a las 17:00 h/);
  });

  it("hangs the gallery as a magazine mosaic of two and then three", () => {
    const html = editorial();
    const grid = html.match(/<div[^>]*data-gallery-grid=""[^>]*>/)?.[0] ?? "";
    const gridClass = unescapeHtml(attributeOf(grid, "class") ?? "");

    // The first photograph spans two thirds and the second one third; the rest of the row of three is square.
    assert.match(gridClass, /grid-cols-6/, gridClass);
    assert.match(gridClass, /\[&>a:nth-child\(1\)\]:col-span-4/, gridClass);
    assert.match(gridClass, /\[&>a:nth-child\(2\)\]:col-span-2/, gridClass);
    assert.match(gridClass, /\[&>a:nth-child\(n\+3\)\]:col-span-2/, gridClass);
    assert.equal(count(html, 'data-polaroid=""'), 0);
    for (const tile of html.match(/<a[^>]*href="https:\/\/cdn\.invitame\.mx\/foto-[^"]*"[^>]*>/g) ??
      []) {
      assert.match(attributeOf(tile, "class") ?? "", /overflow-hidden/, tile);
    }
    for (const image of html.match(/<img[^>]*cdn\.invitame\.mx\/foto-[^>]*>/g) ?? []) {
      assert.match(attributeOf(image, "class") ?? "", /object-cover/, image);
      assert.match(image, /loading="lazy"/, image);
    }
  });

  it("draws the guest's pass as a minimal ticket that keeps its QR and its table", () => {
    const html = editorial();
    const pass = insertSlices(html).get("pass") ?? "";

    assert.doesNotMatch(pass, /data-ticket|data-perforation/);
    assert.match(pass, /src="data:image\/svg\+xml/);
    assert.match(pass, /<dt[^>]*>Mesa<\/dt>/);
    assert.match(pass, /<dd[^>]*>7<\/dd>/);
    assert.match(pass, /<dt[^>]*>Personas<\/dt>/);
    assert.match(pass, /Familia Gómez/);
    const nameHeading = pass.match(/<h3[^>]*>Familia Gómez<\/h3>/)?.[0] ?? "";

    assert.match(attributeOf(nameHeading, "style") ?? "", /font-cormorant-garamond/, nameHeading);
  });

  it("writes the guestbook notes as handwritten lines with small-caps signatures", () => {
    const html = editorial();
    const book = insertSlices(html).get("guestbook") ?? "";
    const messages = book.match(/<p[^>]*whitespace-pre-line[^>]*>/g) ?? [];

    assert.equal(messages.length, 2);
    for (const message of messages) {
      assert.match(attributeOf(message, "style") ?? "", /font-style:italic/, message);
      assert.match(attributeOf(message, "style") ?? "", /font-cormorant-garamond/, message);
    }
    for (const signature of book.match(/<p[^>]*>Tía Rosa<\/p>|<p[^>]*>Sofía y Jorge<\/p>/g) ?? []) {
      const signatureClass =
        attributeOf(signature.slice(0, signature.indexOf(">") + 1), "class") ?? "";

      assert.match(signatureClass, /uppercase/, signature);
      assert.doesNotMatch(
        attributeOf(signature.slice(0, signature.indexOf(">") + 1), "style") ?? "",
        /--inv-display/,
      );
    }
    assert.equal(count(book, 'data-signature=""'), 0);
  });

  it("keeps the album and the WhatsApp note as quiet strips", () => {
    const html = editorial();
    const album = insertSlices(html).get("guestAlbum") ?? "";
    const whatsapp = insertSlices(html).get("whatsapp") ?? "";

    assert.match(album, /data-guest-album-form/);
    assert.equal(actionTags(album, "primary").length, 1);
    assert.match(album, /4 fotos publicadas/);
    // WhatsApp is a line of text with an underlined action, not another filled pill.
    assert.equal(actionTags(whatsapp, "primary").length, 0);
    assert.equal(actionTags(whatsapp, "secondary").length, 1);
  });

  it("ships no script, no inline handler, no new client island, and respects reduced motion", () => {
    const html = editorial();

    assert.doesNotMatch(html, /<script/i);
    assert.doesNotMatch(html, /\son[a-z]+=/);
    const sources = readdirSync(FEATURES_DIRECTORY, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
      .map((entry) => readFileSync(join(entry.parentPath, entry.name), "utf8"));

    assert.equal(sources.filter((source) => /^\s*["']use client["'];?/m.test(source)).length, 6);
    const skinSource = readFileSync(
      new URL("../../app/_components/invitation-features/editorial-skin.ts", import.meta.url),
      "utf8",
    );

    assert.doesNotMatch(skinSource, /^\s*["']use client["'];?/m);
    // A transition is always paired with the reduced-motion opt-out.
    for (const tag of html.match(/<[^>]*class="[^"]*transition[^"]*"[^>]*>/g) ?? []) {
      assert.match(attributeOf(tag, "class") ?? "", /motion-reduce:transition-none/, tag);
    }
    assert.match(html, /motion-reduce:transition-none/);
  });

  it("draws every colour from the theme's own variables", () => {
    const html = editorial();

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

  it("keeps the preview mode and the preview marks working in the editorial skin", () => {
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
    const html = editorial({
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
    // The locked chapter is editorial paper too, and the section it replaces is gone.
    assert.match(html, /data-preview-locked=""[^>]*data-skin="editorial"/);
    assert.doesNotMatch(html, /data-gallery-grid/);
    // The block itself sends nothing to another service in a preview.
    assert.doesNotMatch(html, /<form[^>]*action=/);
    assert.ok(count(html, 'data-preview-demo=""') > 0);
  });
});

describe("the editorial insert fills its width with one store and one link", () => {
  it("lets a single store take the whole row and keeps two stores side by side", () => {
    const details = RICH.giftRegistryDetails;

    assert.ok(details !== undefined && details !== null);
    const single = editorial({
      ...RICH,
      giftRegistryDetails: { ...details, stores: details.stores.slice(0, 1) },
    });
    const list = unescapeHtml(
      /<ul[^>]*class="([^"]*grid-cols-2[^"]*)"[^>]*>\s*<li/.exec(single)?.[1] ?? "",
    );

    assert.match(list, /\[&>li:only-child\]:col-span-2/);
    assert.equal(count(editorial(), "data-gift-qr"), 2);
  });

  it("centres the action of a link-only transmission inside its plate", () => {
    const html = editorial({
      ...RICH,
      livestream: { url: "https://vimeo.com/event/123", videoId: null, note: null },
    });
    const matte = unescapeHtml(/data-matte=""[^>]*>\s*<div class="([^"]*)"/.exec(html)?.[1] ?? "");

    assert.match(matte, /items-center justify-center/);
    assert.match(matte, /\[&>div\]:justify-center/);
  });
});
