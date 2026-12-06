import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { WEDDING_CONTENT_SCHEMA, XV_CONTENT_SCHEMA } from "../../../../prisma/catalog-seed";
import { contentSectionFamilyOf } from "../omittable-section-groups";
import { ELEGANT_THEMES } from "./elegant-themes";
import { findRenderer, validateTemplateVersionContract } from "./renderer-registry";

// «Escenas inmersivas» (T2; S1), the third premium direction the catalog publishes for weddings and XV años. It
// takes exactly `{ componentKey, theme }` over the shared eight-theme allow-list, and it reads each occasion's
// content schema unchanged, so the versions the seed publishes are the ones «Papelería en capas» and «Editorial
// de lujo» publish and no invitation content migrates. Expected messages are literals on purpose.

const TIME_PATTERN = "^([01]\\d|2[0-3]):[0-5]\\d$";
const ONE_NAME_PER_LINE = "Un nombre por línea.";

/** One declared field and the bounds, format, and note the schema must declare for it. */
type Limits = Record<string, unknown>;

const XV_LIMITS: Readonly<Record<string, Limits>> = {
  celebrantName: { minLength: 1, maxLength: 80 },
  date: { format: "date" },
  parents: { minLength: 1, maxLength: 400, description: ONE_NAME_PER_LINE },
  honorSponsors: { minLength: 1, maxLength: 400, description: ONE_NAME_PER_LINE },
  ceremonyPlace: { minLength: 1, maxLength: 120 },
  ceremonyAddress: { minLength: 1, maxLength: 200 },
  ceremonyTime: { pattern: TIME_PATTERN },
  receptionPlace: { minLength: 1, maxLength: 120 },
  receptionAddress: { minLength: 1, maxLength: 200 },
  receptionTime: { pattern: TIME_PATTERN },
  dressCode: { minLength: 1, maxLength: 120 },
  message: { minLength: 1, maxLength: 500 },
  rsvpContact: { minLength: 1, maxLength: 120 },
  chambelanes: { maxLength: 400, description: ONE_NAME_PER_LINE },
  giftRegistry: { maxLength: 200 },
  mainPhoto: { format: "uri" },
};

const WEDDING_LIMITS: Readonly<Record<string, Limits>> = {
  coupleNameOne: { minLength: 1, maxLength: 80 },
  coupleNameTwo: { minLength: 1, maxLength: 80 },
  date: { format: "date" },
  ceremonyPlace: { minLength: 1, maxLength: 120 },
  ceremonyAddress: { minLength: 1, maxLength: 200 },
  ceremonyTime: { pattern: TIME_PATTERN },
  receptionPlace: { minLength: 1, maxLength: 120 },
  receptionAddress: { minLength: 1, maxLength: 200 },
  receptionTime: { pattern: TIME_PATTERN },
  dressCode: { minLength: 1, maxLength: 120 },
  message: { minLength: 1, maxLength: 500 },
  rsvpContact: { minLength: 1, maxLength: 120 },
  firstFamilyParents: { maxLength: 400, description: ONE_NAME_PER_LINE },
  secondFamilyParents: { maxLength: 400, description: ONE_NAME_PER_LINE },
  weddingSponsors: { maxLength: 400, description: ONE_NAME_PER_LINE },
  giftRegistry: { maxLength: 200 },
  mainPhoto: { format: "uri" },
  hashtag: { maxLength: 60 },
};

/** One editorial layout under test: its key, the seeded schema, and the fields the refusals probe. */
interface Family {
  readonly componentKey: string;
  readonly family: "xv" | "wedding";
  readonly schema: Record<string, unknown>;
  readonly limits: Readonly<Record<string, Limits>>;
  readonly required: readonly string[];
  /** A required field of the seeded schema, used for the missing-field refusal. */
  readonly requiredField: string;
  /** An optional field of the seeded schema, used for the optional-in-required refusal. */
  readonly optionalField: string;
  /** The declared type of `optionalField`. */
  readonly optionalType: string;
  /** A bounded string field of the seeded schema, used for the wrong-type refusal. */
  readonly mistypedField: string;
}

const XV_SCENES: Family = {
  componentKey: "xv-scenes-01",
  family: "xv",
  schema: XV_CONTENT_SCHEMA,
  limits: XV_LIMITS,
  required: [
    "celebrantName",
    "date",
    "parents",
    "honorSponsors",
    "ceremonyPlace",
    "ceremonyAddress",
    "ceremonyTime",
    "receptionPlace",
    "receptionAddress",
    "receptionTime",
    "dressCode",
    "message",
    "rsvpContact",
  ],
  requiredField: "honorSponsors",
  optionalField: "chambelanes",
  optionalType: "string",
  mistypedField: "dressCode",
};

const WEDDING_SCENES: Family = {
  componentKey: "wedding-scenes-01",
  family: "wedding",
  schema: WEDDING_CONTENT_SCHEMA,
  limits: WEDDING_LIMITS,
  required: [
    "coupleNameOne",
    "coupleNameTwo",
    "date",
    "ceremonyPlace",
    "ceremonyAddress",
    "ceremonyTime",
    "receptionPlace",
    "receptionAddress",
    "receptionTime",
    "dressCode",
    "message",
    "rsvpContact",
  ],
  requiredField: "coupleNameOne",
  optionalField: "hashtag",
  optionalType: "string",
  mistypedField: "ceremonyTime",
};

const FAMILIES = [XV_SCENES, WEDDING_SCENES] as const;

/** The omittable section each fixture field belongs to, for the snapshot that drops its property (S8.4). */
const GROUP_OF_FIELD: Readonly<Record<string, string | undefined>> = {
  honorSponsors: "honorSponsors",
  ceremonyPlace: "ceremony",
};

/** The mutable `properties` and `required` of a fixture, for tests that edit them. */
type MutableSchema = {
  properties: Record<string, unknown>;
  required: string[];
  additionalProperties?: unknown;
};

function validate(family: Family, overrides: { schema?: unknown; configuration?: unknown } = {}) {
  return validateTemplateVersionContract({
    componentKey: family.componentKey,
    schema: family.schema,
    configuration: { componentKey: family.componentKey, theme: ELEGANT_THEMES[0] },
    ...overrides,
  });
}

function issuesOf(result: ReturnType<typeof validate>): string[] {
  assert.equal(result.ok, false, "expected the contract to be refused");
  return result.ok ? [] : result.issues;
}

function editable(schema: Record<string, unknown>): MutableSchema {
  return structuredClone(schema) as MutableSchema;
}

function themeIssue(): string {
  return `configuration.theme must be one of: ${ELEGANT_THEMES.join(", ")}`;
}

/** The bounds, format, and note a property declares, ignoring the other JSON Schema keywords. */
const BOUND_KEYS = ["minLength", "maxLength", "pattern", "format", "description"] as const;

function boundsOf(definition: Record<string, unknown>): Limits {
  return Object.fromEntries(
    BOUND_KEYS.filter((key) => key in definition).map((key) => [key, definition[key]]),
  );
}

for (const family of FAMILIES) {
  describe(family.componentKey, () => {
    it("is registered with no required feature key", () => {
      const renderer = findRenderer(family.componentKey);

      assert.equal(renderer?.componentKey, family.componentKey);
      assert.deepEqual(renderer?.requiredFeatureKeys, []);
    });

    it("publishes the omittable sections of its own occasion", () => {
      assert.equal(contentSectionFamilyOf(family.componentKey), family.family);
    });

    it("accepts the seeded schema with every allowed theme", () => {
      for (const theme of ELEGANT_THEMES) {
        assert.deepEqual(
          validate(family, { configuration: { componentKey: family.componentKey, theme } }),
          { ok: true },
          theme,
        );
      }
    });

    it("requires componentKey and theme and does not read inherited keys", () => {
      assert.deepEqual(
        issuesOf(validate(family, { configuration: { componentKey: family.componentKey } })),
        ["configuration.theme is required"],
      );

      const inherited = Object.create({
        componentKey: family.componentKey,
        theme: ELEGANT_THEMES[0],
      });
      assert.deepEqual(issuesOf(validate(family, { configuration: inherited })), [
        "configuration.componentKey is required",
        "configuration.theme is required",
      ]);
    });

    it("refuses a configuration that is not a JSON object", () => {
      for (const configuration of [null, undefined, "theme", 1, true, [ELEGANT_THEMES[0]]]) {
        assert.deepEqual(
          issuesOf(validate(family, { configuration })),
          ["configuration must be a JSON object"],
          JSON.stringify(configuration),
        );
      }
    });

    it("refuses an unknown theme, a non-string theme, and a theme of another line", () => {
      for (const theme of ["neon", "", "Blush-Gold", "dinosaurs", "ice-kingdom", "__proto__"]) {
        assert.deepEqual(
          issuesOf(
            validate(family, { configuration: { componentKey: family.componentKey, theme } }),
          ),
          [themeIssue()],
          theme,
        );
      }

      for (const theme of [1, null, true, [], {}, [ELEGANT_THEMES[0]]]) {
        assert.deepEqual(
          issuesOf(
            validate(family, { configuration: { componentKey: family.componentKey, theme } }),
          ),
          [themeIssue()],
          JSON.stringify(theme),
        );
      }
    });

    it("refuses any configuration key other than componentKey and theme", () => {
      for (const key of ["layout", "palette", "cover", "script"]) {
        assert.deepEqual(
          issuesOf(
            validate(family, {
              configuration: {
                componentKey: family.componentKey,
                theme: ELEGANT_THEMES[1],
                [key]: "x",
              },
            }),
          ),
          [`configuration.${key} is not allowed; allowed keys: componentKey, theme`],
          key,
        );
      }
    });

    it("refuses a componentKey that differs from the version's", () => {
      for (const value of [
        "other",
        "xv-stationery-01",
        "wedding-stationery-01",
        "xv-editorial-01",
        "wedding-editorial-01",
        1,
        null,
        undefined,
      ]) {
        assert.deepEqual(
          issuesOf(
            validate(family, {
              configuration: { componentKey: value, theme: ELEGANT_THEMES[0] },
            }),
          ),
          [`configuration.componentKey must equal ${JSON.stringify(family.componentKey)}`],
          String(value),
        );
      }
    });

    it("declares the agreed fields in properties and required", () => {
      const schema = family.schema as MutableSchema;

      assert.deepEqual(schema.required, [...family.required]);
      assert.deepEqual(
        Object.keys(schema.properties).sort(),
        [...Object.keys(family.limits), "omittedSections"].sort(),
        "declared properties",
      );
    });

    it("declares the agreed bounds and notes for every field", () => {
      const properties = (family.schema as MutableSchema).properties as Record<
        string,
        Record<string, unknown>
      >;

      for (const [name, limits] of Object.entries(family.limits)) {
        assert.deepEqual(boundsOf(properties[name] ?? {}), limits, name);
      }
    });

    it("refuses a required field made optional", () => {
      const schema = editable(family.schema);
      schema.required = schema.required.filter((name) => name !== family.requiredField);

      assert.deepEqual(issuesOf(validate(family, { schema })), [
        `schema.required must include ${JSON.stringify(family.requiredField)}`,
      ]);
    });

    it("refuses an optional field declared as required", () => {
      const schema = editable(family.schema);
      schema.required = [...schema.required, family.optionalField];

      assert.deepEqual(issuesOf(validate(family, { schema })), [
        `schema.required must not include ${JSON.stringify(family.optionalField)}`,
      ]);
    });

    it("refuses a declared field missing from properties", () => {
      const requiredMissing = editable(family.schema);
      delete requiredMissing.properties[family.requiredField];
      assert.deepEqual(issuesOf(validate(family, { schema: requiredMissing })), [
        `schema.properties.${family.requiredField} is required by the renderer and is missing`,
        `schema.required lists ${JSON.stringify(family.requiredField)}, which is not declared in schema.properties`,
        // A field an omittable section covers is also named by that section (S8.1, S8.4).
        ...(GROUP_OF_FIELD[family.requiredField] !== undefined
          ? [
              `schema["x-omittable"] group ${JSON.stringify(GROUP_OF_FIELD[family.requiredField])} names ${JSON.stringify(family.requiredField)}, which the schema does not declare in properties`,
            ]
          : []),
      ]);

      const optionalMissing = editable(family.schema);
      delete optionalMissing.properties[family.optionalField];
      assert.deepEqual(issuesOf(validate(family, { schema: optionalMissing })), [
        `schema.properties.${family.optionalField} is declared by the renderer and is missing`,
      ]);
    });

    it("declares the optional field with its exact type and no minimum length", () => {
      const properties = (family.schema as MutableSchema).properties as Record<
        string,
        Record<string, unknown>
      >;
      const definition = properties[family.optionalField] ?? {};

      assert.equal(definition.type, family.optionalType);
      assert.equal("minLength" in definition, false, "an empty optional value stays valid");
    });

    it("refuses a declared field with the wrong type", () => {
      const schema = editable(family.schema);
      (schema.properties[family.mistypedField] as Record<string, unknown>).type = "integer";

      assert.deepEqual(issuesOf(validate(family, { schema })), [
        `schema.properties.${family.mistypedField}.type must be "string"`,
      ]);
    });

    it("refuses the content schema of the other occasion", () => {
      const other = FAMILIES.find((entry) => entry.componentKey !== family.componentKey);

      assert.ok(other, "the other occasion");
      assert.ok(
        issuesOf(validate(family, { schema: other.schema })).length > 0,
        `${family.componentKey} must refuse the ${other.componentKey} schema`,
      );
    });
  });
}
