import type { CSSProperties } from "react";

import { ELEGANT_TEXT_FONT } from "../../../../lib/renderers/elegant-themes.ts";

/*
 * The text face both elegant layouts share (S8): the theme's display face sets the names, the monogram, and the
 * signature, and this one sets everything a guest reads at length. Medium weight keeps Cormorant's thin strokes
 * legible on a phone.
 */

const TEXT_FAMILY = `var(${ELEGANT_TEXT_FONT.fontVariable}), ${ELEGANT_TEXT_FONT.fontFallback}`;

/** Upright text: a place, a list of names, a detail, a time. */
export const TEXT_STYLE: CSSProperties = {
  fontFamily: TEXT_FAMILY,
  fontWeight: 500,
  // Cormorant's default figures are old-style; a phone number, a code, or an hour reads better with lining ones.
  fontVariantNumeric: "lining-nums",
};

/** The place names of the day: the same face, one step heavier, so each place reads as a heading. */
export const TEXT_STRONG_STYLE: CSSProperties = { ...TEXT_STYLE, fontWeight: 600 };

/** Italic text: the date line, the message, and the «y» between two names. */
export const TEXT_ITALIC_STYLE: CSSProperties = { ...TEXT_STYLE, fontStyle: "italic" };
