import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ELEGANT_THEMES } from "./elegant-themes.ts";
import { RendererPropsError } from "./renderer-props-error.ts";
import { parseWeddingContent } from "./wedding-content.ts";
import {
  parseWeddingEditorialConfiguration,
  parseWeddingEditorialContent,
  WEDDING_EDITORIAL_COMPONENT_KEY,
} from "./wedding-editorial-01.ts";
import { parseXVContent } from "./xv-content.ts";
import {
  parseXVEditorialConfiguration,
  parseXVEditorialContent,
  XV_EDITORIAL_COMPONENT_KEY,
} from "./xv-editorial-01.ts";

// The two editorial layouts of the elegant line (T2; S1). «Editorial de lujo» reads the shared wedding and XV
// años content contract (`wedding-content.ts`, `xv-content.ts`) instead of declaring a schema of its own, so an
// invitation written for «Papelería en capas» renders in the editorial direction unchanged. These tests pin that
// the editorial parser adds nothing but its own key: for every input it answers exactly what the shared parser
// answers, and a refusal names the editorial layout.

interface Occasion {
  readonly editorialKey: string;
  readonly parseEditorialConfiguration: (value: unknown) => unknown;
  readonly parseEditorialContent: (value: unknown, hiddenFields?: readonly string[]) => unknown;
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
    editorialKey: XV_EDITORIAL_COMPONENT_KEY,
    parseEditorialConfiguration: parseXVEditorialConfiguration,
    parseEditorialContent: parseXVEditorialContent,
    parseSharedContent: parseXVContent,
    valid: XV,
    badValues: XV_BAD,
  },
  {
    editorialKey: WEDDING_EDITORIAL_COMPONENT_KEY,
    parseEditorialConfiguration: parseWeddingEditorialConfiguration,
    parseEditorialContent: parseWeddingEditorialContent,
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

describe("the editorial configurations", () => {
  it("names its own layout key and takes exactly the eight elegant themes", () => {
    for (const occasion of OCCASIONS) {
      for (const theme of ELEGANT_THEMES) {
        assert.deepEqual(
          occasion.parseEditorialConfiguration({
            componentKey: occasion.editorialKey,
            theme,
          }),
          { componentKey: occasion.editorialKey, theme },
          `${occasion.editorialKey} ${theme}`,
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
            outcome(() => occasion.parseEditorialConfiguration(shape(occasion.editorialKey))),
          true,
          `${occasion.editorialKey} ${JSON.stringify(shape(occasion.editorialKey))}`,
        );
      }
    }
  });

  it("refuses a configuration that carries another layout's key, naming its own", () => {
    for (const occasion of OCCASIONS) {
      for (const key of [
        "xv-stationery-01",
        "wedding-stationery-01",
        "baptism-arch-01",
        "birthday-map-01",
        "__proto__",
        "constructor",
        "",
      ]) {
        assert.throws(
          () => occasion.parseEditorialConfiguration({ componentKey: key, theme: "blush-gold" }),
          {
            name: "RendererPropsError",
            message: new RegExp(`^Invalid ${occasion.editorialKey} configuration: `),
          },
          `${occasion.editorialKey} refuses ${key}`,
        );
      }
    }
  });
});

describe("the editorial content", () => {
  it("accepts exactly the content the shared contract accepts, field for field", () => {
    for (const occasion of OCCASIONS) {
      for (const content of [...VALID_CONTENT, ...occasion.badValues]) {
        assert.deepEqual(
          outcome(() => occasion.parseEditorialContent(content)),
          outcome(() => occasion.parseSharedContent(content, occasion.editorialKey)),
          `${occasion.editorialKey} ${JSON.stringify(content)}`,
        );
      }
    }
  });

  it("keeps the optional fields a full invitation has and omits the ones it lacks", () => {
    for (const occasion of OCCASIONS) {
      const parsed = occasion.parseEditorialContent(occasion.valid) as Record<string, unknown>;

      for (const name of ["chambelanes", "giftRegistry", "mainPhoto", "hashtag"]) {
        assert.equal(Object.hasOwn(parsed, name), false, `${occasion.editorialKey} ${name}`);
      }
    }

    const xvParsed = parseXVEditorialContent(XV_FULL);
    assert.equal(xvParsed.chambelanes, XV_FULL.chambelanes);
    assert.equal(xvParsed.giftRegistry, XV_FULL.giftRegistry);
    assert.equal(xvParsed.mainPhoto, XV_FULL.mainPhoto);

    const weddingParsed = parseWeddingEditorialContent(WEDDING_FULL);
    assert.equal(weddingParsed.hashtag, WEDDING_FULL.hashtag);
    assert.equal(weddingParsed.firstFamilyParents, WEDDING_FULL.firstFamilyParents);
    assert.equal(weddingParsed.mainPhoto, WEDDING_FULL.mainPhoto);
  });

  it("names every defect in one error, with the editorial layout's key", () => {
    for (const occasion of OCCASIONS) {
      assert.throws(() => occasion.parseEditorialContent({}), {
        name: "RendererPropsError",
        message: new RegExp(`^Invalid ${occasion.editorialKey} content: `),
      });
    }
  });

  it("reads a hidden field as absent, exactly like the shared contract (S8.3)", () => {
    for (const occasion of OCCASIONS) {
      const hidden = ["message"];
      const content = { ...occasion.valid, message: undefined };
      delete (content as Record<string, unknown>).message;

      assert.deepEqual(
        outcome(() => occasion.parseEditorialContent(content, hidden)),
        outcome(() => occasion.parseSharedContent(content, occasion.editorialKey, hidden)),
        occasion.editorialKey,
      );
      assert.equal(
        (occasion.parseEditorialContent(content, hidden) as { message: string }).message,
        "",
        occasion.editorialKey,
      );
    }
  });
});
