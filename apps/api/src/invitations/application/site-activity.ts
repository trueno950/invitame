import type { AnalyticsDay, AnalyticsWindow } from "../domain/analytics-window";
import type { SiteActivitySource } from "../domain/site-activity";

// The domain's two sources are re-exported here, so a caller of this module's ports names one type and never imports the
// domain for it.
export type { SiteActivitySource } from "../domain/site-activity";

// The opening counters of the landing and of the public chooser (T8; S8, L4, L8 «8 si»). This module owns the table and
// therefore declares its ports: one counted upsert the web server's request runs, one bounded read for the
// administrator's page, and the two retention statements `pnpm analytics:retention` runs with the view purge.
//
// The capability lives in this module's analytics slice because it is read on `/admin/analitica` next to the invitation
// aperturas, shares the `America/Mexico_City` day window and the ninety-day retention of
// `domain/analytics-window.ts`, and is purged by the same command. A separate module would have to import this
// module's day rules — another module's domain — or duplicate them, which is why the table, its one adapter, and its
// narrow route live here instead. It has no relation to `Invitation`: no foreign key, no slug, and no owner.

/** One day's opened pages: the landing and the chooser counted separately, so a page can never hide behind the total. */
export interface SiteActivityCounts {
  landing: number;
  chooser: number;
}

/**
 * The table's two sides, owned by this module. `increment` is one `INSERT … ON CONFLICT ("day", "source") DO UPDATE SET
 * count = count + 1`, with the day computed in SQL from `at` in `America/Mexico_City`; `aperturesByDay` is one
 * bounded range read of a window, keyed by the day the API names.
 */
export interface SiteActivityRepository {
  /** Counts one opening of one page at the given instant. */
  increment(source: SiteActivitySource, at: Date): Promise<void>;

  /** The counted pages of every day the table has inside the window, keyed by day; an empty map when it has none. */
  aperturesByDay(window: AnalyticsWindow): Promise<Map<AnalyticsDay, SiteActivityCounts>>;
}

export const SITE_ACTIVITY_REPOSITORY = Symbol("SiteActivityRepository");
export const SITE_ACTIVITY_READER = Symbol("SiteActivityReader");

/** The maintenance side of `SiteActivityDay`: one bounded count and one bounded delete, both by day. */
export interface SiteActivityRetentionRepository {
  /** How many rows are older than the given day; a dry run reports this and deletes nothing. */
  countOlderThan(day: AnalyticsDay): Promise<number>;

  /** Deletes the rows older than the given day and answers how many it deleted. */
  deleteOlderThan(day: AnalyticsDay): Promise<number>;
}

export const SITE_ACTIVITY_RETENTION_REPOSITORY = Symbol("SiteActivityRetentionRepository");

/** The instant an opening is counted at; injectable so a suite observes the day boundary without the wall clock. */
export type SiteActivityClock = () => Date;
