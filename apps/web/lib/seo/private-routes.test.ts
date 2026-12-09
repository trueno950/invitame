import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

// The private areas stay out of search indexes (odd/tasks/launch-readiness.md; S4): a guest's page,
// the owner's account, the administrator's panel, and the chooser's preview all answer with
// `robots: { index: false, follow: false }`. A route file is a React module, so `node --test` cannot
// render it; the rule is therefore checked where each route states it, and the rendered shape of the
// shared rule is proved by `site.test.ts` and `lib/public/invitation-page.test.ts`.

const APP_DIRECTORY = new URL("../../app/", import.meta.url);

/** Every route of a private area, with the spelling that states its no-index rule. */
const PRIVATE_ROUTES: ReadonlyArray<{ readonly path: string; readonly rule: RegExp }> = [
  // The signed-in customer area keeps the shared rule, so `/cuenta` and everything under it inherit it.
  { path: "cuenta/layout.tsx", rule: /robots: NO_INDEX_ROBOTS,/u },
  { path: "admin/layout.tsx", rule: /robots: \{ index: false, follow: false \}/u },
  // A published invitation, its guests' answer page, and its 404 all refuse indexing.
  { path: "i/[slug]/page.tsx", rule: /robots: \{ index: false, follow: false \}/u },
  { path: "i/[slug]/not-found.tsx", rule: /robots: \{ index: false, follow: false \}/u },
  { path: "i/[slug]/g/[token]/page.tsx", rule: /robots: \{ index: false, follow: false \}/u },
  // The chooser's sample of one published design: nothing personal, and nothing to index.
  {
    path: "crear/vista/[versionId]/page.tsx",
    rule: /robots: \{ index: false, follow: false \}/u,
  },
];

describe("private routes", () => {
  for (const route of PRIVATE_ROUTES) {
    it(`${route.path} states the no-index rule`, () => {
      const source = readFileSync(new URL(route.path, APP_DIRECTORY), "utf8");

      assert.match(source, route.rule);
      assert.doesNotMatch(source, /index:\s*true/u);
    });
  }

  it("applies the customer area's rule from lib/seo instead of restating it", () => {
    const source = readFileSync(new URL("cuenta/layout.tsx", APP_DIRECTORY), "utf8");

    assert.match(source, /from "\.\.\/\.\.\/lib\/seo\/site\.ts"/u);
    assert.match(source, /export const metadata: Metadata = \{/u);
  });
});
