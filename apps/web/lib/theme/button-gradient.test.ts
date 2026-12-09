import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

/*
 * The wine button gradient (`wine-light` -> `primary` -> `primary-deep`) of `primaryButton` and
 * `pageActionButton`. Inside `/admin` every stop must be remapped to the neutral palette, and a
 * disabled button stays one flat deep tone.
 */
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

const sources = [
  read("../../app/_components/ui.ts"),
  read("../../app/_components/customer-workspace-shell.tsx"),
];

describe("the wine button gradient", () => {
  it("remaps every color stop inside the admin scope", () => {
    const globals = read("../../app/globals.css");
    const admin = globals.slice(globals.indexOf("@utility admin-theme"));
    const adminBlock = admin.slice(0, admin.indexOf("\n}"));
    const stops = new Set<string>();
    for (const source of sources) {
      for (const match of source.matchAll(/\b(?:from|via|to)-([a-z][a-z0-9-]*[a-z0-9])\b/g)) {
        stops.add(match[1] as string);
      }
    }
    const colorStops = [...stops].filter((stop) => globals.includes(`--color-${stop}:`));
    assert.ok(colorStops.includes("wine-light"), "expected the light wine stop");
    for (const stop of colorStops) {
      assert.ok(adminBlock.includes(`--color-${stop}:`), `.admin-theme must remap --color-${stop}`);
    }
  });

  it("flattens the via stop of a disabled primary button", () => {
    const primary = sources[0]?.match(/export const primaryButton = `([^`]+)`/)?.[1] ?? "";
    assert.ok(primary.includes("via-primary "), "the enabled button carries a via stop");
    assert.ok(primary.includes("disabled:via-primary-deep"), "the disabled state flattens it");
  });
  it("names only color stops the theme defines", () => {
    const globals = read("../../app/globals.css");
    for (const source of sources) {
      for (const match of source.matchAll(/\b(?:from|via|to)-([a-z][a-z0-9-]*[a-z0-9])\b/g)) {
        const stop = match[1] as string;
        assert.ok(globals.includes(`--color-${stop}:`), `--color-${stop} must exist in @theme`);
      }
    }
  });
});
