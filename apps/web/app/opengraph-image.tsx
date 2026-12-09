import { ImageResponse } from "next/og";

import { LANDING_COPY } from "../lib/landing/copy.ts";
import { SHARE_IMAGE_ALT, SHARE_IMAGE_HEADING, SITE_NAME } from "../lib/seo/site.ts";

/**
 * The share image of the landing (odd/tasks/launch-readiness.md; S4): 1200×630, the size every social network and every
 * messaging client previews, drawn from the brand tokens of `app/globals.css` — the page background
 * `--color-background` #fff7f5, the wordmark and the closing line `--color-primary` #8c1c3a, the hairline
 * `--color-gold` #c29a54, and the heading `--color-ink` #3b1424. The words are `LANDING_COPY`'s (read only), so the
 * card says what the page says and the two cannot drift.
 *
 * `ImageResponse` draws with the font set it bundles, so the image makes no network request when it is built or
 * rendered; the repository's own woff2 faces belong to `next/font/local` and the page, not to the image.
 */
export const alt = SHARE_IMAGE_ALT;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const COLORS = {
  background: "#fff7f5",
  wine: "#8c1c3a",
  gold: "#c29a54",
  ink: "#3b1424",
} as const;

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "76px 88px",
        backgroundColor: COLORS.background,
        color: COLORS.ink,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 62, color: COLORS.wine }}>{SITE_NAME}</div>
        <div
          style={{
            display: "flex",
            width: 132,
            height: 6,
            marginTop: 28,
            backgroundColor: COLORS.gold,
          }}
        />
      </div>
      <div style={{ display: "flex", maxWidth: 960, fontSize: 78, lineHeight: 1.12 }}>
        {SHARE_IMAGE_HEADING}
      </div>
      <div style={{ display: "flex", fontSize: 26, color: COLORS.wine }}>
        {LANDING_COPY.hero.eyebrow}
      </div>
    </div>,
    { ...size },
  );
}
