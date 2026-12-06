import { type CSSProperties, createElement, type ReactElement } from "react";

/**
 * The original fine-line artwork of «Papelería en capas» (T2; S1), redrawn from
 * `design/elegant-premium/02-papeleria-en-capas.html`: an engraved corner for the main card, the wedding's
 * olive sprig, a pair of rings, the two-family crest, the XV años floral crown and its butterfly, and the
 * flourish that separates two blocks of a sheet.
 *
 * These are our own single-stroke drawings — never the artboard's markup, a logo, or a protected name. A
 * color only ever reaches a shape through the theme variables `--inv-decoration-one`,
 * `--inv-decoration-two`, and `--inv-accent`, so one drawing serves all eight themes, and every piece here is
 * decoration: an `aria-hidden` shape that carries no text and is drawn with `xMidYMid meet`.
 */

const h = createElement;

export type StationeryCornerName = "tl" | "tr" | "bl" | "br";

export interface StationeryCornerProperties {
  readonly corner: StationeryCornerName;
}

/** The reflection each corner of the card is drawn with, so one filigree serves all four. */
const CORNER_TRANSFORMS: Readonly<Record<StationeryCornerName, CSSProperties>> = {
  tl: {},
  tr: { transform: "scaleX(-1)" },
  bl: { transform: "scaleY(-1)" },
  br: { transform: "scale(-1)" },
};

/**
 * The engraved corner of the main card: a quarter arc that opens on two leaves. The same drawing is
 * reflected into the card's four corners, which is how a stationer engraves a plate.
 */
export function StationeryCorner({ corner }: StationeryCornerProperties): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-corner-filigree": corner,
      viewBox: "0 0 46 46",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      stroke: "currentColor",
      strokeLinecap: "round",
      className: "block size-full",
      style: CORNER_TRANSFORMS[corner],
    },
    h("path", { key: "arc", d: "M8 40V18c0-6 4-10 10-10h22", strokeWidth: 1 }),
    h("path", {
      key: "curl",
      d: "M8 26c5 0 9-3 9-8 0-3-2-5-5-5s-4 2-4 4 1.5 3 3 3",
      strokeWidth: 0.9,
    }),
    h("path", {
      key: "leaf-top",
      d: "M24 8c1-3 4-5 7-4-1 3-4 5-7 4z",
      fill: "currentColor",
      stroke: "none",
      opacity: 0.9,
    }),
    h("path", {
      key: "leaf-side",
      d: "M8 24c-3-1-5-4-4-7 3 1 5 4 4 7z",
      fill: "currentColor",
      stroke: "none",
      opacity: 0.9,
    }),
  );
}

export interface OliveSprigProperties {
  /** The mirrored sprig: the right hand of the monogram opens towards the medallion. */
  readonly mirrored?: boolean;
  readonly className?: string;
}

/** The wedding's olive sprig: one curved stem, seven leaves, and two olives. */
export function OliveSprig({ mirrored = false, className }: OliveSprigProperties): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-olive-sprig": "",
      viewBox: "0 0 34 76",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      className: className === undefined ? "block size-full" : `block ${className}`,
      style: mirrored ? { transform: "scaleX(-1)" } : undefined,
    },
    h("path", {
      key: "stem",
      d: "M26 74C12 60 10 38 17 6",
      stroke: "currentColor",
      strokeWidth: 0.9,
      strokeLinecap: "round",
    }),
    h(
      "g",
      { key: "leaves", fill: "currentColor", opacity: 0.9 },
      h("ellipse", {
        key: "l1",
        cx: 12,
        cy: 58,
        rx: 6,
        ry: 2.6,
        transform: "rotate(-38 12 58)",
      }),
      h("ellipse", { key: "l2", cx: 9, cy: 46, rx: 6, ry: 2.6, transform: "rotate(-56 9 46)" }),
      h("ellipse", {
        key: "l3",
        cx: 10,
        cy: 34,
        rx: 6,
        ry: 2.6,
        transform: "rotate(-72 10 34)",
      }),
      h("ellipse", {
        key: "l4",
        cx: 14,
        cy: 22,
        rx: 5.4,
        ry: 2.4,
        transform: "rotate(-84 14 22)",
      }),
      h("ellipse", {
        key: "l5",
        cx: 21,
        cy: 52,
        rx: 5.4,
        ry: 2.4,
        transform: "rotate(34 21 52)",
      }),
      h("ellipse", {
        key: "l6",
        cx: 19,
        cy: 40,
        rx: 5.4,
        ry: 2.4,
        transform: "rotate(18 19 40)",
      }),
      h("ellipse", { key: "l7", cx: 18, cy: 28, rx: 5, ry: 2.2, transform: "rotate(4 18 28)" }),
      h("circle", { key: "olive-one", cx: 17, cy: 63, r: 3.3 }),
      h("circle", { key: "olive-two", cx: 24, cy: 70, r: 2.9 }),
    ),
  );
}

/** The wedding's two interlocking rings, with the faceted stone of the engagement ring above them. */
export function RingsGlyph(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-rings": "",
      viewBox: "0 0 64 44",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      stroke: "currentColor",
      className: "block size-full",
    },
    h("circle", { key: "ring-one", cx: 25, cy: 24, r: 13, strokeWidth: 1.2, opacity: 0.9 }),
    h("circle", { key: "ring-two", cx: 39, cy: 24, r: 13, strokeWidth: 1.2 }),
    h("path", {
      key: "stone",
      d: "M44 8l4 4-4 4-4-4z",
      fill: "currentColor",
      stroke: "none",
    }),
  );
}

/** The XV años floral crown: an arc of three blooms over two leaves, for the family card and the crest. */
export function FloralCrown(): ReactElement {
  const leaves: ReadonlyArray<readonly [number, number, number]> = [
    [22, 32, -42],
    [30, 24, -28],
    [98, 32, 42],
    [90, 24, 28],
  ];
  const blooms: ReadonlyArray<readonly [number, number, number]> = [
    [60, 18, 6.4],
    [39, 25, 4.8],
    [81, 25, 4.8],
  ];

  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-floral-crown": "",
      viewBox: "0 0 120 46",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      stroke: "currentColor",
      className: "block size-full",
    },
    h("path", { key: "arc", d: "M10 42C26 12 94 12 110 42", strokeWidth: 1, opacity: 0.85 }),
    h(
      "g",
      { key: "leaves", fill: "currentColor", stroke: "none", opacity: 0.85 },
      ...leaves.map(([cx, cy, rotate], index) =>
        h("ellipse", {
          key: `leaf-${index}`,
          cx,
          cy,
          rx: 5,
          ry: 2.4,
          transform: `rotate(${rotate} ${cx} ${cy})`,
        }),
      ),
    ),
    h(
      "g",
      { key: "blooms", strokeWidth: 1 },
      ...blooms.flatMap(([cx, cy, radius], index) => [
        h("circle", { key: `bloom-${index}`, cx, cy, r: radius }),
        h("path", {
          key: `petal-${index}`,
          d: `M${cx} ${cy - radius * 0.72}c${radius * 0.5} ${radius * 0.34} ${radius * 0.5} ${radius * 0.84} 0 ${radius * 1.18}-${radius * 0.5}-${radius * 0.34}-${radius * 0.5}-${radius * 0.84} 0-${radius * 1.18}z`,
          strokeWidth: 0.8,
        }),
      ]),
    ),
  );
}

/** The XV años butterfly that settles above the crown. */
export function ButterflyGlyph(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-butterfly": "",
      viewBox: "0 0 44 34",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      stroke: "currentColor",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className: "block size-full",
    },
    h("path", {
      key: "wing-left",
      d: "M22 12.5c-2.6-6.4-9.6-9.2-13.4-5.3-3.3 3.3.7 9.9 8.4 11.7",
      strokeWidth: 1.1,
    }),
    h("path", {
      key: "wing-right",
      d: "M22 12.5c2.6-6.4 9.6-9.2 13.4-5.3 3.3 3.3-.7 9.9-8.4 11.7",
      strokeWidth: 1.1,
    }),
    h("path", { key: "body", d: "M22 12.5v14", strokeWidth: 1.1 }),
    h("path", {
      key: "antennae",
      d: "M22 12.5c-1.2-1.8-1.6-3.9-1.2-5.7M22 12.5c1.2-1.8 1.6-3.9 1.2-5.7",
      strokeWidth: 0.85,
    }),
  );
}

/** The two families of a wedding: one shield for each, joined by the two rings. */
export function CrestPair(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-crest-pair": "",
      viewBox: "0 0 68 46",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      stroke: "currentColor",
      className: "block size-full",
    },
    h("path", { key: "shield-left", d: "M12 6h16v13c0 6-8 10-8 10s-8-4-8-10z", strokeWidth: 1 }),
    h("path", { key: "shield-right", d: "M40 6h16v13c0 6-8 10-8 10s-8-4-8-10z", strokeWidth: 1 }),
    h("circle", { key: "ring-left", cx: 27, cy: 31, r: 5.2, strokeWidth: 1 }),
    h("circle", { key: "ring-right", cx: 41, cy: 31, r: 5.2, strokeWidth: 1 }),
    h("path", {
      key: "stone",
      d: "M41 10l2.6 2.6L41 15.2l-2.6-2.6z",
      fill: "currentColor",
      stroke: "none",
    }),
  );
}

/** The flourish between two blocks of a sheet: a cross of hairlines in an open ring, on two rules. */
export function Flourish(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-flourish": "",
      viewBox: "0 0 116 16",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      stroke: "currentColor",
      strokeLinecap: "round",
      className: "block size-full",
    },
    h("path", { key: "rule-left", d: "M6 8h36M74 8h36", strokeWidth: 0.8 }),
    h("path", { key: "cross", d: "M58 2v12M48 8h20", strokeWidth: 1 }),
    h("path", {
      key: "slashes",
      d: "M52 3.4 64 12.6M64 3.4 52 12.6",
      strokeWidth: 0.6,
      opacity: 0.7,
    }),
    h("circle", { key: "ring", cx: 58, cy: 8, r: 2.6, strokeWidth: 0.9 }),
  );
}

/**
 * The dress code's own line drawing: a long dress and a bow tie, the two silhouettes the artboard sets beside
 * the dress code. It carries no words, so the layout adds no copy of its own to what the owner wrote.
 */
export function DressArt(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-dress-art": "",
      viewBox: "0 0 104 52",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      stroke: "currentColor",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className: "block size-full",
    },
    h("path", {
      key: "dress",
      d: "M30.5 6.5h7l-.8 9.7c4.6 5 7.7 16 9 27.3H22.3c1.3-11.3 4.4-22.3 9-27.3z",
      strokeWidth: 1.1,
    }),
    h("path", { key: "necline", d: "M30.5 6.5q3.5 2.4 7 0M30.4 16.2h7.2", strokeWidth: 0.9 }),
    h("path", {
      key: "hem",
      d: "M22.3 43.5c3.2 1.3 6.4 1.3 9.7 0s6.5-1.3 9.7 0",
      strokeWidth: 0.8,
      opacity: 0.7,
    }),
    h("path", { key: "bow-left", d: "M70 25l-10-6.4v12.8z", strokeWidth: 1.1 }),
    h("path", { key: "bow-right", d: "M70 25l10-6.4v12.8z", strokeWidth: 1.1 }),
    h("rect", {
      key: "knot",
      x: 68,
      y: 22.4,
      width: 4,
      height: 5.2,
      rx: 1.2,
      strokeWidth: 1,
    }),
    h("path", {
      key: "shirt",
      d: "M63 34h14M66 38h8",
      strokeWidth: 0.7,
      opacity: 0.55,
    }),
  );
}

/** The postage stamp of the sealed envelope: a perforated frame around the couple's own crown of leaves. */
export function EnvelopeStamp(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-envelope-stamp": "",
      viewBox: "0 0 26 30",
      preserveAspectRatio: "xMidYMid meet",
      fill: "none",
      stroke: "currentColor",
      className: "block size-full",
    },
    h("path", { key: "frame", d: "M2 3.5h22v23H2z", strokeWidth: 0.9, strokeDasharray: "1.6 1.4" }),
    h("path", { key: "crown", d: "M6.5 22c1.6-7 12-7 13.5 0", strokeWidth: 0.9 }),
    h("circle", { key: "bloom-one", cx: 9.5, cy: 15, r: 2.2, strokeWidth: 0.8 }),
    h("circle", { key: "bloom-two", cx: 13.5, cy: 11.5, r: 2.6, strokeWidth: 0.8 }),
    h("circle", { key: "bloom-three", cx: 17.5, cy: 15, r: 2.2, strokeWidth: 0.8 }),
  );
}

/**
 * The scalloped lace ring of the oval frame (S8): a beaded ellipse and two hairlines, drawn as one stroke so the
 * frame needs no licensed PNG. It is decoration laid over the photograph's oval clip, so a reader hears the
 * photograph's own description and never the lace.
 */
export function LaceFrame(): ReactElement {
  return h(
    "svg",
    {
      "aria-hidden": "true",
      focusable: "false",
      "data-lace-frame": "",
      viewBox: "0 0 200 246",
      preserveAspectRatio: "none",
      fill: "none",
      stroke: "currentColor",
      className: "pointer-events-none absolute inset-0 size-full",
    },
    // The scallops: round dashes along an ellipse read as the beaded edge of a lace ring.
    h("ellipse", {
      key: "beads",
      cx: 100,
      cy: 123,
      rx: 92,
      ry: 116,
      strokeWidth: 5,
      strokeDasharray: "0.1 8",
      strokeLinecap: "round",
    }),
    h("ellipse", { key: "outer", cx: 100, cy: 123, rx: 96, ry: 120, strokeWidth: 0.7 }),
    h("ellipse", { key: "inner", cx: 100, cy: 123, rx: 84, ry: 108, strokeWidth: 0.7 }),
  );
}
