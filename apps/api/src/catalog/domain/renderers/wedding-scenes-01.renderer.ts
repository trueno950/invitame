import { ELEGANT_THEMES } from "./elegant-themes";
import type { RendererContract } from "./renderer-contract";
import { validateRendererSchema, validateThemedConfiguration } from "./renderer-contract";
import { WEDDING_CONTENT_FIELDS } from "./wedding-content";

export const WEDDING_SCENES_COMPONENT_KEY = "wedding-scenes-01";

/**
 * The `wedding-scenes-01` layout (T2; S1): «Escenas inmersivas» for a wedding, the invitation read as a
 * sequence of scenes about one phone screen tall — the sealed envelope, the hero inside a three-line gold arch
 * with the couple's rings and an olive branch (or their own framed photograph), the names very large in the
 * display face with the date and the day's places, the message, the two families and the padrinos, the
 * celebration, the dress code, the gift registry, the shared features block, the reply line, and the closing
 * medallion. It is a visual layout, not a new content contract: the content fields are the wedding line's own
 * (`wedding-content.ts`), so the version schema the seed publishes is the one «Papelería en capas» and
 * «Editorial de lujo» publish and no template migrates. It applies the shared elegant theme allow-list and
 * takes exactly `{ componentKey, theme }` as configuration.
 */
export const weddingScenesRenderer: RendererContract = {
  componentKey: WEDDING_SCENES_COMPONENT_KEY,
  // A themed layout uses no catalog feature: every ACTIVE package fits it.
  requiredFeatureKeys: [],
  validateSchema: (schema) => validateRendererSchema(schema, WEDDING_CONTENT_FIELDS),
  validateConfiguration: (configuration, componentKey) =>
    validateThemedConfiguration(configuration, componentKey, ELEGANT_THEMES),
};
