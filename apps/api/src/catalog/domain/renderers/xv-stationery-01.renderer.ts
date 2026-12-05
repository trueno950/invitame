import { ELEGANT_THEMES } from "./elegant-themes";
import type { RendererContract } from "./renderer-contract";
import { validateRendererSchema, validateThemedConfiguration } from "./renderer-contract";
import { XV_ARCH_CONTENT_FIELDS } from "./xv-arch-01.renderer";

export const XV_STATIONERY_COMPONENT_KEY = "xv-stationery-01";

/**
 * The `xv-stationery-01` layout (T2; S1): «Papelería en capas» for XV años, the suite of paper that follows the
 * sealed envelope with a main card, the floral crown and the butterfly, the framed print, the message slip, the
 * family card, the mass and reception card, the dress code and gift registry inserts, and the closing seal. It
 * is a new visual layout, not a new content contract: the content fields are imported from `xv-arch-01`, so
 * every elegant layout of the occasion reads the same invitation data and no published template migrates. It
 * applies the shared elegant theme allow-list and takes exactly `{ componentKey, theme }` as configuration.
 */
export const xvStationeryRenderer: RendererContract = {
  componentKey: XV_STATIONERY_COMPONENT_KEY,
  // A themed layout uses no catalog feature: every ACTIVE package fits it.
  requiredFeatureKeys: [],
  validateSchema: (schema) => validateRendererSchema(schema, XV_ARCH_CONTENT_FIELDS),
  validateConfiguration: (configuration, componentKey) =>
    validateThemedConfiguration(configuration, componentKey, ELEGANT_THEMES),
};
