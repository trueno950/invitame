import { ELEGANT_THEMES } from "./elegant-themes";
import type { RendererContract } from "./renderer-contract";
import { validateRendererSchema, validateThemedConfiguration } from "./renderer-contract";
import { XV_CONTENT_FIELDS } from "./xv-content";

export const XV_EDITORIAL_COMPONENT_KEY = "xv-editorial-01";

/**
 * The `xv-editorial-01` layout (T2; S1): «Editorial de lujo» for XV años, the invitation read as a
 * bridal-magazine spread — a full-bleed cover print of a tiara over roses, the celebrant's name very large in
 * the display face, a thin date line, numbered chapters with hairline rules, her story as a pull-quote, the
 * family with the honor sponsors, the celebration, the dress code, the gift registry, and the closing. It is a
 * visual layout, not a new content contract: the content fields are the XV años line's own (`xv-content.ts`),
 * so the version schema the seed publishes is the one «Papelería en capas» publishes and no template migrates.
 * It applies the shared elegant theme allow-list and takes exactly `{ componentKey, theme }` as configuration.
 */
export const xvEditorialRenderer: RendererContract = {
  componentKey: XV_EDITORIAL_COMPONENT_KEY,
  // A themed layout uses no catalog feature: every ACTIVE package fits it.
  requiredFeatureKeys: [],
  validateSchema: (schema) => validateRendererSchema(schema, XV_CONTENT_FIELDS),
  validateConfiguration: (configuration, componentKey) =>
    validateThemedConfiguration(configuration, componentKey, ELEGANT_THEMES),
};
