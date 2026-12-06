import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WeddingStationeryRenderer } from "../../app/_components/renderers/wedding-stationery-01/wedding-stationery-renderer.ts";
import { XVStationeryRenderer } from "../../app/_components/renderers/xv-stationery-01/xv-stationery-renderer.ts";
import type { InvitationFeatures } from "../invitation-features/invitation-features.ts";
import {
  ELEGANT_TEXT_FONT,
  ELEGANT_THEME,
  ELEGANT_THEMES,
  ORNAMENTAL_NAME_FONT,
} from "./elegant-themes.ts";

/*
 * The two stationery layouts of the elegant line (T2; S1, S3, S6): `xv-stationery-01` and
 * `wedding-stationery-01`, one visual direction shared by two content schemas. «Papelería en capas» is the
 * invitation as a suite of paper — a sealed envelope, a main card with a double gold rule and engraved
 * corners, a framed print, a message slip, the family crest, the ceremony and reception card, one insert per
 * detail, the shared features block, and a closing seal. A server component with no client script: the theme
 * supplies the palette, the display font, and the ornament through CSS variables.
 */

const XV_FULL = {
  celebrantName: "Valentina Ramírez",
  date: "2027-08-14",
  parents: "Miguel Ramírez Alcántara\nAdriana Solís de Ramírez",
  honorSponsors: "Joaquín Esquivel del Valle\nMariana Robles de Esquivel",
  chambelanes: "Diego Fuentes\nRodrigo Salas",
  ceremonyPlace: "Parroquia de San Agustín",
  ceremonyAddress: "Calle de los Fresnos 132, San Pedro de los Pinos, Ciudad de México",
  ceremonyTime: "18:00",
  receptionPlace: "Jardín de los Olivos",
  receptionAddress: "Camino Real a Santa Fe 41, Santa Fe, Ciudad de México",
  receptionTime: "20:30",
  dressCode: "Formal · etiqueta",
  message: "Hay días que se esperan toda una vida.",
  rsvpContact: "Adriana Solís · 55 8120 4471",
  giftRegistry: "Liverpool 50894421",
  mainPhoto: "https://example.com/valentina.jpg",
};

const XV_MINIMAL = {
  celebrantName: "Valentina Ramírez",
  date: "2027-08-14",
  parents: "Miguel Ramírez Alcántara\nAdriana Solís de Ramírez",
  honorSponsors: "Joaquín Esquivel del Valle\nMariana Robles de Esquivel",
  ceremonyPlace: "Parroquia de San Agustín",
  ceremonyAddress: "Calle de los Fresnos 132, San Pedro de los Pinos, Ciudad de México",
  ceremonyTime: "18:00",
  receptionPlace: "Jardín de los Olivos",
  receptionAddress: "Camino Real a Santa Fe 41, Santa Fe, Ciudad de México",
  receptionTime: "20:30",
  dressCode: "Formal · etiqueta",
  message: "Hay días que se esperan toda una vida.",
  rsvpContact: "Adriana Solís · 55 8120 4471",
};

const WEDDING_FULL = {
  coupleNameOne: "Ana Sofía",
  coupleNameTwo: "Daniel",
  date: "2027-05-15",
  firstFamilyParents: "Roberto Sánchez y Elena Vargas",
  secondFamilyParents: "Jorge Medina y Lucía Peña",
  weddingSponsors: "Andrés Reyes\nCamila Reyes",
  ceremonyPlace: "Parroquia de Santa Ana",
  ceremonyAddress: "Av. Juárez 120, Centro, Querétaro",
  ceremonyTime: "17:00",
  receptionPlace: "Hacienda San Gabriel",
  receptionAddress: "Camino a la Hacienda 8, Querétaro",
  receptionTime: "19:30",
  dressCode: "Formal",
  message: "Nos encantaría celebrar contigo.",
  rsvpContact: "Confirma con Ana Sofía al 55 1234 5678",
  giftRegistry: "Mesa de regalos · Código 4471 2205",
  hashtag: "#AnaYDaniel",
  mainPhoto: "https://example.com/ana-y-daniel.jpg",
};

const WEDDING_MINIMAL = {
  coupleNameOne: "Ana Sofía",
  coupleNameTwo: "Daniel",
  date: "2027-05-15",
  ceremonyPlace: "Parroquia de Santa Ana",
  ceremonyAddress: "Av. Juárez 120, Centro, Querétaro",
  ceremonyTime: "17:00",
  receptionPlace: "Hacienda San Gabriel",
  receptionAddress: "Camino a la Hacienda 8, Querétaro",
  receptionTime: "19:30",
  dressCode: "Formal",
  message: "Nos encantaría celebrar contigo.",
  rsvpContact: "Confirma con Ana Sofía al 55 1234 5678",
};

const FEATURES: InvitationFeatures = {
  timeZone: "America/Mexico_City",
  countdown: true,
  map: true,
  calendar: true,
  whatsapp: { phone: "+525512345678" },
  music: null,
  giftRegistry: true,
  gallery: [],
  itinerary: [],
} as unknown as InvitationFeatures;

interface StationeryCase {
  readonly key: string;
  readonly Renderer: (props: {
    configuration: unknown;
    content: unknown;
    features?: InvitationFeatures;
    calendarHref?: string;
    hiddenFields?: readonly string[];
  }) => ReactElement;
  readonly full: Record<string, unknown>;
  readonly minimal: Record<string, unknown>;
  readonly sections: readonly string[];
  readonly minimalSections: readonly string[];
  readonly structure: readonly RegExp[];
  readonly minimalStructure: readonly RegExp[];
  readonly ariaLabel: string;
  readonly photoAlt: string;
  /** The initials the monogram and the wax seal carry. */
  readonly monogram: string;
  /** The art only this occasion draws. */
  readonly occasionArt: readonly RegExp[];
  /** The art the other occasion draws, which this one must never render. */
  readonly otherArt: readonly RegExp[];
  /** The names the layout must show one per line, in document order. */
  readonly nameLines: readonly string[];
  /** The closing of the occasion (S9): the thanks of a wedding, the wait of an XV años. */
  readonly closing: string;
  /** The blessing above the family rows (S7), in the voice of the occasion. */
  readonly blessing: string;
}

/** The music the block draws on its own, right after the main card (S4). */
const MUSIC = {
  url: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
  provider: "spotify",
};

/** The gallery the suite frames (S8): the oval print, the polaroid, and one more photograph. */
const GALLERY = [
  {
    url: "https://example.com/gallery-oval.jpg",
    width: 1200,
    height: 1440,
    alt: "Los novios en el jardín",
  },
  { url: "https://example.com/gallery-closing.jpg", width: 1200, height: 1200, alt: null },
  { url: "https://example.com/gallery-third.jpg", width: 1200, height: 1200, alt: "Un brindis" },
];

const FRAMED_FEATURES: InvitationFeatures = {
  ...FEATURES,
  music: MUSIC,
  gallery: GALLERY,
} as unknown as InvitationFeatures;

const LAYOUTS: readonly StationeryCase[] = [
  {
    key: "xv-stationery-01",
    Renderer: XVStationeryRenderer,
    full: XV_FULL,
    minimal: XV_MINIMAL,
    sections: [
      "opening",
      "hero",
      "photo",
      "message",
      "family",
      "ceremony",
      "reception",
      "details",
      "gifts",
      "rsvp",
      "closing",
    ],
    minimalSections: [
      "opening",
      "hero",
      "message",
      "family",
      "ceremony",
      "reception",
      "details",
      "rsvp",
      "closing",
    ],
    structure: [
      /Mis XV años/,
      /Valentina Ramírez/,
      /Padres/,
      /Padrinos de honor/,
      /Chambelanes/,
      /Misa/,
      /Parroquia de San Agustín/,
      /18:00 h/,
      /Recepción/,
      /20:30 h/,
      /Vestimenta/,
      /Formal · etiqueta/,
      /Mesa de regalos/,
      /Liverpool 50894421/,
      /Mensaje/,
      /Confirma tu asistencia/,
      /¡Te esperamos!/,
      /14 de agosto de 2027/,
    ],
    minimalStructure: [
      /Mis XV años/,
      /Valentina Ramírez/,
      /Padres/,
      /Padrinos de honor/,
      /Misa/,
      /Recepción/,
      /Vestimenta/,
      /Confirma tu asistencia/,
      /14 de agosto de 2027/,
    ],
    ariaLabel: "Invitación de XV años de Valentina Ramírez",
    photoAlt: "Foto de Valentina Ramírez",
    monogram: "V",
    occasionArt: [/data-floral-crown=""/, /data-butterfly=""/],
    otherArt: [/data-olive-sprig=""/, /data-rings=""/, /data-crest-pair=""/],
    nameLines: [
      "Miguel Ramírez Alcántara",
      "Adriana Solís de Ramírez",
      "Joaquín Esquivel del Valle",
      "Mariana Robles de Esquivel",
      "Diego Fuentes",
      "Rodrigo Salas",
    ],
    closing: "¡Te esperamos!",
    blessing: "Con la bendición de Dios y el amor de mis padres",
  },
  {
    key: "wedding-stationery-01",
    Renderer: WeddingStationeryRenderer,
    full: WEDDING_FULL,
    minimal: WEDDING_MINIMAL,
    sections: [
      "opening",
      "hero",
      "photo",
      "message",
      "family",
      "ceremony",
      "reception",
      "details",
      "gifts",
      "rsvp",
      "closing",
    ],
    minimalSections: [
      "opening",
      "hero",
      "message",
      "ceremony",
      "reception",
      "details",
      "rsvp",
      "closing",
    ],
    structure: [
      /Nuestra boda/,
      /Ana Sofía/,
      /Daniel/,
      /Familia de Ana Sofía/,
      /Familia de Daniel/,
      /Padrinos/,
      /Ceremonia/,
      /17:00 h/,
      /Recepción/,
      /19:30 h/,
      /Vestimenta/,
      /Mesa de regalos/,
      /#AnaYDaniel/,
      /¡Gracias!/,
      /15 de mayo de 2027/,
    ],
    minimalStructure: [
      /Nuestra boda/,
      /Ana Sofía/,
      /Daniel/,
      /Ceremonia/,
      /Recepción/,
      /Vestimenta/,
      /Confirma tu asistencia/,
      /15 de mayo de 2027/,
    ],
    ariaLabel: "Invitación de boda de Ana Sofía y Daniel",
    photoAlt: "Foto de Ana Sofía y Daniel",
    monogram: "A·D",
    occasionArt: [/data-olive-sprig=""/, /data-rings=""/, /data-crest-pair=""/],
    otherArt: [/data-floral-crown=""/, /data-butterfly=""/],
    nameLines: [
      "Roberto Sánchez y Elena Vargas",
      "Jorge Medina y Lucía Peña",
      "Andrés Reyes",
      "Camila Reyes",
    ],
    closing: "¡Gracias!",
    blessing: "Con la bendición de Dios y el amor de nuestros padres",
  },
];

function render(
  layout: StationeryCase,
  theme: string,
  content: Record<string, unknown> = layout.full,
): string {
  return renderToStaticMarkup(
    createElement(layout.Renderer, {
      configuration: { componentKey: layout.key, theme },
      content,
    }),
  );
}

/** The `data-section` values in document order. */
function sectionsOf(html: string): string[] {
  return [...html.matchAll(/data-section="([^"]+)"/g)].map((match) => match[1] as string);
}

const RENDERERS_DIRECTORY = fileURLToPath(
  new URL("../../app/_components/renderers/", import.meta.url),
);

const DEFAULT_PALETTE_UTILITY =
  /(?:^|[\s"'`])(?:text|bg|border|ring|fill|stroke|outline|from|via|to|shadow|decoration|caret|accent|placeholder|divide|divide-x|divide-y)-(?:white|black|transparent|current|inherit|slate|gray|grey|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{1,3})?(?=[\s"'`]|$)/;

/** The source of every stationery component, so a stray literal color or palette utility is caught (S3). */
function stationerySources(): Array<{ file: string; source: string }> {
  return readdirSync(RENDERERS_DIRECTORY, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => /(?:elegant-stationery|[a-z]+-stationery-01)/.test(file))
    .map((file) => ({ file, source: readFileSync(file, "utf8") }));
}

describe("the stationery layouts", () => {
  for (const layout of LAYOUTS) {
    it(`${layout.key} renders every field for all eight themes`, () => {
      for (const theme of ELEGANT_THEMES) {
        const html = render(layout, theme);
        const data = ELEGANT_THEME[theme];

        assert.deepEqual(sectionsOf(html), [...layout.sections], `${theme} sections`);
        for (const pattern of layout.structure) {
          assert.match(html, pattern, `${theme} ${String(pattern)}`);
        }
        assert.match(html, new RegExp(`data-theme="${theme}"`), `${theme} theme attribute`);
        assert.ok(html.includes(`--inv-ink:${data.colors.ink}`), `${theme} theme variables`);
        assert.ok(
          html.includes(ORNAMENTAL_NAME_FONT[theme].fontVariable),
          `${theme} script name face`,
        );
        assert.match(
          html,
          new RegExp(`<img[^>]*src="[^"]+"[^>]*alt="${layout.photoAlt}"`),
          `${theme} photo with alt text`,
        );
        assert.ok(html.includes(`aria-label="${layout.ariaLabel}"`), `${theme} accessible name`);
        assert.match(
          html,
          new RegExp(`data-ornament="${data.ornament}"`),
          `${theme} closing ornament`,
        );
      }
    });

    it(`${layout.key} draws the suite of paper: envelope, main card, and closing seal`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.match(html, /data-envelope=""/);
      assert.match(html, /data-envelope-card=""/);
      assert.match(html, /data-envelope-flap=""/);
      assert.match(html, /data-wax-seal=""/);
      assert.match(html, /data-card-rule="outer"/);
      assert.match(html, /data-card-rule="inner"/);
      assert.equal((html.match(/data-corner-filigree="/g) ?? []).length, 4);
      assert.match(html, /data-date-plate=""/);
      assert.match(html, /data-print-frame=""/);
      assert.ok(html.includes("max-w-[30rem]"), "the invitation is never wider than 30 rem");
      // The sealed envelope is a poster: the page owns the opening animation, so no button of the layout's own.
      assert.doesNotMatch(html, /<button/);
      assert.doesNotMatch(html, /<script/);
    });

    it(`${layout.key} engraves its own initials and the occasion's own art`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);
      const monograms = [...html.matchAll(/data-monogram=""[^>]*>([^<]*)</g)].map(
        (match) => match[1],
      );

      assert.deepEqual(monograms, [layout.monogram]);
      assert.ok(html.includes(`>${layout.monogram}<`), "the wax seal carries the initials");
      for (const pattern of layout.occasionArt) {
        assert.match(html, pattern, String(pattern));
      }
      for (const pattern of layout.otherArt) {
        assert.doesNotMatch(html, pattern, `no ${String(pattern)}`);
      }
      assert.match(
        html,
        new RegExp(`data-crest="${layout.key === "xv-stationery-01" ? "quinceanera" : "couple"}"`),
      );
    });

    it(`${layout.key} renders nothing for the optional fields a minimal invitation lacks`, () => {
      const html = render(layout, ELEGANT_THEMES[0], layout.minimal);

      assert.deepEqual(sectionsOf(html), [...layout.minimalSections]);
      assert.doesNotMatch(html, /<img/);
      assert.doesNotMatch(html, /Mesa de regalos/);
      assert.doesNotMatch(html, /Chambelanes/);
      assert.doesNotMatch(html, /Familia de/);
      assert.doesNotMatch(html, /#AnaYDaniel/);
    });

    it(`${layout.key} keeps its required content in a minimal invitation`, () => {
      const html = render(layout, ELEGANT_THEMES[0], layout.minimal);

      for (const pattern of layout.minimalStructure) {
        assert.match(html, pattern, String(pattern));
      }
    });

    it(`${layout.key} sets the day of the date plate in a face a guest can read (S3)`, () => {
      // The day is the theme's display face, except in the theme whose display face is the line's script, where
      // it takes the line's text face: a script «14» reads as a squiggle. Lining figures always, because the
      // display faces default to old-style ones, where a «15» reads «I5» (the artboard's own numerals rule).
      const dayOf = (html: string) =>
        /class="text-\[2\.5rem\][^"]*"[^>]*style="([^"]*)">(\d+)</.exec(html);

      for (const theme of ELEGANT_THEMES) {
        const day = dayOf(render(layout, theme));

        assert.ok(day, `${theme} date plate`);
        const [, style = "", text = ""] = day;
        const script = ORNAMENTAL_NAME_FONT[theme];
        // The theme's display face reaches the markup as `--inv-display`; the text face only when the theme's
        // display face is the script, which is the one case the day must not use.
        const legibleFace =
          script.fontVariable === ELEGANT_THEME[theme].fontVariable
            ? `var(${ELEGANT_TEXT_FONT.fontVariable})`
            : "var(--inv-display)";

        assert.match(text, /^\d{1,2}$/, `${theme} day`);
        assert.match(style, /lining-nums/, `${theme} lining figures`);
        assert.ok(style.includes(legibleFace), `${theme} day face`);
      }
    });

    it(`${layout.key} renders one name per line for its lists`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);
      const lines = [...html.matchAll(/<span[^>]*data-name-line=""[^>]*>([^<]*)<\/span>/g)].map(
        (match) => match[1],
      );

      assert.deepEqual(lines, [...layout.nameLines]);
    });

    it(`${layout.key} draws the place the day starts under the date`, () => {
      const start =
        layout.key === "xv-stationery-01" ? "Parroquia de San Agustín" : "Parroquia de Santa Ana";
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.match(html, new RegExp(`data-hero-place=""[^>]*>${start}<`));
    });

    it(`${layout.key} keeps the suite's own language inside the shared features block`, () => {
      const html = renderToStaticMarkup(
        createElement(layout.Renderer, {
          configuration: { componentKey: layout.key, theme: ELEGANT_THEMES[0] },
          content: layout.full,
          features: FEATURES,
          calendarHref: "/i/invitacion/calendario.ics",
        }),
      );

      // The block is the page's one data and behaviour path; the layout only asks for the stationery skin
      // (T1). Its own section keeps the suite's closing order: after the details, before the reply line.
      const sections = sectionsOf(html);
      assert.ok(sections.includes("features"), "the features block draws its own section");
      assert.ok(
        sections.indexOf("features") > sections.indexOf("gifts"),
        "the block comes after the details",
      );
      assert.ok(
        sections.indexOf("features") < sections.indexOf("rsvp"),
        "the block comes before the reply line",
      );
      assert.match(html, /data-feature="countdown"/);
    });

    it(`${layout.key} hides a section its hidden fields name (S8.3)`, () => {
      const html = renderToStaticMarkup(
        createElement(layout.Renderer, {
          configuration: { componentKey: layout.key, theme: ELEGANT_THEMES[0] },
          content: { ...layout.full, message: undefined },
          hiddenFields: ["message"],
        }),
      );

      assert.doesNotMatch(html, /data-section="message"/);
      assert.notEqual(html, render(layout, ELEGANT_THEMES[0]));
    });

    it(`${layout.key} sets every sheet of the suite straight (S1, L2)`, () => {
      for (const theme of ELEGANT_THEMES) {
        const html = render(layout, theme);

        // The artboard tilted its inserts by half a degree; the owner asked for the cards aligned, so no sheet, print,
        // envelope, stamp, or seal is turned, and no style of the page carries a rotation.
        assert.doesNotMatch(html, /style="[^"]*rotate/, `${theme} no rotated style`);
        assert.doesNotMatch(html, /style="[^"]*skew/, `${theme} no skewed style`);
      }
    });

    it(`${layout.key} places the music right after the main card (S4)`, () => {
      const html = renderToStaticMarkup(
        createElement(layout.Renderer, {
          configuration: { componentKey: layout.key, theme: ELEGANT_THEMES[0] },
          content: layout.full,
          features: FRAMED_FEATURES,
        }),
      );

      // One player, drawn by the block's own stationery skin, between the main card and the photo: the rest of the
      // block leaves the music out, so a guest reads it once and near the top.
      assert.equal((html.match(/data-feature="music"/g) ?? []).length, 1);
      const music = html.indexOf('data-feature="music"');

      assert.ok(
        music > html.indexOf('data-section="hero"'),
        "the player comes after the main card",
      );
      assert.ok(music < html.indexOf('data-section="photo"'), "the player comes before the print");
      assert.ok(music < html.indexOf('data-feature="countdown"'), "the other features follow it");
    });

    it(`${layout.key} shows the colours of the celebration to avoid (S5)`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);
      const swatches = [...html.matchAll(/data-dress-swatch="([^"]+)"/g)].map((match) => match[1]);
      const expected =
        layout.key === "wedding-stationery-01"
          ? ["accent", "decoration-one", "decoration-two", "soft", "white"]
          : ["accent", "decoration-one", "decoration-two", "soft"];

      assert.deepEqual(swatches, expected);
      assert.ok(html.includes("Te pedimos evitar estos colores"));
      assert.ok(
        html.includes(
          layout.key === "wedding-stationery-01"
            ? "El blanco es para la novia"
            : "Estos colores son para la quinceañera",
        ),
      );
      // Every swatch carries its own text alternative: the palette it belongs to and the role it paints.
      const labels = [...html.matchAll(/<span[^>]*data-dress-swatch="[^"]+"[^>]*>/g)].map(
        (match) => /aria-label="([^"]+)"/.exec(match[0])?.[1],
      );
      const theme = ELEGANT_THEME[ELEGANT_THEMES[0]];

      assert.equal(labels.length, expected.length);
      for (const label of labels) {
        assert.ok((label as string).includes(theme.displayName), `${label} names the palette`);
      }
    });

    it(`${layout.key} draws no swatches when the dress code is hidden (S5, S8.3)`, () => {
      const html = renderToStaticMarkup(
        createElement(layout.Renderer, {
          configuration: { componentKey: layout.key, theme: ELEGANT_THEMES[0] },
          content: layout.full,
          hiddenFields: ["dressCode"],
        }),
      );

      assert.doesNotMatch(html, /data-dress-palette/);
      assert.doesNotMatch(html, /data-dress-swatch/);
      assert.doesNotMatch(html, /Te pedimos evitar estos colores/);
    });

    it(`${layout.key} opens the family card with the blessing (S7)`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.match(html, /data-family-blessing=""/);
      assert.ok(html.includes(layout.blessing));
      assert.ok(
        html.indexOf(layout.blessing) < html.indexOf('data-name-line=""'),
        "the blessing stands above the rows of names",
      );
    });

    it(`${layout.key} frames the gallery photographs in the suite's own frames (S8)`, () => {
      const framed = renderToStaticMarkup(
        createElement(layout.Renderer, {
          configuration: { componentKey: layout.key, theme: ELEGANT_THEMES[0] },
          content: layout.full,
          features: FRAMED_FEATURES,
        }),
      );

      assert.match(framed, /data-gallery-oval-photo=""/);
      assert.match(framed, /data-lace-frame=""/);
      assert.equal((framed.match(/data-closing-polaroid=""/g) ?? []).length, 2);
      assert.match(framed, /data-closing-photos=""/);
      for (const src of ["gallery-oval", "gallery-closing", "gallery-third"]) {
        assert.ok(framed.includes(`https://example.com/${src}.jpg`), `${src} is framed`);
      }
      // Every frame is lazy, covers its own box, and carries the description of the photograph.
      const photos = [...framed.matchAll(/<img[^>]*data-gallery-oval-photo[^>]*>/g)].map(
        (match) => match[0],
      );

      for (const photo of photos) {
        assert.match(photo, /loading="lazy"/);
        assert.match(photo, /alt="Los novios en el jardín"/);
        assert.match(photo, /object-cover/);
      }
      assert.match(framed, /<img[^>]*alt="Foto de la galería"/, "a photo without alt is described");

      // Without a gallery the suite draws no frame at all, and keeps the sheets it always had.
      const bare = render(layout, ELEGANT_THEMES[0], layout.full);

      assert.doesNotMatch(bare, /data-gallery-oval|data-lace-frame|data-polaroid/);
      assert.doesNotMatch(bare, /data-section="gallery"/);
    });

    it(`${layout.key} closes on the words of its occasion (S9)`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.ok(html.includes(`>${layout.closing}<`), layout.closing);
      assert.doesNotMatch(html, /Gracias por acompañarnos/);
    });
  }

  it("the layout asks the shared features block for the stationery skin (T1; S2)", () => {
    const layout = stationerySources().find(({ file }) => file.endsWith("stationery-layout.ts"));

    assert.ok(layout, "the stationery layout source is read");
    assert.match(layout.source, /skin: "stationery"/);
  });

  it("asks the block for the music alone, and for everything but the music (S4)", () => {
    const layout = stationerySources().find(({ file }) => file.endsWith("stationery-layout.ts"));

    assert.ok(layout, "the stationery layout source is read");
    assert.match(layout.source, /only: \["music"\]/);
    assert.match(layout.source, /exclude: \["music"\]/);
  });

  it("keeps every sheet of the suite straight, with no rotation in its source (S1, L2)", () => {
    const layout = stationerySources().find(({ file }) => file.endsWith("stationery-layout.ts"));

    assert.ok(layout, "the stationery layout source is read");
    assert.doesNotMatch(layout.source, /rotate|skew/);
  });

  it("keeps every colour and font of the suite themeable (S3, S6)", () => {
    for (const { file, source } of stationerySources()) {
      assert.doesNotMatch(
        source,
        DEFAULT_PALETTE_UTILITY,
        `${file} uses a default palette utility`,
      );
      // A literal colour would escape the eight themes; every colour reaches the markup through a variable.
      const literals = [...source.matchAll(/(?:^|[\s"'(])(#[0-9a-fA-F]{3,8})\b/g)].map(
        (match) => match[1],
      );

      assert.deepEqual(literals, [], `${file} writes a literal colour`);
    }
  });
});
