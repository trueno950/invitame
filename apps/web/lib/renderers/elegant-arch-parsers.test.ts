import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  BAPTISM_ARCH_COMPONENT_KEY,
  parseBaptismArchConfiguration,
  parseBaptismArchContent,
} from "./baptism-arch-01.ts";
import { ELEGANT_THEMES } from "./elegant-themes.ts";
import { RendererPropsError } from "./renderer-props-error.ts";

// The arch parser of the elegant line that the catalog still publishes (T3; S4): the formal baptism, which
// reuses the themed baptism content unchanged. The wedding and XV años arch parsers were removed with their
// layouts; their content contract lives in `wedding-content.ts` and `xv-content.ts` and is read by
// «Papelería en capas». A parser collects every defect in one `RendererPropsError` naming the layout it
// refused.

/** The `componentKey` and configuration parser of the one arch layout left. */
const CASES = [{ key: BAPTISM_ARCH_COMPONENT_KEY, parse: parseBaptismArchConfiguration }] as const;

function baptismContent(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    celebrantName: "Emilia",
    date: "2027-04-11",
    parents: "Diego y Valentina Ortiz",
    godparents: "Andrés Ortiz y Camila Reyes",
    ceremonyPlace: "Parroquia San Miguel",
    ceremonyAddress: "Calle Hidalgo 45, Centro, Querétaro",
    ceremonyTime: "11:00",
    receptionPlace: "Casa de los abuelos",
    receptionAddress: "Av. de los Fresnos 210, Col. Álamos, Querétaro",
    receptionTime: "13:30",
    message: "Acompáñanos a dar la bienvenida a Emilia.",
    rsvpContact: "Confirma con Valentina al 55 9876 5432",
    ...overrides,
  };
}

function issuesOf(run: () => unknown): string[] {
  try {
    run();
  } catch (error) {
    assert.ok(error instanceof RendererPropsError, `unexpected error: ${String(error)}`);
    return error.issues;
  }
  assert.fail("expected a RendererPropsError");
}

describe("the arch configurations", () => {
  it("accepts exactly one of the eight elegant themes with the layout's own key", () => {
    for (const { key, parse } of CASES) {
      for (const theme of ELEGANT_THEMES) {
        assert.deepEqual(parse({ componentKey: key, theme }), { componentKey: key, theme });
      }
    }
  });

  it("names the layout whose snapshot it refused", () => {
    for (const { key, parse } of CASES) {
      assert.throws(() => parse({ componentKey: key }), {
        name: "RendererPropsError",
        message: new RegExp(`^Invalid ${key} configuration: `),
      });
    }
  });

  it("refuses a missing theme, a wrong type, an unknown theme, and an extra key", () => {
    for (const { key, parse } of CASES) {
      for (const configuration of [
        {},
        { theme: "blush-gold" },
        { componentKey: key, theme: 7 },
        { componentKey: key, theme: "no-such-theme" },
        { componentKey: key, theme: "dove-olive" },
        { componentKey: key, theme: "blush-gold", palette: "sunset" },
        { componentKey: "baptism-classic-01", theme: "blush-gold" },
        null,
        ["blush-gold"],
      ]) {
        assert.equal(
          issuesOf(() => parse(configuration)).length > 0,
          true,
          `${key} ${JSON.stringify(configuration)}`,
        );
      }
    }
  });
});

describe("the formal baptism content", () => {
  it("reuses the themed baptism schema exactly", () => {
    const parsed = parseBaptismArchContent(baptismContent());

    assert.deepEqual(parsed, baptismContent());
    assert.deepEqual(
      parseBaptismArchContent(
        baptismContent({ giftRegistry: "Mesa 7781", mainPhoto: "https://e.test/a.jpg" }),
      ),
      baptismContent({ giftRegistry: "Mesa 7781", mainPhoto: "https://e.test/a.jpg" }),
    );
  });

  it("refuses an incomplete baptism and names the arch layout it refused", () => {
    assert.throws(() => parseBaptismArchContent({}), {
      name: "RendererPropsError",
      message: /^Invalid baptism-arch-01 content: /,
    });
    assert.deepEqual(
      issuesOf(() => parseBaptismArchContent(baptismContent({ ceremonyTime: "25:00" }))),
      ["content.ceremonyTime must be a time as HH:MM"],
    );
  });
});
