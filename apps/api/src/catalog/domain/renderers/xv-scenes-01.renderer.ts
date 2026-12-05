import { ELEGANT_THEMES } from "./elegant-themes";
import type { RendererContract } from "./renderer-contract";
import { validateRendererSchema, validateThemedConfiguration } from "./renderer-contract";
import { XV_CONTENT_FIELDS } from "./xv-content";

export const XV_SCENES_COMPONENT_KEY = "xv-scenes-01";

/**
 * The `xv-scenes-01` layout (T2; S1): «Escenas inmersivas» for XV años, the invitation read as a sequence of
 * scenes about one phone screen tall — the sealed envelope, the hero inside a three-line gold arch with a tiara
 * and rose petals (or the celebrant's own framed photograph), her name very large in the display face with the
 * date and the day's places, the message, her parents with the honor sponsors and the chambelanes, the mass and
 * the reception, the dress code, the gift registry, the shared features block, the reply line, and the closing
 * medallion. It is a visual layout, not a new content contract: the content fields are the XV años line's own
 * (`xv-content.ts`), so the version schema the seed publishes is the one «Papelería en capas» and «Editorial de
 * lujo» publish and no template migrates. It applies the shared elegant theme allow-list and takes exactly
 * `{ componentKey, theme }` as configuration.
 */
export const xvScenesRenderer: RendererContract = {
  componentKey: XV_SCENES_COMPONENT_KEY,
  // A themed layout uses no catalog feature: every ACTIVE package fits it.
  requiredFeatureKeys: [],
  validateSchema: (schema) => validateRendererSchema(schema, XV_CONTENT_FIELDS),
  validateConfiguration: (configuration, componentKey) =>
    validateThemedConfiguration(configuration, componentKey, ELEGANT_THEMES),
};
