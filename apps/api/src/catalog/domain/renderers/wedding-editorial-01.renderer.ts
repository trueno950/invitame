import { ELEGANT_THEMES } from "./elegant-themes";
import type { RendererContract } from "./renderer-contract";
import { validateRendererSchema, validateThemedConfiguration } from "./renderer-contract";
import { WEDDING_CONTENT_FIELDS } from "./wedding-content";

export const WEDDING_EDITORIAL_COMPONENT_KEY = "wedding-editorial-01";

/**
 * The `wedding-editorial-01` layout (T2; S1): «Editorial de lujo» for a wedding, the invitation read as a
 * bridal-magazine spread — a full-bleed cover print, the names very large in the display face, a thin date
 * line, numbered chapters with hairline rules, the message as a pull-quote, the family and padrinos as an
 * aligned list, the celebration, the dress code, the gift registry, and the closing. It is a visual layout, not
 * a new content contract: the content fields are the wedding line's own (`wedding-content.ts`), so the version
 * schema the seed publishes is the one «Papelería en capas» publishes and no template migrates. It applies the
 * shared elegant theme allow-list and takes exactly `{ componentKey, theme }` as configuration.
 */
export const weddingEditorialRenderer: RendererContract = {
  componentKey: WEDDING_EDITORIAL_COMPONENT_KEY,
  // A themed layout uses no catalog feature: every ACTIVE package fits it.
  requiredFeatureKeys: [],
  validateSchema: (schema) => validateRendererSchema(schema, WEDDING_CONTENT_FIELDS),
  validateConfiguration: (configuration, componentKey) =>
    validateThemedConfiguration(configuration, componentKey, ELEGANT_THEMES),
};
