import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ELEGANT_THEMES } from "./elegant-themes.ts";
import { RendererPropsError } from "./renderer-props-error.ts";
import {
  parseWeddingArchConfiguration,
  parseWeddingArchContent,
  WEDDING_ARCH_COMPONENT_KEY,
} from "./wedding-arch-01.ts";
import {
  parseWeddingStationeryConfiguration,
  parseWeddingStationeryContent,
  WEDDING_STATIONERY_COMPONENT_KEY,
} from "./wedding-stationery-01.ts";
import {
  parseXVArchConfiguration,
  parseXVArchContent,
  XV_ARCH_COMPONENT_KEY,
} from "./xv-arch-01.ts";
import {
  parseXVStationeryConfiguration,
  parseXVStationeryContent,
  XV_STATIONERY_COMPONENT_KEY,
} from "./xv-stationery-01.ts";

// The two stationery layouts of the elegant line (T2; S1). «Papelería en capas» is a third visual direction
// over the content contracts the owner already approved for «Arco y foto» (S4): the stationery renderers share
// their arch siblings' parsers instead of declaring a second schema, so an invitation that renders in one
// elegant layout renders in the others, and a schema change cannot reach one and miss the rest. These tests pin
// that equality by differential: for every input, the stationery parser answers exactly what the arch parser
// answers, defect for defect.

interface Occasion {
  readonly archKey: string;
  readonly stationeryKey: string;
  readonly parseArchConfiguration: (value: unknown) => unknown;
  readonly parseStationeryConfiguration: (value: unknown) => unknown;
  readonly parseArchContent: (
    value: unknown,
    componentKey?: string,
    hiddenFields?: readonly string[],
  ) => unknown;
  readonly parseStationeryContent: (value: unknown, hiddenFields?: readonly string[]) => unknown;
  readonly valid: Record<string, unknown>;
  /** Fields whose validation is the arch's, probed with one bad value at a time. */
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
  giftRegistry: "Liverpool 50894421",
  mainPhoto: "https://example.com/valentina.jpg",
};

const XV_BAD: readonly Record<string, unknown>[] = [
  {},
  { ...XV, celebrantName: " " },
  { ...XV, date: "14-08-2027" },
  { ...XV, honorSponsors: 7 },
  { ...XV, ceremonyTime: "6 pm" },
  { ...XV, chambelanes: null },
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
    archKey: XV_ARCH_COMPONENT_KEY,
    stationeryKey: XV_STATIONERY_COMPONENT_KEY,
    parseArchConfiguration: parseXVArchConfiguration,
    parseStationeryConfiguration: parseXVStationeryConfiguration,
    parseArchContent: parseXVArchContent,
    parseStationeryContent: parseXVStationeryContent,
    valid: XV,
    badValues: XV_BAD,
  },
  {
    archKey: WEDDING_ARCH_COMPONENT_KEY,
    stationeryKey: WEDDING_STATIONERY_COMPONENT_KEY,
    parseArchConfiguration: parseWeddingArchConfiguration,
    parseStationeryConfiguration: parseWeddingStationeryConfiguration,
    parseArchContent: parseWeddingArchContent,
    parseStationeryContent: parseWeddingStationeryContent,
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

  it("refuses the same configuration shapes its arch sibling refuses", () => {
    const shapes: ReadonlyArray<(key: string) => unknown> = [
      (key) => ({ componentKey: key, theme: "blush-gold" }),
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
        const stationery = outcome(() =>
          occasion.parseStationeryConfiguration(shape(occasion.stationeryKey)),
        );
        const arch = outcome(() => occasion.parseArchConfiguration(shape(occasion.archKey)));

        assert.equal(
          "issues" in stationery,
          "issues" in arch,
          `${occasion.stationeryKey} ${JSON.stringify(shape(occasion.stationeryKey))}`,
        );
      }
    }
  });

  it("refuses a configuration that carries another layout's key, naming its own", () => {
    for (const occasion of OCCASIONS) {
      for (const key of [occasion.archKey, "baptism-classic-01", "__proto__", "constructor", ""]) {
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
  it("accepts exactly the content its arch sibling accepts, field for field", () => {
    for (const occasion of OCCASIONS) {
      for (const content of [...VALID_CONTENT, ...occasion.badValues]) {
        assert.deepEqual(
          outcome(() => occasion.parseStationeryContent(content)),
          outcome(() => occasion.parseArchContent(content)),
          `${occasion.stationeryKey} ${JSON.stringify(content)}`,
        );
      }
    }
  });

  it("returns the arch's own view of the optional fields a minimal invitation lacks", () => {
    for (const occasion of OCCASIONS) {
      const parsed = occasion.parseStationeryContent(occasion.valid) as Record<string, unknown>;

      for (const name of ["chambelanes", "giftRegistry", "mainPhoto", "hashtag"]) {
        assert.equal(Object.hasOwn(parsed, name), false, `${occasion.stationeryKey} ${name}`);
      }
    }
  });

  it("names every defect in one error, with the stationery layout's key", () => {
    for (const occasion of OCCASIONS) {
      assert.throws(() => occasion.parseStationeryContent({}), {
        name: "RendererPropsError",
        message: new RegExp(`^Invalid ${occasion.stationeryKey} content: `),
      });
    }
  });

  it("reads a hidden field as absent, exactly like its arch sibling (S8.3)", () => {
    for (const occasion of OCCASIONS) {
      const hidden = ["message"];
      const content = { ...occasion.valid, message: undefined };
      delete (content as Record<string, unknown>).message;

      assert.deepEqual(
        outcome(() => occasion.parseStationeryContent(content, hidden)),
        outcome(() => occasion.parseArchContent(content, undefined, hidden)),
        occasion.stationeryKey,
      );
    }
  });
});
