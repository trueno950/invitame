import { createElement, type ReactElement } from "react";

/**
 * The original fine-line artwork of «Escenas inmersivas» (T2; S1), redrawn from
 * `design/elegant-premium/03-escenas-inmersivas.html`: the sealed envelope that opens the invitation, the
 * three-line gold arch of the hero with the occasion's ornament — two interlocking rings and an olive branch
 * for a wedding, a tiara and rose petals for an XV años —, the small drawing beside the dress code, and the
 * scroll cue at the foot of the cover.
 *
 * These are our own single-stroke drawings: never the artboard's markup, a photograph, a logo, or a protected
 * name. A colour reaches a shape only through the theme variables `--inv-decoration-one`,
 * `--inv-decoration-two`, `--inv-accent`, `--inv-surface`, and `--inv-display`, so one drawing serves all eight
 * themes, and every piece here is decoration: an `aria-hidden` shape that carries no words of its own. The one
 * exception is the monogram engraved on the envelope's seal, which is the initials the closing medallion also
 * draws, and it is hidden with the drawing it belongs to.
 */

const h = createElement;

/** The gold line of every drawing: the theme's first decoration. */
const GOLD = { stroke: "var(--inv-decoration-one)" } as const;
/** The second, quieter line: the theme's second decoration. */
const QUIET = { stroke: "var(--inv-decoration-two)" } as const;
/** The fill of a drawn solid: the theme's accent, used by the seal and the pearl tips. */
const ACCENT_FILL = { fill: "var(--inv-accent)" } as const;

/**
 * The sealed envelope of the opening scene (S1): the paper, its two rules, the flap, and the monogram on the
 * wax seal. A drawing, so the seal's initials are decoration; the invitation names its celebrants in words in
 * the hero that follows.
 */
export function ScenesEnvelope({ initials }: { readonly initials: string }): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-scenes-art": "envelope",
      viewBox: "0 0 280 190",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      className: "block h-auto w-full",
    },
    h("rect", {
      key: "paper",
      x: 9,
      y: 18,
      width: 262,
      height: 158,
      rx: 4,
      fill: "var(--inv-surface)",
      style: GOLD,
      strokeWidth: 1,
    }),
    h("rect", {
      key: "rule",
      x: 17,
      y: 26,
      width: 246,
      height: 142,
      rx: 2,
      style: QUIET,
      strokeWidth: 0.7,
      opacity: 0.85,
    }),
    h("path", {
      key: "flap",
      d: "M9 18 140 116 271 18",
      style: QUIET,
      strokeWidth: 1.2,
      strokeLinejoin: "round",
    }),
    h("path", {
      key: "creases",
      d: "M9 176 108 104M271 176 172 104",
      style: QUIET,
      strokeWidth: 0.9,
      opacity: 0.7,
    }),
    h("circle", { key: "seal", cx: 140, cy: 116, r: 31, style: ACCENT_FILL, stroke: "none" }),
    h("circle", {
      key: "seal-ring",
      cx: 140,
      cy: 116,
      r: 31,
      style: GOLD,
      strokeWidth: 1,
    }),
    h("circle", {
      key: "seal-inner",
      cx: 140,
      cy: 116,
      r: 25,
      style: GOLD,
      strokeWidth: 0.6,
      opacity: 0.7,
    }),
    h(
      "text",
      {
        key: "initials",
        x: 140,
        y: 123,
        textAnchor: "middle",
        fill: "var(--inv-surface)",
        style: {
          fontFamily: "var(--inv-display)",
          fontSize: initials.length > 2 ? 16 : 20,
          letterSpacing: initials.length > 2 ? "0.06em" : "0.02em",
        },
      },
      initials,
    ),
  );
}

/**
 * The hero's arch (S1): three nested gold hairlines over the whole scene, the frame the names and the framed
 * print sit inside. It is drawn full-bleed top-to-bottom and fades at both ends, so no line ever crosses a
 * letter.
 */
export function ScenesArch(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-scenes-art": "arch",
      viewBox: "0 0 342 470",
      preserveAspectRatio: "xMidYMid slice",
      fill: "none",
      className: "pointer-events-none absolute inset-x-0 top-0 -z-10 h-full w-full",
    },
    h("path", {
      key: "outer",
      d: "M18 470V196a153 153 0 0 1 306 0v274",
      style: QUIET,
      strokeWidth: 1,
      opacity: 0.5,
    }),
    h("path", {
      key: "middle",
      d: "M34 470V201a137 137 0 0 1 274 0v269",
      style: GOLD,
      strokeWidth: 0.8,
      opacity: 0.65,
    }),
    h("path", {
      key: "inner",
      d: "M76 470V211a95 95 0 0 1 190 0v259",
      style: QUIET,
      strokeWidth: 0.7,
      opacity: 0.38,
    }),
    h("path", {
      key: "ticks",
      d: "M18 352h16M308 352h16M18 262h14M310 262h14",
      style: GOLD,
      strokeWidth: 0.8,
      opacity: 0.55,
    }),
  );
}

/**
 * The wedding's hero ornament (S1): two interlocking rings with the stone on the second, the drawing a wedding
 * invitation opens on.
 */
export function ScenesRings(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-scenes-art": "rings",
      viewBox: "0 0 140 110",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      className: "block h-auto w-full",
    },
    h("circle", { key: "ring-one", cx: 54, cy: 62, r: 30, style: GOLD, strokeWidth: 1.2 }),
    h("circle", { key: "ring-two", cx: 88, cy: 62, r: 30, style: GOLD, strokeWidth: 1.2 }),
    h("circle", {
      key: "inner-one",
      cx: 54,
      cy: 62,
      r: 24,
      style: QUIET,
      strokeWidth: 0.6,
      opacity: 0.7,
    }),
    h("circle", {
      key: "inner-two",
      cx: 88,
      cy: 62,
      r: 24,
      style: QUIET,
      strokeWidth: 0.6,
      opacity: 0.7,
    }),
    h("path", {
      key: "stone",
      d: "M88 18l9 9-9 9-9-9z",
      style: ACCENT_FILL,
      stroke: "var(--inv-decoration-one)",
      strokeWidth: 0.8,
    }),
  );
}

/** One leaf of the olive branch: an ellipse laid along the angle the stem turns to at that point. */
function oliveLeaf(key: string, cx: number, cy: number, angle: number, size = 1): ReactElement {
  return h("ellipse", {
    key,
    cx,
    cy,
    rx: 11 * size,
    ry: 4 * size,
    transform: `rotate(${angle} ${cx} ${cy})`,
    style: { fill: "var(--inv-decoration-one)" },
    stroke: "none",
    opacity: 0.8,
  });
}

/**
 * The wedding's olive branch (S1): the stem the artboard sets under the names, with its leaves and its two
 * olives — the formal, quieter half of the wedding's ornament.
 */
export function ScenesOlive(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-scenes-art": "olive",
      viewBox: "0 0 240 60",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      className: "block h-auto w-full",
    },
    h("path", {
      key: "stem",
      d: "M12 44C64 20 176 20 228 44",
      style: GOLD,
      strokeWidth: 1,
      strokeLinecap: "round",
    }),
    oliveLeaf("leaf-1", 46, 34, -34),
    oliveLeaf("leaf-2", 78, 27, -12),
    oliveLeaf("leaf-3", 120, 24, -4, 0.9),
    oliveLeaf("leaf-4", 162, 27, 12),
    oliveLeaf("leaf-5", 194, 34, 34),
    oliveLeaf("leaf-6", 108, 40, 18, 0.8),
    oliveLeaf("leaf-7", 132, 40, -18, 0.8),
    h("circle", { key: "olive-one", cx: 96, cy: 46, r: 4.4, style: ACCENT_FILL, stroke: "none" }),
    h("circle", { key: "olive-two", cx: 144, cy: 46, r: 4.4, style: ACCENT_FILL, stroke: "none" }),
  );
}

/**
 * The XV años hero ornament (S1): a tiara of five slim spires with a pearl on each tip over its two bands, the
 * drawing the celebrant's invitation opens on.
 */
export function ScenesTiara(): ReactElement {
  const spires: ReadonlyArray<readonly [number, number]> = [
    [26, 66],
    [48, 42],
    [70, 20],
    [92, 42],
    [114, 66],
  ];

  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-scenes-art": "tiara",
      viewBox: "0 0 140 110",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      className: "block h-auto w-full",
    },
    h("path", {
      key: "base",
      d: "M20 88C50 100 90 100 120 88",
      style: GOLD,
      strokeWidth: 1.2,
      strokeLinecap: "round",
    }),
    h("path", {
      key: "band",
      d: "M26 76C52 87 88 87 114 76",
      style: QUIET,
      strokeWidth: 0.9,
      strokeLinecap: "round",
    }),
    ...spires.flatMap(([x, top], index) => [
      h("path", {
        key: `spire-${index}`,
        d: `M${x} 78C${x - 3} ${top + 22} ${x + 3} ${top + 30} ${x} ${top}`,
        style: GOLD,
        strokeWidth: 1.1,
        strokeLinecap: "round",
      }),
      h("circle", {
        key: `pearl-${index}`,
        cx: x,
        cy: top - 3,
        r: 3.8,
        style: { fill: "var(--inv-decoration-two)" },
        stroke: "var(--inv-decoration-one)",
        strokeWidth: 0.6,
      }),
    ]),
  );
}

/** One petal: a teardrop laid along the angle it falls at. */
function petal(key: string, cx: number, cy: number, angle: number, size = 1): ReactElement {
  return h("path", {
    key,
    d: "M0 0c7 6 9 15 3 22-6-3-9-9-9-16 0-3 2-5 6-6z",
    transform: `translate(${cx} ${cy}) rotate(${angle}) scale(${size})`,
    style: { fill: "var(--inv-decoration-two)", stroke: "none" },
    opacity: 0.55,
  });
}

/** The XV años rose petals (S1): the handful of petals the artboard lets fall past the tiara's arch. */
export function ScenesPetals(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-scenes-art": "petals",
      viewBox: "0 0 120 140",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      className: "block h-auto w-full",
    },
    petal("petal-1", 34, 22, 18, 1.1),
    petal("petal-2", 74, 48, -26, 0.9),
    petal("petal-3", 48, 82, 42, 0.85),
    petal("petal-4", 88, 96, -12, 1),
    petal("petal-5", 30, 116, 64, 0.7),
  );
}

/**
 * The drawing beside the dress code (S1): a long dress on its hanger and a dinner jacket with its bow tie, the
 * two silhouettes the artboard sets there. It carries no words, so the block adds no copy of its own to what
 * the owner wrote.
 */
export function ScenesDress(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-scenes-art": "dress",
      viewBox: "0 0 120 80",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className: "block h-auto w-full",
    },
    h(
      "g",
      { key: "dress", style: GOLD, strokeWidth: 1.1 },
      h("path", { key: "hook", d: "M27 9c0-3 2.5-5 5.5-4" }),
      h("path", { key: "hanger", d: "M32.5 7 20 18h25L37.5 7" }),
      h("path", {
        key: "body",
        d: "M32.5 18h6l-1 13c5 6 8 21 9 36H24c1-15 4-30 9-36z",
      }),
      h("path", { key: "neckline", d: "M32.5 18q3 3 6 0" }),
      h("path", { key: "waist", d: "M31.7 33h7.6" }),
      h("path", {
        key: "hem",
        d: "M24 67c2.6 1.4 5.2 1.4 7.8 0s5.2-1.4 7.8 0",
        strokeWidth: 0.8,
        opacity: 0.7,
      }),
    ),
    h(
      "g",
      { key: "jacket", style: GOLD, strokeWidth: 1.1 },
      h("path", { key: "body", d: "M74 30h26l6 44H68z" }),
      h("path", { key: "lapel-left", d: "M74 30l7 12-4 5" }),
      h("path", { key: "lapel-right", d: "M100 30l-7 12 4 5" }),
      h("path", { key: "shirt", d: "M83 30h8l-4 8z" }),
      h("path", {
        key: "buttons",
        d: "M87 50v10",
        strokeWidth: 0.8,
        opacity: 0.65,
      }),
      h("path", { key: "tie-left", d: "M87 38l-6-4v8z", strokeWidth: 0.9 }),
      h("path", { key: "tie-right", d: "M87 38l6-4v8z", strokeWidth: 0.9 }),
    ),
  );
}

/** The scroll cue of the cover (S1): the small arrow that points the guest down to the hero. */
export function ScenesCue(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-scenes-art": "cue",
      viewBox: "0 0 12 22",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      stroke: "var(--inv-decoration-one)",
      strokeWidth: 1.2,
      strokeLinecap: "round",
      className: "block h-[1.4rem] w-[0.75rem]",
    },
    h("path", { key: "shaft", d: "M6 1v17M1 13l5 5 5-5" }),
  );
}

/**
 * The small diamond a scene boundary and the cover are marked with (S1): one four-pointed shape drawn on its own
 * vertices, so the ornament needs no rotated box and nothing on the page is turned.
 */
export function ScenesDiamond(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-scenes-diamond": "",
      viewBox: "0 0 10 10",
      preserveAspectRatio: "xMidYMid meet",
      className: "block size-full",
      style: { fill: "var(--inv-decoration-one)" },
    },
    h("polygon", { key: "diamond", points: "5,0 10,5 5,10 0,5" }),
  );
}
