import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { CreatorPackage } from "../server/invitations-api.ts";
import {
  chooserSections,
  hostOnlyNote,
  planComparison,
  planDays,
  planFeatureLines,
  planIncludes,
  planOptions,
  previewChoice,
  previousStepName,
  selectedPackage,
  stepHeading,
  summaryValues,
} from "./chooser-view.ts";
import { INVITATION_COPY } from "./copy.ts";
import type { HostOnlyFeature } from "./feature-plans.ts";
import {
  type ChoiceCard,
  DESIGN_PARAM,
  OCCASION_PARAM,
  packageChoices,
  PACKAGE_PARAM,
  STEP_PARAM,
  THEME_PARAM,
} from "./invitations.ts";
import {
  type ChooserState,
  type ChooserStep,
  type OccasionChoice,
  resolveChooserStep,
  stepHref,
  stepSectionId,
} from "./template-steps.ts";

// --- Fixtures: one occasion with two designs, and the three-plan ladder the chooser offers ---

const STORED_PACKAGES: CreatorPackage[] = [
  {
    id: "pkg-basic",
    key: "basic",
    name: "Basic",
    description: "Una selección inicial.",
    currentPrice: { amountMinor: 29900, currency: "MXN" },
    includedFeatureKeys: ["ITINERARY", "COUNTDOWN"],
    durationDays: 30,
  },
  {
    id: "pkg-premium",
    key: "premium",
    name: "Premium",
    description: "Más recursos.",
    currentPrice: { amountMinor: 59900, currency: "MXN" },
    includedFeatureKeys: ["ITINERARY", "COUNTDOWN", "MUSIC"],
    durationDays: 90,
  },
  {
    id: "pkg-deluxe",
    key: "deluxe",
    name: "Deluxe",
    description: "El catálogo más amplio.",
    currentPrice: null,
    includedFeatureKeys: ["ITINERARY", "MUSIC", "GALLERY"],
    durationDays: 180,
  },
];

const PACKAGES: ChoiceCard[] = packageChoices(STORED_PACKAGES);

function style(versionId: string, label: string, theme: string) {
  return { versionId, label, theme };
}

const OCCASIONS: OccasionChoice[] = [
  {
    key: "quinceanera",
    name: "XV años",
    designs: [
      {
        componentKey: "xv-arch-01",
        title: "Arco",
        description: null,
        styles: [
          style("xv-arch-rosa", "Rosa empolvado", "rosa"),
          style("xv-arch-marfil", "Marfil", "marfil"),
        ],
      },
      {
        componentKey: "xv-ornamental-01",
        title: "Ornamental",
        description: null,
        styles: [style("xv-ornamental-rosa", "Rosa empolvado", "rosa")],
      },
    ],
  },
];

function resolve(query: Record<string, string>): ChooserState {
  return resolveChooserStep(OCCASIONS, PACKAGES, query);
}

describe("the sections of the chooser (S6, S7)", () => {
  it("names the four steps in the flow's order and opens only the current one", () => {
    const state = resolve({
      [STEP_PARAM]: "3",
      [OCCASION_PARAM]: "quinceanera",
      [DESIGN_PARAM]: "xv-arch-01",
      [THEME_PARAM]: "xv-arch-marfil",
      [PACKAGE_PARAM]: "pkg-basic",
    });
    const sections = chooserSections(state);

    assert.deepEqual(
      sections.map((section) => section.name),
      ["Ocasión", "Diseño", "Tema", "Plan"],
    );
    assert.deepEqual(
      sections.map((section) => section.open),
      [false, false, true, false],
    );
    // A closed section states the value the visitor already chose…
    assert.deepEqual(
      sections.map((section) => section.value),
      ["XV años", "Arco", "Marfil", "Basic"],
    );
    // …and its «Cambiar» goes to that step with the whole selection kept.
    assert.deepEqual(
      sections.map((section) => section.href),
      [1, 2, 3, 4].map((step) => stepHref(state, step as 1 | 2 | 3 | 4)),
    );
    assert.deepEqual(
      sections.map((section) => section.sectionId),
      ["paso-ocasion", "paso-diseno", "paso-tema", "paso-plan"],
    );
  });

  it("leaves the value out of a step that is not chosen yet", () => {
    const sections = chooserSections(resolve({ [STEP_PARAM]: "1" }));

    assert.equal(sections[0]?.open, true);
    assert.equal(sections[1]?.value, undefined);
    assert.equal(sections[2]?.value, undefined);
    // The plan is defaulted, not chosen, so the plan step still names the plan the flow would create with.
    assert.equal(sections[3]?.value, PACKAGES.find((card) => card.featured)?.name);
  });
});

describe("the example the center column shows (S6)", () => {
  it("shows the chosen theme", () => {
    const state = resolve({
      [OCCASION_PARAM]: "quinceanera",
      [DESIGN_PARAM]: "xv-arch-01",
      [THEME_PARAM]: "xv-arch-marfil",
    });

    assert.equal(previewChoice(state)?.design.componentKey, "xv-arch-01");
    assert.equal(previewChoice(state)?.style.versionId, "xv-arch-marfil");
  });

  it("falls back to the first theme of the chosen design before a theme is chosen", () => {
    const state = resolve({ [OCCASION_PARAM]: "quinceanera", [DESIGN_PARAM]: "xv-ornamental-01" });

    assert.equal(previewChoice(state)?.design.componentKey, "xv-ornamental-01");
    assert.equal(previewChoice(state)?.style.versionId, "xv-ornamental-rosa");
  });

  it("falls back to the occasion's first design, so the example is never empty", () => {
    const state = resolve({ [OCCASION_PARAM]: "quinceanera" });

    assert.equal(previewChoice(state)?.design.componentKey, "xv-arch-01");
    assert.equal(previewChoice(state)?.style.versionId, "xv-arch-rosa");
  });

  it("answers nothing only when there is no occasion at all", () => {
    assert.equal(previewChoice(resolveChooserStep([], PACKAGES, {})), undefined);
  });
});

describe("the plan switcher (S6)", () => {
  it("names every catalog plan with its price, its days, its features, and its own link", () => {
    const state = resolve({ [PACKAGE_PARAM]: "pkg-basic" });
    const options = planOptions(PACKAGES, state.package, (card) => `/plan/${card.value}`);

    assert.deepEqual(
      options.map((option) => option.name),
      ["Basic", "Premium", "Deluxe"],
    );
    assert.deepEqual(
      options.map((option) => option.href),
      ["/plan/pkg-basic", "/plan/pkg-premium", "/plan/pkg-deluxe"],
    );
    assert.deepEqual(
      options.map((option) => option.current),
      [true, false, false],
    );
    assert.deepEqual(
      options.map((option) => option.featured),
      [false, true, false],
    );
    assert.equal(options[0]?.meta, "$299.00 MXN");
    assert.equal(options[0]?.days, "30 días");
    assert.equal(options[0]?.includes, "Incluye 2 funciones");
    // A package the administration has not priced keeps the existing wording, never an invented price.
    assert.equal(options[2]?.meta, INVITATION_COPY.priceMissing);
  });

  it("reads the plan the page defaults to when the query names none", () => {
    assert.equal(selectedPackage(PACKAGES, undefined)?.name, "Premium");
    assert.equal(selectedPackage(PACKAGES, "pkg-does-not-exist")?.name, "Premium");
    assert.equal(selectedPackage(PACKAGES, "pkg-deluxe")?.name, "Deluxe");
    assert.equal(selectedPackage([], undefined), undefined);
  });

  it("writes the days and the feature count of one plan", () => {
    assert.equal(planDays(PACKAGES[1] as ChoiceCard), "90 días");
    assert.equal(planIncludes(PACKAGES[1] as ChoiceCard), "Incluye 3 funciones");
  });
});

describe("the plans × features table (S6)", () => {
  it("lists one column per plan, with the duration in days", () => {
    const comparison = planComparison(PACKAGES);

    assert.deepEqual(
      comparison.columns.map((column) => column.name),
      ["Basic", "Premium", "Deluxe"],
    );
    assert.deepEqual(
      comparison.columns.map((column) => column.days),
      ["30 días", "90 días", "180 días"],
    );
  });

  it("marks each feature against the plans that include it", () => {
    const comparison = planComparison(PACKAGES);
    const row = (label: string) => comparison.rows.find((candidate) => candidate.label === label);

    assert.deepEqual(
      comparison.rows.map((candidate) => candidate.label),
      ["Itinerario", "Cuenta regresiva", "Música", "Galería de fotos"],
    );
    assert.deepEqual(row("Itinerario")?.included, [true, true, true]);
    assert.deepEqual(row("Cuenta regresiva")?.included, [true, true, false]);
    assert.deepEqual(row("Música")?.included, [false, true, true]);
    assert.deepEqual(row("Galería de fotos")?.included, [false, false, true]);
  });
});

describe("the host-only features beside the invitation (S6, S7)", () => {
  const feature = (overrides: Partial<HostOnlyFeature>): HostOnlyFeature => ({
    featureKey: "CO_HOSTS",
    label: "Coanfitriones",
    planName: "Premium",
    included: false,
    ...overrides,
  });

  it("states the plan that grants a feature the chosen plan does not include", () => {
    assert.equal(hostOnlyNote(feature({})), "Disponible en Premium");
    assert.equal(hostOnlyNote(feature({ planName: null })), undefined);
  });

  it("claims nothing when the chosen plan already includes it", () => {
    assert.equal(hostOnlyNote(feature({ included: true })), undefined);
  });
});

describe("the phone flow's steps (S7)", () => {
  it("names the previous step in «Atrás»", () => {
    assert.equal(previousStepName(1), undefined);
    assert.equal(previousStepName(2), INVITATION_COPY.stepOccasion);
    assert.equal(previousStepName(3), INVITATION_COPY.stepDesign);
    assert.equal(previousStepName(4), INVITATION_COPY.stepTheme);
    assert.equal(
      INVITATION_COPY.backToStep(String(INVITATION_COPY.stepOccasion)),
      "Atrás: Ocasión",
    );
  });

  it("addresses the four section headings the step links land on", () => {
    assert.deepEqual(
      [1, 2, 3, 4].map((step) => stepSectionId(step as 1 | 2 | 3 | 4)),
      ["paso-ocasion", "paso-diseno", "paso-tema", "paso-plan"],
    );
  });
});

describe("the chooser's own words (S6, S7)", () => {
  it("names the workspace, the phone summary, and the full view", () => {
    assert.equal(INVITATION_COPY.summaryTitle, "Tu resumen");
    assert.equal(INVITATION_COPY.selectionTitle, "Tu elección");
    assert.equal(INVITATION_COPY.fullViewAction, "Abrir a pantalla completa");
    assert.equal(INVITATION_COPY.livePreview, "Vista previa en vivo");
    assert.equal(INVITATION_COPY.durationLabel, "Duración");
    assert.equal(INVITATION_COPY.featureColumn, "Función");
    assert.equal(INVITATION_COPY.includedCell, "Incluido");
    assert.equal(INVITATION_COPY.notIncludedCell, "No incluido");
    assert.equal(INVITATION_COPY.compareIntro, "Cada función viene incluida desde un plan.");
  });

  it("prompts for an occasion instead of showing an empty example", () => {
    assert.equal(
      INVITATION_COPY.chooseOccasionHint,
      "Elige una ocasión para ver un ejemplo de la invitación.",
    );
  });
});

// --- T6: the layout refinement after the owner's review (L8) ---

describe("the phone's compact heading (M1)", () => {
  it("names each step with its own heading", () => {
    assert.deepEqual(
      [1, 2, 3, 4].map((step) => stepHeading(step as ChooserStep)),
      ["Elige la ocasión", "Elige el diseño", "Elige el tema", "Elige el plan"],
    );
  });
});

describe("the choices the phone summary states (M2)", () => {
  const quinceanera = (step: string, extra: Record<string, string> = {}) =>
    resolve({
      [STEP_PARAM]: step,
      [OCCASION_PARAM]: "quinceanera",
      [DESIGN_PARAM]: "xv-arch-01",
      [THEME_PARAM]: "xv-arch-marfil",
      ...extra,
    });

  it("states the chosen values in the flow's order instead of the step count", () => {
    assert.deepEqual(summaryValues(quinceanera("3")), ["XV años", "Arco", "Marfil"]);
  });

  it("leaves out what is not chosen yet", () => {
    // The catalog's first occasion is the flow's default, so step 1 states it; a design is a choice, so until one is
    // made the line stops at the occasion.
    assert.deepEqual(summaryValues(resolve({ [STEP_PARAM]: "1" })), ["XV años"]);
    assert.deepEqual(summaryValues(quinceanera("2")), ["XV años", "Arco"]);
    // A catalog with no occasion at all states nothing.
    assert.deepEqual(summaryValues(resolveChooserStep([], PACKAGES, {})), []);
  });

  it("states the plan once the flow is on it", () => {
    assert.deepEqual(summaryValues(quinceanera("4", { [PACKAGE_PARAM]: "pkg-basic" })), [
      "XV años",
      "Arco",
      "Marfil",
      "Basic",
    ]);
  });
});

describe("the features of the chosen plan (V1)", () => {
  const HOST_PACKAGES: CreatorPackage[] = [
    {
      id: "pkg-basic",
      key: "basic",
      name: "Basic",
      description: "Una selección inicial.",
      currentPrice: { amountMinor: 29900, currency: "MXN" },
      includedFeatureKeys: ["ITINERARY"],
      durationDays: 30,
    },
    {
      id: "pkg-premium",
      key: "premium",
      name: "Premium",
      description: "Más recursos.",
      currentPrice: { amountMinor: 59900, currency: "MXN" },
      includedFeatureKeys: ["ITINERARY", "CO_HOSTS"],
      durationDays: 90,
    },
  ];

  it("marks what the plan includes and names the plan of what it lacks", () => {
    const lines = planFeatureLines(HOST_PACKAGES, "pkg-basic");

    assert.deepEqual(
      lines.map((line) => line.label),
      [
        "Itinerario",
        "Coanfitriones",
        "Lista de invitados",
        "Invitación con contraseña",
        "Invitación en inglés",
        "Animación de apertura",
      ],
    );
    assert.deepEqual(
      lines.map((line) => line.included),
      [true, false, false, false, false, false],
    );
    // The one feature another plan grants names that plan; a feature no package grants names none.
    assert.equal(lines[1]?.planName, "Premium");
    assert.equal(lines[2]?.planName, null);
  });

  it("marks every feature the chosen plan grants, and nothing when no plan is chosen", () => {
    const premium = planFeatureLines(HOST_PACKAGES, "pkg-premium");

    assert.deepEqual(
      premium.filter((line) => line.included).map((line) => line.label),
      ["Itinerario", "Coanfitriones"],
    );
    // A host-only feature the plan grants is not listed twice.
    assert.equal(premium.filter((line) => line.label === "Coanfitriones").length, 1);
    assert.deepEqual(planFeatureLines(HOST_PACKAGES, undefined), []);
  });
});
