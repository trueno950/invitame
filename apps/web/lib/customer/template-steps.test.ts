import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { BABY_SHOWER_THEME, BABY_SHOWER_THEMES } from "../renderers/baby-shower-themes.ts";
import {
  BIRTHDAY_THEME,
  BIRTHDAY_THEMES,
  THEMED_LAYOUT_KEYS,
} from "../renderers/birthday-themes.ts";
import type { CreatorPackage, CreatorTemplate } from "../server/invitations-api.ts";
import { INVITATION_COPY, SAVE_CHOICE_COPY } from "./copy.ts";
import { type ChoiceCard, packageChoices } from "./invitations.ts";
import { previewPath, templateChoiceCards } from "./template-preview.ts";
import {
  backHref,
  CHOOSER_STEP_COUNT,
  CHOOSER_STEPS,
  type ChooserQuery,
  type ChooserState,
  chooserAddress,
  chooserOccasions,
  continueHref,
  designHref,
  DESIGN_PARAM,
  draftChoice,
  OCCASION_PARAM,
  occasionHref,
  PACKAGE_PARAM,
  planHref,
  previewAddress,
  previewAdvanceHref,
  previewCloseHref,
  previewPlanHref,
  resolveChooserStep,
  STEP_PARAM,
  selectionSummary,
  chosenFacts,
  stepHref,
  THEME_PARAM,
  themeHref,
  themeStepPath,
  type OccasionChoice,
  type StyleChoice,
} from "./template-steps.ts";

// The «Paso a paso» template chooser (T10b; S9, S10). Every step is a server URL with no client script:
// the design, the theme, and the package travel in the query, and the page resolves what it can trust out
// of the creator catalog. An unknown or stale value never renders an error page; it falls back to the
// nearest step that still holds, and the submitted value is still the published version id.

const ORIGIN = "https://invitame.test";
const BIRTHDAY = { key: "birthday", name: "Cumpleaños" };
const WEDDING = { key: "wedding", name: "Boda" };

const VERSION_IDS = new Map<string, string>();
let versionCounter = 0;

/** A canonical UUID per test case, so the submitted value looks like the id the API publishes. */
function versionId(label: string): string {
  const known = VERSION_IDS.get(label);
  if (known !== undefined) {
    return known;
  }
  versionCounter += 1;
  const created = `0b6f3e0e-8c1e-4b8e-9a51-${String(versionCounter).padStart(12, "0")}`;
  VERSION_IDS.set(label, created);
  return created;
}

interface TemplateOptions {
  name?: string;
  category?: { key: string; name: string };
  description?: string | null;
  configuration?: unknown;
}

function template(
  key: string,
  componentKey: string,
  options: TemplateOptions = {},
): CreatorTemplate {
  return {
    id: versionId(`template-${key}`),
    key,
    name: options.name ?? key,
    description: options.description ?? "Una plantilla",
    category: options.category ?? BIRTHDAY,
    publishedVersion: {
      id: versionId(`version-${key}`),
      version: 1,
      componentKey,
      schema: { type: "object", required: [], properties: {} },
      configuration: options.configuration,
    },
  };
}

/** The 24 seeded templates: three layouts times eight themes, as the seed creates them (S8). */
const SEEDED: CreatorTemplate[] = THEMED_LAYOUT_KEYS.flatMap((componentKey) =>
  BIRTHDAY_THEMES.map((theme) =>
    template(`birthday-${componentKey}-${theme}`, componentKey, {
      // The catalog name carries the theme; the chooser reads the configuration instead.
      name: `${componentKey} ${theme}`,
      configuration: { componentKey, theme },
    }),
  ),
).sort((left, right) => left.key.localeCompare(right.key));

/** A template of another occasion: its own card, its own single style, and no themed miniature. */
const WEDDING_STORY = template("boda-cuento", "wedding-story-01", {
  name: "Boda · Cuento",
  category: WEDDING,
  description: "Un cuento para una boda.",
});

const CATALOG = [...SEEDED];

function packagesFixture(): ChoiceCard[] {
  const stored: CreatorPackage[] = [
    {
      id: "3f0b8a1e-6f3d-4c56-9a10-000000000001",
      key: "basic",
      name: "../packages/basic",
      description: "Una selección inicial para empezar a planificar.",
      currentPrice: { amountMinor: 10000, currency: "MXN" },
      includedFeatureKeys: [],
      durationDays: 30,
    },
    {
      id: "3f0b8a1e-6f3d-4c56-9a10-000000000002",
      key: "deluxe",
      name: "Deluxe",
      description: "El catálogo más amplio para celebraciones con más necesidades.",
      currentPrice: { amountMinor: 20000, currency: "MXN" },
      includedFeatureKeys: [],
      durationDays: 180,
    },
    {
      id: "3f0b8a1e-6f3d-4c56-9a10-000000000003",
      key: "premium",
      name: "Premium",
      description: "Más recursos para una experiencia visual completa.",
      currentPrice: { amountMinor: 30000, currency: "MXN" },
      includedFeatureKeys: [],
      durationDays: 90,
    },
  ];

  return packageChoices(stored);
}

const PACKAGES = packagesFixture();

function occasionsOf(catalog: readonly CreatorTemplate[] = CATALOG) {
  return chooserOccasions(templateChoiceCards(catalog, ORIGIN));
}

const OCCASIONS = occasionsOf();

function resolve(
  query: ChooserQuery,
  options: { occasions?: ReturnType<typeof occasionsOf>; packages?: ChoiceCard[] } = {},
): ChooserState {
  return resolveChooserStep(options.occasions ?? OCCASIONS, options.packages ?? PACKAGES, query);
}

/** The published version id of one seeded theme of one layout, as the catalog answers it. */
function themeVersion(componentKey: string, theme: string): string {
  const stored = SEEDED.find(
    (candidate) =>
      candidate.publishedVersion.componentKey === componentKey &&
      (candidate.publishedVersion.configuration as { theme: string }).theme === theme,
  );

  assert.notEqual(stored, undefined, `${componentKey} ${theme}`);
  return (stored as CreatorTemplate).publishedVersion.id;
}

describe("chooserOccasions", () => {
  it("keeps one occasion with the three designs in catalog order", () => {
    assert.equal(OCCASIONS.length, 1);
    const [birthday] = OCCASIONS;
    assert.equal(birthday?.key, "birthday");
    assert.equal(birthday?.name, "Cumpleaños");
    assert.deepEqual(
      birthday?.designs.map((design) => design.componentKey),
      [...THEMED_LAYOUT_KEYS],
    );
    assert.deepEqual(
      birthday?.designs.map((design) => design.title),
      ["Mapa", "Cartel", "Cuento"],
    );
  });

  it("gives every layout its eight styles, labelled and ordered by the theme board", () => {
    const designs = OCCASIONS[0]?.designs ?? [];

    for (const design of designs) {
      assert.equal(design.styles.length, 8, design.componentKey);
      assert.deepEqual(
        design.styles.map((style) => style.label),
        BIRTHDAY_THEMES.map((theme) => BIRTHDAY_THEME[theme].displayName),
        design.componentKey,
      );
      assert.equal(new Set(design.styles.map((style) => style.versionId)).size, 8);
      // A comparable miniature needs the real renderer's props for each style.
      assert.equal(
        design.styles.every((style) => style.sample !== undefined),
        true,
        design.componentKey,
      );
    }
  });

  it("gives a design without themes a single style of its own", () => {
    const occasions = occasionsOf([...SEEDED, WEDDING_STORY]);
    const wedding = occasions[1]?.designs[0];

    assert.equal(wedding?.componentKey, "wedding-story-01");
    assert.equal(wedding?.styles.length, 1);
    assert.equal(wedding?.styles[0]?.label, "Estilo único");
    assert.equal(wedding?.styles[0]?.versionId, WEDDING_STORY.publishedVersion.id);
  });

  it("groups by the version's category, never by a catalog name", () => {
    const occasions = occasionsOf([...SEEDED, WEDDING_STORY]);

    assert.deepEqual(
      occasions.map((occasion) => [occasion.key, occasion.name]),
      [
        ["birthday", "Cumpleaños"],
        ["wedding", "Boda"],
      ],
    );
    assert.deepEqual(
      occasions[1]?.designs.map((design) => design.componentKey),
      ["wedding-story-01"],
    );
    // A renderer this catalog has no sample for keeps its style, without a miniature.
    assert.equal(occasions[1]?.designs[0]?.styles[0]?.sample, undefined);
  });

  it("answers no occasion when nothing is published", () => {
    assert.deepEqual(chooserOccasions([]), []);
  });
});

describe("resolveChooserStep", () => {
  it("opens on the occasion step with the first occasion and the featured plan, and nothing chosen", () => {
    const state = resolve({});

    assert.equal(state.step, 1);
    assert.equal(state.occasion, OCCASIONS[0]);
    assert.equal(state.design, undefined);
    assert.equal(state.style, undefined);
    assert.equal(
      state.package,
      PACKAGES.find((card) => card.featured),
    );
    assert.equal(state.planChosen, false);
  });

  it("moves to the theme step with the design the query names and its first style", () => {
    const state = resolve({ [DESIGN_PARAM]: "birthday-poster-01" });

    assert.equal(state.step, 3);
    assert.equal(state.design?.componentKey, "birthday-poster-01");
    assert.equal(state.style?.versionId, themeVersion("birthday-poster-01", BIRTHDAY_THEMES[0]));
  });

  it("reads the design and the theme out of the published version id", () => {
    const version = themeVersion("birthday-story-01", "dinosaurs");
    const state = resolve({ [THEME_PARAM]: version });

    assert.equal(state.step, 3);
    assert.equal(state.design?.componentKey, "birthday-story-01");
    assert.equal(state.style?.versionId, version);
    assert.equal(state.style?.label, "Dinosaurios");
  });

  it("keeps the design and the theme when the query goes back to step 1", () => {
    const version = themeVersion("birthday-map-01", "under-the-sea");
    const state = resolve({ [STEP_PARAM]: "1", [THEME_PARAM]: version });

    assert.equal(state.step, 1);
    assert.equal(state.design?.componentKey, "birthday-map-01");
    assert.equal(state.style?.label, "Bajo el mar");
  });

  it("opens the plan step only when a published version is chosen", () => {
    const version = themeVersion("birthday-poster-01", "fairytale-princess");
    const chosen = PACKAGES[2];

    assert.equal(resolve({ [STEP_PARAM]: "4" }).step, 1);
    assert.equal(resolve({ [STEP_PARAM]: "4", [DESIGN_PARAM]: "birthday-poster-01" }).step, 3);

    const state = resolve({
      [STEP_PARAM]: "4",
      [THEME_PARAM]: version,
      [PACKAGE_PARAM]: chosen?.value ?? "",
    });
    assert.equal(state.step, 4);
    assert.equal(state.package, chosen);
    assert.equal(state.planChosen, true);
  });

  it("falls back to the nearest step for an unknown or stale design and version", () => {
    const stale = "0b6f3e0e-8c1e-4b8e-9a51-000000000000";

    assert.equal(resolve({ [DESIGN_PARAM]: "no-such-layout" }).step, 1);
    assert.equal(resolve({ [DESIGN_PARAM]: "no-such-layout" }).design, undefined);
    assert.equal(resolve({ [THEME_PARAM]: stale }).step, 1);
    assert.equal(resolve({ [THEME_PARAM]: stale }).style, undefined);
    // A stale version next to a valid design only loses the version, never the step the design allows.
    const keptDesign = resolve({ [DESIGN_PARAM]: "birthday-map-01", [THEME_PARAM]: stale });
    assert.equal(keptDesign.step, 3);
    assert.equal(keptDesign.style?.versionId, themeVersion("birthday-map-01", BIRTHDAY_THEMES[0]));
    // The opposite way: a stale design next to a valid version keeps the version's own design.
    const keptVersion = resolve({
      [DESIGN_PARAM]: "no-such-layout",
      [THEME_PARAM]: themeVersion("birthday-story-01", "rescue-team"),
    });
    assert.equal(keptVersion.step, 3);
    assert.equal(keptVersion.design?.componentKey, "birthday-story-01");
  });

  it("drops a version that belongs to another design than the one the query names", () => {
    const version = themeVersion("birthday-map-01", "ice-kingdom");
    const state = resolve({ [DESIGN_PARAM]: "birthday-poster-01", [THEME_PARAM]: version });

    assert.equal(state.step, 3);
    assert.equal(state.design?.componentKey, "birthday-poster-01");
    assert.equal(state.style?.versionId, themeVersion("birthday-poster-01", BIRTHDAY_THEMES[0]));
  });

  it("refuses a step number it does not know and a repeated parameter", () => {
    for (const step of ["0", "5", "abc", "", "-1", "2.5"]) {
      assert.equal(resolve({ [STEP_PARAM]: step }).step, 1, step);
      assert.equal(
        resolve({ [STEP_PARAM]: step, [DESIGN_PARAM]: "birthday-map-01" }).step,
        3,
        step,
      );
    }
    assert.equal(resolve({ [STEP_PARAM]: ["2", "3"] }).step, 1);
    assert.equal(resolve({ [THEME_PARAM]: ["a", "b"] }).style, undefined);
  });

  it("treats an unknown package id as the default plan", () => {
    const state = resolve({
      [STEP_PARAM]: "4",
      [THEME_PARAM]: themeVersion("birthday-map-01", "dinosaurs"),
      [PACKAGE_PARAM]: "3f0b8a1e-6f3d-4c56-9a10-0000000000ff",
    });

    assert.equal(state.step, 4);
    assert.equal(
      state.package,
      PACKAGES.find((card) => card.featured),
    );
    assert.equal(state.planChosen, false);
  });

  it("follows the occasion of the published version, and never mixes two occasions", () => {
    const occasions = occasionsOf([...SEEDED, WEDDING_STORY]);
    const version = themeVersion("birthday-map-01", "classic-mouse");

    const wedding = resolve({ [OCCASION_PARAM]: "wedding" }, { occasions });
    assert.equal(wedding.occasion?.key, "wedding");
    assert.equal(wedding.design, undefined);
    // The chosen occasion opens the design step.
    assert.equal(wedding.step, 2);

    const keptVersion = resolve({ [THEME_PARAM]: version }, { occasions });
    assert.equal(keptVersion.occasion?.key, "birthday");

    const conflict = resolve(
      { [OCCASION_PARAM]: "wedding", [THEME_PARAM]: version },
      { occasions },
    );
    assert.equal(conflict.occasion?.key, "wedding");
    assert.equal(conflict.style, undefined);
    assert.equal(conflict.step, 2);

    const unknown = resolve({ [OCCASION_PARAM]: "no-such-occasion" }, { occasions });
    assert.equal(unknown.occasion?.key, "birthday");
    assert.equal(unknown.step, 1);
  });

  it("answers step 1 with no design when the catalog is empty", () => {
    const empty = resolve(
      { [THEME_PARAM]: "0b6f3e0e-8c1e-4b8e-9a51-000000000000" },
      {
        occasions: [],
        packages: [],
      },
    );

    assert.equal(empty.step, 1);
    assert.equal(empty.occasion, undefined);
    assert.equal(empty.design, undefined);
    assert.equal(empty.package, undefined);
    assert.equal(continueHref(empty), undefined);
    assert.equal(draftChoice(empty), undefined);
    assert.equal(selectionSummary(empty), undefined);
  });
});

describe("step-2 theme list", () => {
  it("offers the eight themes of the chosen layout, each with its own sample", () => {
    for (const componentKey of THEMED_LAYOUT_KEYS) {
      const state = resolve({ [DESIGN_PARAM]: componentKey });
      const styles = state.design?.styles ?? [];

      assert.equal(styles.length, 8, componentKey);
      assert.deepEqual(
        styles.map((style) => style.label),
        BIRTHDAY_THEMES.map((theme) => BIRTHDAY_THEME[theme].displayName),
        componentKey,
      );
      for (const style of styles) {
        assert.notEqual(style.sample, undefined, `${componentKey} ${style.label}`);
      }
    }
  });

  it("offers the single style of a design without themes, and opens the theme step", () => {
    const state = resolve(
      { [OCCASION_PARAM]: "wedding", [DESIGN_PARAM]: "wedding-story-01" },
      { occasions: occasionsOf([...SEEDED, WEDDING_STORY]) },
    );

    assert.equal(state.step, 3);
    assert.equal(state.design?.componentKey, "wedding-story-01");
    assert.equal(state.design?.styles.length, 1);
    assert.equal(state.style?.label, "Estilo único");
    assert.equal(state.style?.versionId, WEDDING_STORY.publishedVersion.id);
  });
});

describe("stepHref", () => {
  it("keeps every selection in a stable order", () => {
    const state = resolve({
      [OCCASION_PARAM]: "birthday",
      [THEME_PARAM]: themeVersion("birthday-map-01", "blocks-and-pixels"),
      [PACKAGE_PARAM]: PACKAGES[1]?.value ?? "",
    });

    assert.equal(
      stepHref(state, 4),
      `/crear?paso=4&ocasion=birthday&diseno=birthday-map-01&tema=${themeVersion("birthday-map-01", "blocks-and-pixels")}&paquete=${PACKAGES[1]?.value ?? ""}#paso-plan`,
    );
    // A hand-made selection with no occasion still answers a usable URL.
    assert.equal(
      stepHref({ design: state.design }, 2),
      `/crear?paso=2&diseno=birthday-map-01#paso-diseno`,
    );
  });

  it("goes back one step with the selection kept, and offers no back link on step 1", () => {
    const fourth = resolve({
      [STEP_PARAM]: "4",
      [THEME_PARAM]: themeVersion("birthday-poster-01", "dinosaurs"),
      [PACKAGE_PARAM]: PACKAGES[2]?.value ?? "",
    });
    const third = resolve({ [THEME_PARAM]: themeVersion("birthday-poster-01", "dinosaurs") });

    assert.equal(backHref(fourth), stepHref(fourth, 3));
    assert.ok(
      backHref(fourth)?.includes(`tema=${themeVersion("birthday-poster-01", "dinosaurs")}`),
    );
    assert.ok(backHref(fourth)?.includes(`paquete=${PACKAGES[2]?.value ?? ""}`));
    assert.equal(backHref(third), stepHref(third, 2));
    assert.ok(backHref(third)?.includes("diseno=birthday-poster-01"));
    assert.equal(backHref(resolve({ [STEP_PARAM]: "1" })), undefined);
  });

  it("goes forward with one choice made, so a step is never a dead end", () => {
    const continueToTheme = continueHref(resolve({}));

    assert.equal(
      continueToTheme,
      `/crear?paso=2&ocasion=birthday&paquete=${PACKAGES.find((card) => card.featured)?.value ?? ""}#paso-diseno`,
    );
    assert.equal(resolve({}).style, undefined);

    const second = resolve({ [DESIGN_PARAM]: "birthday-map-01" });
    assert.ok(continueHref(second)?.startsWith("/crear?paso=4&"));
    assert.ok(continueHref(second)?.includes(`tema=${second.style?.versionId ?? ""}`));
    // The plan step is the form itself: the page renders the submit button, not a link.
    assert.equal(
      continueHref(resolve({ [STEP_PARAM]: "4", [THEME_PARAM]: second.style?.versionId ?? "" })),
      undefined,
    );
  });

  it("builds the way back from the full preview to the theme step", () => {
    const version = themeVersion("birthday-map-01", "spider-hero");
    const state = resolve({ [THEME_PARAM]: version });

    assert.equal(themeStepPath(version), stepHref({ style: state.style }, 3));
    assert.equal(themeStepPath(version), `/crear?paso=3&tema=${version}#paso-tema`);
  });
});

describe("the old addresses move to the public chooser (S2)", () => {
  it("keeps the whole query of the old chooser address", () => {
    const version = themeVersion("birthday-map-01", "dinosaurs");

    assert.equal(chooserAddress({}), "/crear");
    assert.equal(
      chooserAddress({
        [STEP_PARAM]: "3",
        [OCCASION_PARAM]: "birthday",
        [DESIGN_PARAM]: "birthday-map-01",
        [THEME_PARAM]: version,
        [PACKAGE_PARAM]: PACKAGES[1]?.value ?? "",
        error: "package-does-not-fit",
      }),
      `/crear?paso=3&ocasion=birthday&diseno=birthday-map-01&tema=${version}&paquete=${PACKAGES[1]?.value ?? ""}&error=package-does-not-fit`,
    );
  });

  it("keeps a repeated parameter and drops one that carries no value", () => {
    // Next.js answers a repeated parameter as a list; an old address that named one twice stays the same address.
    assert.equal(chooserAddress({ tag: ["a", "b"], empty: undefined }), "/crear?tag=a&tag=b");
  });

  it("encodes every value, so a redirect never becomes another target", () => {
    const address = chooserAddress({ error: "a&b=c", paso: "3" });

    assert.equal(address, "/crear?error=a%26b%3Dc&paso=3");
    assert.equal(new URL(address, "https://invitame.test").pathname, "/crear");
  });

  it("moves the old preview address to the public preview with the query kept", () => {
    const version = themeVersion("birthday-map-01", "dinosaurs");

    assert.equal(previewAddress(version, {}), `/crear/vista/${version}`);
    assert.equal(previewAddress("a/b?c", { pasado: "1" }), "/crear/vista/a%2Fb%3Fc?pasado=1");
  });
});

describe("draftChoice", () => {
  it("posts the published version id and the chosen package", () => {
    const version = themeVersion("birthday-poster-01", "rescue-team");
    const state = resolve({
      [STEP_PARAM]: "4",
      [THEME_PARAM]: version,
      [PACKAGE_PARAM]: PACKAGES[1]?.value ?? "",
    });

    assert.deepEqual(draftChoice(state), {
      templateVersionId: version,
      packageId: PACKAGES[1]?.value,
    });
    // The submitted value is a version id, never a template id, a key, or a catalog name.
    assert.notEqual(draftChoice(state)?.templateVersionId, SEEDED[0]?.id);
  });

  it("answers nothing without a style or a package", () => {
    assert.equal(draftChoice(resolve({})), undefined);
    assert.equal(
      draftChoice(
        resolve({ [THEME_PARAM]: themeVersion("birthday-map-01", "dinosaurs") }, { packages: [] }),
      ),
      undefined,
    );
  });
});

describe("selectionSummary", () => {
  it("names the design, the theme, and the package the way the artboard does", () => {
    const version = themeVersion("birthday-poster-01", "dinosaurs");

    assert.equal(selectionSummary(resolve({ [THEME_PARAM]: version })), "Cartel · Dinosaurios");
    assert.equal(
      selectionSummary(
        resolve({
          [STEP_PARAM]: "4",
          [THEME_PARAM]: version,
          [PACKAGE_PARAM]: PACKAGES[1]?.value ?? "",
        }),
      ),
      "Cartel · Dinosaurios · Deluxe",
    );
    assert.equal(
      selectionSummary(resolve({ [STEP_PARAM]: "1", [DESIGN_PARAM]: "birthday-map-01" })),
      "Mapa",
    );
  });
});

describe("chosenFacts (odd/tasks/start-without-account.md; S4)", () => {
  it("names the occasion, the design, the palette, and the package the save dialog shows", () => {
    const version = themeVersion("birthday-poster-01", "dinosaurs");
    const facts = chosenFacts(
      resolve({
        [STEP_PARAM]: "4",
        [THEME_PARAM]: version,
        [PACKAGE_PARAM]: PACKAGES[1]?.value ?? "",
      }),
    );

    assert.deepEqual(
      facts.map((fact) => fact.label),
      ["Ocasión", "Diseño", "Paleta", "Plan"],
    );
    assert.deepEqual(
      facts.slice(1).map((fact) => fact.value),
      ["Cartel", "Dinosaurios", "Deluxe"],
    );
    assert.ok((facts[0]?.value.length ?? 0) > 0, "the occasion has a name");
  });

  it("leaves out what is not chosen yet instead of printing an empty line", () => {
    const facts = chosenFacts(resolve({ [STEP_PARAM]: "1", [DESIGN_PARAM]: "birthday-map-01" }));

    assert.deepEqual(
      facts.map((fact) => fact.label),
      ["Ocasión", "Diseño"],
    );
  });
});

describe("the public chooser renders without client script (S2)", () => {
  const chooser = new URL("../../app/crear/", import.meta.url);
  const account = new URL("../../app/cuenta/invitaciones/", import.meta.url);
  // The one client island is the save dialog of a visitor without a session (odd/tasks/start-without-account.md; S4,
  // S5): email codes need JavaScript, as on /ingresar. Every step of the choice stays server-rendered.
  const saveDialog = fileURLToPath(new URL("_components/save-choice-dialog.tsx", chooser));
  const sources = [
    ...directorySources(chooser).filter((path) => path !== saveDialog),
    fileURLToPath(new URL("_components/template-choice-card.tsx", account)),
    fileURLToPath(new URL("_components/chooser-stepper.tsx", account)),
  ];

  it("keeps the save dialog the only client component, rendered only for a visitor without a session", () => {
    const dialog = readFileSync(saveDialog, "utf8");
    const page = readFileSync(fileURLToPath(new URL("page.tsx", chooser)), "utf8");

    assert.match(dialog, /^"use client";/);
    // The dialog is built once and rendered by both layouts: the desktop summary and the phone's fixed action bar.
    assert.match(
      page,
      /const signedOutAction =\s*signedIn \|\| design === undefined \|\| preview === undefined\s*\? undefined\s*: \(\s*<SaveChoiceDialog/,
    );
  });

  it("reads the page and its step components", () => {
    assert.ok(sources.length >= 4, sources.join(", "));
    assert.ok(sources.some((path) => path.endsWith("app/crear/page.tsx")));
  });

  it("uses no client component, no script tag, and no inline event handler", () => {
    for (const path of sources) {
      const text = readFileSync(path, "utf8");

      assert.doesNotMatch(text, /^\s*["']use client["']/m, path);
      assert.doesNotMatch(text, /<script/, path);
      assert.doesNotMatch(text, /\son[A-Z][a-zA-Z]*=/, path);
    }
  });

  it("posts the two fields the create action already validates, plus the selection a refusal keeps", () => {
    const text = readFileSync(fileURLToPath(new URL("page.tsx", chooser)), "utf8");

    assert.match(text, /action=\{createInvitationAction\}/);
    assert.match(text, /name=\{TEMPLATE_FIELD_NAME\}/);
    assert.match(text, /value=\{draft\.templateVersionId\}/);
    assert.match(text, /name="packageId"/);
    // The occasion and the design travel with the form too, so a refused create comes back to step 3 with
    // the selection kept; the theme and the package are taken from the two values above (S12).
    assert.match(text, /name=\{OCCASION_PARAM\}/);
    assert.match(text, /name=\{DESIGN_PARAM\}/);
    assert.match(text, /value=\{design\.componentKey\}/);
  });

  it("keeps the empty-catalog, missing-package, and unavailable states", () => {
    const text = readFileSync(fileURLToPath(new URL("page.tsx", chooser)), "utf8");

    // The notice of the last action still comes from the shared query parser and renders server-side.
    assert.match(text, /invitationPageNotices\(parameters\)/);
    assert.match(text, /<Notices error=\{notices\.error\} notice=\{notices\.notice\} \/>/);
    assert.match(text, /INVITATION_COPY\.noTemplates/);
    assert.match(text, /INVITATION_COPY\.noPackages/);
    assert.match(text, /INVITATION_COPY\.unavailableBody/);
    assert.match(text, /INVITATION_COPY\.retry/);
  });
});

// --- T4: the desktop workspace, the phone flow, and the full example page (S2, S3, S4, S6, S7, S8) ---

describe("the chooser's two layouts share one markup (T4; S6, S7)", () => {
  const chooser = new URL("../../app/crear/", import.meta.url);
  const account = new URL("../../app/cuenta/invitaciones/", import.meta.url);
  const page = readFileSync(fileURLToPath(new URL("page.tsx", chooser)), "utf8");
  const sections = readFileSync(
    fileURLToPath(new URL("_components/chooser-sections.tsx", chooser)),
    "utf8",
  );
  const preview = readFileSync(
    fileURLToPath(new URL("_components/chooser-preview.tsx", chooser)),
    "utf8",
  );
  const summary = readFileSync(
    fileURLToPath(new URL("_components/chooser-summary.tsx", chooser)),
    "utf8",
  );

  it("renders the four steps once, opening the current one and hiding the closed ones on a phone", () => {
    // One list of sections builds the accordion, which states the value of every closed step with «Cambiar»…
    assert.match(sections, /export function StepSection/);
    assert.match(sections, /view\.open \? children : null/);
    assert.match(sections, /INVITATION_COPY\.change/);
    assert.match(sections, /hidden items-center gap-2 px-3\.5 py-2 lg:flex/);
    // …and the page maps that one list, so both layouts read the same state.
    assert.match(page, /sections\.map\(\(section\) => \(\s*<StepSection/);
  });

  it("gives every design and every theme a visible full-view button, never a text link (S2)", () => {
    const cards = readFileSync(
      fileURLToPath(new URL("_components/template-choice-card.tsx", account)),
      "utf8",
    );

    // The button is bordered, at least 44 px high, and carries an eye icon on every option.
    assert.match(cards, /export function PreviewAction/);
    assert.match(cards, /min-h-11/);
    assert.match(cards, /border-\[1\.5px\] border-field-border/);
    assert.match(cards, /<EyeIcon \/>/);
    assert.match(cards, /label=\{INVITATION_COPY\.previewFull\}/);
    assert.match(cards, /label=\{INVITATION_COPY\.viewFull\}/);
    assert.match(sections, /<DesignCard[\s\S]*previewHref=/);
    assert.match(sections, /<ThemeTile[\s\S]*previewHref=/);
  });

  it("shows the full example invitation with the sample's features and the plan marks (S5, S6)", () => {
    // The design on screen is passed too, so an occasion with two designs previews its own layout's facts (T2).
    assert.match(page, /sampleFeaturesFor\(state\.occasion\.key, origin, design\?\.componentKey\)/);
    assert.match(page, /previewMarksFor\(catalog\.packages, state\.package\?\.value/);
    assert.match(preview, /features=\{features\}/);
  });

  it("switches the plan from the address, above the example invitation (S1, S6)", () => {
    assert.match(
      page,
      /planOptions\(packageCards, state\.package, \(card\) => planHref\(state, card\)\)/,
    );
    assert.match(preview, /aria-current=\{option\.current \? "true" : undefined\}/);
    assert.match(preview, /INVITATION_COPY\.mostChosen/);
    assert.match(preview, /INVITATION_COPY\.fullViewAction/);
    assert.match(preview, /previewPath\(state, preview\.style\.versionId\)/);
    // Before a theme is chosen the column still shows the design's first theme, and no occasion is a prompt.
    assert.match(preview, /INVITATION_COPY\.chooseOccasionHint/);
  });

  it("summarizes the four choices, the price, and the plans without inventing a price (S6)", () => {
    assert.match(summary, /INVITATION_COPY\.summaryTitle/);
    assert.match(summary, /plan\.meta/);
    assert.match(summary, /planDays\(plan\)/);
    assert.match(summary, /planIncludes\(plan\)/);
    assert.match(summary, /hostOnlyNote\(feature\)/);
    assert.match(page, /INVITATION_COPY\.changePlanNote/);
    // The column always ends in one forward action: create once there is a draft, the next step before that.
    assert.match(page, /const summaryAction: ReactNode =\s*createAction \?\?/);
    assert.match(page, /\{summaryAction\}/);
    // «Comparar planes» is a <details> with a features × plans table and the duration row.
    assert.match(summary, /<details className=/);
    assert.match(summary, /<table/);
    assert.match(summary, /INVITATION_COPY\.durationLabel/);
  });

  it("names the previous step in «Atrás» and keeps «Paso N de 4» on the phone (S7)", () => {
    const bar = readFileSync(
      fileURLToPath(new URL("_components/chooser-stepper.tsx", account)),
      "utf8",
    );

    assert.match(page, /<ChooserPhoneBar state=\{state\} \/>/);
    assert.match(page, /INVITATION_COPY\.selectionTitle/);
    assert.match(bar, /INVITATION_COPY\.backToStep\(previous\)/);
    assert.match(bar, /INVITATION_COPY\.stepOf\(state\.step\)/);
    assert.match(bar, /lg:hidden/);
    assert.match(page, /INVITATION_COPY\.yourInvitation/);
  });
});

describe("the full example page closes, advances, and switches the plan (T4; S3, S4, S5)", () => {
  const view = readFileSync(
    fileURLToPath(new URL("../../app/crear/vista/[versionId]/page.tsx", import.meta.url)),
    "utf8",
  );

  it("closes back to the same place, for a signed-in and a signed-out visitor alike", () => {
    assert.match(view, /previewCloseHref\(query\)/);
    assert.match(view, /INVITATION_COPY\.closeAndReturn/);
    // No way to the account's list: the header is the sample's own bar.
    assert.doesNotMatch(view, /BackLink|INVITATION_COPY\.previewChoose/);
  });

  it("advances to the plan step, keeping the design and the theme", () => {
    assert.match(view, /previewAdvanceHref\(query, versionId\)/);
    assert.match(view, /INVITATION_COPY\.useTheme/);
  });

  it("stays in the preview when the plan changes, and marks the sections of that plan", () => {
    assert.match(view, /previewPlanHref\(query, versionId, card\.value\)/);
    assert.match(view, /previewMarksFor\(catalog\.packages, current\?\.value/);
    assert.match(view, /<PlanSwitcher options=\{options\} \/>/);
    assert.match(view, /robots: \{ index: false, follow: false \}/);
  });
});

// --- T6: the layout refinement after the owner's review (D1-D5, V1, M1, M2) ---

describe("the refined layout of the chooser and the full example (T6)", () => {
  const chooser = new URL("../../app/crear/", import.meta.url);
  const account = new URL("../../app/cuenta/invitaciones/", import.meta.url);
  const page = readFileSync(fileURLToPath(new URL("page.tsx", chooser)), "utf8");
  const header = readFileSync(
    fileURLToPath(new URL("_components/chooser-header.tsx", chooser)),
    "utf8",
  );
  const preview = readFileSync(
    fileURLToPath(new URL("_components/chooser-preview.tsx", chooser)),
    "utf8",
  );
  const steps = readFileSync(
    fileURLToPath(new URL("_components/chooser-sections.tsx", chooser)),
    "utf8",
  );
  const cards = readFileSync(
    fileURLToPath(new URL("_components/template-choice-card.tsx", account)),
    "utf8",
  );
  const view = readFileSync(
    fileURLToPath(new URL("../../app/crear/vista/[versionId]/page.tsx", import.meta.url)),
    "utf8",
  );

  it("puts a compact header above a workspace that fills the viewport (D1)", () => {
    // The hero of the shared page header pushed the workspace below the fold, so the chooser draws its own: the badge,
    // the title, and one short line, with the one measured height all three columns share.
    assert.match(
      page,
      /<ChooserHeader available=\{available\} back=\{signedIn\} step=\{state\.step\} \/>/,
    );
    assert.match(page, /WORKSPACE_HEIGHT = "lg:h-\[calc\(100dvh-11\.25rem\)\]"/);
    assert.match(header, /INVITATION_COPY\.createIntroShort/);
    assert.match(header, /lg:text-\[1\.625rem\]/);
    // Every wide column takes that height and scrolls inside itself.
    assert.equal(page.match(/\$\{WORKSPACE_HEIGHT\}/g)?.length, 2, "both viewport-tall columns");
    assert.match(page, /lg:overflow-y-auto/);
  });

  it("shows the example at the renderer's own width and as tall as the workspace (D2)", () => {
    assert.match(cards, /max-w-\[30rem\]/);
    assert.match(preview, /<ExampleFrame[\s\S]*fill/);
    assert.match(cards, /fill \? "min-h-0 flex-1"/);
  });

  it("keeps the plan switcher to one row, with its tag and the full-view action beside it (D3)", () => {
    assert.match(preview, /grid-rows-\[auto_1rem\] items-center justify-items-center/);
    assert.match(preview, /min-w-\[28rem\]/);
    assert.match(preview, /INVITATION_COPY\.mostChosen/);
    assert.match(preview, /INVITATION_COPY\.fullViewAction/);
    // One row for the control, and the button that shares it whenever the column can hold both.
    assert.match(preview, /flex flex-wrap items-center justify-center gap-2/);
  });

  it("draws the themes two per row with a readable, 44 px full-view button (D4)", () => {
    assert.match(steps, /className="grid grid-cols-2 gap-2 lg:gap-3"/);
    assert.match(cards, /compact \? "text-\[0\.8125rem\]" : "text-xs"/);
    assert.match(cards, /min-h-11/);
    // The miniature follows its tile instead of keeping the 390 px page it was drawn at.
    assert.match(cards, /fluid/);
    assert.match(cards, /scale\(calc\(100cqw \/ \$\{RENDER_WIDTH\}px\)\)/);
  });

  it("uses two columns from lg and three from xl, with the summary below at the narrower one (D5)", () => {
    assert.match(page, /lg:grid-cols-\[minmax\(0,19rem\)_minmax\(0,1fr\)\]/);
    assert.match(page, /xl:grid-cols-\[20rem_minmax\(0,1fr\)_19rem\]/);
    assert.match(page, /lg:col-span-2/);
    assert.match(page, /xl:col-span-1/);
  });

  it("gives the phone a compact heading after the first step and the values in its summary (M1, M2)", () => {
    assert.match(header, /stepHeading\(step\)/);
    assert.match(header, /hidden lg:block/);
    assert.match(header, /lg:hidden \$\{first \? "" : "hidden"\}/);
    assert.match(page, /summaryValues\(state\)\.join\(" · "\)/);
    // The step count is the top bar's own words, so the summary never repeats them.
    assert.doesNotMatch(page, /INVITATION_COPY\.stepOf\(state\.step\)/);
  });

  it("answers «Qué incluye <Plan>» beside the invitation, which scrolls with the page (V1)", () => {
    assert.match(view, /planFeatureLines\(catalog\.packages, current\?\.value\)/);
    assert.match(view, /INVITATION_COPY\.includesPlan\(current\.name\)/);
    assert.match(view, /INVITATION_COPY\.availableIn\(line\.planName\)/);
    assert.match(view, /lg:sticky lg:top-6/);
    assert.match(view, /lg:grid-cols-\[24rem_minmax\(0,1fr\)\]/);
    assert.match(view, /max-w-\[30rem\]/);
    // The phone's action is in its own place at the end, and the page keeps room under it.
    assert.match(view, /sticky bottom-0 z-10 mx-auto mt-4[^"]*pb-2 lg:hidden/);
    assert.match(view, /pb-10/);
  });
});

/** Every TypeScript source under one directory, recursively, in a stable order. */
function directorySources(directory: URL): string[] {
  return readdirSync(directory, { recursive: true })
    .map((entry) => String(entry))
    .filter((entry) => entry.endsWith(".tsx") || entry.endsWith(".ts"))
    .sort()
    .map((entry) => fileURLToPath(new URL(entry, directory)));
}

// A second occasion is picked up from the catalog alone (T7c; S13): the baby shower has one layout with eight
// themes, so the chooser shows a single design and its theme step, without any code that names the occasion.

const BABY_SHOWER_CATEGORY = { key: "baby-shower", name: "Baby shower" };

const BABY_SHOWER_SEEDED: CreatorTemplate[] = BABY_SHOWER_THEMES.map((theme) =>
  template(`baby-shower-classic-01-${theme}`, "baby-shower-classic-01", {
    name: `Clásica · ${BABY_SHOWER_THEME[theme].displayName}`,
    category: BABY_SHOWER_CATEGORY,
    configuration: { componentKey: "baby-shower-classic-01", theme },
  }),
);

const BABY_SHOWER_OCCASIONS = occasionsOf(BABY_SHOWER_SEEDED);

describe("single-layout occasion with themes", () => {
  it("offers the new occasion with its one design and eight themes", () => {
    assert.equal(BABY_SHOWER_OCCASIONS.length, 1);
    const [occasion] = BABY_SHOWER_OCCASIONS;

    assert.equal(occasion?.key, "baby-shower");
    assert.equal(occasion?.name, "Baby shower");
    assert.equal(occasion?.designs.length, 1);

    const design = occasion?.designs[0];

    assert.equal(design?.componentKey, "baby-shower-classic-01");
    assert.equal(design?.title, "Clásica");
    assert.deepEqual(
      design?.styles.map((style) => style.label),
      BABY_SHOWER_THEMES.map((theme) => BABY_SHOWER_THEME[theme].displayName),
    );
    assert.equal(
      design?.styles.every((style) => style.sample !== undefined),
      true,
    );
  });

  it("resolves step 2 and step 3 for the baby shower selection", () => {
    const design = BABY_SHOWER_OCCASIONS[0]?.designs[0];
    const version = design?.styles[3]?.versionId ?? "";

    const themeStep = resolve(
      { [STEP_PARAM]: "2", [DESIGN_PARAM]: "baby-shower-classic-01" },
      { occasions: BABY_SHOWER_OCCASIONS },
    );
    assert.equal(themeStep.step, 2);
    assert.equal(themeStep.occasion?.key, "baby-shower");
    assert.equal(themeStep.design?.componentKey, "baby-shower-classic-01");
    assert.equal(themeStep.style?.versionId, design?.styles[0]?.versionId);

    const packageStep = resolve(
      {
        [STEP_PARAM]: "3",
        [OCCASION_PARAM]: "baby-shower",
        [DESIGN_PARAM]: "baby-shower-classic-01",
        [THEME_PARAM]: version,
      },
      { occasions: BABY_SHOWER_OCCASIONS },
    );
    assert.equal(packageStep.step, 3);
    assert.equal(packageStep.style?.versionId, version);
    assert.deepEqual(draftChoice(packageStep), {
      templateVersionId: version,
      packageId: PACKAGES.find((card) => card.featured)?.value,
    });
    assert.equal(
      stepHref(packageStep, 4),
      `/crear?paso=4&ocasion=baby-shower&diseno=baby-shower-classic-01&tema=${version}&paquete=${PACKAGES.find((card) => card.featured)?.value}#paso-plan`,
    );
  });
});

// --- T3: the four-step chooser, the choices it keeps, and the full-view addresses (S1, S3, S4) ---

/** One occasion of the state helpers, built directly so two occasions can publish the same design. */
function occasionFixture(
  key: string,
  name: string,
  designs: ReadonlyArray<{ componentKey: string; title: string; themes: readonly string[] }>,
): OccasionChoice {
  return {
    key,
    name,
    designs: designs.map((design) => ({
      componentKey: design.componentKey,
      title: design.title,
      description: null,
      styles: design.themes.map((theme) => ({
        versionId: versionId(`${key}-${design.componentKey}-${theme}`),
        label: BIRTHDAY_THEME[theme as keyof typeof BIRTHDAY_THEME].displayName,
        theme,
      })),
    })),
  };
}

/** The birthday occasion: two designs that both offer every theme, and one that offers all but one. */
const SHARED_BIRTHDAY = occasionFixture("cumple", "Cumpleaños", [
  { componentKey: "shared-classic-01", title: "Clásica", themes: BIRTHDAY_THEMES },
  { componentKey: "shared-story-01", title: "Cuento", themes: BIRTHDAY_THEMES },
  {
    componentKey: "shared-keepsake-01",
    title: "Recuerdo",
    themes: BIRTHDAY_THEMES.filter((theme) => theme !== "dinosaurs"),
  },
]);

/** A second occasion that publishes the same classic design, without one of the themes. */
const SHARED_WEDDING = occasionFixture("boda", "Boda", [
  {
    componentKey: "shared-classic-01",
    title: "Clásica",
    themes: BIRTHDAY_THEMES.filter((theme) => theme !== "dinosaurs"),
  },
  { componentKey: "shared-story-01", title: "Cuento", themes: BIRTHDAY_THEMES },
]);

/** A third occasion with a design the birthday does not offer. */
const SHARED_BAUTIZO = occasionFixture("bautizo", "Bautizo", [
  { componentKey: "shared-keepsake-01", title: "Recuerdo", themes: BIRTHDAY_THEMES },
]);

const SHARED_OCCASIONS = [SHARED_BIRTHDAY, SHARED_WEDDING, SHARED_BAUTIZO];

/** The query of one address this module builds, as the page reads it back. */
function queryOf(href: string): ChooserQuery {
  return Object.fromEntries(new URL(href, ORIGIN).searchParams);
}

function sharedResolve(query: ChooserQuery): ChooserState {
  return resolve(query, { occasions: SHARED_OCCASIONS });
}

/** One style of one design of the shared birthday occasion. */
function styleOf(occasion: OccasionChoice, componentKey: string, theme: string): StyleChoice {
  const design = occasion.designs.find((candidate) => candidate.componentKey === componentKey);
  const style = design?.styles.find((candidate) => candidate.theme === theme);

  assert.notEqual(style, undefined, `${componentKey} ${theme}`);
  return style as StyleChoice;
}

/** The birthday selection of one design and theme, at the plan step unless another step is named. */
function sharedState(componentKey: string, theme: string, step = "4"): ChooserState {
  return sharedResolve({
    [OCCASION_PARAM]: "cumple",
    [DESIGN_PARAM]: componentKey,
    [THEME_PARAM]: styleOf(SHARED_BIRTHDAY, componentKey, theme).versionId,
    [PACKAGE_PARAM]: PACKAGES[1]?.value ?? "",
    [STEP_PARAM]: step,
  });
}

describe("the four steps of the chooser (R1; S1)", () => {
  it("counts four steps and names them in the order the flow shows them", () => {
    assert.equal(CHOOSER_STEP_COUNT, 4);
    assert.deepEqual([...CHOOSER_STEPS], [1, 2, 3, 4]);
    assert.equal(INVITATION_COPY.stepOccasion, "Ocasión");
    assert.equal(INVITATION_COPY.stepDesign, "Diseño");
    assert.equal(INVITATION_COPY.stepTheme, "Tema");
    assert.equal(INVITATION_COPY.stepPlan, "Plan");
    assert.equal(INVITATION_COPY.stepOf(1), "Paso 1 de 4");
    assert.equal(INVITATION_COPY.stepOf(4), "Paso 4 de 4");
  });

  it("resolves each of the four steps, clamped to the selection that is still missing", () => {
    const version = themeVersion("birthday-map-01", "dinosaurs");

    assert.equal(resolve({}).step, 1);
    assert.equal(resolve({ [OCCASION_PARAM]: "birthday", [STEP_PARAM]: "2" }).step, 2);
    assert.equal(resolve({ [DESIGN_PARAM]: "birthday-map-01", [STEP_PARAM]: "3" }).step, 3);
    assert.equal(resolve({ [THEME_PARAM]: version, [STEP_PARAM]: "4" }).step, 4);
    // The next decision is the default: the design step until a design is named, then the theme step.
    assert.equal(resolve({ [OCCASION_PARAM]: "birthday" }).step, 2);
    assert.equal(resolve({ [DESIGN_PARAM]: "birthday-map-01" }).step, 3);
    assert.equal(resolve({ [THEME_PARAM]: version }).step, 3);
    // A step past the selection falls back to the step that is still missing.
    assert.equal(resolve({ [STEP_PARAM]: "2" }).step, 1);
    assert.equal(resolve({ [DESIGN_PARAM]: "birthday-map-01", [STEP_PARAM]: "4" }).step, 3);
  });

  it("accepts ocasiones=1 as the alias of the occasion step, so an old link still lands", () => {
    const version = themeVersion("birthday-map-01", "dinosaurs");
    const state = resolve({
      ocasiones: "1",
      [OCCASION_PARAM]: "birthday",
      [DESIGN_PARAM]: "birthday-map-01",
      [THEME_PARAM]: version,
      [PACKAGE_PARAM]: PACKAGES[1]?.value ?? "",
    });

    assert.equal(state.step, 1);
    assert.equal(state.design?.componentKey, "birthday-map-01");
    assert.equal(resolve({ ocasiones: "2" }).step, 1);
    // A named step wins over the alias.
    assert.equal(resolve({ ocasiones: "1", [STEP_PARAM]: "4", [THEME_PARAM]: version }).step, 4);
  });

  it("writes one fragment per step", () => {
    const version = themeVersion("birthday-map-01", "dinosaurs");
    const state = resolve({ [THEME_PARAM]: version });
    const fragments = [
      [1, "paso-ocasion"],
      [2, "paso-diseno"],
      [3, "paso-tema"],
      [4, "paso-plan"],
    ] as const;

    for (const [step, fragment] of fragments) {
      assert.equal(stepHref(state, step).split("#")[1], fragment, String(step));
    }
  });
});

describe("changing a choice keeps what is still valid (R2; S1)", () => {
  it("choosing an occasion moves to the design step and keeps the plan", () => {
    const state = sharedResolve({ [OCCASION_PARAM]: "cumple", [STEP_PARAM]: "1" });
    const href = occasionHref(state, SHARED_WEDDING);
    const next = sharedResolve(queryOf(href));

    assert.match(href, /#paso-diseno$/);
    assert.equal(next.step, 2);
    assert.equal(next.occasion, SHARED_WEDDING);
    // The plan the flow already holds is kept, chosen or defaulted.
    assert.equal(next.package, state.package);
  });

  it("keeps the design and the theme the new occasion offers, and the plan", () => {
    const state = sharedState("shared-classic-01", "under-the-sea");
    const href = occasionHref(state, SHARED_WEDDING);
    const next = sharedResolve(queryOf(href));

    assert.match(href, /#paso-plan$/);
    assert.equal(next.design?.componentKey, "shared-classic-01");
    assert.equal(next.style?.theme, "under-the-sea");
    assert.equal(next.package, PACKAGES[1]);
    assert.equal(next.step, 4);
  });

  it("drops only the theme the new occasion does not offer, and keeps the design and the plan", () => {
    const state = sharedState("shared-classic-01", "dinosaurs");
    const href = occasionHref(state, SHARED_WEDDING);
    const next = sharedResolve(queryOf(href));

    assert.doesNotMatch(href, /tema=/);
    assert.equal(next.design?.componentKey, "shared-classic-01");
    assert.notEqual(next.style?.theme, "dinosaurs");
    assert.equal(next.style?.theme, BIRTHDAY_THEMES[0]);
    assert.equal(next.package, PACKAGES[1]);
    // Losing the theme sends the visitor back to the theme step, never past it.
    assert.equal(next.step, 3);
  });

  it("drops the design and the theme the new occasion does not offer, and keeps the plan", () => {
    const state = sharedState("shared-classic-01", "dinosaurs");
    const href = occasionHref(state, SHARED_BAUTIZO);
    const next = sharedResolve(queryOf(href));

    assert.doesNotMatch(href, /diseno=/);
    assert.doesNotMatch(href, /tema=/);
    assert.equal(next.design, undefined);
    assert.equal(next.style, undefined);
    assert.equal(next.package, PACKAGES[1]);
    assert.equal(next.step, 2);
  });

  it("choosing a design moves to the theme step and keeps the theme that design offers", () => {
    const state = sharedState("shared-classic-01", "dinosaurs", "2");
    const story = SHARED_BIRTHDAY.designs.find(
      (design) => design.componentKey === "shared-story-01",
    );
    const href = designHref(state, story as NonNullable<typeof story>);
    const next = sharedResolve(queryOf(href));

    assert.match(href, /#paso-tema$/);
    assert.equal(next.step, 3);
    assert.equal(next.design?.componentKey, "shared-story-01");
    assert.equal(next.style?.theme, "dinosaurs");
    assert.equal(next.package, PACKAGES[1]);
  });

  it("keeps the plan step when the theme survives a design change", () => {
    const state = sharedState("shared-classic-01", "dinosaurs");
    const story = SHARED_BIRTHDAY.designs.find(
      (design) => design.componentKey === "shared-story-01",
    );

    assert.match(designHref(state, story as NonNullable<typeof story>), /#paso-plan$/);
  });

  it("drops the theme when the new design does not offer it", () => {
    const state = sharedState("shared-classic-01", "dinosaurs");
    const keepsake = SHARED_BIRTHDAY.designs.find(
      (design) => design.componentKey === "shared-keepsake-01",
    );
    const href = designHref(state, keepsake as NonNullable<typeof keepsake>);
    const next = sharedResolve(queryOf(href));

    assert.doesNotMatch(href, /tema=/);
    assert.equal(next.step, 3);
    assert.notEqual(next.style?.theme, "dinosaurs");
    assert.equal(next.package, PACKAGES[1]);
  });

  it("choosing a theme keeps the plan and the step it was chosen on", () => {
    const state = sharedState("shared-classic-01", "dinosaurs", "3");
    const other = styleOf(SHARED_BIRTHDAY, "shared-classic-01", "ice-kingdom");
    const href = themeHref(state, other);
    const next = sharedResolve(queryOf(href));

    assert.match(href, /#paso-tema$/);
    assert.equal(next.style?.theme, "ice-kingdom");
    assert.equal(next.package, PACKAGES[1]);
    assert.equal(next.step, 3);

    // On the plan step, changing the theme stays on the plan step.
    assert.match(themeHref(sharedState("shared-classic-01", "dinosaurs"), other), /#paso-plan$/);
  });

  it("choosing a plan keeps the whole choice on the plan step", () => {
    const state = sharedState("shared-classic-01", "dinosaurs");
    const href = planHref(state, PACKAGES[0] as ChoiceCard);
    const next = sharedResolve(queryOf(href));

    assert.match(href, /#paso-plan$/);
    assert.deepEqual(draftChoice(next), {
      templateVersionId: styleOf(SHARED_BIRTHDAY, "shared-classic-01", "dinosaurs").versionId,
      packageId: PACKAGES[0]?.value,
    });
    assert.equal(next.planChosen, true);
    assert.equal(next.step, 4);
  });
});

describe("the default plan (R3; S1)", () => {
  it("selects the featured plan and says it was defaulted", () => {
    const state = resolve({});

    assert.equal(
      state.package,
      PACKAGES.find((card) => card.featured),
    );
    assert.equal(state.package?.name, "Premium");
    assert.equal(state.planChosen, false);
  });

  it("falls back to the cheapest plan when none is featured", () => {
    const stored: CreatorPackage[] = [
      {
        id: "3f0b8a1e-6f3d-4c56-9a10-000000000011",
        key: "basic",
        name: "Basic",
        description: "Una selección inicial.",
        currentPrice: { amountMinor: 10000, currency: "MXN" },
        includedFeatureKeys: [],
        durationDays: 30,
      },
      {
        id: "3f0b8a1e-6f3d-4c56-9a10-000000000012",
        key: "deluxe",
        name: "Deluxe",
        description: "El catálogo más amplio.",
        currentPrice: { amountMinor: 20000, currency: "MXN" },
        includedFeatureKeys: [],
        durationDays: 180,
      },
    ];
    const plain = packageChoices(stored);
    const state = resolve({}, { packages: plain });

    assert.equal(state.package, plain[0]);
    assert.equal(state.planChosen, false);
  });

  it("reads an explicit plan from the query and marks it chosen", () => {
    const state = resolve({ [PACKAGE_PARAM]: PACKAGES[0]?.value ?? "" });

    assert.equal(state.package, PACKAGES[0]);
    assert.equal(state.planChosen, true);
  });

  it("treats an unknown plan id as the default plan", () => {
    const state = resolve({ [PACKAGE_PARAM]: "3f0b8a1e-6f3d-4c56-9a10-0000000000ff" });

    assert.equal(
      state.package,
      PACKAGES.find((card) => card.featured),
    );
    assert.equal(state.planChosen, false);
  });
});

describe("leaving the full view returns to the same place (R4; S3, S4)", () => {
  const version = themeVersion("birthday-map-01", "dinosaurs");
  const query: ChooserQuery = {
    [STEP_PARAM]: "3",
    [OCCASION_PARAM]: "birthday",
    [DESIGN_PARAM]: "birthday-map-01",
    [THEME_PARAM]: version,
    [PACKAGE_PARAM]: PACKAGES[1]?.value ?? "",
    error: "package-does-not-fit",
  };

  it("closes back to the chooser with exactly the same query and the step's fragment", () => {
    assert.equal(
      previewCloseHref(query),
      `/crear?paso=3&ocasion=birthday&diseno=birthday-map-01&tema=${version}&paquete=${PACKAGES[1]?.value}&error=package-does-not-fit#paso-tema`,
    );
    assert.equal(previewCloseHref({ ...query, [STEP_PARAM]: "4" }).endsWith("#paso-plan"), true);
    // No step in the query means no fragment; the old occasion alias still names the first step.
    assert.equal(previewCloseHref({ [OCCASION_PARAM]: "birthday" }), "/crear?ocasion=birthday");
    assert.equal(previewCloseHref({ ocasiones: "1" }), "/crear?ocasiones=1#paso-ocasion");
  });

  it("advances to the plan step, never back to choosing", () => {
    const shown = themeVersion("birthday-poster-01", "dinosaurs");
    const href = previewAdvanceHref({ ...query, [THEME_PARAM]: shown }, version);
    const next = resolve(queryOf(href));

    assert.equal(
      href,
      `/crear?paso=4&ocasion=birthday&diseno=birthday-map-01&tema=${version}&paquete=${PACKAGES[1]?.value}&error=package-does-not-fit#paso-plan`,
    );
    assert.equal(next.step, 4);
    assert.equal(next.design?.componentKey, "birthday-map-01");
    assert.equal(next.style?.versionId, version);
    assert.equal(next.package, PACKAGES[1]);
  });

  it("switches the plan without leaving the preview", () => {
    assert.equal(
      previewPlanHref(query, version, PACKAGES[0]?.value ?? ""),
      `/crear/vista/${version}?paso=3&ocasion=birthday&diseno=birthday-map-01&tema=${version}&paquete=${PACKAGES[0]?.value}&error=package-does-not-fit`,
    );
  });

  it("builds the preview of the whole choice from the chooser state", () => {
    const state = resolve({
      [STEP_PARAM]: "3",
      [THEME_PARAM]: version,
      [PACKAGE_PARAM]: PACKAGES[1]?.value ?? "",
    });

    assert.equal(
      previewPath(state, version),
      `/crear/vista/${version}?ocasion=birthday&diseno=birthday-map-01&tema=${version}&paquete=${PACKAGES[1]?.value}&paso=3`,
    );
  });
});

describe("the chooser copy (R1, R5; S7)", () => {
  it("names the new actions, the plan, and the plan-aware feature notes", () => {
    assert.equal(INVITATION_COPY.previewFull, "Ver invitación completa");
    assert.equal(INVITATION_COPY.change, "Cambiar");
    assert.equal(INVITATION_COPY.back, "Atrás");
    assert.equal(INVITATION_COPY.closeAndReturn, "Cerrar y volver");
    assert.equal(INVITATION_COPY.useTheme, "Usar este tema");
    assert.equal(INVITATION_COPY.useDesign, "Usar este diseño");
    assert.equal(INVITATION_COPY.comparePlans, "Comparar planes");
    assert.equal(INVITATION_COPY.mostChosen, "El más elegido");
    assert.equal(INVITATION_COPY.changePlanNote, "Puedes cambiar de plan antes de pagar");
    assert.equal(INVITATION_COPY.includedIn("Premium"), "Incluido en Premium");
    assert.equal(INVITATION_COPY.availableIn("Deluxe"), "Disponible en Deluxe");
    assert.equal(INVITATION_COPY.addFeature, "Agregar");
    assert.equal(INVITATION_COPY.yourInvitation, "Tu invitación");
    assert.equal(INVITATION_COPY.days(90), "90 días");
    assert.equal(INVITATION_COPY.days(1), "1 día");
    assert.equal(INVITATION_COPY.includesFeatures(8), "Incluye 8 funciones");
    assert.equal(INVITATION_COPY.includesFeatures(1), "Incluye 1 función");
  });

  it("reuses the existing price-missing wording instead of inventing one", () => {
    assert.equal(INVITATION_COPY.priceMissing, "sin precio");
    assert.equal(INVITATION_COPY.priceUndefined, "Precio por definir");
  });

  it("renames the package step to Plan in the chooser only", () => {
    assert.equal(INVITATION_COPY.stepPlanHeading, "Elige el plan");
    assert.equal(INVITATION_COPY.packageLabel, "Plan");
    assert.equal(SAVE_CHOICE_COPY.factLabels.plan, "Plan");
    assert.equal(Object.hasOwn(INVITATION_COPY, "stepPackage"), false);
  });
});
