import type {
  FeaturePreviewMark,
  FeatureSectionId,
} from "../invitation-features/invitation-features.ts";
import { FEATURE_LABELS } from "../landing/pricing.ts";
import type { CreatorPackage } from "../server/invitations-api.ts";

/**
 * The plan behind every feature, read from the catalog and never from a package name (S5, S6; AGENTS.md). The whole
 * chooser depends on that rule: the example invitation marks a section with the plan that includes it, the summary
 * counts what the chosen plan grants, and the host-only list says which plan a feature beside the invitation needs.
 * None of it is written down per feature — a package that starts granting a key, or a catalog price that changes,
 * moves the tier with no code change at all.
 *
 * A tier is the cheapest package whose `includedFeatureKeys` holds the key: priced packages first and by ascending
 * current price, unpriced packages after every priced one, and the catalog's own order for a tie. A package's name is
 * data a human edits, so it never selects a tier.
 *
 * This module is data and pure functions only: it reads the catalog the page already fetched and answers the marks
 * the shared features block draws and the host-only features it lists beside the invitation.
 */

/**
 * The catalog feature key of each block section (S5). A key this map answers `null` for is granted by a package but
 * never drawn inside the invitation: either a host-only capability (the co-hosts, the guest list, the access code, the
 * English invitation, the opening animation, the WhatsApp reminders) or the calendar, which is always on and is not a
 * catalog feature at all.
 */
export const FEATURE_SECTIONS: Readonly<Record<string, FeatureSectionId | null>> = {
  COUNTDOWN: "countdown",
  ITINERARY: "itinerary",
  MAP: "map",
  WHATSAPP: "whatsapp",
  MUSIC: "music",
  GALLERY: "gallery",
  RSVP: "rsvp",
  LODGING: "lodging",
  GUESTBOOK: "guestbook",
  LIVESTREAM: "livestream",
  GIFT_REGISTRY: "gift-registry",
  GUEST_ALBUM: "guestAlbum",
  QR_PASS: "pass",
  // Host-only: the owner's own tools, listed beside the invitation and never inside it.
  CO_HOSTS: null,
  GUEST_LIST: null,
  PASSWORD_PROTECTION: null,
  ENGLISH_INVITATION: null,
  OPENING_ANIMATION: null,
  WHATSAPP_REMINDERS: null,
  // Always on for a published invitation, so it has no tier and no badge.
  CALENDAR: null,
};

/** The host-only feature keys, in the order the summary lists them (S6, S7). */
export const HOST_ONLY_FEATURE_KEYS = [
  "CO_HOSTS",
  "GUEST_LIST",
  "PASSWORD_PROTECTION",
  "ENGLISH_INVITATION",
  "OPENING_ANIMATION",
  "WHATSAPP_REMINDERS",
] as const;

/** The unlock action of a locked section: the words a visitor reads on the card (S5). */
export const PREVIEW_UNLOCK_ACTION_LABEL = "Agregar";

/** The badge an included section carries: «Incluido en Premium». */
export function includedPreviewLabel(planName: string): string {
  return `Incluido en ${planName}`;
}

/** The sentence a locked card states: «Disponible en Deluxe». */
export function lockedPreviewLabel(planName: string): string {
  return `Disponible en ${planName}`;
}

/**
 * Whether the candidate is a cheaper tier than the package already chosen: a priced package always beats an unpriced
 * one, a lower amount beats a higher one, and a tie keeps the package that arrived first, which is the catalog's own
 * order.
 */
function cheaperThan(candidate: CreatorPackage, current: CreatorPackage): boolean {
  if (candidate.currentPrice === null) {
    return false;
  }
  if (current.currentPrice === null) {
    return true;
  }

  return candidate.currentPrice.amountMinor < current.currentPrice.amountMinor;
}

/**
 * The cheapest package of each catalog feature key (S5), in the order the keys were first seen. A key no package grants
 * is absent, so a caller renders no badge for it instead of inventing a plan.
 */
export function featureTiers(
  packages: readonly CreatorPackage[],
): ReadonlyMap<string, CreatorPackage> {
  const tiers = new Map<string, CreatorPackage>();

  for (const item of packages) {
    for (const key of item.includedFeatureKeys) {
      const current = tiers.get(key);

      if (current === undefined || cheaperThan(item, current)) {
        tiers.set(key, item);
      }
    }
  }

  return tiers;
}

/**
 * The mark of every block section on the chooser's example invitation (S5). With no chosen plan every section carries
 * the badge of the plan that includes it; with a plan chosen, the sections it does not include become the locked card
 * whose action switches to the plan that grants them. A key without a section and a key without a Spanish label are
 * left out, so the preview never prints a raw key.
 */
export function previewMarksFor(
  packages: readonly CreatorPackage[],
  selectedPackageId: string | undefined,
  unlockHref: (packageId: string) => string,
): Readonly<Partial<Record<FeatureSectionId, FeaturePreviewMark>>> {
  const selected =
    selectedPackageId === undefined
      ? undefined
      : packages.find((item) => item.id === selectedPackageId);
  const marks: Partial<Record<FeatureSectionId, FeaturePreviewMark>> = {};

  for (const [key, plan] of featureTiers(packages)) {
    const section = FEATURE_SECTIONS[key];
    const name = FEATURE_LABELS[key];

    if (section === undefined || section === null || name === undefined || marks[section]) {
      continue;
    }

    if (selected === undefined || selected.includedFeatureKeys.includes(key)) {
      marks[section] = { name, label: includedPreviewLabel(plan.name), locked: false };
    } else {
      marks[section] = {
        name,
        label: plan.name,
        locked: true,
        unlockLabel: lockedPreviewLabel(plan.name),
        unlockHref: unlockHref(plan.id),
        unlockActionLabel: PREVIEW_UNLOCK_ACTION_LABEL,
      };
    }
  }

  return marks;
}

/** One host-only feature as the summary lists it: its words, the plan that grants it, and whether the chosen plan does. */
export interface HostOnlyFeature {
  readonly featureKey: string;
  /** The Spanish label of the key, from the one table the landing also prints (S4). */
  readonly label: string;
  /** The cheapest plan that grants it, or null when no package in the catalog does. */
  readonly planName: string | null;
  /** Whether the chosen plan grants it; false when no plan is chosen yet, so nothing is claimed on its behalf. */
  readonly included: boolean;
}

/**
 * The host-only features of the catalog, ready for the summary beside the invitation (S6, S7). A key without a Spanish
 * label is left out instead of being printed raw — the WhatsApp reminders are built but turned off, so no card promises
 * them until the owner turns them on.
 */
export function hostOnlyFeatures(
  packages: readonly CreatorPackage[],
  selectedPackageId: string | undefined,
): readonly HostOnlyFeature[] {
  const tiers = featureTiers(packages);
  const selected =
    selectedPackageId === undefined
      ? undefined
      : packages.find((item) => item.id === selectedPackageId);

  return HOST_ONLY_FEATURE_KEYS.flatMap((featureKey) => {
    const label = FEATURE_LABELS[featureKey];

    return label === undefined
      ? []
      : [
          {
            featureKey,
            label,
            planName: tiers.get(featureKey)?.name ?? null,
            included: selected?.includedFeatureKeys.includes(featureKey) === true,
          },
        ];
  });
}
