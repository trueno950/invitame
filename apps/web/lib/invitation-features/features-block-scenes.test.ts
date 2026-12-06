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
import {
  ELEGANT_THEME,
  ELEGANT_THEMES,
  type ElegantThemeKey,
} from "../../lib/renderers/elegant-themes.ts";
import type { EventFacts } from "./event-facts.ts";
import type {
  FeaturePreviewMark,
  InvitationFeatures,
  RsvpFormAction,
} from "./invitation-features.ts";

/*
 * The scenes skin of the shared features block (S2, S3, S5). The third layout of the elegant line asks the block for
 * the scenes of «Escenas inmersivas»: the same features, the same forms, the same islands, and only the presentation
 * changes. The suite proves the three things that make the seam safe — the other two skins keep the markup they ship
 * today, every scene is a band of its own with a design of its own, and everything a guest reads on a deep scene keeps
 * a contrast of 4.5:1 or more on all eight elegant themes.
 */

const SKIN: FeatureSkin = "scenes";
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

/** Every feature the block draws, switched on, so one render proves the whole run of scenes (S2). */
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

/** The scenes of the rich render, in the block's own order (S2). */
const SCENE_IDS = [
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

/** The depth of each scene: the deep ones carry light text, the light ones the theme's ink. */
const DEPTHS: ReadonlyArray<readonly [string, string]> = [
  ["countdown", "ink"],
  ["itinerary", "background"],
  ["gift-registry", "accent"],
  ["lodging", "background"],
  ["livestream", "ink"],
  ["map", "background"],
  ["calendar", "ink"],
  ["whatsapp", "background"],
  ["music", "ink"],
  ["gallery", "background"],
  ["guest", "soft"],
  ["rsvp", "soft"],
  ["guest-rsvp", "background"],
  ["pass", "ink"],
  ["guestAlbum", "background"],
  ["guestbook", "ink"],
];

const DEEP = new Set(["ink", "accent"]);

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

function scenes(features: InvitationFeatures = RICH, locale: "es" | "en" = "es"): string {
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

/** The opening tag of a band, given its id. */
function bandTag(html: string, id: string): string {
  return (
    html.match(new RegExp(`<div [^>]*data-feature="${id}"[^>]*data-skin="scenes"[^>]*>`))?.[0] ?? ""
  );
}

/** Every band of a render: its feature id and the slice of markup it owns, up to the next band. */
function bandSlices(html: string): Map<string, string> {
  const markers = [...html.matchAll(/data-feature="([^"]+)"[^>]*data-skin="scenes"/g)].map(
    (match) => ({ id: match[1] ?? "", at: match.index ?? 0 }),
  );
  const slices = new Map<string, string>();

  for (const [index, marker] of markers.entries()) {
    const start = html.lastIndexOf("<div ", marker.at);
    const end = markers[index + 1]?.at ?? html.length;

    slices.set(marker.id, html.slice(start, end));
  }

  return slices;
}

/** The name of every control of a render, in document order: the fields one path gives every skin. */
function controlNames(html: string): string[] {
  return (html.match(/<(?:input|select|textarea)\b[^>]*>/g) ?? []).map(
    (tag) => attributeOf(tag, "name") ?? "",
  );
}

/** The feature ids the block renders, in document order, which is the order every skin keeps. */
function sectionOrder(html: string): string[] {
  return [...html.matchAll(/data-feature="([^"]+)"/g)]
    .map((match) => match[1] ?? "")
    .filter((id) => id !== "lodging-transport");
}

function actionTags(html: string, kind: "primary" | "secondary"): string[] {
  return html.match(new RegExp(`<(?:a|button)\\b[^>]*data-action="${kind}"[^>]*>`, "g")) ?? [];
}

/* ---------------------------------------------------------------------------------------------
 * Contrast: the same arithmetic a browser paints, so a deep scene's tokens are measured, not trusted.
 * ------------------------------------------------------------------------------------------- */

/** The `#rrggbb` channels of a theme colour. */
function channels(hex: string): [number, number, number] {
  const digits = hex.replace("#", "").trim();

  return [0, 2, 4].map((start) => Number.parseInt(digits.slice(start, start + 2), 16)) as [
    number,
    number,
    number,
  ];
}

/** WCAG relative luminance of an `#rrggbb` colour, on the sRGB transfer function. */
function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map((channel) => {
    const value = channel / 255;

    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The WCAG contrast of two opaque colours. */
function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a) as [
    number,
    number,
  ];

  return (lighter + 0.05) / (darker + 0.05);
}

function toHex(mixed: readonly number[]): string {
  return `#${mixed.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
}

/** A theme's colour for one `--inv-*` role, as the layout sets it on its root. */
function themeColor(theme: ElegantThemeKey, role: string): string {
  const themeColors = ELEGANT_THEME[theme].colors;

  if (role === "--inv-on-accent") {
    return "#ffffff";
  }

  // The theme's roles are camelCase in the source and kebab-case in the CSS variables.
  const name = role
    .replace("--inv-", "")
    .replace(/-([a-z])/g, (_dash, letter: string) => letter.toUpperCase());

  return (themeColors as unknown as Record<string, string>)[name] ?? "";
}

/**
 * Evaluate one of the skin's own token values against a theme, the way CSS does: `var(--inv-*)` reads the theme, and
 * `color-mix(in srgb, a p%, b)` interpolates the two colours in the sRGB channels the browser paints.
 */
function resolve(value: string, theme: ElegantThemeKey): string {
  const text = value.trim();
  const variable = /^var\((--[a-z-]+)\)$/.exec(text);

  if (variable !== null) {
    return themeColor(theme, variable[1] ?? "");
  }
  const plain = /^#[0-9a-fA-F]{6}$/.exec(text);

  if (plain !== null) {
    return text;
  }
  const mix = /^color-mix\(in srgb, (.+?) (\d+)%, (.+)\)$/.exec(text);

  if (mix === null) {
    throw new Error(`unresolved token: ${text}`);
  }
  const first = channels(resolve(mix[1] ?? "", theme));
  const percent = Number(mix[3] === "0" ? 0 : (mix[2] ?? "0")) / 100;
  const second = mix[3] === "transparent" ? undefined : channels(resolve(mix[3] ?? "", theme));

  // A mix toward `transparent` keeps the first colour and only lowers its alpha, which is a decoration, not a text
  // colour; the text tokens of the skin always mix two opaque theme colours.
  return second === undefined
    ? toHex(first)
    : toHex(
        first.map((channel, index) => channel * percent + (second[index] ?? 0) * (1 - percent)),
      );
}

/** The custom properties a band sets, read from the inline style it ships. */
function bandTokens(tag: string): Map<string, string> {
  const style = unescapeHtml(attributeOf(tag, "style") ?? "");
  const tokens = new Map<string, string>();

  for (const declaration of style.split(";")) {
    const [property, ...rest] = declaration.split(":");

    if (property?.startsWith("--scn-") === true && rest.length > 0) {
      tokens.set(property.trim(), rest.join(":").trim());
    }
  }

  return tokens;
}

describe("the scenes skin of the features block (S2, S3, S5)", () => {
  it("draws one full-bleed scene per feature and leaves the other skins alone", () => {
    const html = scenes();

    assert.equal(SKIN, "scenes");
    assert.match(html, /<section[^>]*data-section="features"[^>]*data-skin="scenes"/);
    for (const id of SCENE_IDS) {
      assert.match(html, new RegExp(`data-feature="${id}"[^>]*data-skin="scenes"`), id);
    }
    assert.deepEqual(
      [...bandSlices(html).keys()],
      SCENE_IDS,
      "the scenes keep the block's own order",
    );
    // One data path: the same sections, in the same order, as the markup every other layout renders.
    assert.deepEqual(sectionOrder(html), sectionOrder(render(RICH)));
    // The look that ships today and the two earlier skins are not scenes.
    assert.doesNotMatch(render(RICH), /data-skin|data-scene|data-seam/);
    assert.doesNotMatch(render(RICH, { skin: "stationery" }), /data-scene|data-seam/);
    assert.doesNotMatch(render(RICH, { skin: "editorial" }), /data-scene|data-seam/);
  });

  it("gives every scene its own band with generous padding and a gold thread at its seam", () => {
    const html = scenes();
    const bands = bandSlices(html);

    for (const [id, depth] of DEPTHS) {
      const tag = bandTag(html, id);
      const bandClass = unescapeHtml(attributeOf(tag, "class") ?? "");

      assert.equal(attributeOf(tag, "data-scene"), depth, id);
      assert.match(bandClass, /\bw-full\b/, id);
      assert.match(bandClass, /\bpx-6\b/, id);
      assert.match(bandClass, /\bpy-1[2-9]\b/, `${id} has generous vertical padding`);
      assert.match(
        bandClass,
        depth === "ink"
          ? /bg-\(--inv-ink\)/
          : depth === "accent"
            ? /bg-\(--inv-accent\)/
            : depth === "soft"
              ? /bg-\(--inv-soft\)/
              : /bg-\(--inv-background\)/,
        id,
      );
      // A thin gold thread with its diamond sits on the seam, decoration only.
      assert.equal(count(bands.get(id) ?? "", 'data-seam=""'), 1, `${id} draws one seam`);
      const seam = (bands.get(id) ?? "").match(/<span[^>]*data-seam=""[^>]*>/)?.[0] ?? "";

      assert.equal(attributeOf(seam, "aria-hidden"), "true");
      assert.match(unescapeHtml(attributeOf(seam, "class") ?? ""), /absolute/, seam);
    }
    // No two deep scenes ever touch: a deep scene is always followed by a light one.
    const depths = SCENE_IDS.map((id) => attributeOf(bandTag(html, id), "data-scene") ?? "");

    for (const [index, depth] of depths.entries()) {
      const next = depths[index + 1];

      if (next === undefined || !DEEP.has(depth) || !DEEP.has(next)) {
        continue;
      }
      assert.fail(`${SCENE_IDS[index]} and ${SCENE_IDS[index + 1]} are both deep`);
    }
    assert.ok(depths.filter((depth) => DEEP.has(depth)).length >= 6, depths.join(", "));
  });

  it("keeps every form's action and every field name identical to the default block", () => {
    const html = scenes();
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
    // The islands the forms lean on are the same ones, and no island was added.
    assert.match(html, /data-companion-rows=""/);
    assert.match(html, /name="dietaryNotes"/);
    assert.match(html, /name="partySize"/);
    assert.match(html, /name="attending"/);
    assert.match(html, /data-copy-clabe="012180000123456782"/);
  });

  it("draws the countdown as large luminous tiles with lining numerals", () => {
    const html = scenes();
    const countdown = bandSlices(html).get("countdown") ?? "";

    assert.match(countdown, /data-countdown="upcoming"/);
    for (const part of ["days", "hours", "minutes"]) {
      assert.equal(count(countdown, `data-countdown-cell="${part}"`), 1);
    }
    const tiles = countdown.match(/data-countdown-cell="[^"]+"[^>]*>/g) ?? [];

    assert.equal(tiles.length, 3);
    for (const tile of tiles) {
      const tileClass = unescapeHtml(attributeOf(tile, "class") ?? "");

      assert.match(tileClass, /rounded-/, tile);
      assert.match(tileClass, /border-/, tile);
      // The tile is luminous: a gold hairline and a soft glow, never a flat block.
      assert.match(tileClass, /--inv-decoration-one/, tile);
      assert.match(tileClass, /shadow-\[0_0_/, tile);
    }
    for (const value of countdown.match(/data-countdown-cell="[^"]+"[^>]*><b[^>]*>/g) ?? []) {
      assert.match(value, /text-\[2\.\drem\]/, value);
      assert.match(value, /lining-nums/, value);
      assert.match(value, /tabular-nums/, value);
      assert.match(value, /font-cormorant-garamond/, value);
    }
    for (const unit of countdown.match(/<\/b><small[^>]*>/g) ?? []) {
      assert.match(unit, /uppercase/, unit);
      assert.match(unit, /tracking-\[0\.2em\]/, unit);
    }
  });

  it("answers the reply card with large chips built on the real, focusable radios", () => {
    const html = scenes();
    const chips = html.match(/<label[^>]*data-choice="[^"]+"[^>]*>/g) ?? [];
    const radios = html.match(/<input[^>]*name="attending"[^>]*>/g) ?? [];

    assert.equal(chips.length, 4);
    for (const chip of chips) {
      const chipClass = unescapeHtml(attributeOf(chip, "class") ?? "");

      assert.match(chipClass, /min-h-\[4\.\drem\]/, chip);
      assert.match(chipClass, /has-checked:border-/, chip);
      assert.match(chipClass, /has-checked:bg-/, chip);
      assert.match(chipClass, /has-checked:shadow-/, chip);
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
      assert.equal(attributeOf(radio, "disabled"), undefined);
      assert.equal(attributeOf(radio, "tabindex"), undefined);
      assert.equal(attributeOf(radio, "hidden"), undefined);
      assert.equal(attributeOf(radio, "aria-hidden"), undefined);
      if (attributeOf(radio, "value") === "si") {
        assert.match(radio, /required=""/, radio);
      } else {
        assert.doesNotMatch(radio, /required/, radio);
      }
    }
    assert.match(html, />Cuenta conmigo</);
    assert.match(html, />No podré acompañarte</);
    // The two earlier skins keep their own pair of answers.
    assert.doesNotMatch(html, />Acepta con gusto</);
    assert.doesNotMatch(html, />Sí, ahí estaré</);
  });

  it("puts the programme on a glowing gold line with circular icon badges", () => {
    const html = scenes();
    const itinerary = bandSlices(html).get("itinerary") ?? "";
    const badges = itinerary.match(/<span[^>]*data-stop-icon=""[^>]*>/g) ?? [];

    assert.equal(badges.length, 3);
    for (const badge of badges) {
      const badgeClass = unescapeHtml(attributeOf(badge, "class") ?? "");

      assert.match(badgeClass, /rounded-full/, badge);
      assert.match(badgeClass, /border-/, badge);
      assert.match(badgeClass, /--inv-decoration-one/, badge);
      assert.equal(attributeOf(badge, "class")?.includes("bg-(--scn-bg)"), true, badge);
    }
    assert.match(badges[0] ?? "", /role="img"/);
    assert.match(badges[0] ?? "", /aria-label="Primer momento"/);
    for (const badge of badges.slice(1)) {
      assert.equal(attributeOf(badge, "aria-hidden"), "true");
    }
    // The line itself is a gradient of the theme's fine gold with its own glow, and it stops at the last badge.
    const lines =
      itinerary.match(/<span aria-hidden="true" class="[^"]*flex-1[^"]*"><\/span>/g) ?? [];

    assert.equal(lines.length, 2);
    for (const line of lines) {
      const lineClass = unescapeHtml(attributeOf(line, "class") ?? "");

      assert.match(lineClass, /w-px/, line);
      assert.match(lineClass, /linear-gradient/, line);
      assert.match(lineClass, /--inv-decoration-one/, line);
      assert.match(lineClass, /shadow-/, line);
    }
    assert.deepEqual(
      [...itinerary.matchAll(/<time[^>]*>([^<]+)<\/time>/g)].map((match) => match[1]),
      ["17:00", "18:30", "19:30"],
    );
    for (const time of itinerary.match(/<time[^>]*>/g) ?? []) {
      assert.match(attributeOf(time, "style") ?? "", /tabular-nums/, time);
      assert.match(attributeOf(time, "style") ?? "", /font-cormorant-garamond/, time);
    }
  });

  it("lights the gift tiles with a gold border and a soft glow", () => {
    const html = scenes();
    const gift = bandSlices(html).get("gift-registry") ?? "";
    const tiles = gift.match(/<li[^>]*data-gift-store="[^"]+"[^>]*>/g) ?? [];

    assert.equal(tiles.length, 2);
    for (const tile of tiles) {
      const tileClass = unescapeHtml(attributeOf(tile, "class") ?? "");

      assert.match(tileClass, /border-/, tile);
      assert.match(tileClass, /--inv-decoration-one/, tile);
      assert.match(tileClass, /shadow-\[0_0_/, tile);
      assert.match(tileClass, /rounded-/, tile);
    }
    assert.match(gift, /data-gift-transfer=""/);
    // The registry's one action is the copy of the CLABE; the stores are gold outlines.
    assert.match(gift, /data-copy-scene=""/);
    assert.equal(actionTags(gift, "secondary").length, 2);
    assert.equal(actionTags(gift, "primary").length, 0);
  });

  it("scrolls the hotels and the gallery in labelled, keyboard-scrollable snap regions", () => {
    const html = scenes();
    const lodging = bandSlices(html).get("lodging") ?? "";
    const gallery = bandSlices(html).get("gallery") ?? "";
    const hotels = lodging.match(/<div[^>]*data-hotel-carousel=""[^>]*>/)?.[0] ?? "";
    const grid = gallery.match(/<div[^>]*data-gallery-grid=""[^>]*>/)?.[0] ?? "";

    for (const [region, label] of [
      [hotels, "Hoteles sugeridos"],
      [grid, "Fotos de la celebración"],
    ] as const) {
      const regionClass = unescapeHtml(attributeOf(region, "class") ?? "");

      assert.ok(region !== "", `${label} has a region`);
      assert.equal(attributeOf(region, "role"), "region");
      assert.equal(attributeOf(region, "aria-label"), label);
      assert.equal(attributeOf(region, "tabindex"), "0");
      assert.match(regionClass, /overflow-x-auto/, region);
      assert.match(regionClass, /snap-x/, region);
      assert.match(regionClass, /snap-mandatory/, region);
    }
    const cards = lodging.match(/<div[^>]*class="[^"]*data|data-hotel="[^"]+"/g) ?? [];

    assert.ok(cards.length >= 2, cards.join(", "));
    for (const hotel of lodging.match(/<div[^>]*data-hotel="[^"]+"[^>]*>/g) ?? []) {
      const hotelClass = unescapeHtml(attributeOf(hotel, "class") ?? "");

      assert.match(hotelClass, /w-\[8\d%\]/, hotel);
      assert.match(hotelClass, /shrink-0/, hotel);
      assert.match(hotelClass, /snap-start/, hotel);
    }
    for (const tile of gallery.match(
      /<a[^>]*href="https:\/\/cdn\.invitame\.mx\/foto-[^"]*"[^>]*>/g,
    ) ?? []) {
      const tileClass = unescapeHtml(attributeOf(tile, "class") ?? "");

      assert.match(tileClass, /w-\[7\d%\]/, tile);
      assert.match(tileClass, /shrink-0/, tile);
      assert.match(tileClass, /snap-center/, tile);
    }
    for (const image of gallery.match(/<img[^>]*cdn\.invitame\.mx\/foto-[^>]*>/g) ?? []) {
      assert.match(attributeOf(image, "class") ?? "", /object-cover/, image);
      assert.match(image, /loading="lazy"/, image);
    }
  });

  it("keeps the runs of cards inside their own region, never wider than the invitation", () => {
    const html = scenes();
    const tracks = [
      ["lodging", /<div[^>]*data-hotel-carousel=""[^>]*>/],
      ["gallery", /<div[^>]*data-gallery-grid=""[^>]*>/],
    ] as const;

    for (const [band, tagPattern] of tracks) {
      const track = (bandSlices(html).get(band) ?? "").match(tagPattern)?.[0] ?? "";
      const trackClass = unescapeHtml(attributeOf(track, "class") ?? "").split(/\s+/);

      assert.ok(track !== "", `${band} draws its carousel`);
      // The carousel is full bleed through its negative margin, so it must not lend the invitation the width of its
      // own contents: a scroll container that sizes itself from a row of cards makes every band as wide as the run of
      // hotels, and the guest scrolls the page sideways instead of the carousel (S5). `contain: inline-size` takes the
      // cards out of the intrinsic width, and `min-w-0` lets the track shrink inside the band's column.
      for (const required of [
        "min-w-0",
        "overflow-x-auto",
        "[contain:inline-size]",
        "snap-x",
        "snap-mandatory",
      ]) {
        assert.ok(trackClass.includes(required), `${band} carousel carries ${required}`);
      }
      assert.ok(
        !trackClass.some((token) => /^-?w-(?:\[|screen|\d)/.test(token)),
        `${band} carousel keeps the width the band gives it`,
      );
    }

    // Nothing the skin draws claims a width of its own wider than the phone-wide invitation it sits in.
    for (const tag of html.match(/<[a-z]+[^>]*class="[^"]*"[^>]*>/g) ?? []) {
      const classes = unescapeHtml(attributeOf(tag, "class") ?? "").split(/\s+/);

      for (const token of classes) {
        const fixed = /^(?:w|min-w)-\[(\d+(?:\.\d+)?)(px|rem)\]$/.exec(token);

        if (fixed === null) {
          continue;
        }

        const width = Number(fixed[1]) * (fixed[2] === "rem" ? 16 : 1);

        assert.ok(width <= 240, `${token} is wider than the narrowest phone column`);
      }
    }
  });

  it("plays the playlist on a record of its own, with a motion-safe spin", () => {
    const html = scenes();
    const music = bandSlices(html).get("music") ?? "";
    const record = music.match(/<div[^>]*data-record=""[^>]*>/)?.[0] ?? "";
    const recordClass = unescapeHtml(attributeOf(record, "class") ?? "");

    assert.ok(record !== "", "the record is drawn");
    assert.equal(attributeOf(record, "aria-hidden"), "true");
    assert.match(recordClass, /rounded-full/, record);
    assert.match(recordClass, /motion-safe:animate-/, record);
    assert.doesNotMatch(recordClass, /(?:^|\s)animate-/, "no animation outside motion-safe");
    assert.match(recordClass, /motion-reduce:animate-none/, record);
    // The cover the provider stored is the label of the record, and the action opens the playlist.
    assert.match(music, /src="https:\/\/i\.scdn\.co\/image\/cover\.jpg"/);
    assert.match(music, /Nuestra boda/);
    assert.equal(actionTags(music, "primary").length, 1);
    // The sleeve of the stationery suite and the strip of the editorial line are not a record.
    assert.doesNotMatch(music, /data-sleeve|data-music-strip/);
  });

  it("prints the guest's pass as a VIP card that keeps its QR and its table", () => {
    const html = scenes();
    const pass = bandSlices(html).get("pass") ?? "";
    const tag = bandTag(html, "pass");

    assert.equal(attributeOf(tag, "data-scene"), "ink");
    assert.match(pass, /src="data:image\/svg\+xml/);
    assert.match(pass, /<dt[^>]*>Mesa<\/dt>/);
    assert.match(pass, /<dd[^>]*>7<\/dd>/);
    assert.match(pass, /<dt[^>]*>Personas<\/dt>/);
    assert.match(pass, /Familia Gómez/);
    // The QR sits on its own light plate, so it stays scannable on the deep scene, and the tear is dashed.
    const qr = pass.match(/<img[^>]*src="data:image\/svg\+xml[^>]*>/)?.[0] ?? "";

    assert.match(unescapeHtml(attributeOf(qr, "class") ?? ""), /bg-\(--inv-surface\)/, qr);
    assert.match(pass, /border-dashed/);
    assert.doesNotMatch(pass, /data-ticket|data-perforation/);
  });

  it("floats the guestbook notes over the deep scene", () => {
    const html = scenes();
    const book = bandSlices(html).get("guestbook") ?? "";
    const notes = book.match(/<li[^>]*data-guestbook-note=""[^>]*>/g) ?? [];

    assert.equal(notes.length, 2);
    const angles = notes.map((note) => {
      const style = attributeOf(note, "style") ?? "";
      const rotate = /rotate\((-?[\d.]+)deg\)/.exec(style);

      return rotate?.[1] ?? "";
    });

    assert.notEqual(angles[0], angles[1], "the notes are tilted against each other");
    for (const note of notes) {
      const noteClass = unescapeHtml(attributeOf(note, "class") ?? "");

      // The note is its own sheet of light paper on the deep scene, so it carries the theme's ink, not the scene's.
      assert.match(noteClass, /bg-\(--inv-surface\)/, note);
      assert.match(noteClass, /shadow-/, note);
    }
    for (const message of book.match(/<p[^>]*whitespace-pre-line[^>]*>/g) ?? []) {
      assert.match(unescapeHtml(attributeOf(message, "class") ?? ""), /--inv-ink/, message);
      assert.match(attributeOf(message, "style") ?? "", /font-style:italic/, message);
    }
    assert.equal(actionTags(book, "primary").length, 1);
  });

  it("spends at most one filled action per scene and keeps every action contrast-safe", () => {
    const html = scenes();
    const bands = bandSlices(html);
    const filled = new Set<string>();

    for (const [id, slice] of bands) {
      const primaries = actionTags(slice, "primary").length;

      assert.ok(primaries <= 1, `${id} draws ${primaries} filled actions`);
      if (primaries === 1) {
        filled.add(id);
      }
    }
    // The scenes the artboard fills are the ones that carry the guest's one next step.
    assert.deepEqual(
      ["countdown", "itinerary", "gift-registry", "guest", "gallery", "pass"].filter((id) =>
        filled.has(id),
      ),
      [],
    );
    assert.ok(filled.size >= 8, [...filled].join(", "));
    assert.ok(actionTags(html, "secondary").length >= 5);
    for (const action of [...actionTags(html, "primary"), ...actionTags(html, "secondary")]) {
      const actionClass = unescapeHtml(attributeOf(action, "class") ?? "");

      assert.match(actionClass, /min-h-1[12]/, action.slice(0, 120));
      assert.match(actionClass, /min-w-11/, action.slice(0, 120));
      // Every action reads its colours from the scene, never from a fixed role that could vanish on a deep band.
      assert.match(actionClass, /--scn-/, action.slice(0, 120));
      assert.doesNotMatch(actionClass, /text-\(color:--inv-(?:accent|ink)\)/, action.slice(0, 120));
      assert.doesNotMatch(actionClass, /rounded-full bg-\(--inv-accent\)/, action.slice(0, 120));
    }
    // A deep scene's filled action is the light surface with the theme's ink: the reverse of a light scene's accent.
    // The livestream spends its one action inside the player's own facade, so the three that draw theirs are measured.
    const deepFilled = ["calendar", "music", "guestbook"].map(
      (id) => actionTags(bands.get(id) ?? "", "primary")[0] ?? "",
    );

    for (const action of deepFilled) {
      const actionClass = unescapeHtml(attributeOf(action, "class") ?? "");

      assert.match(actionClass, /bg-\(--scn-fill-bg\)/, action);
      assert.match(actionClass, /text-\(color:--scn-fill-ink\)/, action);
    }
  });

  it("keeps 4.5:1 or more for every text token of every scene on all eight elegant themes", () => {
    const html = scenes();
    const bands = bandSlices(html);

    assert.deepEqual(
      [...bands.keys()].filter((id) => attributeOf(bandTag(html, id), "data-scene") === "accent"),
      ["gift-registry"],
    );
    // Every scene of the block, light and deep: its ink, its quieter line, and its small caps are measured against the
    // background it paints, because the skin decides the text colour and the theme decides the pixels.
    for (const id of SCENE_IDS) {
      const tag = bandTag(html, id);
      const depth = attributeOf(tag, "data-scene") ?? "";
      const tokens = bandTokens(tag);

      assert.equal(
        tokens.get("--scn-ink"),
        DEEP.has(depth) ? "var(--inv-surface)" : "var(--inv-ink)",
        `${id} writes with the ${DEEP.has(depth) ? "surface" : "ink"}`,
      );
      for (const theme of ELEGANT_THEMES) {
        const background = resolve(tokens.get("--scn-bg") ?? "", theme);

        for (const token of ["--scn-ink", "--scn-muted", "--scn-label"]) {
          const ratio = contrast(resolve(tokens.get(token) ?? "", theme), background);

          assert.ok(ratio >= 4.5, `${id} (${depth}) ${token} is ${ratio.toFixed(2)}:1 on ${theme}`);
        }
        // The filled action reverses on a deep scene and stays the accent on a light one.
        const filled = contrast(
          resolve(tokens.get("--scn-fill-ink") ?? "", theme),
          resolve(tokens.get("--scn-fill-bg") ?? "", theme),
        );

        assert.ok(filled >= 4.5, `${id} filled action is ${filled.toFixed(2)}:1 on ${theme}`);
        if (!DEEP.has(depth)) {
          continue;
        }
        // A deep scene's plates are luminous, so the tokens that sit on them are measured again.
        const tile = resolve(tokens.get("--scn-tile-bg") ?? "", theme);

        for (const token of ["--scn-ink", "--scn-tile-ink"]) {
          const ratio = contrast(resolve(tokens.get(token) ?? "", theme), tile);

          assert.ok(
            ratio >= 4.5,
            `${id} ${token} on its tile is ${ratio.toFixed(2)}:1 on ${theme}`,
          );
        }
      }
    }
  });

  it("writes the new copy of the scenes in both languages", () => {
    assert.match(scenes(RICH, "en"), />Count me in</);
    assert.match(scenes(RICH, "en"), />I can&#x27;t be there</);
    assert.match(scenes(RICH, "en"), /aria-label="Suggested hotels"/);
    assert.match(scenes(RICH, "en"), /aria-label="Photos of the celebration"/);
    assert.match(scenes(RICH), /aria-label="Hoteles sugeridos"/);
    // The other skins keep their own words.
    assert.match(render(RICH, { locale: "en" }), />Yes, I&#x27;ll be there</);
    assert.doesNotMatch(scenes(RICH, "en"), />Yes, I&#x27;ll be there</);
  });

  it("ships no script, no new client island, and moves only through CSS", () => {
    const html = scenes();

    assert.doesNotMatch(html, /<script/i);
    assert.doesNotMatch(html, /\son[a-z]+=/);
    const sources = readdirSync(FEATURES_DIRECTORY, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
      .map((entry) => readFileSync(join(entry.parentPath, entry.name), "utf8"));

    assert.equal(sources.filter((source) => /^\s*["']use client["'];?/m.test(source)).length, 6);
    const skinSource = readFileSync(
      new URL("../../app/_components/invitation-features/scenes-skin.ts", import.meta.url),
      "utf8",
    );

    assert.doesNotMatch(skinSource, /^\s*["']use client["'];?/m);
    // Under a reduced-motion preference nothing animates, and nothing is hidden when motion is off.
    for (const tag of html.match(/<[^>]*class="[^"]*animate-[^"]*"[^>]*>/g) ?? []) {
      assert.match(attributeOf(tag, "class") ?? "", /motion-safe:animate-/, tag);
    }
    for (const tag of html.match(/<[^>]*class="[^"]*transition[^"]*"[^>]*>/g) ?? []) {
      assert.match(attributeOf(tag, "class") ?? "", /motion-reduce:transition-none/, tag);
    }
    assert.doesNotMatch(html, /motion-reduce:(?:opacity-0|hidden|translate)/);
    // Nothing the scenes draw is hidden by a class: the only `hidden` they use takes the carousels' scrollbar away.
    for (const tag of html.match(/<[^>]*>/g) ?? []) {
      const tagClass = unescapeHtml(attributeOf(tag, "class") ?? "");

      assert.doesNotMatch(tagClass, /(?:^|\s)hidden(?=\s|$)/, tag.slice(0, 120));
    }
  });

  it("draws the map on the illustrated dark card the skin asks the island for", () => {
    const html = scenes();
    const map = bandSlices(html).get("map") ?? "";

    assert.match(map, /data-place-map=""/);
    assert.match(map, /data-gallery-grid=""|data-place-map=""/);
    const box =
      map.match(/<div[^>]*aria-hidden="true"[^>]*class="[^"]*h-56[^"]*"[^>]*>/)?.[0] ?? "";

    assert.match(unescapeHtml(attributeOf(box, "class") ?? ""), /bg-\[color-mix/, box);
    assert.match(unescapeHtml(attributeOf(box, "class") ?? ""), /--inv-ink/, box);
    assert.match(unescapeHtml(attributeOf(box, "class") ?? ""), /--inv-decoration-one/, box);
    // The places keep their labels, their names and the two links of the artboard.
    assert.match(map, /data-place="Ceremonia"/);
    assert.match(map, /Hacienda San Gabriel/);
    assert.equal(actionTags(map, "primary").length, 1);
    assert.equal(actionTags(map, "secondary").length, 3);
  });

  it("keeps the preview mode and the preview marks working in the scenes", () => {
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
    const html = scenes({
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
    // The locked scene is a band of the skin too, and the section it replaces is gone.
    assert.match(html, /data-preview-locked=""[^>]*data-skin="scenes"/);
    assert.doesNotMatch(html, /data-gallery-grid/);
    // The block itself sends nothing to another service in a preview.
    assert.doesNotMatch(html, /<form[^>]*action=/);
    assert.ok(count(html, 'data-preview-demo=""') > 0);
  });
});
