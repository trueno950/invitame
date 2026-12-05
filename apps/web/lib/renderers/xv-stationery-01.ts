import { ELEGANT_THEMES, type ElegantThemeKey } from "./elegant-themes.ts";
import { parseThemedConfiguration } from "./theme-tokens.ts";
import { parseXVContent, type XVContent } from "./xv-content.ts";

/**
 * The `xv-stationery-01` layout — «Papelería en capas» for XV años (T2; S1, S3, S6), following
 * `design/elegant-premium/02-papeleria-en-capas.html`: the invitation as a suite of paper — a sealed
 * envelope, a main card with a double gold rule, engraved corners, a floral crown, a butterfly and the
 * celebrant's monogram, the photo as a framed print, a message slip, the family card with the honor sponsors
 * and the chambelanes, the mass and reception card, the dress code and gift registry inserts, the shared
 * features block, the reply line, and the closing seal.
 *
 * The sixteen fields and the eight elegant themes come from the XV años content contract
 * (`xv-content.ts`, S4), so the layout reads the same snapshot the earlier elegant layouts read: no content
 * migration, and this module only declares the allow-listed key and its configuration.
 */
export const XV_STATIONERY_COMPONENT_KEY = "xv-stationery-01";

export interface XVStationeryConfiguration {
  readonly componentKey: typeof XV_STATIONERY_COMPONENT_KEY;
  readonly theme: ElegantThemeKey;
}

/** The configuration of a stored version, or a `RendererPropsError` naming every defect. */
export function parseXVStationeryConfiguration(value: unknown): XVStationeryConfiguration {
  const { theme } = parseThemedConfiguration(XV_STATIONERY_COMPONENT_KEY, ELEGANT_THEMES, value);

  return { componentKey: XV_STATIONERY_COMPONENT_KEY, theme };
}

/** The typed content of a stored version, read by the shared XV años parser. */
export function parseXVStationeryContent(
  value: unknown,
  hiddenFields: readonly string[] = [],
): XVContent {
  return parseXVContent(value, XV_STATIONERY_COMPONENT_KEY, hiddenFields);
}
