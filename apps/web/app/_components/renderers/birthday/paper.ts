import { createElement, type ReactElement } from "react";

/*
 * The paper details the birthday layouts share (birthday polish): the washi tape that holds a photo on the
 * page. Pure decoration, hidden from assistive technology, colored by the theme's second decoration color so
 * it never carries text.
 */

const h = createElement;

/** The two tape strips, one per top corner, in the order the photo is taped. */
const TAPE_STRIPS = [
  { key: "left", className: "-left-4 rotate-[-24deg]" },
  { key: "right", className: "-right-4 rotate-[22deg]" },
] as const;

/** Two strips of translucent tape across the top corners of a photo; the parent must be `relative`. */
export function photoTape(): ReactElement[] {
  return TAPE_STRIPS.map(({ key, className }) =>
    h("span", {
      key,
      "aria-hidden": "true",
      "data-photo-tape": "",
      className: `pointer-events-none absolute -top-3 h-6 w-20 ${className}`,
      style: {
        backgroundColor: "color-mix(in srgb, var(--inv-decoration-two) 70%, transparent)",
      },
    }),
  );
}
