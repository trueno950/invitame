import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { InvitationFeaturesBlock } from "../../app/_components/invitation-features/invitation-features-block.ts";
import { WeddingEditorialRenderer } from "../../app/_components/renderers/wedding-editorial-01/wedding-editorial-renderer.ts";
import { WeddingScenesRenderer } from "../../app/_components/renderers/wedding-scenes-01/wedding-scenes-renderer.ts";
import { XVStationeryRenderer } from "../../app/_components/renderers/xv-stationery-01/xv-stationery-renderer.ts";
import { eventFactsFor } from "../invitation-features/event-facts.ts";
import { FEATURE_SECTION_IDS } from "../invitation-features/invitation-features.ts";
import { ELEGANT_THEMES } from "./elegant-themes.ts";
import { sampleFeaturesFor, SAMPLE_FEATURE_COMPONENT_KEYS } from "./sample-features.ts";
import { sampleContentFor } from "./samples.ts";
import { previewMarksFor } from "../customer/feature-plans.ts";
import type { CreatorPackage } from "../server/invitations-api.ts";

/*
 * The example invitation of the chooser (S5, T2): every guest-visible feature section of one occasion, filled
 * with neutral Spanish sample content that matches `samples.ts`, and none of it pointing outside the page —
 * the sample never sends a visitor to a payment, a playlist, or a camera, and it never frames a remote player.
 */

const ORIGIN = "https://invitame.mx";

/** The five occasions the fixed samples exist for, with the renderer key whose parser reads their content. */
const CATEGORIES = Object.keys(SAMPLE_FEATURE_COMPONENT_KEYS);

function rendered(html: string): readonly string[] {
  return [...html.matchAll(/(?:href|src)="([^"]*)"/g)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]],
  );
}

describe("the sample features of one occasion (S5)", () => {
  it("covers the five occasions with a fixed sample", () => {
    assert.deepEqual(CATEGORIES.sort(), [
      "baby-shower",
      "baptism",
      "birthday",
      "quinceanera",
      "wedding",
    ]);
    assert.equal(sampleFeaturesFor("graduacion", ORIGIN), undefined, "no sample, no example");
    assert.equal(sampleFeaturesFor("quinceanera", "not an origin"), undefined);
    assert.equal(sampleFeaturesFor("quinceanera", "https://invitame.mx/crear"), undefined);
  });

  for (const category of CATEGORIES) {
    it(`renders every feature section of the ${category} sample`, () => {
      const sample = sampleFeaturesFor(category, ORIGIN);

      assert.ok(sample !== undefined, category);

      const html = renderToStaticMarkup(
        createElement(InvitationFeaturesBlock, { features: sample.features, facts: sample.facts }),
      );

      for (const section of FEATURE_SECTION_IDS) {
        assert.match(html, new RegExp(`data-feature="${section}"`), `${category}: ${section}`);
      }
    });

    it(`sends no visitor outside the page from the ${category} sample`, () => {
      const sample = sampleFeaturesFor(category, ORIGIN);

      assert.ok(sample !== undefined, category);

      const html = renderToStaticMarkup(
        createElement(InvitationFeaturesBlock, { features: sample.features, facts: sample.facts }),
      );

      for (const url of rendered(html)) {
        assert.ok(
          url.startsWith(`${ORIGIN}/samples/`) ||
            url.startsWith("data:image/svg+xml") ||
            url.startsWith("/"),
          `${category}: ${url}`,
        );
      }
      assert.doesNotMatch(html, /<iframe/, `${category}: no remote player`);
      assert.doesNotMatch(
        html,
        /youtu|spotify\.com|wa\.me|maps\.google/,
        `${category}: no service`,
      );
    });

    it(`reads the facts of the ${category} sample from the content the layouts preview`, () => {
      const sample = sampleFeaturesFor(category, ORIGIN);
      const componentKey = SAMPLE_FEATURE_COMPONENT_KEYS[category] as string;
      const content = sampleContentFor(category, ORIGIN);

      assert.ok(sample !== undefined, category);
      assert.deepEqual(
        sample.facts,
        eventFactsFor(componentKey, content),
        `${category}: the same celebration the sample content names`,
      );
    });
  }

  it("names the same celebration the existing samples show", () => {
    const xv = sampleFeaturesFor("quinceanera", ORIGIN);
    const birthday = sampleFeaturesFor("birthday", ORIGIN);
    const shower = sampleFeaturesFor("baby-shower", ORIGIN);
    const wedding = sampleFeaturesFor("wedding", ORIGIN);
    const baptism = sampleFeaturesFor("baptism", ORIGIN);

    assert.equal(xv?.facts.date, "2027-08-14");
    assert.deepEqual(
      xv?.facts.places.map((place) => place.name),
      ["Parroquia de San Agustín", "Jardín de los Olivos"],
    );
    assert.match(xv?.facts.title ?? "", /Valentina/);
    assert.match(birthday?.facts.title ?? "", /Mateo/);
    assert.match(shower?.facts.title ?? "", /Sofía/);
    assert.match(wedding?.facts.title ?? "", /Ana Sofía/);
    assert.match(baptism?.facts.title ?? "", /Emilia/);
  });

  it("draws the sample photo the samples already ship, and no remote image", () => {
    const sample = sampleFeaturesFor("quinceanera", ORIGIN);

    assert.ok(sample !== undefined);
    assert.deepEqual(
      sample.features.gallery?.map((photo) => photo.url),
      [`${ORIGIN}/samples/quinceanera-valentina.svg`],
    );
    assert.equal(sample.features.music?.coverUrl, undefined, "no cover from a provider CDN");
    assert.equal(sample.features.livestream?.videoId, null, "no embed of a remote player");
  });
});

describe("the sample with the plan marks of the chooser (S5)", () => {
  const PACKAGES: readonly CreatorPackage[] = [
    {
      id: "pkg-basico",
      key: "basico",
      name: "Básico",
      description: null,
      currentPrice: { amountMinor: 29900, currency: "MXN" },
      includedFeatureKeys: ["COUNTDOWN", "ITINERARY", "MAP", "WHATSAPP", "CALENDAR"],
      durationDays: 30,
    },
    {
      id: "pkg-premium",
      key: "premium",
      name: "Premium",
      description: null,
      currentPrice: { amountMinor: 59900, currency: "MXN" },
      includedFeatureKeys: [
        "COUNTDOWN",
        "ITINERARY",
        "MAP",
        "WHATSAPP",
        "CALENDAR",
        "MUSIC",
        "GALLERY",
        "RSVP",
        "LODGING",
        "GUESTBOOK",
        "LIVESTREAM",
      ],
      durationDays: 90,
    },
    {
      id: "pkg-deluxe",
      key: "deluxe",
      name: "Deluxe",
      description: null,
      currentPrice: { amountMinor: 99900, currency: "MXN" },
      includedFeatureKeys: [
        "COUNTDOWN",
        "ITINERARY",
        "MAP",
        "WHATSAPP",
        "CALENDAR",
        "MUSIC",
        "GALLERY",
        "RSVP",
        "LODGING",
        "GUESTBOOK",
        "LIVESTREAM",
        "GIFT_REGISTRY",
        "GUEST_ALBUM",
        "QR_PASS",
      ],
      durationDays: 180,
    },
  ];

  it("locks the sections the chosen plan lacks and keeps the rest", () => {
    const sample = sampleFeaturesFor("quinceanera", ORIGIN);

    assert.ok(sample !== undefined);

    const features = {
      ...sample.features,
      previewMarks: previewMarksFor(PACKAGES, "pkg-premium", (id) => `/crear?paquete=${id}`),
    };
    const html = renderToStaticMarkup(
      createElement(InvitationFeaturesBlock, { features, facts: sample.facts }),
    );

    assert.match(html, />Incluido en Premium</);
    assert.match(html, />Disponible en Deluxe</);
    assert.match(html, /href="\/crear\?paquete=pkg-deluxe"/);
    assert.match(html, />Agregar</);
  });

  it("reads the facts of the design on screen, not of another design of the occasion", () => {
    // An occasion may publish two designs over one content contract (T2). The page passes the design it shows, so
    // «Editorial de lujo» previews with its own layout's parser and «Papelería en capas» with its own.
    const editorial = sampleFeaturesFor("wedding", ORIGIN, "wedding-editorial-01");
    const stationery = sampleFeaturesFor("wedding", ORIGIN, "wedding-stationery-01");
    const content = sampleContentFor("wedding", ORIGIN);

    assert.ok(editorial !== undefined && stationery !== undefined);
    assert.deepEqual(editorial.facts, eventFactsFor("wedding-editorial-01", content));
    assert.deepEqual(stationery.facts, eventFactsFor("wedding-stationery-01", content));
    // Both designs read the same content contract, so the sample's celebration is the same one either way.
    assert.deepEqual(editorial.facts, stationery.facts);
    assert.deepEqual(editorial.features, stationery.features);
    // A design the page cannot name still previews the occasion's reference layout, never a broken example.
    assert.deepEqual(sampleFeaturesFor("wedding", ORIGIN, "wedding-nope-01"), stationery);
  });

  it("renders the editorial example with the editorial layout's own chapters (T2; S1)", () => {
    const sample = sampleFeaturesFor("wedding", ORIGIN, "wedding-editorial-01");
    const content = sampleContentFor("wedding", ORIGIN);

    assert.ok(sample !== undefined);

    const html = renderToStaticMarkup(
      createElement(WeddingEditorialRenderer, {
        configuration: { componentKey: "wedding-editorial-01", theme: ELEGANT_THEMES[0] },
        content,
        features: sample.features,
      }),
    );

    assert.deepEqual(
      [...html.matchAll(/data-section="([^"]+)"/g)].map((match) => match[1]),
      [
        "cover",
        "features-part",
        "message",
        "family",
        "ceremony",
        "reception",
        "details",
        "gifts",
        "features",
        "rsvp",
        "closing",
      ],
    );
    assert.match(html, /data-feature="countdown"/);
  });

  it("renders the scenes example with the scenes layout's own scenes (T2; S1)", () => {
    const sample = sampleFeaturesFor("wedding", ORIGIN, "wedding-scenes-01");
    const content = sampleContentFor("wedding", ORIGIN);

    assert.ok(sample !== undefined);
    assert.deepEqual(sample.facts, eventFactsFor("wedding-scenes-01", content));

    const html = renderToStaticMarkup(
      createElement(WeddingScenesRenderer, {
        configuration: { componentKey: "wedding-scenes-01", theme: ELEGANT_THEMES[0] },
        content,
        features: sample.features,
      }),
    );

    assert.deepEqual(
      [...html.matchAll(/data-inv-scene="([^"]+)"/g)].map((match) => match[1]),
      [
        "opening",
        "hero",
        "music",
        "message",
        "family",
        "photos",
        "celebration",
        "details",
        "gifts",
        "features",
        "rsvp",
        "closing",
      ],
    );
    assert.match(html, /data-feature="countdown"/);
    assert.match(html, /data-skin="scenes"/);
  });

  it("reaches the invitation through a themed renderer with no code change", () => {
    const sample = sampleFeaturesFor("quinceanera", ORIGIN);
    const content = sampleContentFor("quinceanera", ORIGIN);

    assert.ok(sample !== undefined);

    const html = renderToStaticMarkup(
      createElement(XVStationeryRenderer, {
        configuration: { componentKey: "xv-stationery-01", theme: ELEGANT_THEMES[0] },
        content,
        features: {
          ...sample.features,
          previewMarks: previewMarksFor(PACKAGES, "pkg-premium", (id) => `/crear?paquete=${id}`),
        },
      }),
    );

    assert.match(html, /data-section="features"/);
    assert.match(html, />Incluido en Premium</);
    assert.match(html, />Disponible en Deluxe</);
    assert.match(html, /data-preview-locked=""/);
  });
});
