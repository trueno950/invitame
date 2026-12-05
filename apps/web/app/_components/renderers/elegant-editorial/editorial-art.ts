import { createElement, type ReactElement } from "react";

/**
 * The original fine-line artwork of «Editorial de lujo» (T2; S1), redrawn from
 * `design/elegant-premium/01-editorial-de-lujo.html`: the cover print of each occasion — a floral still life
 * with the couple's rings for a wedding, a tiara over roses for an XV años — and the small drawing beside the
 * dress code.
 *
 * These are our own single-stroke drawings: never the artboard's markup, a photograph, a logo, or a protected
 * name. A colour reaches a shape only through the theme variables `--inv-decoration-one`,
 * `--inv-decoration-two`, and `--inv-accent`, so one drawing serves all eight themes, and every piece here is
 * decoration: an `aria-hidden` shape that carries no text and is drawn with `xMidYMid meet`. The cover draws
 * them with `preserveAspectRatio="xMidYMid slice"` so the print is full bleed, exactly as a photograph is.
 */

const h = createElement;

/** The colours of the cover art, read from the theme so no drawing owns a literal colour (S3, S6). */
const STEM = { stroke: "var(--inv-decoration-one)" } as const;
const BLOOM_FILL = { fill: "var(--inv-decoration-two)" } as const;
const LEAF = { fill: "var(--inv-decoration-one)" } as const;
const ACCENT = { stroke: "var(--inv-accent)" } as const;

/** The bloom of a soft-focus still life: six petals around a solid heart, in the theme's two decoration roles. */
function bloom(key: string, cx: number, cy: number, radius: number, petals = 6): ReactElement {
  const petal = radius * 0.62;

  return h(
    "g",
    { key, "data-bloom": "" },
    h(
      "g",
      {
        key: "petals",
        style: { ...BLOOM_FILL, stroke: "var(--inv-decoration-one)" },
        strokeWidth: 0.8,
        opacity: 0.62,
      },
      ...Array.from({ length: petals }, (_, index) => {
        const angle = (360 / petals) * index;

        return h("ellipse", {
          key: `petal-${index}`,
          cx,
          cy: cy - petal * 0.82,
          rx: petal * 0.62,
          ry: petal,
          transform: `rotate(${angle} ${cx} ${cy})`,
        });
      }),
    ),
    h("circle", {
      key: "heart",
      cx,
      cy,
      r: radius * 0.3,
      style: BLOOM_FILL,
      opacity: 0.9,
    }),
  );
}

/** One leaf of a stem: an ellipse laid along the angle the stem turns to at that height. */
function leaf(key: string, cx: number, cy: number, angle: number, size = 1): ReactElement {
  return h("ellipse", {
    key,
    cx,
    cy,
    rx: 20 * size,
    ry: 7 * size,
    transform: `rotate(${angle} ${cx} ${cy})`,
    style: LEAF,
    opacity: 0.75,
  });
}

/**
 * The wedding's cover print: a floral still life of three blooms over their long stems, two leaves, the
 * couple's rings resting at the base, and the two hairlines the artboard sets in the corners. A bride's
 * magazine opens on a photograph; without one, this is the print it opens on instead (S1).
 */
export function EditorialStillLife(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-cover-art": "couple",
      viewBox: "0 0 390 440",
      preserveAspectRatio: "xMidYMid slice",
      fill: "none",
      className: "block size-full",
    },
    h(
      "g",
      { key: "hairs", style: STEM, strokeWidth: 0.8, opacity: 0.8 },
      h("path", { key: "hair-left", d: "M26 74h88" }),
      h("path", { key: "hair-right", d: "M276 74h88" }),
    ),
    // The stems, each curving out of the plate's own edge.
    h(
      "g",
      { key: "stems", style: STEM, strokeWidth: 1, opacity: 0.9 },
      h("path", { key: "stem-left", d: "M112 210C100 284 92 366 86 440" }),
      h("path", { key: "stem-mid", d: "M196 288C196 344 198 392 200 440" }),
      h("path", { key: "stem-right", d: "M278 214C288 290 296 366 304 440" }),
    ),
    h(
      "g",
      { key: "leaves" },
      leaf("leaf-1", 104, 302, -64),
      leaf("leaf-2", 284, 312, 62, 0.9),
      leaf("leaf-3", 296, 384, 62, 0.8),
    ),
    bloom("bloom-left", 112, 158, 62),
    bloom("bloom-right", 278, 174, 50),
    bloom("bloom-mid", 196, 262, 34, 5),
    // The rings, threaded over the stems the way they rest on a still life's table.
    h(
      "g",
      { key: "rings", style: ACCENT, strokeWidth: 1.4, opacity: 0.95 },
      h("circle", { key: "ring-one", cx: 156, cy: 364, r: 36 }),
      h("circle", { key: "ring-two", cx: 204, cy: 364, r: 36 }),
      h("path", {
        key: "stone",
        d: "M204 314l9 9-9 9-9-9z",
        fill: "var(--inv-accent)",
        stroke: "none",
      }),
    ),
  );
}

/**
 * The XV años cover print: a tiara of five slim spires with a pearl on each tip, over three roses and their
 * leaves. The same print a photograph would fill (S1).
 */
export function EditorialTiaraRoses(): ReactElement {
  const spires: ReadonlyArray<readonly [number, number]> = [
    [86, 190],
    [136, 152],
    [195, 118],
    [254, 152],
    [304, 190],
  ];

  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-cover-art": "quinceanera",
      viewBox: "0 0 390 440",
      preserveAspectRatio: "xMidYMid slice",
      fill: "none",
      className: "block size-full",
    },
    h(
      "g",
      { key: "hairs", style: STEM, strokeWidth: 0.8, opacity: 0.8 },
      h("path", { key: "hair-left", d: "M26 88h88" }),
      h("path", { key: "hair-right", d: "M276 88h88" }),
    ),
    // The tiara: one sweeping base, five spires, and the pearls on their tips.
    h(
      "g",
      { key: "tiara", style: STEM, strokeWidth: 1.2, opacity: 0.95 },
      h("path", { key: "base", d: "M78 210C118 238 272 238 312 210" }),
      h("path", { key: "band", d: "M90 228C128 252 262 252 300 228" }),
      ...spires.flatMap(([x, top], index) => [
        h("path", {
          key: `spire-${index}`,
          d: `M${x} 224C${x - 3} ${top + 30} ${x + 3} ${top + 42} ${x} ${top}`,
          strokeWidth: 1.1,
        }),
        h("circle", {
          key: `pearl-${index}`,
          cx: x,
          cy: top - 2,
          r: 4.6,
          style: BLOOM_FILL,
          stroke: "none",
        }),
      ]),
    ),
    // The roses below, with their leaves.
    h(
      "g",
      { key: "leaves" },
      leaf("leaf-1", 90, 356, -58, 1.1),
      leaf("leaf-2", 300, 364, 56, 1.1),
      leaf("leaf-3", 212, 404, 8, 0.85),
    ),
    bloom("rose-left", 104, 308, 58),
    bloom("rose-right", 288, 318, 50),
    bloom("rose-mid", 196, 366, 40, 5),
  );
}

/**
 * The drawing beside the dress code: a long dress on its hanger and a bow tie, the two silhouettes the
 * artboard sets there. It carries no words, so the block adds no copy of its own to what the owner wrote.
 */
export function EditorialDressArt(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-dress-art": "",
      viewBox: "0 0 104 76",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className: "block size-full",
    },
    h(
      "g",
      { key: "dress", style: STEM, strokeWidth: 1.1 },
      h("path", { key: "hook", d: "M26 8c0-3 2.5-5 5.5-4" }),
      h("path", { key: "hanger", d: "M31.5 6 20 16h34L42.5 6" }),
      h("path", {
        key: "body",
        d: "M31.5 16h9l-1.2 12c5.4 6 8.4 20 9.6 34H23.1c1.2-14 4.2-28 9.6-34z",
      }),
      h("path", { key: "neckline", d: "M31.5 16q4.5 3 9 0" }),
      h("path", { key: "waist", d: "M30.9 30h10.2" }),
      h("path", {
        key: "hem",
        d: "M23.1 62c3.4 1.5 6.8 1.5 10.2 0s6.8-1.5 10.2 0",
        strokeWidth: 0.8,
        opacity: 0.7,
      }),
    ),
    h(
      "g",
      { key: "tie", style: STEM, strokeWidth: 1.1 },
      h("path", { key: "left", d: "M74 34l-12-8v16z" }),
      h("path", { key: "right", d: "M74 34l12-8v16z" }),
      h("rect", { key: "knot", x: 71.5, y: 30.8, width: 5, height: 6.4, rx: 1.4, strokeWidth: 1 }),
      h("path", {
        key: "shirt",
        d: "M64 50h20M68 56h12",
        strokeWidth: 0.7,
        opacity: 0.55,
      }),
    ),
  );
}
