"use client";

import { createElement, type CSSProperties, type ReactElement, useEffect, useState } from "react";

import { guestText } from "../../../lib/i18n/guest-texts.ts";
import type { Locale } from "../../../lib/i18n/locale.ts";
import {
  OPENING_ANIMATION_DURATION_MS,
  type OpeningAnimationCard,
  openingAnimationDecision,
  openingAnimationSkips,
  openingAnimationStorageKey,
} from "../../../lib/invitation-features/opening-animation.ts";
import type { InvitationTheme } from "../../../lib/renderers/theme-tokens.ts";
import { THEME_VARIABLES, themeStyle } from "../renderers/themed/theme.ts";

/**
 * The envelope of a guest invitation (F10; S2.10, L14.2), drawn with the invitation's own theme: a sealed envelope
 * waits centered, the wax seal presses and gives way, the flap lifts away from the envelope's top edge in 3D, the
 * letter rises out of the pocket with the occasion and the celebrant's name, and the envelope drops away in about
 * three seconds, revealing the invitation.
 *
 * The envelope is one box, centered on both axes, and every part is a layer of it: the body (soft paper with a fine
 * tooth, a lit top and a shadow), the closed flap (a deeper triangle hinged on the body's top edge), the letter, the
 * front pocket (the three folds a real envelope shows: the two side folds and the bottom one, which tile the area
 * below the mouth and hide the letter's lower part), and the wax seal on the flap's tip. The letter starts inside the
 * pocket — its top edge already in the mouth, so opening the flap shows it — and rises until its bottom edge reaches the
 * mouth's rim, its two bottom corners still tucked behind the pocket's folds, which is what makes it come out of the
 * envelope instead of floating over it. The body, the flap, and the pocket share one drop, so the envelope leaves as one
 * piece.
 *
 * It is a client-only overlay over the page the server already rendered: nothing is drawn on the server, so a guest
 * without client script reads the invitation directly, and the overlay never covers the page inside the HTML. Every
 * decision is made once, in the pure module (`lib/invitation-features/opening-animation.ts`): the switch the API answered,
 * the guest's reduced-motion preference, and the one play this browser session keeps per invitation. One tap, click,
 * Enter, Escape, or Space skips it at once, the overlay is `aria-hidden`, it holds nothing focusable, and it never
 * touches the page's own tree, so the invitation stays exactly where the guest and their screen reader found it.
 *
 * It carries no image and no request: the animation is CSS `transform` and `opacity` only, and the colors and the faces
 * are the theme's own `--inv-*` variables.
 */

/** The overlay: the viewport, above the page, in the invitation's background color and its ambient light. */
const OVERLAY = "fixed inset-0 z-50 overflow-hidden";
/** The stage: the envelope and its one line, centered on both axes, whatever the viewport measures. */
const STAGE = "absolute inset-0 flex flex-col items-center justify-center gap-9";
/** The letter: the theme's surface with the two lines of the celebration, rising out of the pocket. */
const CARD = "flex flex-1 flex-col items-center justify-center px-[1.1rem] text-center";
const OCCASION = "text-[0.66rem] tracking-[0.34em] uppercase";
/** A long couple's name wraps inside the letter instead of running past its edges. */
const NAME = "mt-4 max-w-full text-balance leading-[1.12]";
/** The wax seal of the theme's accent, and the ring and monogram it carries. */
const SEAL = "absolute flex items-center justify-center";
const SEAL_RING = "absolute rounded-full";
/** The one line the guest reads under the envelope, and the hairline that carries it. */
const HINT = "flex flex-col items-center gap-3";
const HINT_RULE = "h-px w-9";
const HINT_LINE = "text-center text-[0.72rem] uppercase tracking-[0.3em]";

/** The theme variable each part of the envelope reads; the overlay sets them once, as the layouts do. */
const BACKGROUND = `var(${THEME_VARIABLES.background})`;
const SURFACE = `var(${THEME_VARIABLES.surface})`;
const SOFT = `var(${THEME_VARIABLES.soft})`;
const ACCENT = `var(${THEME_VARIABLES.accent})`;
const INK = `var(${THEME_VARIABLES.ink})`;
const DEEP = `var(${THEME_VARIABLES.decorationTwo})`;
const DECOR = `var(${THEME_VARIABLES.decorationOne})`;
const ON_ACCENT = "var(--inv-on-accent)";

/** The theme's ink at a low mix: the shadow of every layer, never a literal color. */
const SHADE = (percent: number): string => `color-mix(in srgb, ${INK} ${percent}%, transparent)`;
/** One theme color mixed into another: the folds of the paper, always from the theme's own board. */
const MIX = (color: string, percent: number, into: string): string =>
  `color-mix(in srgb, ${color} ${percent}%, ${into})`;

/**
 * The envelope's box: the same geometry wherever it is drawn, so its percentages are the same everywhere and the
 * letter never outgrows its mouth. `perspective` is what makes the flap's rotation read as a lid lifting away.
 */
const ENVELOPE: CSSProperties = {
  position: "relative",
  width: "min(26rem, calc(100vw - 2.5rem))",
  aspectRatio: "1.38",
  perspective: "1100px",
  perspectiveOrigin: "50% 0%",
  animation: "inv-opening-envelope-enter 560ms cubic-bezier(0.22, 1, 0.36, 1) both",
};

/** The mouth's apex, as a share of the envelope's height: the flap's tip, and where the pocket's folds meet. */
const APEX = 38;

/**
 * Every part of the envelope that leaves with it, on the same drop: the body, the flap, and the pocket move as one
 * piece, so no second body is left behind (L14.2). The letter is not part of it.
 */
const ENVELOPE_DROP = "inv-opening-envelope-drop 620ms cubic-bezier(0.5, 0, 0.9, 0.4) 2000ms both";

/** The flap's triangle: the top 38% of the envelope, its base on the top edge and its apex at the mouth. */
const FLAP_BOX: CSSProperties = {
  position: "absolute",
  top: 0,
  right: 0,
  left: 0,
  height: `${APEX}%`,
  animation: ENVELOPE_DROP,
};

/**
 * The body: the theme's soft paper, lit from the top left, with the fine dot grid the stationery sheets carry and a
 * shadow deep enough to separate it from the page it covers.
 */
const BODY: CSSProperties = {
  position: "absolute",
  inset: 0,
  borderRadius: "0.75rem",
  backgroundImage: [
    `radial-gradient(circle at 1px 1px, ${SHADE(4)} 0.45px, transparent 0.8px)`,
    `radial-gradient(circle at 2px 3px, ${MIX(DEEP, 14, "transparent")} 0.5px, transparent 0.9px)`,
    `linear-gradient(168deg, ${MIX(SURFACE, 42, SOFT)} 0%, ${SOFT} 46%, ${MIX(DEEP, 22, SOFT)} 100%)`,
  ].join(", "),
  backgroundSize: "3px 3px, 7px 7px, auto",
  boxShadow: `0 2rem 3.5rem -1.75rem ${SHADE(45)}, 0 0.5rem 1.25rem -0.75rem ${SHADE(30)}, inset 0 0 0 1px ${SHADE(9)}`,
  animation: ENVELOPE_DROP,
};

/** The flap: the deeper paper of the theme, hinged on the top edge with its back face hidden, so it lifts away. */
const FLAP: CSSProperties = {
  position: "absolute",
  inset: 0,
  // The body's own rounding, painted into the triangle, so the flap never squares off the envelope's top corners.
  borderRadius: "0.75rem 0.75rem 0 0",
  clipPath: "polygon(0 0, 50% 100%, 100% 0)",
  backgroundImage: `linear-gradient(176deg, ${MIX(SURFACE, 26, DEEP)} 0%, ${DEEP} 62%, ${MIX(INK, 14, DEEP)} 100%)`,
  transformOrigin: "top center",
  backfaceVisibility: "hidden",
  filter: `drop-shadow(0 0.4rem 0.7rem ${SHADE(25)})`,
  animation: "inv-opening-flap-open 700ms cubic-bezier(0.45, 0, 0.4, 1) 780ms both",
};

/** The front pocket: the clipped box the three folds live in, so they end on the body's rounded corners. */
const POCKET: CSSProperties = {
  position: "absolute",
  inset: 0,
  borderRadius: "0.75rem",
  overflow: "hidden",
  animation: ENVELOPE_DROP,
};

/**
 * The three folds of a real envelope face, which together tile the area below the mouth: the bottom fold first, then
 * the two side folds over it, each a shade of the theme's own paper so the seams read as creases.
 */
const POCKET_BOTTOM: CSSProperties = {
  position: "absolute",
  inset: 0,
  clipPath: `polygon(0 100%, 50% ${APEX}%, 100% 100%)`,
  backgroundImage: `linear-gradient(0deg, ${MIX(DEEP, 20, SOFT)} 0%, ${MIX(DEEP, 12, SOFT)} 100%)`,
};
const POCKET_LEFT: CSSProperties = {
  position: "absolute",
  inset: 0,
  clipPath: `polygon(0 0, 50% ${APEX}%, 0 100%)`,
  backgroundImage: `linear-gradient(200deg, ${MIX(SURFACE, 34, SOFT)} 0%, ${MIX(INK, 5, SOFT)} 100%)`,
};
const POCKET_RIGHT: CSSProperties = {
  position: "absolute",
  inset: 0,
  clipPath: `polygon(100% 0, 50% ${APEX}%, 100% 100%)`,
  backgroundImage: `linear-gradient(160deg, ${MIX(SOFT, 88, DEEP)} 0%, ${MIX(INK, 8, SOFT)} 100%)`,
};

/**
 * The letter: the theme's surface as a sheet, starting inside the pocket with its top edge already in the mouth, and
 * rising until its bottom edge meets the mouth's rim. Its two bottom corners stay tucked behind the pocket's folds.
 */
const CARD_FACE: CSSProperties = {
  position: "absolute",
  top: "26%",
  right: "7%",
  bottom: 0,
  left: "7%",
  display: "flex",
  borderRadius: "0.5rem",
  backgroundColor: SURFACE,
  backgroundImage: `linear-gradient(172deg, ${MIX(SOFT, 24, SURFACE)} 0%, ${SURFACE} 58%, ${MIX(SOFT, 12, SURFACE)} 100%)`,
  boxShadow: `0 1.5rem 2.5rem -1.5rem ${SHADE(50)}, inset 0 0 0 1px ${SHADE(8)}`,
  animation: "inv-opening-card-rise 1000ms cubic-bezier(0.22, 1, 0.36, 1) 1120ms both",
};

/** The letter's own lines, which arrive once the sheet has cleared the mouth instead of being cut by the folds. */
const LETTER = { animation: "inv-opening-letter 520ms ease-out 1180ms both" };

/**
 * The wax seal: an uneven disc of the theme's accent on the flap's tip, lit from the top left, with the monogram in
 * the accent's contrast partner and the ring a stamp leaves pressed into the wax.
 */
const SEAL_STYLE: CSSProperties = {
  top: `${APEX}%`,
  left: "50%",
  width: "21%",
  aspectRatio: "1",
  borderRadius: "47% 53% 46% 54% / 52% 48% 55% 45%",
  backgroundImage: `radial-gradient(circle at 34% 26%, ${MIX(ON_ACCENT, 26, ACCENT)} 0%, ${ACCENT} 46%, ${MIX(INK, 22, ACCENT)} 100%)`,
  color: ON_ACCENT,
  fontFamily: "var(--inv-display)",
  fontSize: "clamp(1.5rem, 4.6vw, 1.85rem)",
  filter: `drop-shadow(0 0.5rem 0.6rem ${SHADE(38)})`,
  animation: "inv-opening-seal-fade 720ms cubic-bezier(0.33, 1, 0.68, 1) 200ms both",
};

export interface OpeningAnimationIslandProps {
  /** The invitation's public slug: the one session entry per invitation is keyed by it (L14.2). */
  readonly invitationSlug: string;
  /** Whether the API said the animation plays: the package grants it and the owner's switch is on (L14.4). */
  readonly plays: boolean;
  /** The two lines of the letter and the letters of the seal, read from the celebration's own title. */
  readonly card: OpeningAnimationCard;
  /** The invitation's own theme, so the envelope is the design's and not the app's (L14.6). */
  readonly theme: InvitationTheme;
  /** The locale the page renders (F14; L19.2): the one line the envelope carries follows it. */
  readonly locale: Locale;
}

export function OpeningAnimationIsland({
  invitationSlug,
  plays,
  card,
  theme,
  locale,
}: OpeningAnimationIslandProps): ReactElement | null {
  const [playing, setPlaying] = useState(false);

  // Decided once the page is interactive, never on the server: the HTML a guest without script receives has no overlay.
  useEffect(() => {
    const key = openingAnimationStorageKey(invitationSlug);

    if (
      openingAnimationDecision({
        plays,
        reducedMotion: prefersReducedMotion(),
        playedThisSession: readPlayed(key),
      }) === "skip"
    ) {
      return;
    }

    // Marked as soon as it starts, so a reload of this browser session shows the invitation directly (L14.2).
    writePlayed(key);
    setPlaying(true);
  }, [invitationSlug, plays]);

  useEffect(() => {
    if (!playing) {
      return;
    }

    const stop = (): void => setPlaying(false);
    const timer = setTimeout(stop, OPENING_ANIMATION_DURATION_MS);
    const onKeyDown = (event: KeyboardEvent): void => {
      if (openingAnimationSkips(event.key)) {
        stop();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [playing]);

  if (!playing) {
    return null;
  }

  const stop = (): void => setPlaying(false);
  const style: CSSProperties = {
    ...themeStyle(theme),
    backgroundColor: BACKGROUND,
    // The light the envelope throws on the page it covers, so the center of the screen reads as a composition.
    backgroundImage: [
      `radial-gradient(64% 48% at 50% 46%, ${MIX(ACCENT, 20, "transparent")} 0%, transparent 68%)`,
      `radial-gradient(130% 100% at 50% 48%, transparent 42%, ${SHADE(12)} 100%)`,
    ].join(", "),
    animation: "inv-opening-overlay-fade 320ms ease-out 2660ms both",
  };

  // The layers of the envelope, in paint order: the body, the letter, the flap, the front pocket, the wax seal. The
  // closed flap covers the mouth and the letter inside it, the pocket covers the letter's lower part, and the seal sits
  // on the flap's tip. The letter starts rising only once the flap has swung past its edge, so nothing is drawn out of
  // order while it comes out of the envelope (L14.2).
  return createElement(
    "div",
    {
      // Decoration only: hidden from assistive technology, with nothing focusable and no focus trap (L14.2).
      "aria-hidden": "true",
      "data-opening-animation": "",
      className: OVERLAY,
      style,
      // One tap or click anywhere skips it at once (L14.2).
      onPointerDown: stop,
      onClick: stop,
    },
    createElement(
      "div",
      { key: "stage", className: STAGE },
      createElement(
        "div",
        { key: "envelope", "data-opening-animation-part": "envelope", style: ENVELOPE },
        createElement("div", {
          key: "body",
          "data-opening-animation-part": "body",
          style: BODY,
        }),
        createElement(
          "div",
          {
            key: "card",
            "data-opening-animation-part": "card",
            style: CARD_FACE,
          },
          createElement(
            "div",
            { key: "letter", className: CARD, style: LETTER },
            createElement("span", {
              key: "motif",
              "aria-hidden": "true",
              style: {
                marginBottom: "1.1rem",
                width: "0.32rem",
                height: "0.32rem",
                backgroundColor: MIX(ACCENT, 70, "transparent"),
                transform: "rotate(45deg)",
              },
            }),
            createElement(
              "p",
              { key: "occasion", className: OCCASION, style: { color: ACCENT } },
              card.occasion,
            ),
            createElement("div", {
              key: "rule",
              "aria-hidden": "true",
              style: {
                marginTop: "0.75rem",
                width: "2.5rem",
                height: "1px",
                backgroundColor: MIX(ACCENT, 45, "transparent"),
              },
            }),
            createElement(
              "b",
              {
                key: "name",
                className: NAME,
                style: {
                  color: ACCENT,
                  fontFamily: "var(--inv-display)",
                  fontSize: "clamp(1.45rem, 4.6vw, 2.1rem)",
                  fontWeight: 400,
                },
              },
              card.name,
            ),
          ),
        ),
        createElement(
          "div",
          { key: "flap-box", style: FLAP_BOX },
          createElement("div", {
            key: "flap",
            "data-opening-animation-part": "flap",
            style: FLAP,
          }),
        ),
        createElement(
          "div",
          { key: "pocket", style: POCKET },
          createElement("div", {
            key: "pocket-bottom",
            "data-opening-animation-part": "pocket-bottom",
            style: POCKET_BOTTOM,
          }),
          createElement("div", {
            key: "pocket-left",
            "data-opening-animation-part": "pocket-left",
            style: POCKET_LEFT,
          }),
          createElement("div", {
            key: "pocket-right",
            "data-opening-animation-part": "pocket-right",
            style: POCKET_RIGHT,
          }),
        ),
        createElement(
          "div",
          {
            key: "seal",
            "data-opening-animation-part": "seal",
            className: SEAL,
            style: {
              ...SEAL_STYLE,
              // Centered on the flap's tip, which is where a wax seal closes an envelope.
              transform: "translate(-50%, -50%)",
            },
          },
          card.initials === ""
            ? createElement("span", {
                key: "motif",
                "aria-hidden": "true",
                style: {
                  width: "34%",
                  aspectRatio: "1",
                  borderRadius: "50%",
                  boxShadow: `inset 0 0 0 1px ${MIX(ON_ACCENT, 55, "transparent")}`,
                },
              })
            : createElement(
                "span",
                { key: "initials", style: { transform: "translateY(0.02em)" } },
                card.initials,
              ),
          createElement("span", {
            key: "ring",
            "aria-hidden": "true",
            className: SEAL_RING,
            style: {
              inset: "11%",
              boxShadow: `inset 0 0 0 1px ${MIX(ON_ACCENT, 40, "transparent")}`,
            },
          }),
        ),
      ),
      createElement(
        "div",
        {
          key: "hint",
          className: HINT,
          style: { animation: "inv-opening-hint 1400ms ease-out 480ms both" },
        },
        createElement("span", {
          key: "hint-rule",
          "aria-hidden": "true",
          className: HINT_RULE,
          style: { backgroundColor: MIX(DECOR, 75, "transparent") },
        }),
        createElement(
          "p",
          { key: "hint-line", className: HINT_LINE, style: { color: INK } },
          guestText(locale, "opening.tap"),
        ),
      ),
    ),
  );
}

/** Whether the guest asked the browser for reduced motion, which skips the animation entirely (L14.2). */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Whether this browser session already played this invitation; a browser that refuses storage answers "not yet". */
function readPlayed(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) !== null;
  } catch {
    // The animation is decoration: a browser with storage disabled still gets it, and nothing depends on the entry.
    return false;
  }
}

/** Remembers this invitation played in this browser session, so a reload shows the invitation directly (L14.2). */
function writePlayed(key: string): void {
  try {
    window.sessionStorage.setItem(key, "played");
  } catch {
    // Same as above: a refused write costs a second play, never the page.
  }
}
