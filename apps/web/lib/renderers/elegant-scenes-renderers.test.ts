import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WeddingScenesRenderer } from "../../app/_components/renderers/wedding-scenes-01/wedding-scenes-renderer.ts";
import { XVScenesRenderer } from "../../app/_components/renderers/xv-scenes-01/xv-scenes-renderer.ts";
import type { InvitationFeatures } from "../invitation-features/invitation-features.ts";
import { contrastRatio } from "../theme/contrast.ts";
import {
  ELEGANT_TEXT_FONT,
  ELEGANT_THEME,
  ELEGANT_THEMES,
  ORNAMENTAL_NAME_FONT,
} from "./elegant-themes.ts";

/*
 * The two scenes layouts of the elegant line (T2; S1, S3, S5, S6): `xv-scenes-01` and `wedding-scenes-01`, one
 * visual direction shared by two content schemas. «Escenas inmersivas» is the invitation read as a sequence of
 * scenes about one phone screen tall: the sealed envelope, the hero inside a three-line gold arch with the
 * occasion's ornament or the client's own framed print, the message, the family, the celebration, the dress
 * code, the gift registry, the shared features block, the reply line, and the closing medallion. A server
 * component with no client script: the theme supplies the palette, the display font, and the gold through CSS
 * variables.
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

/** The tones of the layout, as the markup names them (S1): two deep, two light, never two equal neighbours. */
const DEEP_TONES = ["accent", "ink"];
const LIGHT_TONES = ["background", "soft"];

interface ScenesCase {
  readonly key: string;
  readonly Renderer: (props: {
    configuration: unknown;
    content: unknown;
    features?: InvitationFeatures;
    calendarHref?: string;
    hiddenFields?: readonly string[];
    locale?: "es" | "en";
  }) => ReactElement;
  readonly full: Record<string, unknown>;
  readonly minimal: Record<string, unknown>;
  /** The scene keys, in document order, for the full content. */
  readonly scenes: readonly string[];
  /** The scene keys, in document order, once the optional sections are gone. */
  readonly minimalScenes: readonly string[];
  readonly structure: readonly RegExp[];
  readonly minimalStructure: readonly RegExp[];
  readonly ariaLabel: string;
  readonly photoAlt: string;
  /** The initials the cover's seal and the closing medallion engrave. */
  readonly monogram: string;
  /** The hero art only this occasion draws when the invitation has no photograph. */
  readonly occasionArt: readonly RegExp[];
  /** The hero art of the other occasion, which this one must never draw. */
  readonly otherArt: readonly RegExp[];
  /** The names the layout shows one per line, in document order. */
  readonly nameLines: readonly string[];
  /** The heads of the scenes, in the occasion's own words. */
  readonly heads: readonly string[];
  /** The place the day starts at, under the hero's date. */
  readonly startPlace: string;
  /** The closing of the occasion (S9): the thanks of a wedding, the wait of an XV años. */
  readonly closing: string;
  /** The blessing above the family rows (S7), in the voice of the occasion. */
  readonly blessing: string;
}

/** The music the block draws on its own, right after the hero (S4). */
const MUSIC = {
  url: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
  provider: "spotify",
};

/** The gallery the scenes frame (S8): the torn scene, the closing photograph, and one more. */
const GALLERY = [
  {
    url: "https://example.com/gallery-scene.jpg",
    width: 1600,
    height: 1067,
    alt: "Los novios entre los olivos",
  },
  { url: "https://example.com/gallery-closing.jpg", width: 1200, height: 1500, alt: null },
  { url: "https://example.com/gallery-third.jpg", width: 1200, height: 1200, alt: "Un brindis" },
];

const FRAMED_FEATURES: InvitationFeatures = {
  ...FEATURES,
  music: MUSIC,
  gallery: GALLERY,
} as unknown as InvitationFeatures;

const LAYOUTS: readonly ScenesCase[] = [
  {
    key: "xv-scenes-01",
    Renderer: XVScenesRenderer,
    full: XV_FULL,
    minimal: XV_MINIMAL,
    scenes: [
      "opening",
      "hero",
      "message",
      "family",
      "celebration",
      "details",
      "gifts",
      "rsvp",
      "closing",
    ],
    minimalScenes: [
      "opening",
      "hero",
      "message",
      "family",
      "celebration",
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
      /¡Te esperamos!/,
      /14 de agosto de 2027/,
    ],
    minimalStructure: [
      /Mis XV años/,
      /Valentina/,
      /Padres/,
      /Misa/,
      /Recepción/,
      /Código de vestir/,
      /Confirma tu asistencia/,
      /14 de agosto de 2027/,
    ],
    ariaLabel: "Invitación de XV años de Valentina Ramírez",
    photoAlt: "Foto de Valentina Ramírez",
    monogram: "V",
    occasionArt: [/data-scenes-art="tiara"/, /data-scenes-art="petals"/],
    otherArt: [/data-scenes-art="rings"/, /data-scenes-art="olive"/],
    nameLines: [
      "Miguel Ramírez Alcántara",
      "Adriana Solís de Ramírez",
      "Joaquín Esquivel del Valle",
      "Mariana Robles de Esquivel",
      "Diego Fuentes",
      "Rodrigo Salas",
    ],
    heads: [
      "Un mensaje",
      "Con el amor de",
      "La celebración",
      "Código de vestir",
      "Mesa de regalos",
      "Confirma tu asistencia",
      "¡Te esperamos!",
    ],
    startPlace: "Parroquia de San Agustín",
    closing: "¡Te esperamos!",
    blessing: "Con la bendición de Dios y el amor de mis padres",
  },
  {
    key: "wedding-scenes-01",
    Renderer: WeddingScenesRenderer,
    full: WEDDING_FULL,
    minimal: WEDDING_MINIMAL,
    scenes: [
      "opening",
      "hero",
      "message",
      "family",
      "celebration",
      "details",
      "gifts",
      "rsvp",
      "closing",
    ],
    minimalScenes: ["opening", "hero", "message", "celebration", "details", "rsvp", "closing"],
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
      /Código de vestir/,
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
      /Código de vestir/,
      /Confirma tu asistencia/,
      /15 de mayo de 2027/,
    ],
    ariaLabel: "Invitación de boda de Ana Sofía y Daniel",
    photoAlt: "Foto de Ana Sofía y Daniel",
    monogram: "A·D",
    occasionArt: [/data-scenes-art="rings"/, /data-scenes-art="olive"/],
    otherArt: [/data-scenes-art="tiara"/, /data-scenes-art="petals"/],
    nameLines: [
      "Roberto Sánchez y Elena Vargas",
      "Jorge Medina y Lucía Peña",
      "Andrés Reyes",
      "Camila Reyes",
    ],
    heads: [
      "Un mensaje",
      "Con la bendición de",
      "La celebración",
      "Código de vestir",
      "Mesa de regalos",
      "Confirma tu asistencia",
      "¡Gracias!",
    ],
    startPlace: "Parroquia de Santa Ana",
    closing: "¡Gracias!",
    blessing: "Con la bendición de Dios y el amor de nuestros padres",
  },
];

function render(
  layout: ScenesCase,
  theme: string,
  content: Record<string, unknown> = layout.full,
  extra: Record<string, unknown> = {},
): string {
  return renderToStaticMarkup(
    createElement(layout.Renderer, {
      configuration: { componentKey: layout.key, theme },
      content,
      ...extra,
    }),
  );
}

/** The `data-inv-scene` values in document order, which is the order the guest scrolls them (S1). */
function scenesOf(html: string): string[] {
  return [...html.matchAll(/data-inv-scene="([^"]+)"/g)].map((match) => match[1] as string);
}

/** The `data-inv-scene-bg` tones in document order. */
function tonesOf(html: string): string[] {
  return [...html.matchAll(/data-inv-scene-bg="([^"]+)"/g)].map((match) => match[1] as string);
}

/** The `data-section` values in document order. */
function sectionsOf(html: string): string[] {
  return [...html.matchAll(/data-section="([^"]+)"/g)].map((match) => match[1] as string);
}

/** The seams of the layout, with the two tones each one bridges. */
function seamsOf(html: string): Array<{ kind: string; from: string; to: string }> {
  return [
    ...html.matchAll(/data-inv-seam="([^"]+)" data-inv-from="([^"]+)" data-inv-to="([^"]+)"/g),
  ].map((match) => ({
    kind: match[1] as string,
    from: match[2] as string,
    to: match[3] as string,
  }));
}

const RENDERERS_DIRECTORY = fileURLToPath(
  new URL("../../app/_components/renderers/", import.meta.url),
);

const DEFAULT_PALETTE_UTILITY =
  /(?:^|[\s"'`])(?:text|bg|border|ring|fill|stroke|outline|from|via|to|shadow|decoration|caret|accent|placeholder|divide|divide-x|divide-y)-(?:white|black|transparent|current|inherit|slate|gray|grey|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{1,3})?(?=[\s"'`]|$)/;

/** The source of every scenes component, so a stray literal colour or palette utility is caught (S3). */
function scenesSources(): Array<{ file: string; source: string }> {
  return readdirSync(RENDERERS_DIRECTORY, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => /(?:elegant-scenes|[a-z]+-scenes-01)/.test(file))
    .map((file) => ({ file, source: readFileSync(file, "utf8") }));
}

describe("the scenes layouts", () => {
  for (const layout of LAYOUTS) {
    it(`${layout.key} renders every field for all eight themes`, () => {
      for (const theme of ELEGANT_THEMES) {
        const html = render(layout, theme);
        const data = ELEGANT_THEME[theme];

        assert.deepEqual(scenesOf(html), [...layout.scenes], `${theme} scenes`);
        for (const pattern of layout.structure) {
          assert.match(html, pattern, `${theme} ${String(pattern)}`);
        }
        for (const head of layout.heads) {
          assert.ok(html.includes(`>${head}<`), `${theme} ${head}`);
        }
        assert.match(html, new RegExp(`data-theme="${theme}"`), `${theme} theme attribute`);
        assert.ok(html.includes(`--inv-ink:${data.colors.ink}`), `${theme} theme variables`);
        assert.ok(html.includes(`var(${data.fontVariable})`), `${theme} display face on the hero`);
        assert.match(
          html,
          new RegExp(`<img[^>]*src="[^"]+"[^>]*alt="${layout.photoAlt}"`),
          `${theme} framed print with alt text`,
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

    it(`${layout.key} draws the hero's arch and the occasion's art, and frames the client's photo (S1)`, () => {
      for (const theme of ELEGANT_THEMES) {
        const drawn = render(layout, theme, layout.minimal);

        assert.match(drawn, /data-scenes-art="arch"/);
        assert.match(drawn, /data-arch-print=""/);
        assert.doesNotMatch(drawn, /<img/, `${theme} no photo in a minimal invitation`);
        for (const pattern of layout.occasionArt) {
          assert.match(drawn, pattern, `${theme} ${String(pattern)}`);
        }
        for (const pattern of layout.otherArt) {
          assert.doesNotMatch(drawn, pattern, `${theme} no ${String(pattern)}`);
        }
      }

      const photographed = render(layout, ELEGANT_THEMES[0]);

      assert.match(photographed, /data-scenes-photo=""/);
      assert.match(photographed, /data-scenes-art="arch"/);
      for (const pattern of [...layout.occasionArt, ...layout.otherArt]) {
        assert.doesNotMatch(photographed, pattern);
      }
    });

    it(`${layout.key} alternates deep and light scenes, and marks every boundary (S1)`, () => {
      for (const theme of ELEGANT_THEMES) {
        const html = render(layout, theme);
        const scenes = scenesOf(html);
        const tones = tonesOf(html);

        assert.deepEqual(tones.length, scenes.length, `${theme} every scene has a tone`);
        for (const [index, tone] of tones.entries()) {
          const deep = DEEP_TONES.includes(tone);
          const light = LIGHT_TONES.includes(tone);

          assert.ok(deep || light, `${theme} ${scenes[index]} tone ${tone}`);
          // Two neighbours never share a background: that is what keeps the seam visible (S1).
          if (index > 0) {
            assert.notEqual(
              tone,
              tones[index - 1],
              `${theme} ${scenes[index]} repeats a background`,
            );
          }
        }

        // Every boundary is marked, with the monogram medallion and the gold thread alternating (S1).
        const seams = seamsOf(html);

        assert.deepEqual(seams.length, scenes.length - 1, `${theme} one seam per boundary`);
        for (const [index, seam] of seams.entries()) {
          assert.equal(
            seam.from,
            tones[index],
            `${theme} seam ${index} starts on the scene before it`,
          );
          assert.equal(
            seam.to,
            tones[index + 1],
            `${theme} seam ${index} ends on the scene after it`,
          );
          assert.equal(
            seam.kind,
            index % 2 === 0 ? "medallion" : "thread",
            `${theme} seam ${index} mark`,
          );
        }
        assert.ok(
          seams.some((seam) => seam.kind === "medallion"),
          `${theme} a medallion`,
        );
        assert.ok(
          seams.some((seam) => seam.kind === "thread"),
          `${theme} a thread`,
        );
      }
    });

    it(`${layout.key} keeps every text on its scene at 4.5:1 or better (S3)`, () => {
      for (const theme of ELEGANT_THEMES) {
        const { colors } = ELEGANT_THEME[theme];
        // The pairs the layout paints: the light scenes set ink and accent, the deep ones surface and
        // background. Every one of them is measured, not assumed.
        const pairs: ReadonlyArray<readonly [string, string, string]> = [
          ["surface on ink", colors.surface, colors.ink],
          ["background on ink", colors.background, colors.ink],
          ["surface on accent", colors.surface, colors.accent],
          ["background on accent", colors.background, colors.accent],
          ["ink on background", colors.ink, colors.background],
          ["ink on soft", colors.ink, colors.soft],
          ["accent on background", colors.accent, colors.background],
          ["accent on soft", colors.accent, colors.soft],
        ];

        for (const [label, first, second] of pairs) {
          const ratio = contrastRatio(first, second);

          assert.ok(ratio >= 4.5, `${theme}: ${label} is ${ratio.toFixed(2)}:1`);
        }
      }
    });

    it(`${layout.key} paints its scenes only through the theme variables (S3, S6)`, () => {
      for (const theme of ELEGANT_THEMES) {
        const html = render(layout, theme);

        for (const tone of tonesOf(html)) {
          assert.ok(
            html.includes(`data-inv-scene-bg="${tone}"`),
            `${theme} the tone ${tone} is exposed`,
          );
        }
        // A deep scene writes its text in the theme's surface, a light one in its ink: the pair the contrast
        // measurement above checks (S3).
        for (const match of html.matchAll(/data-inv-scene-bg="([^"]+)"[^>]*class="([^"]*)"/g)) {
          const deep = DEEP_TONES.includes(match[1] as string);

          assert.ok(
            (match[2] as string).includes(
              deep ? "text-(color:--inv-surface)" : "text-(color:--inv-ink)",
            ),
            `${theme} ${match[1]} text colour`,
          );
        }
      }
    });

    it(`${layout.key} engraves its initials on the cover and the closing (S1)`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.match(html, /aria-hidden="true"[\s\S]*?data-scenes-art="envelope"/);
      assert.ok(html.includes(`>${layout.monogram}</text>`), "the seal engraves the initials");
      assert.match(html, new RegExp(`data-monogram=""[^>]*>${layout.monogram}<`));
    });

    it(`${layout.key} renders nothing for the optional fields a minimal invitation lacks`, () => {
      const html = render(layout, ELEGANT_THEMES[0], layout.minimal);

      assert.deepEqual(scenesOf(html), [...layout.minimalScenes]);
      assert.doesNotMatch(html, /<img/);
      assert.doesNotMatch(html, /data-gift-registry/);
      assert.doesNotMatch(html, /Chambelanes/);
      assert.doesNotMatch(html, /Familia de/);
      assert.doesNotMatch(html, /#AnaYDaniel/);
      for (const pattern of layout.minimalStructure) {
        assert.match(html, pattern, String(pattern));
      }
      // The minimal scenes alternate too, so a hidden section never leaves two equal backgrounds side by side.
      const tones = tonesOf(html);
      for (const [index, tone] of tones.entries()) {
        if (index > 0) {
          assert.notEqual(tone, tones[index - 1], `minimal ${layout.key} repeats a background`);
        }
      }
    });

    it(`${layout.key} renders one name per line in the family scene (S1)`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);
      const lines = [...html.matchAll(/<span[^>]*data-name-line=""[^>]*>([^<]*)<\/span>/g)].map(
        (match) => match[1],
      );

      assert.deepEqual(lines, [...layout.nameLines]);
      assert.match(html, /data-family-list=""/);
    });

    it(`${layout.key} names the day's places under the hero's date (S1)`, () => {
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.match(html, new RegExp(`data-hero-place=""[^>]*>${layout.startPlace}<`));
      assert.match(html, /data-places-badge=""[^>]*>[\s\S]*?·[\s\S]*?</);
    });

    it(`${layout.key} hides a section its hidden fields name and keeps the others (S8.3)`, () => {
      const html = render(
        layout,
        ELEGANT_THEMES[0],
        { ...layout.full, message: undefined },
        {
          hiddenFields: ["message"],
        },
      );

      assert.doesNotMatch(html, /data-inv-scene="message"/);
      assert.doesNotMatch(html, /data-section="message"/);
      assert.deepEqual(
        scenesOf(html),
        layout.scenes.filter((scene) => scene !== "message"),
      );
      assert.notEqual(html, render(layout, ELEGANT_THEMES[0]));
    });

    it(`${layout.key} writes its fixed texts in the page's locale (F14; L19.2)`, () => {
      const english = render(layout, ELEGANT_THEMES[0], layout.full, { locale: "en" });

      assert.match(english, /A message/);
      assert.match(english, /The celebration/);
      assert.match(english, /Dress code/);
      assert.match(english, /Gift registry/);
      assert.match(english, /Confirm your attendance/);
      assert.match(
        english,
        layout.key === "wedding-scenes-01" ? />Thank you!</ : />We&#x27;ll be waiting for you!</,
      );
      assert.match(english, /With the (?:blessing|love) of/);
      assert.match(english, /With God&#x27;s blessing and the love of (?:our|my) parents/);
      assert.match(english, /We kindly ask you to avoid these colours/);
      assert.match(english, /Scroll to open/);
      assert.doesNotMatch(english, /Desliza para abrir/);
      assert.doesNotMatch(english, /Código de vestir/);
      // A page that asks for no locale renders exactly the Spanish markup, as every layout does.
      assert.equal(
        render(layout, ELEGANT_THEMES[0]),
        render(layout, ELEGANT_THEMES[0], layout.full, {
          locale: "es",
        }),
      );
    });

    it(`${layout.key} places the shared features block in the scenes language (T1; S2)`, () => {
      const html = render(layout, ELEGANT_THEMES[0], layout.full, {
        features: FEATURES,
        calendarHref: "/i/invitacion/calendario.ics",
      });
      const scenes = scenesOf(html);
      const sections = sectionsOf(html);

      assert.ok(scenes.includes("features"), "the features block has its own scene");
      assert.ok(
        scenes.indexOf("features") > scenes.indexOf("gifts"),
        "the block comes after the gift registry",
      );
      assert.ok(
        scenes.indexOf("features") < scenes.indexOf("rsvp"),
        "the block comes before the reply line",
      );
      assert.equal(sections.filter((section) => section === "features").length, 1);
      // The block keeps its own scenes look: the skin the layout asks for is the one the block paints (T1; S2).
      assert.match(html, /data-section="features"[^>]*data-skin="scenes"/);
      assert.match(html, /data-feature="countdown"/);
      assert.match(html, /data-feature="map"/);
      // The block's scenes are full bleed like the layout's own, so the layout adds no inner margin to them.
      assert.match(
        html,
        /data-inv-scene="features" data-inv-scene-bg="(?:background|soft)"[^>]*class="[^"]*bg-\(--inv-(?:background|soft)\)/,
      );
      assert.doesNotMatch(
        html,
        /data-inv-scene="features" data-inv-scene-bg="[^"]*"[^>]*class="[^"]*px-6/,
      );
    });

    it(`${layout.key} turns nothing on the page (S1, L2)`, () => {
      for (const theme of ELEGANT_THEMES) {
        const html = render(layout, theme);

        // The owner asked for the cards aligned: no scene, card, note, tile, or badge is rotated, and the diamonds of
        // the ornament are drawn on their own vertices instead of a turned box.
        assert.doesNotMatch(html, /style="[^"]*rotate/, `${theme} no rotated style`);
        assert.doesNotMatch(html, /style="[^"]*skew/, `${theme} no skewed style`);
        assert.doesNotMatch(html, /rotate-45/, `${theme} no rotated box`);
      }
    });

    it(`${layout.key} places the music right after the hero (S4)`, () => {
      const html = render(layout, ELEGANT_THEMES[0], layout.full, { features: FRAMED_FEATURES });
      const scenes = scenesOf(html);

      assert.equal((html.match(/data-feature="music"/g) ?? []).length, 1);
      assert.ok(scenes.includes("music"), "the player has its own scene");
      assert.equal(scenes.indexOf("music"), scenes.indexOf("hero") + 1);
      assert.ok(
        html.indexOf('data-feature="music"') < html.indexOf('data-feature="countdown"'),
        "the other features follow it",
      );
      // One title over the features: the slot that hangs the player draws no second heading (T1; S10).
      assert.equal((html.match(/id="[^"]*-features"/g) ?? []).length, 1);
    });

    it(`${layout.key} shows the colours of the celebration to avoid (S5)`, () => {
      const html = render(layout, ELEGANT_THEMES[0], layout.full);
      const swatches = [...html.matchAll(/data-dress-swatch="([^"]+)"/g)].map((match) => match[1]);
      const expected =
        layout.key === "wedding-scenes-01"
          ? ["accent", "decoration-one", "decoration-two", "soft", "white"]
          : ["accent", "decoration-one", "decoration-two", "soft"];

      assert.deepEqual(swatches, expected);
      assert.ok(html.includes("Te pedimos evitar estos colores"));
      assert.ok(
        html.includes(
          layout.key === "wedding-scenes-01"
            ? "El blanco es para la novia"
            : "Estos colores son para la quinceañera",
        ),
      );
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
      const html = render(layout, ELEGANT_THEMES[0], layout.full, { hiddenFields: ["dressCode"] });

      assert.doesNotMatch(html, /data-dress-palette/);
      assert.doesNotMatch(html, /data-dress-swatch/);
      assert.doesNotMatch(html, /Te pedimos evitar estos colores/);
      assert.doesNotMatch(html, /data-inv-scene="details"/);
    });

    it(`${layout.key} opens the family scene with the blessing (S7)`, () => {
      const html = render(layout, ELEGANT_THEMES[0], layout.full);

      assert.match(html, /data-family-blessing=""/);
      assert.ok(html.includes(layout.blessing));
      assert.ok(
        html.indexOf(layout.blessing) < html.indexOf('data-name-line=""'),
        "the blessing stands above the rows of names",
      );
    });

    it(`${layout.key} frames the gallery photographs (S8)`, () => {
      const framed = render(layout, ELEGANT_THEMES[0], layout.full, {
        features: FRAMED_FEATURES,
      });
      const scenes = scenesOf(framed);

      // A full-bleed scene torn out of the page, and the closing's own photograph.
      assert.match(framed, /data-gallery-band=""/);
      assert.match(framed, /clip-path:polygon\(/);
      assert.match(framed, /data-closing-photo=""/);
      assert.ok(framed.includes("https://example.com/gallery-scene.jpg"));
      assert.ok(framed.includes("https://example.com/gallery-closing.jpg"));
      assert.match(framed, /alt="Los novios entre los olivos"/);
      assert.match(framed, /alt="Foto de la galería"/, "a photo without alt is described");
      assert.ok(scenes.includes("photos"), "the photograph has its own scene");
      assert.equal(scenes.indexOf("photos"), scenes.indexOf("family") + 1);
      assert.match(framed, /<img[^>]*data-gallery-band-photo[^>]*loading="lazy"[^>]*>/);
      assert.match(framed, /<img[^>]*object-cover[^>]*>/);

      // Without a gallery no frame is drawn at all, and the invitation keeps the scenes it always had.
      const bare = render(layout, ELEGANT_THEMES[0], layout.full);

      assert.doesNotMatch(bare, /data-gallery-band|data-closing-photo/);
      assert.ok(!scenesOf(bare).includes("photos"));
    });

    it(`${layout.key} closes on the words of its occasion (S9)`, () => {
      const html = render(layout, ELEGANT_THEMES[0], layout.full);

      assert.ok(html.includes(`>${layout.closing}<`), layout.closing);
      assert.doesNotMatch(html, /Gracias por acompañarnos/);
    });

    it(`${layout.key} shows the gift registry only when the API gated it on (F7; S7)`, () => {
      const gatedOff = render(layout, ELEGANT_THEMES[0], layout.full, {
        features: { ...FEATURES, giftRegistry: false } as InvitationFeatures,
      });

      assert.doesNotMatch(gatedOff, /data-gift-registry/);
      assert.doesNotMatch(gatedOff, /data-inv-scene="gifts"/);
      assert.match(render(layout, ELEGANT_THEMES[0]), /data-gift-registry/);
    });
  }

  it("the layout asks the shared features block for the scenes skin (T1; S2)", () => {
    const layout = scenesSources().find(({ file }) => file.endsWith("scenes-layout.ts"));

    assert.ok(layout, "the scenes layout source is read");
    assert.match(layout.source, /skin: "scenes"/);
  });

  it("asks the block for the music alone, and for everything but the music (S4)", () => {
    const layout = scenesSources().find(({ file }) => file.endsWith("scenes-layout.ts"));

    assert.ok(layout, "the scenes layout source is read");
    assert.match(layout.source, /only: \["music"\]/);
    assert.match(layout.source, /exclude: \["music"\]/);
  });

  it("turns no box on the page, with no rotation in its source (S1, L2)", () => {
    const layout = scenesSources().find(({ file }) => file.endsWith("scenes-layout.ts"));

    assert.ok(layout, "the scenes layout source is read");
    assert.doesNotMatch(layout.source, /rotate|skew/);
  });

  it("closes the features scene on its own seam, so the junction always reads (S1, S2)", () => {
    for (const layout of LAYOUTS) {
      for (const theme of ELEGANT_THEMES) {
        const html = render(layout, theme, layout.full, { features: FEATURES });
        const scenes = scenesOf(html);
        const tones = tonesOf(html);
        const index = scenes.indexOf("features");
        const tone = tones[index] as string;
        const close = /<div[^>]*data-inv-seam="features-end"[^>]*>/.exec(html)?.[0] ?? "";

        // Every band of the shared block takes its background from the feature it holds, so the colour the run of
        // scenes ends on is whichever feature the API gated last: the layout cannot know it. The features scene
        // therefore closes on paper of its own tone with the gold thread on the boundary, and the seam after it starts
        // from that very tone — so the junction never leaves a stray edge or two equal backgrounds (S1, S2).
        assert.ok(close !== "", `${theme} the features scene closes on its own seam`);
        assert.match(close, /aria-hidden="true"/, `${theme} the closing seam is decoration only`);
        assert.match(
          close,
          new RegExp(`class="[^"]*bg-\\(--inv-${tone}\\)`),
          `${theme} the closing band takes the features scene tone`,
        );
        const after = html.slice(html.indexOf(close));

        assert.match(
          after.slice(0, 600),
          /var\(--inv-decoration-one\)/,
          `${theme} the closing band carries the gold thread`,
        );
        const boundaries = seamsOf(after);

        assert.equal(
          boundaries[0]?.from,
          tone,
          `${theme} the seam after the block starts on the features scene tone`,
        );
        assert.equal(
          boundaries[0]?.to,
          tones[index + 1],
          `${theme} the seam after the block ends on the scene that follows it`,
        );
      }
    }
  });

  it("stays mobile-first, server-rendered, and free of decoration behind the text (S5, S6)", () => {
    for (const layout of LAYOUTS) {
      const html = render(layout, ELEGANT_THEMES[0]);

      assert.ok(html.includes("max-w-[30rem]"), "the invitation is never wider than 30 rem");
      assert.doesNotMatch(html, /<script/);
      assert.doesNotMatch(html, /<button/);
      assert.doesNotMatch(html, /onClick|onMouseEnter|useState/);
      // Every drawing is decoration: its own `aria-hidden` block, never a wrapper around words. The arch's
      // print is the one block that carries content — the photograph with its description — so it is not here.
      for (const art of ["data-scenes-art", "data-inv-seam", "data-scroll-cue"]) {
        for (const match of html.matchAll(new RegExp(`${art}="[^"]*"`, "g"))) {
          const at = match.index ?? 0;
          const tag = html.slice(html.lastIndexOf("<", at), html.indexOf(">", at));

          assert.match(tag, /aria-hidden="true"/, art);
        }
      }
    }
  });

  it("moves only through motion-safe CSS, and hides nothing (S5)", () => {
    const html = render(LAYOUTS[0] as ScenesCase, ELEGANT_THEMES[0]);

    assert.match(html, /motion-safe:animate-bounce/, "the scroll cue asks for motion first");
    assert.doesNotMatch(html, /(?<!motion-safe:)animate-/, "no unbounded animation");
    assert.doesNotMatch(html, /opacity-0|invisible|display:\s*none|visibility:\s*hidden/);
    assert.doesNotMatch(html, /animate-\[|transition-\[/);
    for (const { file, source } of scenesSources()) {
      assert.doesNotMatch(source, /<style|keyframes|IntersectionObserver/, file);
      assert.doesNotMatch(
        source,
        /(?<!motion-safe:)animate-/,
        `${file} animates without motion-safe`,
      );
    }
  });

  it("keeps every colour and font of the scenes themeable (S3, S6)", () => {
    for (const { file, source } of scenesSources()) {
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

  it("uses the line's text face for every numeral of a script theme (S3)", () => {
    for (const layout of LAYOUTS) {
      const html = render(layout, "burgundy-gold");
      const cover = /data-cover-date[^>]*style="([^"]*)"/.exec(html);

      assert.ok(cover, "the cover's date line");
      assert.ok(
        (cover[1] as string).includes(`var(${ELEGANT_TEXT_FONT.fontVariable})`),
        "the tracked date takes the text face in the script theme",
      );
      assert.match(cover[1] as string, /lining-nums/);
    }
  });
});
