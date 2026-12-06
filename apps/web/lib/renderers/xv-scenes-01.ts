import { ELEGANT_THEMES, type ElegantThemeKey } from "./elegant-themes.ts";
import { parseThemedConfiguration } from "./theme-tokens.ts";
import { parseXVContent, type XVContent } from "./xv-content.ts";

/**
 * The `xv-scenes-01` layout — «Escenas inmersivas» for XV años (T2; S1, S3, S5), following
 * `design/elegant-premium/03-escenas-inmersivas.html`: the invitation read as a sequence of scenes about one
 * phone screen tall — the sealed envelope, the hero inside a three-line gold arch with a tiara and rose petals
 * (or the celebrant's own framed photograph), the message, her parents with the honor sponsors and the
 * chambelanes, the mass and the reception, the dress code, the gift registry, the shared features block, the
 * reply line, and the closing medallion — each with its own background from the theme and a monogram or gold
 * thread on every boundary.
 *
 * The sixteen fields and the eight elegant themes come from the XV años content contract (`xv-content.ts`,
 * S4), so the layout reads the same snapshot «Papelería en capas» and «Editorial de lujo» read: no content
 * migration, and this module only declares the allow-listed key and its configuration.
 */
export const XV_SCENES_COMPONENT_KEY = "xv-scenes-01";

export interface XVScenesConfiguration {
  readonly componentKey: typeof XV_SCENES_COMPONENT_KEY;
  readonly theme: ElegantThemeKey;
}

/** The configuration of a stored version, or a `RendererPropsError` naming every defect. */
export function parseXVScenesConfiguration(value: unknown): XVScenesConfiguration {
  const { theme } = parseThemedConfiguration(XV_SCENES_COMPONENT_KEY, ELEGANT_THEMES, value);

  return { componentKey: XV_SCENES_COMPONENT_KEY, theme };
}

/** The typed content of a stored version, read by the shared XV años parser. */
export function parseXVScenesContent(
  value: unknown,
  hiddenFields: readonly string[] = [],
): XVContent {
  return parseXVContent(value, XV_SCENES_COMPONENT_KEY, hiddenFields);
}
