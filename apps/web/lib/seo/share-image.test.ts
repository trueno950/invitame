import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { describe, it } from "node:test";

import { LANDING_COPY } from "../landing/copy.ts";
import { SHARE_IMAGE_ALT, SHARE_IMAGE_HEADING, SITE_NAME } from "./site.ts";

// The share image of the landing (odd/tasks/launch-readiness.md; S4): a 1200×630 card generated with `ImageResponse`.
// The route draws JSX, so `node --test` cannot render it; the file is checked where it declares its shape and the words
// it draws, and those words are proved by `site.test.ts`. This is the structural half of that proof, added with the
// route itself.

const SOURCE = readFileSync(new URL("../../app/opengraph-image.tsx", import.meta.url), "utf8");

describe("the landing share image", () => {
  it("is a 1200×630 PNG with alternative text", () => {
    assert.match(SOURCE, /export const size = \{ width: 1200, height: 630 \};/u);
    assert.match(SOURCE, /export const contentType = "image\/png";/u);
    assert.match(SOURCE, /export const alt = SHARE_IMAGE_ALT;/u);
    assert.ok(SHARE_IMAGE_ALT.includes(SITE_NAME));
    assert.ok(SHARE_IMAGE_ALT.includes(SHARE_IMAGE_HEADING));
  });

  it("is generated with ImageResponse in the brand fonts, read from the repository and never over the network", () => {
    assert.match(SOURCE, /import \{ ImageResponse \} from "next\/og";/u);
    assert.match(SOURCE, /return new ImageResponse\(/u);
    assert.doesNotMatch(SOURCE, /\bfetch\(|https?:\/\//u);
    for (const file of ["cormorant-garamond-500.ttf", "great-vibes-400.ttf", "jost-500.ttf"]) {
      assert.ok(SOURCE.includes(file), `${file} is loaded by the image`);
      assert.ok(
        statSync(new URL(`./fonts/${file}`, import.meta.url)).size > 10_000,
        `${file} is a real font file`,
      );
    }
    for (const family of ["cormorant-garamond", "great-vibes", "jost"]) {
      const license = readFileSync(new URL(`./fonts/OFL-${family}.txt`, import.meta.url), "utf8");
      assert.match(
        license,
        /SIL Open Font License, Version 1\.1/u,
        `${family} ships with its license`,
      );
    }
  });

  it("draws the brand tokens, the wordmark, and the landing heading", () => {
    for (const token of ["#fff7f5", "#8c1c3a", "#c29a54", "#3b1424"]) {
      assert.ok(SOURCE.includes(token), `${token} is one of the brand tokens`);
    }
    assert.match(SOURCE, /\{SITE_NAME\}/u);
    // The heading is drawn from its parts so the accent can take the wine color; together they are the landing heading.
    for (const part of ["heading.before", "heading.accent", "heading.after"]) {
      assert.ok(SOURCE.includes(part), `the image draws ${part}`);
    }
    assert.equal(
      `${LANDING_COPY.hero.heading.before}${LANDING_COPY.hero.heading.accent}${LANDING_COPY.hero.heading.after ?? ""}`,
      SHARE_IMAGE_HEADING,
    );
  });
});
