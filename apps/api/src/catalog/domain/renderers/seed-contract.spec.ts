import assert from "node:assert/strict";
import { it } from "node:test";

import {
  BABY_SHOWER_TEMPLATE_SEEDS,
  BAPTISM_ARCH_TEMPLATE_SEEDS,
  BAPTISM_ORNAMENTAL_TEMPLATE_SEEDS,
  BAPTISM_TEMPLATE_SEEDS,
  BIRTHDAY_LAYOUT_TEMPLATE_SEEDS,
  ELEGANT_ARCH_TEMPLATE_SEEDS,
  ELEGANT_EDITORIAL_TEMPLATE_SEEDS,
  ELEGANT_ORNAMENTAL_TEMPLATE_SEEDS,
  ELEGANT_SCENES_TEMPLATE_SEEDS,
  ELEGANT_STATIONERY_TEMPLATE_SEEDS,
  WEDDING_EDITORIAL_TEMPLATE_SEEDS,
  WEDDING_SCENES_TEMPLATE_SEEDS,
  WEDDING_STATIONERY_TEMPLATE_SEEDS,
  XV_EDITORIAL_TEMPLATE_SEEDS,
  XV_SCENES_TEMPLATE_SEEDS,
  XV_STATIONERY_TEMPLATE_SEEDS,
} from "../../../../prisma/catalog-seed";
import {
  CONTENT_SECTION_FAMILIES,
  type ContentSectionFamily,
  contentSectionFamilyOf,
  extendSchemaWithOmittableSections,
  OMITTABLE_SECTIONS_BY_FAMILY,
  omittedSectionsProperty,
} from "../omittable-section-groups";
import {
  OMITTED_SECTIONS_PROPERTY,
  type OmittableSections,
  omittedSectionsDeclaration,
  parseOmittableSections,
} from "../omittable-sections";
import { BABY_SHOWER_THEMES } from "./baby-shower-themes";
import { BAPTISM_THEMES } from "./baptism-themes";
import { BIRTHDAY_THEMES } from "./birthday-themes";
import { ELEGANT_THEMES } from "./elegant-themes";
import { validateTemplateVersionContract } from "./renderer-registry";

// The seed's own constants, not a copy: a drift between a seeded version and the registry fails here. Every
// template the seed creates — 24 birthday, eight baby shower, six themed baptism (S8, S13), the eight elegant
// arch and eight ornamental templates baptism keeps (T3; S4, S5), and the 16 stationery, 16 editorial and 16
// scenes templates of weddings and XV años (T2; S1) — must satisfy the renderer contract of the key it names.

const SEEDED_TEMPLATE_SEEDS = [
  ...BIRTHDAY_LAYOUT_TEMPLATE_SEEDS,
  ...BABY_SHOWER_TEMPLATE_SEEDS,
  ...BAPTISM_TEMPLATE_SEEDS,
  ...ELEGANT_ARCH_TEMPLATE_SEEDS,
  ...ELEGANT_ORNAMENTAL_TEMPLATE_SEEDS,
  ...ELEGANT_STATIONERY_TEMPLATE_SEEDS,
  ...ELEGANT_EDITORIAL_TEMPLATE_SEEDS,
  ...ELEGANT_SCENES_TEMPLATE_SEEDS,
];

/** The Spanish display name of each elegant theme, in the board's order (S4). */
const ELEGANT_THEME_NAMES: Readonly<Record<string, string>> = {
  "blush-gold": "Rosa empolvado y oro",
  "ivory-black": "Marfil y negro",
  "midnight-gold": "Azul medianoche y oro",
  "olive-cream": "Verde olivo y crema",
  champagne: "Champaña",
  "lavender-silver": "Lavanda y plata",
  "terracotta-sage": "Terracota y salvia",
  "burgundy-gold": "Borgoña y oro",
};

it("every seeded template version satisfies the registry contract", () => {
  for (const seed of SEEDED_TEMPLATE_SEEDS) {
    assert.deepEqual(
      validateTemplateVersionContract({
        componentKey: seed.componentKey,
        schema: seed.schema,
        configuration: seed.configuration,
      }),
      { ok: true },
      seed.key,
    );
  }
});

it("seeds 102 templates: 24 birthday, eight baby shower, six themed baptism, and the elegant lines", () => {
  assert.equal(BIRTHDAY_LAYOUT_TEMPLATE_SEEDS.length, 24);
  assert.equal(BABY_SHOWER_TEMPLATE_SEEDS.length, 8);
  assert.equal(BAPTISM_TEMPLATE_SEEDS.length, 6);
  assert.equal(BAPTISM_ARCH_TEMPLATE_SEEDS.length, 8);
  assert.equal(ELEGANT_ARCH_TEMPLATE_SEEDS.length, 8);
  assert.equal(BAPTISM_ORNAMENTAL_TEMPLATE_SEEDS.length, 8);
  assert.equal(ELEGANT_ORNAMENTAL_TEMPLATE_SEEDS.length, 8);
  assert.equal(XV_STATIONERY_TEMPLATE_SEEDS.length, 8);
  assert.equal(WEDDING_STATIONERY_TEMPLATE_SEEDS.length, 8);
  assert.equal(ELEGANT_STATIONERY_TEMPLATE_SEEDS.length, 16);
  assert.equal(XV_EDITORIAL_TEMPLATE_SEEDS.length, 8);
  assert.equal(WEDDING_EDITORIAL_TEMPLATE_SEEDS.length, 8);
  assert.equal(ELEGANT_EDITORIAL_TEMPLATE_SEEDS.length, 16);
  assert.equal(XV_SCENES_TEMPLATE_SEEDS.length, 8);
  assert.equal(WEDDING_SCENES_TEMPLATE_SEEDS.length, 8);
  assert.equal(ELEGANT_SCENES_TEMPLATE_SEEDS.length, 16);
  assert.equal(SEEDED_TEMPLATE_SEEDS.length, 102);
});

it("seeds one template for every layout and theme, with unique keys", () => {
  const keys = SEEDED_TEMPLATE_SEEDS.map((seed) => seed.key);

  assert.equal(new Set(keys).size, keys.length, "template keys must be unique");
  for (const seed of SEEDED_TEMPLATE_SEEDS) {
    assert.ok(seed.key.length > 0, seed.key);
  }

  const themesOf = (seeds: readonly { componentKey: string; theme: string }[], layout: string) =>
    seeds.filter((seed) => seed.componentKey === layout).map((seed) => seed.theme);

  for (const [layout, slug] of [
    ["birthday-map-01", "map"],
    ["birthday-poster-01", "poster"],
    ["birthday-story-01", "story"],
  ] as const) {
    assert.deepEqual(
      themesOf(BIRTHDAY_LAYOUT_TEMPLATE_SEEDS, layout),
      [...BIRTHDAY_THEMES],
      layout,
    );
    for (const theme of BIRTHDAY_THEMES) {
      assert.ok(keys.includes(`birthday-${slug}-${theme}`), `${slug}/${theme}`);
    }
  }

  assert.deepEqual(themesOf(BABY_SHOWER_TEMPLATE_SEEDS, "baby-shower-classic-01"), [
    ...BABY_SHOWER_THEMES,
  ]);
  for (const theme of BABY_SHOWER_THEMES) {
    assert.ok(keys.includes(`baby-shower-classic-${theme}`), `baby shower/${theme}`);
  }

  assert.deepEqual(themesOf(BAPTISM_TEMPLATE_SEEDS, "baptism-classic-01"), [...BAPTISM_THEMES]);
  for (const theme of BAPTISM_THEMES) {
    assert.ok(keys.includes(`baptism-classic-${theme}`), `baptism/${theme}`);
  }

  // The elegant line: baptism keeps «Arco y foto» with the shared eight-theme allow-list (T3; S4).
  for (const [layout, slug] of [["baptism-arch-01", "baptism-arch"]] as const) {
    assert.deepEqual(themesOf(ELEGANT_ARCH_TEMPLATE_SEEDS, layout), [...ELEGANT_THEMES], layout);
    for (const theme of ELEGANT_THEMES) {
      assert.ok(keys.includes(`${slug}-${theme}`), `${slug}/${theme}`);
    }
  }

  // The ornamental line: the same eight themes, published for baptism only (T3; S5).
  for (const [layout, slug] of [["baptism-ornamental-01", "baptism-ornamental"]] as const) {
    assert.deepEqual(
      themesOf(ELEGANT_ORNAMENTAL_TEMPLATE_SEEDS, layout),
      [...ELEGANT_THEMES],
      layout,
    );
    for (const theme of ELEGANT_THEMES) {
      assert.ok(keys.includes(`${slug}-${theme}`), `${slug}/${theme}`);
    }
  }

  // The stationery direction: the same eight themes for the two occasions it is published for (T2; S1).
  for (const [layout, slug] of [
    ["xv-stationery-01", "xv-stationery"],
    ["wedding-stationery-01", "wedding-stationery"],
  ] as const) {
    assert.deepEqual(
      themesOf(ELEGANT_STATIONERY_TEMPLATE_SEEDS, layout),
      [...ELEGANT_THEMES],
      layout,
    );
    for (const theme of ELEGANT_THEMES) {
      assert.ok(keys.includes(`${slug}-${theme}`), `${slug}/${theme}`);
    }
  }

  // The editorial direction: the same eight themes for the same two occasions (T2).
  for (const [layout, slug] of [
    ["xv-editorial-01", "xv-editorial"],
    ["wedding-editorial-01", "wedding-editorial"],
  ] as const) {
    assert.deepEqual(
      themesOf(ELEGANT_EDITORIAL_TEMPLATE_SEEDS, layout),
      [...ELEGANT_THEMES],
      layout,
    );
    for (const theme of ELEGANT_THEMES) {
      assert.ok(keys.includes(`${slug}-${theme}`), `${slug}/${theme}`);
    }
  }

  for (const seed of BABY_SHOWER_TEMPLATE_SEEDS) {
    assert.match(seed.key, /^baby-shower-classic-[a-z]+(-[a-z]+)*$/, seed.key);
  }
  for (const seed of BAPTISM_TEMPLATE_SEEDS) {
    assert.match(seed.key, /^baptism-classic-[a-z]+(-[a-z]+)*$/, seed.key);
  }
  for (const seed of ELEGANT_ARCH_TEMPLATE_SEEDS) {
    assert.match(seed.key, /^baptism-arch-[a-z]+(-[a-z]+)*$/, seed.key);
  }
  for (const seed of ELEGANT_ORNAMENTAL_TEMPLATE_SEEDS) {
    assert.match(seed.key, /^baptism-ornamental-[a-z]+(-[a-z]+)*$/, seed.key);
  }
  for (const seed of ELEGANT_STATIONERY_TEMPLATE_SEEDS) {
    assert.match(seed.key, /^(xv|wedding)-stationery-[a-z]+(-[a-z]+)*$/, seed.key);
  }
  for (const seed of ELEGANT_EDITORIAL_TEMPLATE_SEEDS) {
    assert.match(seed.key, /^(xv|wedding)-editorial-[a-z]+(-[a-z]+)*$/, seed.key);
  }
  // The scenes direction: the same eight themes for the same two occasions (T2).
  for (const [layout, slug] of [
    ["xv-scenes-01", "xv-scenes"],
    ["wedding-scenes-01", "wedding-scenes"],
  ] as const) {
    assert.deepEqual(themesOf(ELEGANT_SCENES_TEMPLATE_SEEDS, layout), [...ELEGANT_THEMES], layout);
    for (const theme of ELEGANT_THEMES) {
      assert.ok(keys.includes(`${slug}-${theme}`), `${slug}/${theme}`);
    }
  }
  for (const seed of ELEGANT_SCENES_TEMPLATE_SEEDS) {
    assert.match(seed.key, /^(xv|wedding)-scenes-[a-z]+(-[a-z]+)*$/, seed.key);
  }
});

it("names each template with its layout and theme and a short neutral description", () => {
  for (const seed of BIRTHDAY_LAYOUT_TEMPLATE_SEEDS) {
    assert.match(seed.name, /^(Mapa|Cartel|Cuento) · \S/, seed.key);
  }
  for (const seed of [...BABY_SHOWER_TEMPLATE_SEEDS, ...BAPTISM_TEMPLATE_SEEDS]) {
    assert.match(seed.name, /^Clásica · \S/, seed.key);
  }
  // Every elegant template carries the Spanish theme name the owner approved, never the key (S4).
  for (const seed of ELEGANT_ARCH_TEMPLATE_SEEDS) {
    assert.equal(seed.name, `Arco y foto · ${ELEGANT_THEME_NAMES[seed.theme]}`, seed.key);
  }
  for (const seed of ELEGANT_ORNAMENTAL_TEMPLATE_SEEDS) {
    assert.equal(seed.name, `Ornamental · ${ELEGANT_THEME_NAMES[seed.theme]}`, seed.key);
  }
  for (const seed of ELEGANT_STATIONERY_TEMPLATE_SEEDS) {
    assert.equal(seed.name, `Papelería en capas · ${ELEGANT_THEME_NAMES[seed.theme]}`, seed.key);
  }
  for (const seed of ELEGANT_EDITORIAL_TEMPLATE_SEEDS) {
    assert.equal(seed.name, `Editorial de lujo · ${ELEGANT_THEME_NAMES[seed.theme]}`, seed.key);
  }
  for (const seed of ELEGANT_SCENES_TEMPLATE_SEEDS) {
    assert.equal(seed.name, `Escenas inmersivas · ${ELEGANT_THEME_NAMES[seed.theme]}`, seed.key);
  }
  for (const seed of SEEDED_TEMPLATE_SEEDS) {
    assert.ok(seed.name.length <= 120, seed.key);
    assert.ok(seed.description.length > 0 && seed.description.length <= 1000, seed.key);
    assert.ok(!seed.description.includes("·"), `${seed.key} has one neutral description`);
  }
});

it("ships one explicit schema per elegant occasion, shared by its eight themes (S4)", () => {
  for (const seeds of [
    BAPTISM_ARCH_TEMPLATE_SEEDS,
    BAPTISM_ORNAMENTAL_TEMPLATE_SEEDS,
    XV_STATIONERY_TEMPLATE_SEEDS,
    WEDDING_STATIONERY_TEMPLATE_SEEDS,
    XV_EDITORIAL_TEMPLATE_SEEDS,
    WEDDING_EDITORIAL_TEMPLATE_SEEDS,
    XV_SCENES_TEMPLATE_SEEDS,
    WEDDING_SCENES_TEMPLATE_SEEDS,
  ]) {
    const schemas = new Set(seeds.map((seed) => JSON.stringify(seed.schema)));

    assert.equal(schemas.size, 1, "one schema per occasion");
  }

  const schemasOf = (seeds: readonly { schema: unknown }[]) =>
    JSON.stringify(seeds[0]?.schema ?? null);

  assert.notEqual(
    schemasOf(XV_STATIONERY_TEMPLATE_SEEDS),
    schemasOf(WEDDING_STATIONERY_TEMPLATE_SEEDS),
    "XV años and weddings have their own content schema",
  );
  assert.equal(
    schemasOf(BAPTISM_ARCH_TEMPLATE_SEEDS),
    schemasOf(BAPTISM_TEMPLATE_SEEDS),
    "the formal baptism reuses the themed baptism schema exactly",
  );

  // The elegant layouts of an occasion share one content contract, so no invitation migrates (S5, T3).
  assert.equal(
    schemasOf(BAPTISM_ORNAMENTAL_TEMPLATE_SEEDS),
    schemasOf(BAPTISM_ARCH_TEMPLATE_SEEDS),
    "the ornamental baptism reuses its arch sibling's schema exactly",
  );
  // The second premium direction publishes the same two occasions over the same schemas (T2).
  assert.equal(
    schemasOf(XV_EDITORIAL_TEMPLATE_SEEDS),
    schemasOf(XV_STATIONERY_TEMPLATE_SEEDS),
    "the editorial XV años reuses the stationery schema exactly",
  );
  assert.equal(
    schemasOf(WEDDING_EDITORIAL_TEMPLATE_SEEDS),
    schemasOf(WEDDING_STATIONERY_TEMPLATE_SEEDS),
    "the editorial wedding reuses the stationery schema exactly",
  );
  // The third premium direction publishes the same two occasions over the same schemas (T2).
  assert.equal(
    schemasOf(XV_SCENES_TEMPLATE_SEEDS),
    schemasOf(XV_STATIONERY_TEMPLATE_SEEDS),
    "the scenes XV años reuses the stationery schema exactly",
  );
  assert.equal(
    schemasOf(WEDDING_SCENES_TEMPLATE_SEEDS),
    schemasOf(WEDDING_STATIONERY_TEMPLATE_SEEDS),
    "the scenes wedding reuses the stationery schema exactly",
  );
});

it("validates every seeded template configuration against its renderer", () => {
  for (const seed of SEEDED_TEMPLATE_SEEDS) {
    assert.deepEqual(
      validateTemplateVersionContract({
        componentKey: seed.componentKey,
        schema: seed.schema,
        configuration: seed.configuration,
      }),
      { ok: true },
      seed.key,
    );
  }
});

it("seeds every version with the omittable sections of its own line (S8.1, S8.4)", () => {
  for (const seed of SEEDED_TEMPLATE_SEEDS) {
    const family = contentSectionFamilyOf(seed.componentKey);

    assert.notEqual(family, null, seed.key);
    if (family === null) {
      continue;
    }
    assert.deepEqual(
      parseOmittableSections(seed.schema),
      { ok: true, value: OMITTABLE_SECTIONS_BY_FAMILY[family] },
      seed.key,
    );
  }
});

it("declares the omittedSections content property as an optional unique list of the group keys (S8.2)", () => {
  for (const seed of SEEDED_TEMPLATE_SEEDS) {
    const family = contentSectionFamilyOf(seed.componentKey);
    assert.notEqual(family, null, seed.key);
    if (family === null) {
      continue;
    }
    const schema = seed.schema as {
      required: string[];
      properties: Record<string, unknown>;
    };

    assert.deepEqual(
      schema.properties[OMITTED_SECTIONS_PROPERTY],
      omittedSectionsProperty(family),
      seed.key,
    );
    assert.equal(
      schema.required.includes(OMITTED_SECTIONS_PROPERTY),
      false,
      `${seed.key} keeps omittedSections optional`,
    );
  }
});

it("refuses a section group that covers an essential field of its own line (S3)", () => {
  const essentials: Readonly<Record<ContentSectionFamily, string>> = {
    birthday: "celebrantName",
    babyShower: "hosts",
    baptism: "celebrantName",
    xv: "date",
    wedding: "coupleNameTwo",
  };

  for (const family of CONTENT_SECTION_FAMILIES) {
    const seed = SEEDED_TEMPLATE_SEEDS.find(
      (entry) => contentSectionFamilyOf(entry.componentKey) === family,
    );
    assert.ok(seed, family);

    const sections = parseOmittableSections(seed.schema);
    assert.equal(sections.ok, true, seed.key);
    if (!sections.ok || sections.value === null) {
      continue;
    }
    const essential = essentials[family];
    const extended: OmittableSections = {
      groups: [...sections.value.groups, { key: "essential", fields: [essential] }],
      requireOne: sections.value.requireOne,
    };
    const schema = seed.schema as { properties: Record<string, unknown> };

    assert.deepEqual(
      validateTemplateVersionContract({
        componentKey: seed.componentKey,
        schema: {
          ...(seed.schema as Record<string, unknown>),
          "x-omittable": extended.groups.map((group) => ({
            key: group.key,
            fields: [...group.fields],
          })),
          properties: {
            ...schema.properties,
            [OMITTED_SECTIONS_PROPERTY]: omittedSectionsDeclaration(extended),
          },
        },
        configuration: seed.configuration,
      }),
      {
        ok: false,
        issues: [
          `schema["x-omittable"] group "essential" names ${JSON.stringify(essential)}, which is essential and cannot be omitted`,
        ],
      },
      seed.key,
    );
  }
});

it("seeds version 1 with exactly the schema the upgrade script derives (S8.4, S8.5)", () => {
  for (const seed of SEEDED_TEMPLATE_SEEDS) {
    const family = contentSectionFamilyOf(seed.componentKey);
    assert.notEqual(family, null, seed.key);
    if (family === null) {
      continue;
    }
    const seeded = seed.schema as {
      properties: Record<string, unknown>;
      [key: string]: unknown;
    };
    const { "x-omittable": _groups, "x-require-one": _sets, ...withoutExtension } = seeded;
    const properties = { ...seeded.properties };
    delete properties[OMITTED_SECTIONS_PROPERTY];

    assert.deepEqual(
      extendSchemaWithOmittableSections({ ...withoutExtension, properties }, family),
      { ok: true, value: seeded },
      seed.key,
    );
  }
});
