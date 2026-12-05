import { INVITATION_COPY } from "./copy.ts";
import { type HostOnlyFeature, hostOnlyFeatures } from "./feature-plans.ts";
import { FEATURE_LABELS } from "../landing/pricing.ts";
import type { CreatorPackage } from "../server/invitations-api.ts";
import type { ChoiceCard } from "./invitations.ts";
import {
  type ChooserState,
  type ChooserStep,
  CHOOSER_STEPS,
  type DesignChoice,
  type StyleChoice,
  stepHref,
  stepSectionId,
} from "./template-steps.ts";

/**
 * What the desktop workspace and the phone walkthrough read from the chooser's state (S6, S7; T4), as data and pure
 * functions. The page builds both layouts from one markup, so the two share these answers instead of deciding twice:
 * the four sections of the accordion and their «Cambiar» addresses, the example invitation the center column shows,
 * the plan switcher, the plans × features table, and the host-only note beside the invitation.
 *
 * Nothing here reads a catalog name to decide what to show: a plan comes from its `ChoiceCard` (price, days, and the
 * Spanish labels of the features its package grants), a design from its `componentKey`, and a theme from its own
 * configuration. A price the administration has not set keeps the existing «sin precio» wording.
 */

/** The Spanish name of each step, as the stepper, the accordion, and «Atrás» write it. */
const STEP_NAMES: Readonly<Record<ChooserStep, string>> = {
  1: INVITATION_COPY.stepOccasion,
  2: INVITATION_COPY.stepDesign,
  3: INVITATION_COPY.stepTheme,
  4: INVITATION_COPY.stepPlan,
};

/**
 * The heading of one step (T6; M1): the words the phone shows as the page title on steps 2 to 4, where the full hero of
 * the first screen would push the one decision of the screen below the fold. It is the same sentence the step panel's
 * own copy already uses, so the two never disagree.
 */
export function stepHeading(step: ChooserStep): string {
  if (step === 1) {
    return INVITATION_COPY.stepOccasionHeading;
  }
  if (step === 2) {
    return INVITATION_COPY.stepDesignHeading;
  }
  if (step === 3) {
    return INVITATION_COPY.stepThemeHeading;
  }
  return INVITATION_COPY.stepPlanHeading;
}

/** One step of the chooser as the accordion and the phone's selection summary show it. */
export interface ChooserSectionView {
  readonly step: ChooserStep;
  /** The step's own name: «Ocasión» (S6, S7). */
  readonly name: string;
  /** The value already chosen for this step, or undefined while the step is still open ahead of the visitor. */
  readonly value?: string;
  /** The address that changes this choice: its own step with the whole selection kept (S1). */
  readonly href: string;
  /** Whether this is the step the flow is on; the accordion opens it and the phone shows only it (S6, S7). */
  readonly open: boolean;
  /** The id of the heading the step links land on (`stepSectionId`). */
  readonly sectionId: string;
}

/** The value one step states when it is closed, or undefined when the visitor has not chosen it yet. */
function chosenValue(state: ChooserState, step: ChooserStep): string | undefined {
  if (step === 1) {
    return state.occasion?.name;
  }
  if (step === 2) {
    return state.design?.title;
  }
  if (step === 3) {
    return state.style?.label;
  }
  // The plan is defaulted rather than chosen when the query names none, and the flow still creates with it, so the
  // step states it: never an empty line the visitor cannot explain.
  return state.package?.name;
}

/**
 * The four sections of the chooser, in the flow's order (S6, S7): the name of each step, the value already chosen, the
 * address that changes it, and which one is open. The desktop accordion renders all four and opens the current step;
 * the phone renders the same sections and shows only the open one.
 */
export function chooserSections(state: ChooserState): readonly ChooserSectionView[] {
  return CHOOSER_STEPS.map((step) => {
    const value = chosenValue(state, step);

    return {
      step,
      name: STEP_NAMES[step],
      ...(value === undefined ? {} : { value }),
      href: stepHref(state, step),
      open: step === state.step,
      sectionId: stepSectionId(step),
    };
  });
}

/** One design and one of its themes, as the center column renders them. */
export interface ChooserPreviewChoice {
  readonly design: DesignChoice;
  readonly style: StyleChoice;
}

/**
 * The example invitation the center column shows (S6): the chosen theme, or — before a theme is chosen — the first
 * theme of the chosen design, or the occasion's first design. Only a catalog with no occasion at all answers nothing,
 * so the column is never an empty frame. The occasion the sample belongs to is `state.occasion`.
 */
export function previewChoice(state: ChooserState): ChooserPreviewChoice | undefined {
  const design = state.design ?? state.occasion?.designs[0];
  const style = state.style ?? design?.styles[0];

  return design === undefined || style === undefined ? undefined : { design, style };
}

/** The name of the step the way back returns to, or undefined on the first step (S7). */
export function previousStepName(step: ChooserStep): string | undefined {
  return step === 1 ? undefined : STEP_NAMES[(step - 1) as ChooserStep];
}

/**
 * The choices made so far, in the flow's order, as the phone's summary line states them (T6; M2): the occasion, the
 * design, the theme from the theme step on, and the plan on the plan step. The step count is the top bar's own words, so
 * this line never repeats them, and a value the flow has not reached yet is left out instead of guessed.
 */
export function summaryValues(state: ChooserState): readonly string[] {
  const values = [
    state.occasion?.name,
    state.design?.title,
    state.step > 2 ? state.style?.label : undefined,
    state.step > 3 ? state.package?.name : undefined,
  ];

  return values.filter((value): value is string => value !== undefined && value.length > 0);
}

/**
 * The plan the page treats as current (S6): the one the query names, or the catalog's default — the featured plan, and
 * the cheapest one when the catalog features none. A value that names no package is a stale link, never a price.
 */
export function selectedPackage(
  packages: readonly ChoiceCard[],
  packageId: string | undefined,
): ChoiceCard | undefined {
  return (
    packages.find((card) => card.value === packageId) ??
    packages.find((card) => card.featured) ??
    packages[0]
  );
}

/** How long a plan stays published, in the copy's own words (S6, S7): «90 días». */
export function planDays(card: ChoiceCard): string {
  return INVITATION_COPY.days(card.durationDays);
}

/** How many features a plan includes, in the copy's own words (S6): «Incluye 8 funciones». */
export function planIncludes(card: ChoiceCard): string {
  return INVITATION_COPY.includesFeatures(card.features.length);
}

/** One plan of the plan switcher above the example invitation (S6). */
export interface PlanOptionView {
  readonly value: string;
  readonly name: string;
  /** The price in force, or the catalog's «sin precio» wording; never an invented amount. */
  readonly meta: string;
  readonly days: string;
  readonly includes: string;
  /** Whether this is the plan the catalog features: «El más elegido». */
  readonly featured: boolean;
  /** Whether this is the plan the flow holds, which the switcher marks `aria-current`. */
  readonly current: boolean;
  /** Where choosing this plan goes, built by the caller so each page stays where it is (S5, S6). */
  readonly href: string;
}

/**
 * The plan switcher (S6): one option per catalog package, in the order `packageChoices` already sorts them — the
 * price ladder, cheapest first. The caller decides the address, so the chooser switches the plan in place and the full
 * example switches it without leaving the preview.
 */
export function planOptions(
  packages: readonly ChoiceCard[],
  selected: ChoiceCard | undefined,
  href: (card: ChoiceCard) => string,
): readonly PlanOptionView[] {
  return packages.map((card) => ({
    value: card.value,
    name: card.name,
    meta: card.meta,
    days: planDays(card),
    includes: planIncludes(card),
    featured: card.featured,
    current: card.value === selected?.value,
    href: href(card),
  }));
}

/** One plan as the plans × features table heads it. */
export interface PlanComparisonColumn {
  readonly name: string;
  readonly meta: string;
  readonly days: string;
}

/** One feature of the plans × features table, with one cell per plan. */
export interface PlanComparisonRow {
  /** The feature's Spanish label, from the catalog, never a raw key. */
  readonly label: string;
  /** Whether each plan, in the table's column order, includes this feature. */
  readonly included: readonly boolean[];
}

/** The plans × features table «Comparar planes» opens (S6). */
export interface PlanComparison {
  readonly columns: readonly PlanComparisonColumn[];
  readonly rows: readonly PlanComparisonRow[];
}

/**
 * The features × plans table (S6): one row per feature label any plan grants, in the ladder's order, and one column
 * per plan, read from the catalog the page already fetched. A plan's own feature list decides every cell, so the table
 * follows the catalog and never a rule written here.
 */
export function planComparison(packages: readonly ChoiceCard[]): PlanComparison {
  const labels: string[] = [];

  for (const card of packages) {
    for (const label of card.features) {
      if (!labels.includes(label)) {
        labels.push(label);
      }
    }
  }

  return {
    columns: packages.map((card) => ({ name: card.name, meta: card.meta, days: planDays(card) })),
    rows: labels.map((label) => ({
      label,
      included: packages.map((card) => card.features.includes(label)),
    })),
  };
}

/**
 * The plan a host-only feature needs when the chosen plan does not include it (S6, S7): «Disponible en Premium». An
 * included feature and a feature no package grants answer nothing, so the summary never claims a plan for it.
 */
export function hostOnlyNote(feature: HostOnlyFeature): string | undefined {
  if (feature.included || feature.planName === null) {
    return undefined;
  }
  return INVITATION_COPY.availableIn(feature.planName);
}

/** One line of the «Qué incluye <Plan>» list of the full example page (T6; V1). */
export interface PlanFeatureLine {
  /** The catalog feature key, so two lines never speak about two features with one label. */
  readonly featureKey: string;
  /** The feature's Spanish label, from the catalog, never a raw key. */
  readonly label: string;
  /** Whether the chosen plan grants it: the ✓ of the list. */
  readonly included: boolean;
  /** The cheapest plan that grants it, or null when no package does: «Disponible en <Plan>». */
  readonly planName: string | null;
}

/**
 * «Qué incluye <Plan>» (T6; V1): every feature the chosen plan grants, in the catalog's own order, and then the features
 * that live beside the invitation and a more expensive plan grants. The sections inside the invitation already carry
 * their own plan mark, so this list states the plan's whole answer without repeating them. Every line is read from the
 * catalog: a key without a Spanish label is left out, and a feature no package grants names no plan.
 */
export function planFeatureLines(
  packages: readonly CreatorPackage[],
  selectedPackageId: string | undefined,
): readonly PlanFeatureLine[] {
  const selected =
    selectedPackageId === undefined
      ? undefined
      : packages.find((item) => item.id === selectedPackageId);

  if (selected === undefined) {
    return [];
  }

  const lines: PlanFeatureLine[] = [];
  const seen = new Set<string>();

  for (const featureKey of selected.includedFeatureKeys) {
    const label = FEATURE_LABELS[featureKey];

    if (label === undefined || seen.has(featureKey)) {
      continue;
    }
    seen.add(featureKey);
    lines.push({ featureKey, label, included: true, planName: null });
  }

  for (const feature of hostOnlyFeatures(packages, selectedPackageId)) {
    if (feature.included || seen.has(feature.featureKey)) {
      continue;
    }
    seen.add(feature.featureKey);
    lines.push({
      featureKey: feature.featureKey,
      label: feature.label,
      included: false,
      planName: feature.planName,
    });
  }

  return lines;
}
