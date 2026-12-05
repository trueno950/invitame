import { ELEGANT_THEMES, type ElegantThemeKey } from "./elegant-themes.ts";
import { parseThemedConfiguration } from "./theme-tokens.ts";
import { parseWeddingContent, type WeddingContent } from "./wedding-content.ts";

/**
 * The `wedding-stationery-01` layout — «Papelería en capas» for a wedding (T2; S1, S3, S6), following
 * `design/elegant-premium/02-papeleria-en-capas.html`: the invitation as a suite of paper — a sealed
 * envelope, a main card with a double gold rule and engraved corners, the photo as a framed print, a message
 * slip, the family card with the two families' crest, the ceremony and reception card, the dress code and gift
 * registry inserts, the shared features block, the reply line, and the closing seal.
 *
 * The eighteen fields and the eight elegant themes come from the wedding content contract
 * (`wedding-content.ts`, S4), so the layout reads the same snapshot the earlier elegant layouts read: no
 * content migration, and this module only declares the allow-listed key and its configuration.
 */
export const WEDDING_STATIONERY_COMPONENT_KEY = "wedding-stationery-01";

export interface WeddingStationeryConfiguration {
  readonly componentKey: typeof WEDDING_STATIONERY_COMPONENT_KEY;
  readonly theme: ElegantThemeKey;
}

/** The configuration of a stored version, or a `RendererPropsError` naming every defect. */
export function parseWeddingStationeryConfiguration(
  value: unknown,
): WeddingStationeryConfiguration {
  const { theme } = parseThemedConfiguration(
    WEDDING_STATIONERY_COMPONENT_KEY,
    ELEGANT_THEMES,
    value,
  );

  return { componentKey: WEDDING_STATIONERY_COMPONENT_KEY, theme };
}

/** The typed content of a stored version, read by the shared wedding parser. */
export function parseWeddingStationeryContent(
  value: unknown,
  hiddenFields: readonly string[] = [],
): WeddingContent {
  return parseWeddingContent(value, WEDDING_STATIONERY_COMPONENT_KEY, hiddenFields);
}
