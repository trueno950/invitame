import { ELEGANT_THEMES, type ElegantThemeKey } from "./elegant-themes.ts";
import { parseThemedConfiguration } from "./theme-tokens.ts";
import { parseWeddingContent, type WeddingContent } from "./wedding-content.ts";

/**
 * The `wedding-editorial-01` layout — «Editorial de lujo» for a wedding (T2; S1, S3, S5), following
 * `design/elegant-premium/01-editorial-de-lujo.html`: the invitation as a bridal-magazine spread — a full-bleed
 * cover print with the names very large in the display face and a thin date line, numbered chapters with
 * hairline rules, the message as a pull-quote, the family and the padrinos as an aligned two-column list, the
 * ceremony and the reception, the dress code, the gift registry, the shared features block, the reply line, and
 * a closing with the monogram and the thanks.
 *
 * The eighteen fields and the eight elegant themes come from the wedding content contract
 * (`wedding-content.ts`, S4), so the layout reads the same snapshot «Papelería en capas» reads: no content
 * migration, and this module only declares the allow-listed key and its configuration.
 */
export const WEDDING_EDITORIAL_COMPONENT_KEY = "wedding-editorial-01";

export interface WeddingEditorialConfiguration {
  readonly componentKey: typeof WEDDING_EDITORIAL_COMPONENT_KEY;
  readonly theme: ElegantThemeKey;
}

/** The configuration of a stored version, or a `RendererPropsError` naming every defect. */
export function parseWeddingEditorialConfiguration(value: unknown): WeddingEditorialConfiguration {
  const { theme } = parseThemedConfiguration(
    WEDDING_EDITORIAL_COMPONENT_KEY,
    ELEGANT_THEMES,
    value,
  );

  return { componentKey: WEDDING_EDITORIAL_COMPONENT_KEY, theme };
}

/** The typed content of a stored version, read by the shared wedding parser. */
export function parseWeddingEditorialContent(
  value: unknown,
  hiddenFields: readonly string[] = [],
): WeddingContent {
  return parseWeddingContent(value, WEDDING_EDITORIAL_COMPONENT_KEY, hiddenFields);
}
