import { ELEGANT_THEMES, type ElegantThemeKey } from "./elegant-themes.ts";
import { parseThemedConfiguration } from "./theme-tokens.ts";
import { parseWeddingContent, type WeddingContent } from "./wedding-content.ts";

/**
 * The `wedding-scenes-01` layout — «Escenas inmersivas» for a wedding (T2; S1, S3, S5), following
 * `design/elegant-premium/03-escenas-inmersivas.html`: the invitation read as a sequence of scenes about one
 * phone screen tall — the sealed envelope, the hero inside a three-line gold arch with the couple's rings and
 * an olive branch (or their own framed photograph), the message, the two families and the padrinos, the
 * celebration, the dress code, the gift registry, the shared features block, the reply line, and the closing
 * medallion — each with its own background from the theme and a monogram or gold thread on every boundary.
 *
 * The eighteen fields and the eight elegant themes come from the wedding content contract
 * (`wedding-content.ts`, S4), so the layout reads the same snapshot «Papelería en capas» and «Editorial de
 * lujo» read: no content migration, and this module only declares the allow-listed key and its configuration.
 */
export const WEDDING_SCENES_COMPONENT_KEY = "wedding-scenes-01";

export interface WeddingScenesConfiguration {
  readonly componentKey: typeof WEDDING_SCENES_COMPONENT_KEY;
  readonly theme: ElegantThemeKey;
}

/** The configuration of a stored version, or a `RendererPropsError` naming every defect. */
export function parseWeddingScenesConfiguration(value: unknown): WeddingScenesConfiguration {
  const { theme } = parseThemedConfiguration(WEDDING_SCENES_COMPONENT_KEY, ELEGANT_THEMES, value);

  return { componentKey: WEDDING_SCENES_COMPONENT_KEY, theme };
}

/** The typed content of a stored version, read by the shared wedding parser. */
export function parseWeddingScenesContent(
  value: unknown,
  hiddenFields: readonly string[] = [],
): WeddingContent {
  return parseWeddingContent(value, WEDDING_SCENES_COMPONENT_KEY, hiddenFields);
}
