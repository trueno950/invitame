import type { RendererField } from "./renderer-contract";

/**
 * The content fields of the wedding line (S4), from `design/elegant-line/05-datos-por-ocasion.html`. A wedding
 * announces the couple in two names and happens in two places: the ceremony and the reception, each with its
 * own place, address, and time. The dress code, the message, and who confirms attendance are required. The two
 * families, the wedding sponsors, the gift registry, the main photo, and the hashtag are optional, and the
 * lists are one bounded text field with one name per line.
 *
 * The list belongs to the occasion, not to a layout: «Papelería en capas» declares exactly these fields
 * (`wedding-stationery-01.renderer.ts`), so the version schema the seed publishes stayed valid when the
 * wedding «Arco y foto» and «Ornamental» layouts were removed (T3; S4).
 */
export const WEDDING_CONTENT_FIELDS: readonly RendererField[] = [
  { name: "coupleNameOne", type: "string", essential: true },
  { name: "coupleNameTwo", type: "string", essential: true },
  { name: "date", type: "string", essential: true },
  { name: "ceremonyPlace", type: "string" },
  { name: "ceremonyAddress", type: "string" },
  { name: "ceremonyTime", type: "string" },
  { name: "receptionPlace", type: "string" },
  { name: "receptionAddress", type: "string" },
  { name: "receptionTime", type: "string" },
  { name: "dressCode", type: "string" },
  { name: "message", type: "string" },
  { name: "rsvpContact", type: "string" },
  { name: "firstFamilyParents", type: "string", presence: "optional" },
  { name: "secondFamilyParents", type: "string", presence: "optional" },
  { name: "weddingSponsors", type: "string", presence: "optional" },
  { name: "giftRegistry", type: "string", presence: "optional" },
  { name: "mainPhoto", type: "string", presence: "optional" },
  { name: "hashtag", type: "string", presence: "optional" },
];
