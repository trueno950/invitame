import type { SampleInvitation } from "../renderers/samples.ts";
import { INVITATION_COPY, SAVE_CHOICE_COPY } from "./copy.ts";
import {
  type ChoiceCard,
  INVITATION_PATHS,
  DESIGN_PARAM,
  OCCASION_PARAM,
  PACKAGE_PARAM,
  STEP_PARAM,
  THEME_PARAM,
} from "./invitations.ts";
import type { TemplateCardView } from "./template-preview.ts";
import { PREVIEW_PATHS } from "./template-preview.ts";

/**
 * The «Paso a paso» template chooser (T10b; S9, S10; T3; S1, S3, S4), following `design/chooser-flow/`. The
 * chooser is four steps, each one a server URL with no client script:
 *
 * 1. the occasion: a catalog category that publishes templates;
 * 2. the occasion's designs, grouped by the version's `componentKey`;
 * 3. the chosen design rendered in each of its themes as comparable miniatures beside the large sample of
 *    the chosen theme;
 * 4. the plans, and the create form that posts the published version id.
 *
 * The occasion, the design, the theme, and the plan travel in the query. Every value is validated against the
 * creator catalog, and an unknown or stale one never renders an error page: it falls back to the nearest step
 * that still holds. A change of an earlier choice keeps the later ones that are still valid (S1): the plan is
 * always kept, the design when the occasion offers it, and the theme when the design offers it. Nothing here
 * reads a catalog name to decide what to show — a design comes from its `componentKey`, a theme from its
 * configuration's theme key, and an occasion from its category. The parameter names live with the create page's
 * paths (`lib/customer/invitations.ts`), because a refused create rebuilds this query to come back to the plan
 * step with the selection (S12).
 */

// Re-exported so a page and a test can name the parameters from the module that owns the chooser.
export { DESIGN_PARAM, OCCASION_PARAM, PACKAGE_PARAM, STEP_PARAM, THEME_PARAM };

/** How many steps the chooser shows, and what the summary counts («Paso 2 de 4»). */
export const CHOOSER_STEP_COUNT = 4;

/** The steps of the chooser, in order: occasion, design, theme, plan (S1). */
export const CHOOSER_STEPS = [1, 2, 3, 4] as const;

export type ChooserStep = (typeof CHOOSER_STEPS)[number];

/** The old «Cambiar ocasión» flag, still accepted as the alias of the occasion step (S1, S8). */
const OCCASION_FLAG_PARAM = "ocasiones";

/** One style of one design: a published version, its own label, and the sample it renders. */
export interface StyleChoice {
  /** The value the create form posts: the published version id (S8). */
  readonly versionId: string;
  /** The theme's neutral Spanish display name, or the single style's label. */
  readonly label: string;
  /** The theme key inside the version's own configuration; absent for a design with a single style. */
  readonly theme?: string;
  /** The props of the fixed sample, or undefined when a renderer refuses it: no miniature. */
  readonly sample?: SampleInvitation;
}

/** One design of an occasion: a themed layout with its themes, or a template with one style. */
export interface DesignChoice {
  /** The allow-listed renderer identity every style of this design shares. */
  readonly componentKey: string;
  readonly title: string;
  readonly description: string | null;
  readonly styles: readonly StyleChoice[];
}

/** One occasion of the chooser: a catalog category that has published templates. */
export interface OccasionChoice {
  readonly key: string;
  readonly name: string;
  readonly designs: readonly DesignChoice[];
}

/** A page's search parameters, as Next.js answers them. */
export interface ChooserQuery {
  readonly [parameter: string]: string | string[] | undefined;
}

/** What the chooser holds after reading its query: every selection a later step may keep. */
export interface ChooserSelection {
  readonly occasion?: OccasionChoice | undefined;
  readonly design?: DesignChoice | undefined;
  readonly style?: StyleChoice | undefined;
  readonly package?: ChoiceCard | undefined;
}

/** The selection and the step it resolves to. */
export interface ChooserState extends ChooserSelection {
  readonly step: ChooserStep;
  /**
   * Whether the plan came from the query, or is the chooser's default (S1; T3): the featured plan, or the
   * cheapest one when the catalog features none. A defaulted plan is never presented as a choice.
   */
  readonly planChosen: boolean;
}

/** The first value of one query parameter, or nothing; a repeated parameter names no choice. */
function firstValue(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/** One design, from a card of the catalog grouping (`lib/customer/template-preview.ts`). */
function designOf(card: TemplateCardView): DesignChoice {
  return card.kind === "layout"
    ? {
        componentKey: card.componentKey,
        title: card.title,
        description: card.description,
        styles: card.options.map((option) => ({
          versionId: option.versionId,
          label: option.label,
          theme: option.theme,
          sample: option.sample,
        })),
      }
    : {
        componentKey: card.componentKey,
        title: card.title,
        description: card.description,
        styles: [
          {
            versionId: card.versionId,
            label: INVITATION_COPY.singleStyle,
            ...(card.sample === undefined ? {} : { sample: card.sample }),
          },
        ],
      };
}

/**
 * The occasions the chooser offers, from the catalog data: one per category that publishes at least one
 * template, in the order the creator catalog answers them, with each category's designs. A category no
 * template uses is never offered, and no name is written here.
 */
export function chooserOccasions(cards: readonly TemplateCardView[]): OccasionChoice[] {
  const occasions: OccasionChoice[] = [];
  const designs = new Map<string, DesignChoice[]>();

  for (const card of cards) {
    const category = card.category;
    let designsOfOccasion = designs.get(category.key);

    if (designsOfOccasion === undefined) {
      designsOfOccasion = [];
      designs.set(category.key, designsOfOccasion);
      occasions.push({ key: category.key, name: category.name, designs: designsOfOccasion });
    }
    designsOfOccasion.push(designOf(card));
  }

  return occasions;
}

/** One row of a design index entry: the style and the design it belongs to, inside its occasion. */
interface StyleEntry {
  occasion: OccasionChoice;
  design: DesignChoice;
  style: StyleChoice;
}

/** The style a published version id names, with its design and occasion, or nothing. */
function styleEntry(
  occasions: readonly OccasionChoice[],
  versionId: string | undefined,
): StyleEntry | undefined {
  if (versionId === undefined) {
    return undefined;
  }

  for (const occasion of occasions) {
    for (const design of occasion.designs) {
      const style = design.styles.find((candidate) => candidate.versionId === versionId);

      if (style !== undefined) {
        return { occasion, design, style };
      }
    }
  }
  return undefined;
}

/** A step number the query names, or nothing for a value that is not one of the four steps. */
function requestedStep(value: string | undefined): ChooserStep | undefined {
  return CHOOSER_STEPS.find((step) => String(step) === value);
}

/** The step a query names, with the old `ocasiones=1` flag still accepted as the occasion step (S1, S8). */
function askedStep(query: ChooserQuery): ChooserStep | undefined {
  return (
    requestedStep(firstValue(query[STEP_PARAM])) ??
    (firstValue(query[OCCASION_FLAG_PARAM]) === "1" ? 1 : undefined)
  );
}

/**
 * The plan the chooser selects when the query names none (S1; T3): the package the catalog features, and the
 * cheapest one when it features none. The cards come from `packageChoices`, which orders them by price with
 * the cheapest first, so the fallback reads the same ladder the pricing table shows.
 */
function defaultPackage(packages: readonly ChoiceCard[]): ChoiceCard | undefined {
  return packages.find((candidate) => candidate.featured) ?? packages[0];
}

/**
 * Where the query lands. The published version in the query wins over the design it belongs to, and the
 * design wins over the occasion, so a finer selection always decides the coarser ones; a value that
 * contradicts the finer one is dropped instead of the finer one. The step is the one the query names,
 * clamped to what the current selection allows: the design step needs an occasion, the theme step a design,
 * and the plan step a chosen theme, so a step past the selection falls back to the step that is still missing.
 */
export function resolveChooserStep(
  occasions: readonly OccasionChoice[],
  packages: readonly ChoiceCard[],
  query: ChooserQuery,
): ChooserState {
  const themed = styleEntry(occasions, firstValue(query[THEME_PARAM]));
  const party = firstValue(query[OCCASION_PARAM]);
  const namedOccasion = occasions.find((occasion) => occasion.key === party);
  const namedDesign = firstValue(query[DESIGN_PARAM]);

  const occasion =
    themed !== undefined && (namedOccasion === undefined || namedOccasion === themed.occasion)
      ? themed.occasion
      : (namedOccasion ?? occasions[0]);
  // The query's own design wins over the one its version belongs to, so a hand-edited or stale pair keeps
  // the design it names and only loses the version: a finer value never overrides the one already chosen.
  const design =
    (occasion === undefined
      ? undefined
      : occasion.designs.find((candidate) => candidate.componentKey === namedDesign)) ??
    (themed !== undefined && occasion === themed.occasion ? themed.design : undefined);
  const style =
    design === undefined ? undefined : design === themed?.design ? themed.style : design.styles[0];
  const requestedPackage = firstValue(query[PACKAGE_PARAM]);
  const namedPackage = packages.find((candidate) => candidate.value === requestedPackage);
  const chosenPackage = namedPackage ?? defaultPackage(packages);

  // A step is only reachable when the choice it needs is made: the occasion may still be the catalog's first
  // one, which is not a choice yet, and a theme picked by default from a design is not a chosen theme either.
  const occasionChosen = namedOccasion !== undefined || themed !== undefined;
  const themeChosen = themed !== undefined && design !== undefined && themed.design === design;
  const highest: ChooserStep = themeChosen ? 4 : design !== undefined ? 3 : occasionChosen ? 2 : 1;
  const fallback: ChooserStep = design !== undefined ? 3 : occasionChosen ? 2 : 1;
  const asked = askedStep(query);
  const step = asked === undefined ? fallback : (Math.min(asked, highest) as ChooserStep);

  return {
    step,
    planChosen: namedPackage !== undefined,
    ...(occasion === undefined ? {} : { occasion }),
    ...(design === undefined ? {} : { design }),
    ...(style === undefined ? {} : { style }),
    ...(chosenPackage === undefined ? {} : { package: chosenPackage }),
  };
}

/** The page section id each step's heading carries; the step URL's hash lands the browser there. */
const STEP_SECTIONS: Readonly<Record<ChooserStep, string>> = {
  1: "paso-ocasion",
  2: "paso-diseno",
  3: "paso-tema",
  4: "paso-plan",
};

/**
 * The id of one step's heading (S1, S6, S7): the step links end in `#paso-…`, and the accordion of the desktop
 * workspace and the single screen of the phone flow are the same four sections, so both name them from here.
 */
export function stepSectionId(step: ChooserStep): string {
  return STEP_SECTIONS[step];
}

/**
 * One step's URL with the whole selection kept, so going back never loses what was already chosen. The
 * parameters are written in a fixed order and the values are the ones the catalog published: a
 * `componentKey`, a version id, a category key, and a package id. The fragment scrolls to the target step's
 * heading, so a server navigation never lands back at the top of the page.
 */
export function stepHref(selection: ChooserSelection, step: ChooserStep): string {
  const parameters = new URLSearchParams();

  parameters.set(STEP_PARAM, String(step));
  if (selection.occasion !== undefined) {
    parameters.set(OCCASION_PARAM, selection.occasion.key);
  }
  if (selection.design !== undefined) {
    parameters.set(DESIGN_PARAM, selection.design.componentKey);
  }
  if (selection.style !== undefined) {
    parameters.set(THEME_PARAM, selection.style.versionId);
  }
  if (selection.package !== undefined) {
    parameters.set(PACKAGE_PARAM, selection.package.value);
  }
  return `${INVITATION_PATHS.create}?${parameters.toString()}#${STEP_SECTIONS[step]}`;
}

/** The highest step a selection can still reach: a theme, then a design, then an occasion, then nothing. */
function highestStepOf(selection: ChooserSelection): ChooserStep {
  if (selection.style !== undefined) {
    return 4;
  }
  if (selection.design !== undefined) {
    return 3;
  }
  return selection.occasion === undefined ? 1 : 2;
}

/**
 * The address of one occasion choice (S1): the plan is always kept, and the design and the theme only when
 * the new occasion offers the same design (`componentKey`) and the same theme (its configuration key).
 * Choosing on the occasion step advances to the design step; changing the occasion from a later step keeps
 * that step while its later choices survive, and falls back only when they are dropped.
 */
export function occasionHref(state: ChooserState, occasion: OccasionChoice): string {
  const design =
    state.design === undefined
      ? undefined
      : occasion.designs.find((candidate) => candidate.componentKey === state.design?.componentKey);
  const style =
    design === undefined || state.style === undefined
      ? undefined
      : design.styles.find((candidate) => candidate.theme === state.style?.theme);
  const selection: ChooserSelection = {
    occasion,
    ...(design === undefined ? {} : { design }),
    ...(style === undefined ? {} : { style }),
    ...(state.package === undefined ? {} : { package: state.package }),
  };
  const highest = highestStepOf(selection);
  const step = Math.max(2, Math.min(state.step, highest)) as ChooserStep;

  return stepHref(selection, step);
}

/**
 * The address of one design choice (S1): the plan is always kept, and the theme when the design offers the
 * same theme key. Choosing on the design step advances to the theme step; a change from a later step keeps
 * that step while the theme survives.
 */
export function designHref(state: ChooserState, design: DesignChoice): string {
  const style =
    state.style === undefined
      ? undefined
      : design.styles.find((candidate) => candidate.theme === state.style?.theme);
  const selection: ChooserSelection = {
    ...(state.occasion === undefined ? {} : { occasion: state.occasion }),
    design,
    ...(style === undefined ? {} : { style }),
    ...(state.package === undefined ? {} : { package: state.package }),
  };
  const highest = highestStepOf(selection);
  const step = Math.max(3, Math.min(state.step, highest)) as ChooserStep;

  return stepHref(selection, step);
}

/** The address of one theme choice (S1): the plan is kept and the visitor stays on the step they were on. */
export function themeHref(state: ChooserState, style: StyleChoice): string {
  const selection: ChooserSelection = {
    ...(state.occasion === undefined ? {} : { occasion: state.occasion }),
    ...(state.design === undefined ? {} : { design: state.design }),
    style,
    ...(state.package === undefined ? {} : { package: state.package }),
  };

  return stepHref(selection, Math.min(state.step, highestStepOf(selection)) as ChooserStep);
}

/** The address of one plan choice (S1): every earlier choice is kept, and so is the current step. */
export function planHref(state: ChooserState, choice: ChoiceCard): string {
  const selection: ChooserSelection = {
    ...(state.occasion === undefined ? {} : { occasion: state.occasion }),
    ...(state.design === undefined ? {} : { design: state.design }),
    ...(state.style === undefined ? {} : { style: state.style }),
    package: choice,
  };

  return stepHref(selection, Math.min(state.step, highestStepOf(selection)) as ChooserStep);
}

/** The theme step of one published version, which is the way back from the full sample preview (S9). */
export function themeStepPath(versionId: string): string {
  const parameters = new URLSearchParams([
    [STEP_PARAM, "3"],
    [THEME_PARAM, versionId],
  ]);

  return `${INVITATION_PATHS.create}?${parameters.toString()}#${STEP_SECTIONS[3]}`;
}

/**
 * One query, copied as it arrived, in its own order: a repeated parameter stays repeated and a parameter with no
 * value is left out. It is the query half of the old address's redirect, which keeps the whole query (S2).
 */
function queryString(query: ChooserQuery): string {
  const parameters = new URLSearchParams();

  for (const [name, value] of Object.entries(query)) {
    for (const single of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
      parameters.append(name, single);
    }
  }

  const search = parameters.toString();
  return search === "" ? "" : `?${search}`;
}

/** The query parameters of the choice, in the order every address of this module writes them. */
const CHOICE_PARAMETERS = [
  STEP_PARAM,
  OCCASION_PARAM,
  DESIGN_PARAM,
  THEME_PARAM,
  PACKAGE_PARAM,
] as const;

/** The values one query parameter carries, in its own order. */
function parameterValues(query: ChooserQuery, name: string): string[] {
  const value = query[name];

  return Array.isArray(value) ? value : value === undefined ? [] : [value];
}

/**
 * The query of a link that changes one or two values of another address: the choice parameters first, in the
 * same order this module writes them, then any other parameter the address carried, so a notice or an error
 * survives the change. An overridden parameter is written once with its new value, never twice.
 */
function rebuiltQuery(query: ChooserQuery, overrides: Readonly<Record<string, string>>): string {
  const parameters = new URLSearchParams();
  const written = new Set<string>();
  const write = (name: string) => {
    if (written.has(name)) {
      return;
    }
    written.add(name);
    if (Object.hasOwn(overrides, name)) {
      parameters.append(name, overrides[name] as string);
      return;
    }
    for (const single of parameterValues(query, name)) {
      parameters.append(name, single);
    }
  };

  for (const name of CHOICE_PARAMETERS) {
    write(name);
  }
  for (const name of Object.keys(query)) {
    write(name);
  }
  return parameters.toString();
}

/**
 * The public chooser address of one query, for the redirect of the old account address (odd/tasks/start-without-
 * account.md; S2). Every parameter is kept, so an old link, a bookmark, or a create the API refused still lands on
 * the step it named; the fragment of an address is never sent to the server, so a redirect cannot keep it.
 */
export function chooserAddress(query: ChooserQuery): string {
  return `${INVITATION_PATHS.create}${queryString(query)}`;
}

/** The public full sample of one version, keeping the query, for the redirect of the old preview address (S2). */
export function previewAddress(versionId: string, query: ChooserQuery): string {
  return `${PREVIEW_PATHS.preview(versionId)}${queryString(query)}`;
}

/**
 * Closing the full sample returns to the chooser with exactly the same query and the fragment of the step the
 * visitor came from (S3): the same address for a signed-in and a signed-out visitor. A query with no step keeps
 * no fragment, and the old `ocasiones=1` still names the occasion step.
 */
export function previewCloseHref(query: ChooserQuery): string {
  const step = askedStep(query);

  return `${INVITATION_PATHS.create}${queryString(query)}${step === undefined ? "" : `#${STEP_SECTIONS[step]}`}`;
}

/**
 * The main action of the full sample (S4): it keeps the design and the theme it shows, advances to the plan
 * step, and never sends the visitor back to choosing a design or a theme.
 */
export function previewAdvanceHref(query: ChooserQuery, versionId: string): string {
  const search = rebuiltQuery(query, { [STEP_PARAM]: "4", [THEME_PARAM]: versionId });

  return `${INVITATION_PATHS.create}?${search}#${STEP_SECTIONS[4]}`;
}

/** Switching the plan from the full sample stays in the sample, with the whole choice kept (S5, S6). */
export function previewPlanHref(query: ChooserQuery, versionId: string, packageId: string): string {
  const search = rebuiltQuery(query, {
    [THEME_PARAM]: versionId,
    [PACKAGE_PARAM]: packageId,
  });

  return `${PREVIEW_PATHS.preview(versionId)}?${search}`;
}

/**
 * Where the step's primary action goes, with one choice made if the query still names none: each step is a
 * server URL, so the first design and its first style are what «Continuar» on the design step opens. The plan
 * step is the create form's own submit, so it has no link.
 */
export function continueHref(state: ChooserState): string | undefined {
  if (state.step === 4) {
    return undefined;
  }
  if (state.step === 3) {
    return stepHref(state, 4);
  }
  if (state.step === 2) {
    const design = state.design ?? state.occasion?.designs[0];

    if (design === undefined) {
      return undefined;
    }
    return stepHref({ ...state, design, style: state.style ?? design.styles[0] }, 3);
  }

  // The occasion step opens the design step; which design to take is the design step's own decision.
  return state.occasion === undefined ? undefined : stepHref(state, 2);
}

/** The previous step with the whole selection kept; the occasion step has no earlier step to go back to. */
export function backHref(state: ChooserState): string | undefined {
  if (state.step === 1) {
    return undefined;
  }
  return stepHref(state, (state.step - 1) as ChooserStep);
}

/** The two values the create form posts: the published version id, and the chosen package (S8). */
export interface DraftChoice {
  readonly templateVersionId: string;
  readonly packageId: string;
}

/** What the create form submits, or nothing while the selection is still missing a style or a package. */
export function draftChoice(state: ChooserState): DraftChoice | undefined {
  if (state.style === undefined || state.package === undefined) {
    return undefined;
  }
  return { templateVersionId: state.style.versionId, packageId: state.package.value };
}

/** One line of the save dialog's choice: what it is and what was chosen (odd/tasks/start-without-account.md; S4). */
export interface ChosenFact {
  readonly label: string;
  readonly value: string;
}

/**
 * The choice the save dialog repeats beside its sample, as label and value so it never relies on color: the occasion,
 * the design, the theme from the theme step, and the plan from the plan step. What is not chosen yet is left out.
 */
export function chosenFacts(state: ChooserState): readonly ChosenFact[] {
  const labels = SAVE_CHOICE_COPY.factLabels;
  const facts: (ChosenFact | undefined)[] = [
    state.occasion === undefined
      ? undefined
      : { label: labels.occasion, value: state.occasion.name },
    state.design === undefined ? undefined : { label: labels.design, value: state.design.title },
    state.step >= 3 && state.style !== undefined
      ? { label: labels.palette, value: state.style.label }
      : undefined,
    state.step === 4 && state.package !== undefined
      ? { label: labels.plan, value: state.package.name }
      : undefined,
  ];

  return facts.filter((fact): fact is ChosenFact => fact !== undefined && fact.value.length > 0);
}

/** The short summary of the current selection, as the artboard's footer bar writes it (S10). */
export function selectionSummary(state: ChooserState): string | undefined {
  const parts = [
    state.design?.title,
    state.step > 2 ? state.style?.label : undefined,
    state.step === 4 ? state.package?.name : undefined,
  ].filter((part): part is string => part !== undefined && part.length > 0);

  return parts.length === 0 ? undefined : parts.join(" · ");
}
