"use client";

import { createElement, type ReactElement, useState } from "react";

import { guestText } from "../../../lib/i18n/guest-texts.ts";
import type { Locale } from "../../../lib/i18n/locale.ts";
import {
  LIVESTREAM_IFRAME_ALLOW,
  LIVESTREAM_IFRAME_SANDBOX,
  LIVESTREAM_IFRAME_TITLES,
} from "../../../lib/invitation-features/livestream.ts";
import { EDITORIAL_LIVESTREAM, EDITORIAL_TEXT_FACE } from "./editorial-skin.ts";
import { SCENES_LIVESTREAM, SCENES_TEXT_FACE } from "./scenes-skin.ts";
import type { FeatureSkin } from "./stationery-skin.ts";

/**
 * The player of a guest invitation (F9; L12.3, L12.4): a click-to-load facade, so nothing reaches the provider until the
 * guest taps it. Before the tap the island renders an ordinary link to the stream — the same link the fallback offers —
 * and the tap only swaps it for the frame, so a guest without client script still opens the transmission in a new tab.
 *
 * The frame is built from the address the block resolved (`https://www.youtube-nocookie.com/embed/<id>`), never from a
 * value a response supplied. It carries its accessible name, the sandbox playback needs and nothing else, and the lazy
 * loading of an image: no request of any kind leaves the page before the tap.
 */

const FACADE =
  "mt-3 flex aspect-video w-full items-center justify-center rounded-xl bg-(--inv-background) ring-1 ring-inset ring-(--inv-decoration-one)";
/** The play mark: the artboard's «▶» in a circle of the theme's surface, so it never relies on colour alone. */
const FACADE_PLAY =
  "flex size-14 items-center justify-center rounded-full bg-(--inv-surface) text-2xl leading-none text-(color:--inv-accent) ring-1 ring-inset ring-(--inv-accent)";
const FRAME = "mt-3 aspect-video w-full rounded-xl border-0 bg-(--inv-background)";
const CAPTION = "mt-2 text-sm leading-6 break-words text-(color:--inv-ink)";
const FALLBACK_LINK =
  "inline-flex min-h-11 min-w-11 items-center text-sm font-medium text-(color:--inv-accent) underline underline-offset-4";

export interface LivestreamPlayerIslandProps {
  /** The stream as the owner stored it, which the facade and the fallback open in a new tab (L12.4, L12.5). */
  readonly url: string;
  /** The only embed address this deployment frames, built from the strict video id (L12.3). */
  readonly embedUrl: string;
  /** The owner's note, shown under the player before and after the tap, or null when there is none. */
  readonly note: string | null;
  /** The locale the page renders (F14; L19.2): the facade, the frame's title, and the fallback link follow it. */
  readonly locale: Locale;
  /** The skin the insert asked for (S2): the editorial line draws its screen inside the insert's own frame. */
  readonly skin?: FeatureSkin;
}

export function LivestreamPlayerIsland({
  url,
  embedUrl,
  note,
  locale,
  skin,
}: LivestreamPlayerIslandProps): ReactElement {
  const [loaded, setLoaded] = useState(false);
  // The editorial screen lives inside the hairline frame the skin draws around it, so it carries no card of its own. The
  // scenes draw the cinema screen of their artboard, in the dark room the insert's own band already paints.
  const editorial = skin === "editorial";
  const scenes = skin === "scenes";
  const facade = editorial
    ? EDITORIAL_LIVESTREAM.facade
    : scenes
      ? SCENES_LIVESTREAM.facade
      : FACADE;
  const play = editorial
    ? EDITORIAL_LIVESTREAM.play
    : scenes
      ? SCENES_LIVESTREAM.play
      : FACADE_PLAY;
  const frame = editorial ? EDITORIAL_LIVESTREAM.frame : scenes ? SCENES_LIVESTREAM.frame : FRAME;
  const caption = editorial
    ? EDITORIAL_LIVESTREAM.caption
    : scenes
      ? SCENES_LIVESTREAM.caption
      : CAPTION;
  const captionStyle = editorial ? EDITORIAL_TEXT_FACE : scenes ? SCENES_TEXT_FACE : undefined;
  const fallback = scenes ? SCENES_LIVESTREAM.fallback : FALLBACK_LINK;

  return createElement(
    "div",
    // The facade state, never the embed address: nothing about the provider reaches the page before the tap.
    { "data-livestream-player": loaded ? "loaded" : "facade" },
    loaded
      ? createElement("iframe", {
          src: embedUrl,
          title: LIVESTREAM_IFRAME_TITLES[locale],
          className: frame,
          sandbox: LIVESTREAM_IFRAME_SANDBOX,
          allow: LIVESTREAM_IFRAME_ALLOW,
          allowFullScreen: true,
          referrerPolicy: "strict-origin-when-cross-origin",
          loading: "lazy",
        })
      : createElement(
          "a",
          {
            href: url,
            target: "_blank",
            rel: "noopener noreferrer",
            "aria-label": guestText(locale, "livestream.play"),
            className: facade,
            onClick: (event: { preventDefault: () => void }) => {
              event.preventDefault();
              setLoaded(true);
            },
          },
          createElement("span", { "aria-hidden": "true", className: play }, "▶"),
        ),
    note === null
      ? null
      : createElement(
          "p",
          { className: caption, ...(captionStyle === undefined ? {} : { style: captionStyle }) },
          note,
        ),
    createElement(
      "p",
      { className: caption, ...(captionStyle === undefined ? {} : { style: captionStyle }) },
      createElement(
        "a",
        { href: url, target: "_blank", rel: "noopener noreferrer", className: fallback },
        guestText(locale, "livestream.fallback"),
      ),
    ),
  );
}
