import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WeddingEditorialRenderer } from "../../app/_components/renderers/wedding-editorial-01/wedding-editorial-renderer.ts";
import { XVEditorialRenderer } from "../../app/_components/renderers/xv-editorial-01/xv-editorial-renderer.ts";
import type { InvitationFeatures } from "../invitation-features/invitation-features.ts";
import {
  ELEGANT_TEXT_FONT,
  ELEGANT_THEME,
  ELEGANT_THEMES,
  ORNAMENTAL_NAME_FONT,
} from "./elegant-themes.ts";

/*
 * The two editorial layouts of the elegant line (T2; S1, S3, S5): `xv-editorial-01` and
 * `wedding-editorial-01`, one visual direction shared by two content schemas. «Editorial de lujo» is the
 * invitation as a bridal-magazine spread — a full-bleed cover print (the client's photograph, or our line art),
 * the names very large in the theme's display face, a thin date line, numbered chapters with hairline rules, a
 * pull-quote message, an aligned two-column family list, the celebration, the dress code, the gift registry, the
 * shared features block, the reply line, and a closing with the monogram. A server component with no client
 * script: the theme supplies the palette, the display font, and the ornament through CSS variables.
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

interface EditorialCase {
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
  /** The initials the folio and the closing monogram carry. */
  readonly monogram: string;
  /** The cover print only this occasion draws when the invitation has no photograph. */
  readonly occasionArt: readonly RegExp[];
  /** The cover print of the other occasion, which this one must never draw. */
  readonly otherArt: readonly RegExp[];
  /** The names the layout must show one per line, in document order. */
  readonly nameLines: readonly string[];
  /** The chapter titles of the spread, in the occasion's own words. */
  readonly chapters: readonly string[];
}

const LAYOUTS: readonly EditorialCase[] = [
  {
    key: "xv-editorial-01",
    Renderer: XVEditorialRenderer,
    full: XV_FULL,
    minimal: XV_MINIMAL,
    sections: [
      "cover",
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
      "cover",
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
      /Valentina/,
      /Ramírez/,
      /Padres/,
      /Padrinos de honor/,
      /Chambelanes/,
      /Misa/,
      /Parroquia de San Agustín/,
      /18:00 h/,
      /Recepción/,
      /20:30 h/,
      /Formal · etiqueta/,
      /Mesa de regalos/,
      /Liverpool 50894421/,
      /Adriana Solís · 55 8120 4471/,
      /Gracias por acompañarnos/,
      /14 de agosto de 2027/,
    ],
    minimalStructure: [
      /Mis XV años/,
      /Valentina/,
      /Padres/,
      /Misa/,
      /Recepción/,
      /Vestimenta/,
      /Confirma tu asistencia/,
      /14 de agosto de 2027/,
    ],
    ariaLabel: "Invitación de XV años de Valentina Ramírez",
    photoAlt: "Foto de Valentina Ramírez",
    monogram: "V",
    occasionArt: [/data-cover-art="quinceanera"/, /data-cover-art=""/],
    otherArt: [/data-cover-art="couple"/],
    nameLines: [
      "Miguel Ramírez Alcántara",
      "Adriana Solís de Ramírez",
      "Joaquín Esquivel del Valle",
      "Mariana Robles de Esquivel",
      "Diego Fuentes",
      "Rodrigo Salas",
    ],
    chapters: ["Mi historia", "La familia", "La celebración", "Los detalles", "Mesa de regalos"],
  },
  {
    key: "wedding-editorial-01",
    Renderer: WeddingEditorialRenderer,
    full: WEDDING_FULL,
    minimal: WEDDING_MINIMAL,
    sections: [
      "cover",
      "message",
      "family",
      "ceremony",
      "reception",
      "details",
      "gifts",
      "rsvp",
      "closing",
    ],
    minimalSections: ["cover", "message", "ceremony", "reception", "details", "rsvp", "closing"],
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
      /Gracias por acompañarnos/,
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
    occasionArt: [/data-cover-art="couple"/, /data-cover-art=""/],
    otherArt: [/data-cover-art="quinceanera"/],
    nameLines: [
      "Roberto Sánchez y Elena Vargas",
      "Jorge Medina y Lucía Peña",
      "Andrés Reyes",
      "Camila Reyes",
    ],
    chapters: [
      "Nuestra historia",
      "Las familias",
      "La celebración",
      "Los detalles",
      "Mesa de regalos",
    ],
  },
];

function render(
  layout: EditorialCase,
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

/** The `data-chapter` values in document order. */
function chaptersOf(html: string): string[] {
  return [...html.matchAll(/data-chapter="([^"]+)"/g)].map((match) => match[1] as string);
}

const RENDERERS_DIRECTORY = fileURLToPath(
  new URL("../../app/_components/renderers/", import.meta.url),
);

const DEFAULT_PALETTE_UTILITY =
  /(?:^|[\s"'`])(?:text|bg|border|ring|fill|stroke|outline|from|via|to|shadow|decoration|caret|accent|placeholder|divide|divide-x|divide-y)-(?:white|black|transparent|current|inherit|slate|gray|grey|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{1,3})?(?=[\s"'`]|$)/;

/** The source of every editorial component, so a stray literal colour or palette utility is caught (S3). */
function editorialSources(): Array<{ file: string; source: string }> {
  return readdirSync(RENDERERS_DIRECTORY, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => /(?:elegant-editorial|[a-z]+-editorial-01)/.test(file))
    .map((file) => ({ file, source: readFileSync(file, "utf8") }));
}

describe("the editorial layouts", () => {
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
        assert.ok(html.includes(`var(${data.fontVariable})`), `${theme} display face on the cover`);
        assert.match(
          html,
          new RegExp(`<img[^>]*src="[^"]+"[^>]*alt="${layout.photoAlt}"`),
          `${theme} photo with alt text`,
        );
        assert.ok(html.includes(`aria-label="${layout.ariaLabel}"`), `${theme} accessible name`);
      }
    });

    it(`${layout.key} sets the names very large in the theme display face (S1, S3)`, () => {
      for (const theme of ELEGANT_THEMES) {
        const html = render(layout, theme);
        const names = /data-name-lockup[^>]*style="([^"]*)"/.exec(html);

        assert.ok(names, `${theme} name lockup`);
        const style = names[1] as string;
        const script =
          ORNAMENTAL_NAME_FONT[theme].fontVariable === ELEGANT_THEME[theme].fontVariable;

        assert.ok(style.includes("var(--inv-display)"), `${theme} display face`);
        assert.match(style, /font-size:\s*clamp\([^)]*\)/, `${theme} names are large`);
        // A script display face is never tracked: a letter-spaced script reads as a row of loose strokes.
        if (script) {
          assert.match(style, /letter-spacing:\s*(?:0|normal)/, `${theme} script is not tracked`);
        }
        // The one display face cut for capitals has no lowercase: the name is set in full capitals instead of
        // opening on one large initial and continuing in small caps (S3).
        assert.equal(
          style.includes("text-transform:uppercase"),
          theme === "midnight-gold",
          `${theme} capital cut`,
        );
      }
    });

    it(`${layout.key} draws the cover print and swaps it for the client's photo (S1)`, () => {
      for (const theme of ELEGANT_THEMES) {
        const drawn = render(layout, theme, layout.minimal);

        assert.match(drawn, /data-cover-print=""/);
        assert.doesNotMatch(drawn, /<img/, `${theme} no photo in a minimal invitation`);
        for (const pattern of layout.occasionArt.slice(0, 1)) {
          assert.match(drawn, pattern, `${theme} ${String(pattern)}`);
        }
        for (const pattern of layout.otherArt) {
          assert.doesNotMatch(drawn, pattern, `${theme} no ${String(pattern)}`);
        }
      }

      const photographed = render(layout, ELEGANT_THEMES[0]);

      assert.match(photographed, /data-cover-photo=""/);
      assert.doesNotMatch(photographed, /data-cover-art=/);
    });

    it(`${layout.key} sets the thin date line in lining figures and a face a guest can read (S3)`, () => {
      const lineOf = (html: string) => /data-date-line[^>]*>([\s\S]*?)<\/div>/.exec(html);

      for (const theme of ELEGANT_THEMES) {
        const html = render(layout, theme);
        const line = lineOf(html);

        assert.ok(line, `${theme} date line`);
        const markup = line[1] as string;
        const style = /style="([^"]*)"/.exec(markup)?.[1] ?? "";
        const script =
          ORNAMENTAL_NAME_FONT[theme].fontVariable === ELEGANT_THEME[theme].fontVariable;

        // The numerals follow the stationery rule: lining figures always, and the line's text face in the one
        // theme whose display face is the script, where tracked numerals read as a squiggle.
        assert.match(markup, /15 · 05 · 2027|14 · 08 · 2027/, `${theme} short date`);
        assert.match(style, /lining-nums/, `${theme} lining figures`);
        assert.ok(
          style.includes(script ? `var(${ELEGANT_TEXT_FONT.fontVariable})` : "var(--inv-display)"),
          `${theme} numerals face`,
        );
      }
    });

    it(`${layout.key} numbers its chapters in order, with a hairline rule each (S1)`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.deepEqual(chaptersOf(html), ["01", "02", "03", "04", "05"]);
      for (const title of layout.chapters) {
        assert.ok(html.includes(`>${title}<`), title);
      }
      assert.equal((html.match(/data-chapter-number=""/g) ?? []).length, 5);
    });

    it(`${layout.key} numbers the chapters it keeps when a section is hidden (S8.3)`, () => {
      const html = renderToStaticMarkup(
        createElement(layout.Renderer, {
          configuration: { componentKey: layout.key, theme: ELEGANT_THEMES[0] },
          content: { ...layout.full, message: undefined },
          hiddenFields: ["message"],
        }),
      );

      assert.deepEqual(chaptersOf(html), ["01", "02", "03", "04"]);
      assert.match(html, /data-chapter-number=""[^>]*>01</);
      assert.doesNotMatch(html, /Nuestra historia|Mi historia/);
    });

    it(`${layout.key} engraves its initials in the folio and the closing`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);
      const monograms = [...html.matchAll(/data-monogram=""[^>]*>([^<]*)</g)].map(
        (match) => match[1],
      );

      assert.deepEqual(monograms, [layout.monogram, layout.monogram]);
    });

    it(`${layout.key} renders nothing for the optional fields a minimal invitation lacks`, () => {
      const html = render(layout, ELEGANT_THEMES[0], layout.minimal);

      assert.deepEqual(sectionsOf(html), [...layout.minimalSections]);
      assert.doesNotMatch(html, /<img/);
      assert.doesNotMatch(html, /Mesa de regalos/);
      assert.doesNotMatch(html, /Chambelanes/);
      assert.doesNotMatch(html, /Familia de/);
      assert.doesNotMatch(html, /#AnaYDaniel/);
      for (const pattern of layout.minimalStructure) {
        assert.match(html, pattern, String(pattern));
      }
    });

    it(`${layout.key} renders one name per line, aligned in the family list (S1)`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);
      const lines = [...html.matchAll(/<span[^>]*data-name-line=""[^>]*>([^<]*)<\/span>/g)].map(
        (match) => match[1],
      );

      assert.deepEqual(lines, [...layout.nameLines]);
      assert.match(html, /data-family-list=""/);
    });

    it(`${layout.key} draws the place the day starts under the date`, () => {
      const start =
        layout.key === "xv-editorial-01" ? "Parroquia de San Agustín" : "Parroquia de Santa Ana";
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.match(html, new RegExp(`data-cover-place=""[^>]*>[\\s\\S]*?${start}<`));
    });

    it(`${layout.key} keeps the spread's own language inside the shared features block`, () => {
      const html = renderToStaticMarkup(
        createElement(layout.Renderer, {
          configuration: { componentKey: layout.key, theme: ELEGANT_THEMES[0] },
          content: layout.full,
          features: FEATURES,
          calendarHref: "/i/invitacion/calendario.ics",
        }),
      );

      const sections = sectionsOf(html);
      assert.ok(sections.includes("features"), "the features block draws its own section");
      assert.ok(
        sections.indexOf("features") > sections.indexOf("gifts"),
        "the block comes after the gift registry",
      );
      assert.ok(
        sections.indexOf("features") < sections.indexOf("rsvp"),
        "the block comes before the reply line",
      );
      assert.match(html, /data-feature="countdown"/);
      assert.match(html, /data-feature="map"/);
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
  }

  it("the layout asks the shared features block for the editorial skin (T1; S2)", () => {
    const layout = editorialSources().find(({ file }) => file.endsWith("editorial-layout.ts"));

    assert.ok(layout, "the editorial layout source is read");
    assert.match(layout.source, /skin: "editorial"/);
  });

  it("stays mobile-first, server-rendered, and free of decoration behind the text (S5, S6)", () => {
    for (const layout of LAYOUTS) {
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.ok(html.includes("max-w-[30rem]"), "the invitation is never wider than 30 rem");
      assert.doesNotMatch(html, /<button/);
      assert.doesNotMatch(html, /<script/);
      assert.doesNotMatch(html, /onClick|onMouseEnter|useState/);
      // Every drawing is decoration: its own `aria-hidden` block, never a wrapper around words.
      for (const art of ["data-cover-art", "data-dress-art"]) {
        const match = new RegExp(`${art}="[^"]*"`).exec(html);
        if (match !== null) {
          const start = Math.max(0, match.index - 400);
          assert.match(html.slice(start, match.index), /aria-hidden="true"/, art);
        }
      }
    }
  });

  it("keeps every colour and font of the spread themeable (S3, S6)", () => {
    for (const { file, source } of editorialSources()) {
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
