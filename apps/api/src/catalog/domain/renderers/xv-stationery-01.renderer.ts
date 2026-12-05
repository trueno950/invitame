import { ELEGANT_THEMES } from "./elegant-themes";
import type { RendererContract } from "./renderer-contract";
import { validateRendererSchema, validateThemedConfiguration } from "./renderer-contract";
import { XV_CONTENT_FIELDS } from "./xv-content";

export const XV_STATIONERY_COMPONENT_KEY = "xv-stationery-01";

/**
 * The `xv-stationery-01` layout (T2; S1): «Papelería en capas» for XV años, the suite of paper that follows the
 * sealed envelope with a main card, the floral crown and the butterfly, the framed print, the message slip, the
 * family card, the mass and reception card, the dress code and gift registry inserts, and the closing seal. It
 * is a new visual layout, not a new content contract: the content fields are the XV años line's own
 * (`xv-content.ts`), so the version schema the seed publishes is the one the removed «Arco y foto» and
 * «Ornamental» XV años layouts used and no template migrates (T3; S4). It
 * applies the shared elegant theme allow-list and takes exactly `{ componentKey, theme }` as configuration.
 */
export const xvStationeryRenderer: RendererContract = {
  componentKey: XV_STATIONERY_COMPONENT_KEY,
  // A themed layout uses no catalog feature: every ACTIVE package fits it.
  requiredFeatureKeys: [],
  validateSchema: (schema) => validateRendererSchema(schema, XV_CONTENT_FIELDS),
  validateConfiguration: (configuration, componentKey) =>
    validateThemedConfiguration(configuration, componentKey, ELEGANT_THEMES),
};
