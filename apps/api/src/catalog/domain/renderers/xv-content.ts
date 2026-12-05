import type { RendererField } from "./renderer-contract";

/**
 * The content fields of the XV años line (S4), from `design/elegant-line/05-datos-por-ocasion.html`. A
 * fifteenth birthday announces the celebrant (never the age, which is always fifteen), the parents and the
 * honor sponsors, and happens in two places: the ceremony and the reception, each with its own place, address,
 * and time. The dress code, the message, and who confirms attendance are required; the chambelanes, the gift
 * registry, and the main photo are optional, and the lists are one bounded text field with one name per line.
 *
 * The list belongs to the occasion, not to a layout: «Papelería en capas» declares exactly these fields
 * (`xv-stationery-01.renderer.ts`), so the version schema the seed publishes stayed valid when the XV años
 * «Arco y foto» and «Ornamental» layouts were removed (T3; S4).
 */
export const XV_CONTENT_FIELDS: readonly RendererField[] = [
  { name: "celebrantName", type: "string", essential: true },
  { name: "date", type: "string", essential: true },
  { name: "parents", type: "string" },
  { name: "honorSponsors", type: "string" },
  { name: "ceremonyPlace", type: "string" },
  { name: "ceremonyAddress", type: "string" },
  { name: "ceremonyTime", type: "string" },
  { name: "receptionPlace", type: "string" },
  { name: "receptionAddress", type: "string" },
  { name: "receptionTime", type: "string" },
  { name: "dressCode", type: "string" },
  { name: "message", type: "string" },
  { name: "rsvpContact", type: "string" },
  { name: "chambelanes", type: "string", presence: "optional" },
  { name: "giftRegistry", type: "string", presence: "optional" },
  { name: "mainPhoto", type: "string", presence: "optional" },
];
