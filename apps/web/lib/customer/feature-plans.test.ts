import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type {
  FeaturePreviewMark,
  FeatureSectionId,
} from "../invitation-features/invitation-features.ts";
import type { CreatorPackage } from "../server/invitations-api.ts";
import {
  FEATURE_SECTIONS,
  featureTiers,
  HOST_ONLY_FEATURE_KEYS,
  hostOnlyFeatures,
  previewMarksFor,
} from "./feature-plans.ts";

/*
 * The plan tier of one feature is data (S5, S6; AGENTS.md): the cheapest package whose `includedFeatureKeys` holds
 * the key, read by price and never by package name. These cases pin the three rules the summary and the example
 * invitation depend on — cheapest first, unpriced after priced, and input order for a tie — plus the marks the
 * example invitation draws and the host-only list that sits beside it.
 */

const BASIC_KEYS = [
  "COUNTDOWN",
  "ITINERARY",
  "MAP",
  "WHATSAPP",
  "CALENDAR",
  "OPENING_ANIMATION",
  "ENGLISH_INVITATION",
];
const PREMIUM_KEYS = [
  ...BASIC_KEYS,
  "MUSIC",
  "GALLERY",
  "RSVP",
  "LODGING",
  "GUESTBOOK",
  "LIVESTREAM",
  "CO_HOSTS",
];
const DELUXE_KEYS = [
  ...PREMIUM_KEYS,
  "GIFT_REGISTRY",
  "GUEST_ALBUM",
  "GUEST_LIST",
  "QR_PASS",
  "PASSWORD_PROTECTION",
  "WHATSAPP_REMINDERS",
];

function registered(
  id: string,
  name: string,
  amountMinor: number | null,
  includedFeatureKeys: readonly string[],
): CreatorPackage {
  return {
    id,
    key: id.replace(/^pkg-/, ""),
    name,
    description: null,
    currentPrice: amountMinor === null ? null : { amountMinor, currency: "MXN" },
    includedFeatureKeys: [...includedFeatureKeys],
    // The catalog projection carries the package's life in days; no rule here reads it.
    durationDays: 30,
  };
}

const BASIC = registered("pkg-basico", "Básico", 29900, BASIC_KEYS);
const PREMIUM = registered("pkg-premium", "Premium", 59900, PREMIUM_KEYS);
const DELUXE = registered("pkg-deluxe", "Deluxe", 99900, DELUXE_KEYS);

const PACKAGES = [BASIC, PREMIUM, DELUXE] as const;

describe("the catalog feature key of each block section (S5)", () => {
  it("maps every guest-visible feature to its section id", () => {
    const sections: ReadonlyArray<readonly [string, FeatureSectionId]> = [
      ["COUNTDOWN", "countdown"],
      ["ITINERARY", "itinerary"],
      ["MAP", "map"],
      ["WHATSAPP", "whatsapp"],
      ["MUSIC", "music"],
      ["GALLERY", "gallery"],
      ["RSVP", "rsvp"],
      ["LODGING", "lodging"],
      ["GUESTBOOK", "guestbook"],
      ["LIVESTREAM", "livestream"],
      ["GIFT_REGISTRY", "gift-registry"],
      ["GUEST_ALBUM", "guestAlbum"],
      ["QR_PASS", "pass"],
    ];

    for (const [key, section] of sections) {
      assert.equal(FEATURE_SECTIONS[key], section, key);
    }
  });

  it("gives the host-only features no section inside the invitation", () => {
    for (const key of HOST_ONLY_FEATURE_KEYS) {
      assert.equal(FEATURE_SECTIONS[key], null, key);
    }
    assert.equal(
      FEATURE_SECTIONS.CALENDAR,
      null,
      "the calendar is always on, never a catalog tier",
    );
  });
});

describe("the tier of each feature (S5)", () => {
  it("picks the cheapest package and never a package name", () => {
    // A cheaper plan that arrives last, under a key no other package grants the feature from.
    const promo = registered("pkg-promo", "Promo", 19900, ["MUSIC"]);
    const tiers = featureTiers([DELUXE, PREMIUM, BASIC, promo]);

    assert.equal(tiers.get("MUSIC")?.id, "pkg-promo");
    assert.equal(tiers.get("COUNTDOWN")?.id, "pkg-basico");
    assert.equal(tiers.get("GIFT_REGISTRY")?.id, "pkg-deluxe");
  });

  it("ranks an unpriced package after every priced one", () => {
    const unpriced = registered("pkg-borrador", "Borrador", null, ["GALLERY", "GUEST_ALBUM"]);
    const tiers = featureTiers([unpriced, BASIC, PREMIUM]);

    assert.equal(tiers.get("GALLERY")?.id, "pkg-premium", "a priced package wins");
    assert.equal(tiers.get("GUEST_ALBUM")?.id, "pkg-borrador", "the only tier is still the tier");
  });

  it("keeps the input order when two packages cost the same", () => {
    const first = registered("pkg-uno", "Uno", 59900, ["RSVP"]);
    const second = registered("pkg-dos", "Dos", 59900, ["RSVP"]);
    const tiers = featureTiers([first, second]);

    assert.equal(tiers.get("RSVP")?.id, "pkg-uno");
    assert.equal(featureTiers([second, first]).get("RSVP")?.id, "pkg-dos");
  });

  it("leaves a feature no package grants without a tier", () => {
    assert.equal(featureTiers([BASIC]).get("QR_PASS"), undefined);
    assert.equal(featureTiers([]).size, 0);
  });
});

describe("the preview marks of the example invitation (S5)", () => {
  const unlockHref = (packageId: string) => `/crear?paquete=${packageId}`;

  it("marks every section of a plan when no plan is chosen", () => {
    const marks = previewMarksFor(PACKAGES, undefined, unlockHref);

    assert.deepEqual(marks.countdown, {
      name: "Cuenta regresiva",
      label: "Incluido en Básico",
      locked: false,
    });
    assert.deepEqual(marks.music, {
      name: "Música",
      label: "Incluido en Premium",
      locked: false,
    });
    assert.deepEqual(marks["gift-registry"], {
      name: "Mesa de regalos",
      label: "Incluido en Deluxe",
      locked: false,
    });
    for (const mark of Object.values(marks)) {
      assert.notEqual(mark?.locked, true, "nothing is locked before a plan is chosen");
    }
  });

  it("locks the sections the chosen plan does not include", () => {
    const marks = previewMarksFor(PACKAGES, PREMIUM.id, unlockHref);

    assert.equal(marks.countdown?.locked, false);
    assert.equal(marks.music?.locked, false);
    assert.deepEqual(marks["gift-registry"], {
      name: "Mesa de regalos",
      label: "Deluxe",
      locked: true,
      unlockLabel: "Disponible en Deluxe",
      unlockHref: "/crear?paquete=pkg-deluxe",
      unlockActionLabel: "Agregar",
    });
    assert.equal(marks.pass?.locked, true);
    assert.equal(marks.guestAlbum?.locked, true);
    assert.equal(marks.rsvp?.locked, false);
  });

  it("locks nothing for the most complete plan", () => {
    const marks = previewMarksFor(PACKAGES, DELUXE.id, unlockHref);

    for (const mark of Object.values(marks)) {
      assert.notEqual(mark?.locked, true);
    }
  });

  it("marks no section for a host-only feature", () => {
    const marks: ReadonlyArray<FeaturePreviewMark | undefined> = Object.values(
      previewMarksFor(PACKAGES, BASIC.id, unlockHref),
    );
    const names = marks.flatMap((mark) => (mark === undefined ? [] : [mark.name]));

    for (const key of HOST_ONLY_FEATURE_KEYS) {
      assert.ok(!names.includes(key), key);
    }
    assert.ok(!names.includes("Coanfitriones"));
    assert.ok(!names.includes("Lista de invitados"));
  });

  it("treats an unknown chosen plan as no choice", () => {
    const marks = previewMarksFor(PACKAGES, "pkg-desconocido", unlockHref);

    for (const mark of Object.values(marks)) {
      assert.notEqual(mark?.locked, true);
    }
  });
});

describe("the host-only features beside the invitation (S6, S7)", () => {
  it("lists every labelled host-only feature with its tier and whether the plan includes it", () => {
    const list = hostOnlyFeatures(PACKAGES, PREMIUM.id);
    const byKey = new Map(list.map((entry) => [entry.featureKey, entry]));

    assert.deepEqual(byKey.get("CO_HOSTS"), {
      featureKey: "CO_HOSTS",
      label: "Coanfitriones",
      planName: "Premium",
      included: true,
    });
    assert.deepEqual(byKey.get("GUEST_LIST"), {
      featureKey: "GUEST_LIST",
      label: "Lista de invitados",
      planName: "Deluxe",
      included: false,
    });
    assert.deepEqual(byKey.get("ENGLISH_INVITATION"), {
      featureKey: "ENGLISH_INVITATION",
      label: "Invitación en inglés",
      planName: "Básico",
      included: true,
    });
    assert.equal(byKey.get("WHATSAPP_REMINDERS"), undefined, "a key without a label is not listed");
    assert.equal(list.length, 5);
  });

  it("claims nothing is included before a plan is chosen", () => {
    const list = hostOnlyFeatures(PACKAGES, undefined);

    assert.equal(list.length, 5);
    for (const entry of list) {
      assert.equal(entry.included, false, entry.featureKey);
      assert.ok(entry.planName !== null, entry.featureKey);
    }
  });
});
