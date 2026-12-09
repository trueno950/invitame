// The two anonymous pages whose openings are counted (T8; S8, L4, L8 «8 si»). The owner approved the smallest fill the
// conversion audit named: the landing and the public chooser at `/crear`. Nothing else is counted, because every other
// page of the product either needs an account or already counts itself per invitation (`InvitationView`).
//
// A count is an «apertura»: one served page, reloads included, reported as an opening and never as a person (L12). The
// table stores no visitor identifier — no IP, user agent, referrer, cookie, session, or token — so two openings of the
// same page by one visitor are two aperturas, which is exactly what the copy promises.

/** The counted pages: the landing and the public chooser. Stored verbatim, so the enum carries the same two values. */
export const SITE_ACTIVITY_SOURCES = ["LANDING_VIEW", "CHOOSER_VIEW"] as const;

/** One counted page of the site (S8). */
export type SiteActivitySource = (typeof SITE_ACTIVITY_SOURCES)[number];

/**
 * Whether a value is one of the two allowed sources. The DTO refuses anything else at the transport boundary and the
 * use case owns the same allow-list, so a value outside it can never reach the counter even from another caller.
 */
export function isSiteActivitySource(value: unknown): value is SiteActivitySource {
  return typeof value === "string" && (SITE_ACTIVITY_SOURCES as readonly string[]).includes(value);
}
