import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { LANDING_COPY } from "../lib/landing/copy.ts";
import { SHARE_IMAGE_ALT, SITE_NAME } from "../lib/seo/site.ts";

/**
 * The share image of the landing (odd/tasks/launch-readiness.md; S4): 1200×630, the size every social network and every
 * messaging client previews, drawn from the brand tokens of `app/globals.css` — the page background
 * `--color-background` #fff7f5, the wordmark, the accent and the closing line `--color-primary` #8c1c3a, the hairlines
 * `--color-gold` #c29a54, and the heading `--color-ink` #3b1424 — in the brand's own faces: Cormorant Garamond for the
 * wordmark and the heading, Great Vibes for the sample name, Jost for the small print. The words are `LANDING_COPY`'s
 * (read only), so the card says what the page says and the two cannot drift.
 *
 * `ImageResponse` cannot read woff2, so `lib/seo/fonts/` holds TTF conversions of the same OFL faces the page loads
 * (variable faces pinned at weight 500), each with its license. They are read from disk: the image makes no network
 * request when it is built or rendered.
 */
export const alt = SHARE_IMAGE_ALT;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const COLORS = {
  background: "#fff7f5",
  wine: "#8c1c3a",
  gold: "#c29a54",
  ink: "#3b1424",
  rose: "#f8d7e0",
  paper: "#ffffff",
  muted: "#6b3a4c",
} as const;

const FONT_DIRECTORY = join(process.cwd(), "lib", "seo", "fonts");

function font(file: string): Promise<Buffer> {
  return readFile(join(FONT_DIRECTORY, file));
}

/**
 * The heading as single words, because each child of the image's flex row wraps as a whole: one span per word lets the
 * line break anywhere, and the accent's words keep the wine color.
 */
function headingWords(before: string, accent: string, after: string) {
  const words = (text: string, part: string, isAccent: boolean) =>
    text
      .split(" ")
      .filter((word) => word.length > 0)
      .map((word, position) => ({ id: `${part}-${position}`, text: word, accent: isAccent }));
  return [
    ...words(before, "before", false),
    ...words(accent, "accent", true),
    ...words(after, "after", false),
  ];
}

export default async function OpenGraphImage() {
  const [display, script, sans] = await Promise.all([
    font("cormorant-garamond-500.ttf"),
    font("great-vibes-400.ttf"),
    font("jost-500.ttf"),
  ]);
  const { heading, eyebrow } = LANDING_COPY.hero;

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        padding: 28,
        backgroundColor: COLORS.background,
        backgroundImage: `radial-gradient(circle at 82% 40%, ${COLORS.rose}, ${COLORS.background} 58%)`,
      }}
    >
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          padding: "52px 64px",
          border: `2px solid ${COLORS.gold}`,
          borderRadius: 28,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 690,
            color: COLORS.ink,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{ display: "flex", fontFamily: "Cormorant", fontSize: 64, color: COLORS.wine }}
            >
              {SITE_NAME}
            </div>
            <div
              style={{
                display: "flex",
                width: 120,
                height: 3,
                marginTop: 14,
                backgroundColor: COLORS.gold,
              }}
            />
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontFamily: "Cormorant",
              fontSize: 70,
              lineHeight: 1.06,
            }}
          >
            {headingWords(heading.before, heading.accent, heading.after ?? "").map((word) => (
              <span
                key={word.id}
                style={{ marginRight: 16, color: word.accent ? COLORS.wine : COLORS.ink }}
              >
                {word.text}
              </span>
            ))}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Jost",
              fontSize: 24,
              color: COLORS.wine,
              letterSpacing: 1,
            }}
          >
            {eyebrow}
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: 270,
              height: 380,
              padding: 18,
              backgroundColor: COLORS.paper,
              borderRadius: 14,
              transform: "rotate(4deg)",
              boxShadow: "0 30px 60px -20px rgba(110, 21, 48, 0.45)",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                width: "100%",
                height: "100%",
                border: `1.5px solid ${COLORS.gold}`,
                borderRadius: 8,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontFamily: "Jost",
                  fontSize: 15,
                  letterSpacing: 4,
                  color: COLORS.muted,
                }}
              >
                {LANDING_COPY.hero.xv.kicker?.toUpperCase()}
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: "Great Vibes",
                  fontSize: 68,
                  color: COLORS.wine,
                  marginTop: 6,
                }}
              >
                {LANDING_COPY.hero.xv.name}
              </div>
              <div
                style={{
                  display: "flex",
                  width: 70,
                  height: 2,
                  margin: "10px 0 14px",
                  backgroundColor: COLORS.gold,
                }}
              />
              <div
                style={{
                  display: "flex",
                  fontFamily: "Cormorant",
                  fontSize: 22,
                  color: COLORS.ink,
                }}
              >
                {LANDING_COPY.hero.xv.date.split(" · ")[0]}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Cormorant", data: display, weight: 500, style: "normal" },
        { name: "Great Vibes", data: script, weight: 400, style: "normal" },
        { name: "Jost", data: sans, weight: 500, style: "normal" },
      ],
    },
  );
}
