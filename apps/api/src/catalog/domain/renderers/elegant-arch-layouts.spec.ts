import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { BAPTISM_CONTENT_SCHEMA } from "../../../../prisma/catalog-seed";
import { ELEGANT_THEMES } from "./elegant-themes";
import { findRenderer, validateTemplateVersionContract } from "./renderer-registry";

// The elegant «Arco y foto» layout the catalog still publishes (T3; S4): the formal baptism. The wedding and
// XV años arch layouts were removed with their templates, so this direction now serves baptism only, next to
// its themed layout and its ornamental direction. The layout takes exactly `{ componentKey, theme }` over the
// shared eight-theme allow-list, and the formal baptism reuses the themed baptism schema exactly so no
// published invitation has to migrate. Expected messages are literals on purpose.

/** The mutable `properties` and `required` of a fixture, for tests that edit them. */
type MutableSchema = {
  properties: Record<string, unknown>;
  required: string[];
  additionalProperties?: unknown;
};

/** One arch layout under test: its key, the seeded schema, and the fields the refusals probe. */
interface Family {
  readonly componentKey: string;
  readonly schema: Record<string, unknown>;
  /** A required field of the seeded schema, used for the missing-field refusal. */
  readonly requiredField: string;
  /** An optional field of the seeded schema, used for the optional-in-required refusal. */
  readonly optionalField: string;
  /** The declared type of `optionalField`. */
  readonly optionalType: string;
  /** A bounded string field of the seeded schema, used for the wrong-type refusal. */
  readonly mistypedField: string;
}

/** The baptism family reuses the themed baptism schema, so its bounds are that schema's own. */
const BAPTISM_ARCH: Family = {
  componentKey: "baptism-arch-01",
  schema: BAPTISM_CONTENT_SCHEMA,
  requiredField: "ceremonyPlace",
  optionalField: "mainPhoto",
  optionalType: "string",
  mistypedField: "parents",
};

const FAMILIES = [BAPTISM_ARCH] as const;

/** The omittable section each fixture field belongs to, for the snapshot that drops its property (S8.4). */
const GROUP_OF_FIELD: Readonly<Record<string, string | undefined>> = {
  ceremonyPlace: "ceremony",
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

it("pins the eight elegant theme keys in the order the owner chose (S4)", () => {
  assert.deepEqual(
    [...ELEGANT_THEMES],
    [
      "blush-gold",
      "ivory-black",
      "midnight-gold",
      "olive-cream",
      "champagne",
      "lavender-silver",
      "terracotta-sage",
      "burgundy-gold",
    ],
  );
});

for (const family of FAMILIES) {
  describe(family.componentKey, () => {
    it("is registered with no required feature key", () => {
      assert.equal(findRenderer(family.componentKey)?.componentKey, family.componentKey);
      assert.deepEqual(findRenderer(family.componentKey)?.requiredFeatureKeys, []);
    });

    it("accepts the seeded schema with every allowed theme", () => {
      for (const theme of ELEGANT_THEMES) {
        assert.deepEqual(
          validate(family, {
            configuration: { componentKey: family.componentKey, theme },
          }),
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

    it("refuses an unknown theme, a non-string theme, and a theme of another occasion", () => {
      for (const theme of [
        "neon",
        "",
        "Blush-Gold",
        "dinosaurs",
        "dove-olive",
        "__proto__",
        "constructor",
      ]) {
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
      for (const key of ["layout", "palette", "fieldOrder", "script"]) {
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
      for (const value of ["other", "birthday-map-01", "xv-arch", 1, null, undefined]) {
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

      assert.deepEqual(schema.required, [...BAPTISM_CONTENT_SCHEMA.required]);
      assert.deepEqual(
        Object.keys(schema.properties).sort(),
        [...Object.keys(BAPTISM_CONTENT_SCHEMA.properties)].sort(),
        "declared properties",
      );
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
        ...(GROUP_OF_FIELD[family.requiredField] === undefined
          ? []
          : [
              `schema["x-omittable"] group ${JSON.stringify(GROUP_OF_FIELD[family.requiredField])} names ${JSON.stringify(family.requiredField)}, which the schema does not declare in properties`,
            ]),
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
  });
}

describe("formal baptism reuses the themed baptism schema (S4)", () => {
  const themed = findRenderer("baptism-classic-01");
  const formal = findRenderer("baptism-arch-01");

  it("accepts the themed baptism schema and refuses exactly what that layout refuses", () => {
    assert.ok(themed && formal, "both baptism renderers must be registered");

    const schemas: unknown[] = [BAPTISM_CONTENT_SCHEMA];
    const mutations: ((schema: MutableSchema) => void)[] = [
      (schema) => {
        schema.required = schema.required.filter((name) => name !== "godparents");
      },
      (schema) => {
        schema.required = [...schema.required, "mainPhoto"];
      },
      (schema) => {
        delete schema.properties.giftRegistry;
      },
      (schema) => {
        (schema.properties.message as Record<string, unknown>).type = "integer";
      },
      (schema) => {
        schema.additionalProperties = true;
      },
    ];
    for (const mutate of mutations) {
      const schema = editable(BAPTISM_CONTENT_SCHEMA);
      mutate(schema);
      schemas.push(schema);
    }

    for (const schema of schemas) {
      assert.deepEqual(
        formal.validateSchema(schema),
        themed.validateSchema(schema),
        JSON.stringify(schema).slice(0, 120),
      );
    }
  });
});
