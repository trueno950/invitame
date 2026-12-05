import { RendererPropsError } from "../renderers/renderer-props-error.ts";
import { type SampleInvitation, sampleInvitation } from "../renderers/samples.ts";
import { parseThemedConfiguration } from "../renderers/theme-tokens.ts";
import {
  type ThemedLayoutDefinition,
  themedLayoutFor,
  themedLayoutTheme,
} from "../renderers/themed-layouts.ts";
import type { CreatorTemplate } from "../server/invitations-api.ts";
import {
  DESIGN_PARAM,
  OCCASION_PARAM,
  PACKAGE_PARAM,
  STEP_PARAM,
  THEME_PARAM,
} from "./invitations.ts";

/**
 * The cards the «Paso a paso» chooser is built from (T9; S9, S10, T7c; S13). A themed layout is one design
 * that groups every published version of its `componentKey`, with one style per version; every other
 * template — a key without themes, or the templates of other categories — keeps a design of its own with a
 * single style. Nothing here reads a catalog name to decide what to show: the design comes from the
 * version's `componentKey`, the theme from its `configuration.theme`, the occasion from the category, and
 * the label from the theme's own Spanish display name. The themed layouts and their themes come from
 * `lib/renderers/themed-layouts.ts`, so a new occasion seeded into the catalog needs no code here.
 *
 * What the create form submits is unchanged: the field `templateVersionId` with the published version id the
 * draft is pinned to.
 */

/** The form field every card fills; the draft is still created from the published version id (S8). */
export const TEMPLATE_FIELD_NAME = "templateVersionId";

/** Where the full sample preview of one version lives (odd/tasks/start-without-account.md; S2): a public page. */
export const PREVIEW_PATHS = {
  preview: (versionId: string) => `/crear/vista/${encodeURIComponent(versionId)}`,
} as const;

/**
 * What the full preview keeps of the chooser's choice (T3; S3, S4): the occasion, the design, the plan, and the
 * step the visitor came from, plus the version on screen as `tema`. It is a structural type, so the chooser's
 * own selection satisfies it without this module importing the state helpers.
 */
export interface PreviewSelection {
  readonly occasion?: { readonly key: string } | undefined;
  readonly design?: { readonly componentKey: string } | undefined;
  readonly package?: { readonly value: string } | undefined;
  readonly step?: number | undefined;
}

/**
 * The full sample preview of a version, with the whole choice in its query, so closing it returns to the same
 * place and its main action can advance to the plan (T3; S3, S4). The same address serves a signed-in customer
 * and a visitor without a session: the preview page only changes its header, never its links.
 */
export function previewPath(selection: PreviewSelection, versionId: string): string {
  const parameters = new URLSearchParams();

  if (selection.occasion !== undefined) {
    parameters.set(OCCASION_PARAM, selection.occasion.key);
  }
  if (selection.design !== undefined) {
    parameters.set(DESIGN_PARAM, selection.design.componentKey);
  }
  // The version on screen is the theme, whether the visitor arrived from the theme step or from a plan switch.
  parameters.set(THEME_PARAM, versionId);
  if (selection.package !== undefined) {
    parameters.set(PACKAGE_PARAM, selection.package.value);
  }
  if (selection.step !== undefined) {
    parameters.set(STEP_PARAM, String(selection.step));
  }
  return `${PREVIEW_PATHS.preview(versionId)}?${parameters.toString()}`;
}

/** One theme of a themed design, and the published version it selects. */
export interface ThemeOptionView {
  /** The value the form submits: the published version id of that theme. */
  versionId: string;
  /** The theme's neutral Spanish display name, read from the version's own configuration. */
  label: string;
  /**
   * The theme key inside the version's own configuration, so a change of design or occasion can keep the same
   * theme when the next option offers it (T3; S1).
   */
  theme: string;
  /** The renderer props of the fixed sample, so the switch can change the miniature. */
  sample: SampleInvitation;
}

/** The catalog category of a design: the occasion the chooser groups it under. */
export interface DesignCategory {
  readonly key: string;
  readonly name: string;
}

/** One design of the chooser: a themed layout with its themes, or a single template. */
export interface LayoutCardView {
  kind: "layout";
  /** A CSS-safe token that names this design, unique on the page. */
  groupId: string;
  componentKey: string;
  title: string;
  /** The category of its templates, which is the occasion the chooser offers. */
  category: DesignCategory;
  description: string;
  options: readonly ThemeOptionView[];
}

export interface SingleTemplateCardView {
  kind: "template";
  /** The renderer identity, so the design can draw its own miniature. */
  componentKey: string;
  /** The value the form submits: the published version id. */
  versionId: string;
  title: string;
  category: DesignCategory;
  description: string | null;
  /** The renderer props of the fixed sample, or undefined when the renderer refuses it: no miniature. */
  sample?: SampleInvitation;
}

export type TemplateCardView = LayoutCardView | SingleTemplateCardView;

/**
 * The theme a stored configuration selects, or undefined when it is not the exact `{componentKey, theme}`
 * shape the renderer accepts. A drifted snapshot is not a reason to drop the template: it falls back to a
 * card of its own without a miniature, and the API still owns whether the version may be pinned.
 */
function configuredTheme(
  layout: ThemedLayoutDefinition,
  configuration: unknown,
): string | undefined {
  try {
    return parseThemedConfiguration(layout.componentKey, layout.themes, configuration).theme;
  } catch (error) {
    if (error instanceof RendererPropsError) {
      return undefined;
    }
    throw error;
  }
}

/** The owner's theme order, so the switches of a card read like the theme board. */
function themeRank(layout: ThemedLayoutDefinition, theme: string): number {
  const index = layout.themes.indexOf(theme);

  return index === -1 ? layout.themes.length : index;
}

/** One themed layout being collected, with the versions that belong to it. */
interface LayoutEntry {
  kind: "layout";
  layout: ThemedLayoutDefinition;
  category: DesignCategory;
  members: Array<{ template: CreatorTemplate; theme: string; sample: SampleInvitation }>;
}

interface SingleEntry {
  kind: "template";
  template: CreatorTemplate;
  sample?: SampleInvitation;
}

/**
 * Every card the chooser shows, in the order the creator catalog answers its templates: the first version of
 * a layout opens its card, and the templates without themes keep a card each. A template whose configuration
 * or sample its renderer refuses keeps a card without a miniature, so a drifted catalog never breaks the page.
 */
export function templateChoiceCards(
  templates: readonly CreatorTemplate[],
  origin: string,
): TemplateCardView[] {
  const entries: Array<LayoutEntry | SingleEntry> = [];
  const groups = new Map<string, LayoutEntry>();

  for (const template of templates) {
    const version = template.publishedVersion;
    const sample = sampleInvitation(
      version.componentKey,
      version.configuration,
      template.category.key,
      origin,
    );
    const layout = themedLayoutFor(version.componentKey);
    const theme = layout === undefined ? undefined : configuredTheme(layout, version.configuration);

    if (layout !== undefined && theme !== undefined && sample !== undefined) {
      let group = groups.get(layout.componentKey);

      if (group === undefined) {
        group = {
          kind: "layout",
          layout,
          category: { key: template.category.key, name: template.category.name },
          members: [],
        };
        groups.set(layout.componentKey, group);
        entries.push(group);
      }
      group.members.push({ template, theme, sample });
      continue;
    }

    entries.push({
      kind: "template",
      template,
      ...(sample === undefined ? {} : { sample }),
    });
  }

  return entries.map((entry, index) =>
    entry.kind === "template"
      ? {
          kind: "template",
          componentKey: entry.template.publishedVersion.componentKey,
          versionId: entry.template.publishedVersion.id,
          title: entry.template.name,
          category: {
            key: entry.template.category.key,
            name: entry.template.category.name,
          },
          description: entry.template.description,
          ...(entry.sample === undefined ? {} : { sample: entry.sample }),
        }
      : {
          kind: "layout",
          // Unique on the page, CSS-safe, and never derived from a name or a version id.
          groupId: `tema-${index}`,
          componentKey: entry.layout.componentKey,
          title: entry.layout.title,
          description: entry.layout.description,
          category: entry.category,
          options: [...entry.members]
            .sort(
              (left, right) =>
                themeRank(entry.layout, left.theme) - themeRank(entry.layout, right.theme),
            )
            .map((member) => ({
              versionId: member.template.publishedVersion.id,
              label: themedLayoutTheme(entry.layout, member.theme)?.displayName ?? member.theme,
              theme: member.theme,
              sample: member.sample,
            })),
        },
  );
}

/** The template and the sample of one preview link, when the creator catalog still publishes that version. */
export interface PreviewTarget {
  template: CreatorTemplate;
  sample: SampleInvitation;
}

/**
 * The full preview of one published version, or undefined for an id the creator catalog does not publish, an
 * id that names a template rather than a version, and a snapshot the renderer refuses — all of which the
 * preview page answers with its own friendly notice instead of a renderer that throws.
 */
export function findPreviewTarget(
  templates: readonly CreatorTemplate[],
  versionId: string,
  origin: string,
): PreviewTarget | undefined {
  const template = templates.find((stored) => stored.publishedVersion.id === versionId);

  if (template === undefined) {
    return undefined;
  }

  const sample = sampleInvitation(
    template.publishedVersion.componentKey,
    template.publishedVersion.configuration,
    template.category.key,
    origin,
  );

  return sample === undefined ? undefined : { template, sample };
}
