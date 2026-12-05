import { ELEGANT_THEMES, type ElegantThemeKey } from "./elegant-themes.ts";
import { parseThemedConfiguration } from "./theme-tokens.ts";
import { parseXVContent, type XVContent } from "./xv-content.ts";

/**
 * The `xv-editorial-01` layout — «Editorial de lujo» for XV años (T2; S1, S3, S5), following
 * `design/elegant-premium/01-editorial-de-lujo.html`: the invitation as a bridal-magazine spread — a full-bleed
 * cover print (a tiara over roses when the invitation has no photograph) with the celebrant's name very large
 * in the display face and a thin date line, numbered chapters with hairline rules, the message as a pull-quote,
 * the parents, the honor sponsors and the chambelanes as an aligned two-column list, the mass and the
 * reception, the dress code, the gift registry, the shared features block, the reply line, and a closing with
 * the monogram and the thanks.
 *
 * The sixteen fields and the eight elegant themes come from the XV años content contract (`xv-content.ts`, S4),
 * so the layout reads the same snapshot «Papelería en capas» reads: no content migration, and this module only
 * declares the allow-listed key and its configuration.
 */
export const XV_EDITORIAL_COMPONENT_KEY = "xv-editorial-01";

export interface XVEditorialConfiguration {
  readonly componentKey: typeof XV_EDITORIAL_COMPONENT_KEY;
  readonly theme: ElegantThemeKey;
}

/** The configuration of a stored version, or a `RendererPropsError` naming every defect. */
export function parseXVEditorialConfiguration(value: unknown): XVEditorialConfiguration {
  const { theme } = parseThemedConfiguration(XV_EDITORIAL_COMPONENT_KEY, ELEGANT_THEMES, value);

  return { componentKey: XV_EDITORIAL_COMPONENT_KEY, theme };
}

/** The typed content of a stored version, read by the shared XV años parser. */
export function parseXVEditorialContent(
  value: unknown,
  hiddenFields: readonly string[] = [],
): XVContent {
  return parseXVContent(value, XV_EDITORIAL_COMPONENT_KEY, hiddenFields);
}
