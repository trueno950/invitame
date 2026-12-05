import { ELEGANT_THEMES } from "./elegant-themes";
import type { RendererContract } from "./renderer-contract";
import { validateRendererSchema, validateThemedConfiguration } from "./renderer-contract";
import { WEDDING_ARCH_CONTENT_FIELDS } from "./wedding-arch-01.renderer";

export const WEDDING_STATIONERY_COMPONENT_KEY = "wedding-stationery-01";

/**
 * The `wedding-stationery-01` layout (T2; S1): «Papelería en capas» for a wedding, the suite of paper that
 * follows the sealed envelope with a main card, a framed print, a message slip, the family crest, the ceremony
 * and reception card, the dress code and gift registry inserts, and the closing seal. It is a new visual
 * layout, not a new content contract: the content fields are imported from `wedding-arch-01`, so every elegant
 * layout of the occasion reads the same invitation data and no published template migrates. It applies the
 * shared elegant theme allow-list and takes exactly `{ componentKey, theme }` as configuration.
 */
export const weddingStationeryRenderer: RendererContract = {
  componentKey: WEDDING_STATIONERY_COMPONENT_KEY,
  // A themed layout uses no catalog feature: every ACTIVE package fits it.
  requiredFeatureKeys: [],
  validateSchema: (schema) => validateRendererSchema(schema, WEDDING_ARCH_CONTENT_FIELDS),
  validateConfiguration: (configuration, componentKey) =>
    validateThemedConfiguration(configuration, componentKey, ELEGANT_THEMES),
};
