import {
  type AnalyticsDay,
  retentionCutoffDay,
  todayInAnalyticsZone,
} from "../domain/analytics-window";
import type { SiteActivityRetentionRepository } from "./site-activity";

// Retention of the analytics counters (M9 T11; S3, S7, L12; T8; S8): «90 días». The owner chose a command plus a
// scheduled Railway task, so the command has to be safe to run every day and safe to run twice: it deletes the rows whose
// day is older than the cutoff from both counted tables — the invitation openings and the anonymous site openings — and
// nothing else, and a dry run reports the same counts without deleting.
//
// The cutoff is the last day retention keeps — ninety days before today in `America/Mexico_City` — so a row of exactly
// ninety days stays and a row of ninety-one days goes. One cutoff serves both tables: they are the same retention window,
// and a second definition would be a second number to drift. Nothing is aggregated before it is deleted: the owner's
// answer was «se borran o se agregan», and the command takes the first.

/** The maintenance side of `InvitationView`: one bounded count and one bounded delete, both by day. */
export interface InvitationViewRetentionRepository {
  /** How many rows are older than the given day; a dry run reports this and deletes nothing. */
  countOlderThan(day: AnalyticsDay): Promise<number>;

  /** Deletes the rows older than the given day and answers how many it deleted. */
  deleteOlderThan(day: AnalyticsDay): Promise<number>;
}

export const INVITATION_VIEW_RETENTION_REPOSITORY = Symbol("InvitationViewRetentionRepository");

/** The instant retention is judged at; injectable so a suite observes the cutoff without the wall clock. */
export type RetentionClock = () => Date;

/** What one run did, or would do. Counts only: no invitation, slug, owner, or visitor is ever reported. */
export interface InvitationViewRetentionResult {
  dryRun: boolean;
  /** The view rows deleted, or the rows a dry run would delete. */
  deletedViews: number;
  /** The anonymous site openings deleted, or the rows a dry run would delete (T8; S8). */
  deletedSiteActivity: number;
}

/**
 * The retention command's use case (S3, S7, S8). It asks each port for one bounded operation and reports the counts, so
 * the command prints counts only and its exit code states whether it finished. A dry run calls the counts instead of the
 * deletes, which is why it cannot remove anything even if the cutoff is wrong. The same cutoff is applied to both tables,
 * so a run can never keep one counter longer than the other.
 */
export class PurgeInvitationViewsUseCase {
  constructor(
    private readonly views: InvitationViewRetentionRepository,
    private readonly siteActivity: SiteActivityRetentionRepository,
    private readonly now: RetentionClock = () => new Date(),
  ) {}

  async execute(options: { dryRun: boolean }): Promise<InvitationViewRetentionResult> {
    const cutoff = retentionCutoffDay(todayInAnalyticsZone(this.now()));
    const [deletedViews, deletedSiteActivity] = options.dryRun
      ? await Promise.all([
          this.views.countOlderThan(cutoff),
          this.siteActivity.countOlderThan(cutoff),
        ])
      : // One table after the other, so a failure names the table that failed. Each delete is idempotent: a run that
        // fails after the first leaves nothing inconsistent, and the next run purges whatever is still older.
        [await this.views.deleteOlderThan(cutoff), await this.siteActivity.deleteOlderThan(cutoff)];

    return { dryRun: options.dryRun, deletedViews, deletedSiteActivity };
  }
}
