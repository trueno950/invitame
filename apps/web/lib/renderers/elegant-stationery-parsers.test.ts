import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ELEGANT_THEMES } from "./elegant-themes.ts";
import { RendererPropsError } from "./renderer-props-error.ts";
import { parseWeddingContent } from "./wedding-content.ts";
import {
  parseWeddingStationeryConfiguration,
  parseWeddingStationeryContent,
  WEDDING_STATIONERY_COMPONENT_KEY,
} from "./wedding-stationery-01.ts";
import { parseXVContent } from "./xv-content.ts";
import {
  parseXVStationeryConfiguration,
  parseXVStationeryContent,
  XV_STATIONERY_COMPONENT_KEY,
} from "./xv-stationery-01.ts";

// The two stationery layouts of the elegant line (T2; S1) and, since T3 (S4), the only elegant layouts the
// catalog publishes for weddings and XV años. «Papelería en capas» reads the shared wedding and XV años
// content contract (`wedding-content.ts`, `xv-content.ts`) instead of declaring a schema of its own, so an
// invitation written for the removed «Arco y foto» and «Ornamental» layouts renders unchanged. These tests pin
// that the stationery parser adds nothing but its own key: for every input it answers exactly what the shared
// parser answers, and a refusal names the stationery layout.

interface Occasion {
  readonly stationeryKey: string;
  readonly parseStationeryConfiguration: (value: unknown) => unknown;
  readonly parseStationeryContent: (value: unknown, hiddenFields?: readonly string[]) => unknown;
  readonly parseSharedContent: (
    value: unknown,
    componentKey: string,
    hiddenFields?: readonly string[],
  ) => unknown;
  readonly valid: Record<string, unknown>;
  /** Fields whose validation is the shared contract's, probed with one bad value at a time. */
  readonly badValues: readonly Record<string, unknown>[];
}

const XV = {
  celebrantName: "Valentina Ramírez",
  date: "2027-08-14",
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
};

const XV_FULL = {
  ...XV,
  chambelanes: "Diego Fuentes\nRodrigo Salas",
  giftRegistry: "Mesa de regalos · Código 5089 4421",
  mainPhoto: "https://example.com/valentina.jpg",
};

const XV_BAD: readonly Record<string, unknown>[] = [
  {},
  { ...XV, celebrantName: "" },
  { ...XV, date: "14-08-2027" },
  { ...XV, ceremonyTime: "25:00" },
  { ...XV, chambelanes: 7 },
  { ...XV, mainPhoto: "javascript:alert(1)" },
];

const WEDDING = {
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

const WEDDING_FULL = {
  ...WEDDING,
  firstFamilyParents: "Roberto Sánchez y Elena Vargas",
  secondFamilyParents: "Jorge Medina y Lucía Peña",
  weddingSponsors: "Andrés Reyes\nCamila Reyes",
  giftRegistry: "Mesa de regalos · Código 4471 2205",
  hashtag: "#AnaYDaniel",
  mainPhoto: "https://example.com/ana-y-daniel.jpg",
};

const WEDDING_BAD: readonly Record<string, unknown>[] = [
  {},
  { ...WEDDING, coupleNameOne: "" },
  { ...WEDDING, coupleNameTwo: 7 },
  { ...WEDDING, date: "15-05-2027" },
  { ...WEDDING, ceremonyAddress: " " },
  { ...WEDDING, firstFamilyParents: 7 },
  { ...WEDDING, hashtag: ["#AnaYDaniel"] },
  { ...WEDDING, mainPhoto: "ftp://example.com/photo.jpg" },
];

const OCCASIONS: readonly Occasion[] = [
  {
    stationeryKey: XV_STATIONERY_COMPONENT_KEY,
    parseStationeryConfiguration: parseXVStationeryConfiguration,
    parseStationeryContent: parseXVStationeryContent,
    parseSharedContent: parseXVContent,
    valid: XV,
    badValues: XV_BAD,
  },
  {
    stationeryKey: WEDDING_STATIONERY_COMPONENT_KEY,
    parseStationeryConfiguration: parseWeddingStationeryConfiguration,
    parseStationeryContent: parseWeddingStationeryContent,
    parseSharedContent: parseWeddingContent,
    valid: WEDDING,
    badValues: WEDDING_BAD,
  },
];

/** The defects a parser names, or the value it answered when it accepted the input. */
function outcome(run: () => unknown): { issues: string[] } | { value: unknown } {
  try {
    return { value: run() };
  } catch (error) {
    assert.ok(error instanceof RendererPropsError, `unexpected error: ${String(error)}`);
    return { issues: error.issues };
  }
}

const VALID_CONTENT = [XV, XV_FULL, WEDDING, WEDDING_FULL];

describe("the stationery configurations", () => {
  it("names its own layout key and takes exactly the eight elegant themes", () => {
    for (const occasion of OCCASIONS) {
      for (const theme of ELEGANT_THEMES) {
        assert.deepEqual(
          occasion.parseStationeryConfiguration({
            componentKey: occasion.stationeryKey,
            theme,
          }),
          { componentKey: occasion.stationeryKey, theme },
          `${occasion.stationeryKey} ${theme}`,
        );
      }
    }
  });

  it("refuses a missing theme, a wrong type, an unknown theme, and an extra key", () => {
    const shapes: ReadonlyArray<(key: string) => unknown> = [
      (key) => ({ componentKey: key }),
      (key) => ({ componentKey: key, theme: 7 }),
      (key) => ({ componentKey: key, theme: "no-such-theme" }),
      (key) => ({ componentKey: key, theme: "dove-olive" }),
      (key) => ({ componentKey: key, theme: "BLUSH-GOLD" }),
      (key) => ({ componentKey: key, theme: "blush-gold", palette: "sunset" }),
      (key) => ({ theme: "blush-gold", key }),
      () => null,
      () => ["blush-gold"],
      () => "blush-gold",
    ];

    for (const occasion of OCCASIONS) {
      for (const shape of shapes) {
        assert.equal(
          "issues" in
            outcome(() => occasion.parseStationeryConfiguration(shape(occasion.stationeryKey))),
          true,
          `${occasion.stationeryKey} ${JSON.stringify(shape(occasion.stationeryKey))}`,
        );
      }
    }
  });

  it("refuses a configuration that carries another layout's key, naming its own", () => {
    for (const occasion of OCCASIONS) {
      for (const key of [
        "baptism-arch-01",
        "birthday-map-01",
        "baptism-classic-01",
        "__proto__",
        "constructor",
        "",
      ]) {
        assert.throws(
          () => occasion.parseStationeryConfiguration({ componentKey: key, theme: "blush-gold" }),
          {
            name: "RendererPropsError",
            message: new RegExp(`^Invalid ${occasion.stationeryKey} configuration: `),
          },
          `${occasion.stationeryKey} refuses ${key}`,
        );
      }
    }
  });
});

describe("the stationery content", () => {
  it("accepts exactly the content the shared contract accepts, field for field", () => {
    for (const occasion of OCCASIONS) {
      for (const content of [...VALID_CONTENT, ...occasion.badValues]) {
        assert.deepEqual(
          outcome(() => occasion.parseStationeryContent(content)),
          outcome(() => occasion.parseSharedContent(content, occasion.stationeryKey)),
          `${occasion.stationeryKey} ${JSON.stringify(content)}`,
        );
      }
    }
  });

  it("keeps the optional fields a full invitation has and omits the ones it lacks", () => {
    for (const occasion of OCCASIONS) {
      const parsed = occasion.parseStationeryContent(occasion.valid) as Record<string, unknown>;

      for (const name of ["chambelanes", "giftRegistry", "mainPhoto", "hashtag"]) {
        assert.equal(Object.hasOwn(parsed, name), false, `${occasion.stationeryKey} ${name}`);
      }
    }

    const xvParsed = parseXVStationeryContent(XV_FULL);
    assert.equal(xvParsed.chambelanes, XV_FULL.chambelanes);
    assert.equal(xvParsed.giftRegistry, XV_FULL.giftRegistry);
    assert.equal(xvParsed.mainPhoto, XV_FULL.mainPhoto);

    const weddingParsed = parseWeddingStationeryContent(WEDDING_FULL);
    assert.equal(weddingParsed.hashtag, WEDDING_FULL.hashtag);
    assert.equal(weddingParsed.firstFamilyParents, WEDDING_FULL.firstFamilyParents);
    assert.equal(weddingParsed.mainPhoto, WEDDING_FULL.mainPhoto);
  });

  it("names every defect in one error, with the stationery layout's key", () => {
    for (const occasion of OCCASIONS) {
      assert.throws(() => occasion.parseStationeryContent({}), {
        name: "RendererPropsError",
        message: new RegExp(`^Invalid ${occasion.stationeryKey} content: `),
      });
    }
  });

  it("reads a hidden field as absent, exactly like the shared contract (S8.3)", () => {
    for (const occasion of OCCASIONS) {
      const hidden = ["message"];
      const content = { ...occasion.valid, message: undefined };
      delete (content as Record<string, unknown>).message;

      assert.deepEqual(
        outcome(() => occasion.parseStationeryContent(content, hidden)),
        outcome(() => occasion.parseSharedContent(content, occasion.stationeryKey, hidden)),
        occasion.stationeryKey,
      );
      assert.equal(
        (occasion.parseStationeryContent(content, hidden) as { message: string }).message,
        "",
        occasion.stationeryKey,
      );
    }
  });
});
