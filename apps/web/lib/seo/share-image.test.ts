import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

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

  it("is generated with ImageResponse and loads no font or asset over the network", () => {
    assert.match(SOURCE, /import \{ ImageResponse \} from "next\/og";/u);
    assert.match(SOURCE, /return new ImageResponse\(/u);
    assert.doesNotMatch(SOURCE, /\bfonts:\s*\[/u);
    assert.doesNotMatch(SOURCE, /\bfetch\(/u);
  });

  it("draws the brand tokens, the wordmark, and the landing heading", () => {
    for (const token of ["#fff7f5", "#8c1c3a", "#c29a54", "#3b1424"]) {
      assert.ok(SOURCE.includes(token), `${token} is one of the brand tokens`);
    }
    assert.match(SOURCE, /\{SITE_NAME\}/u);
    assert.match(SOURCE, /\{SHARE_IMAGE_HEADING\}/u);
  });
});
