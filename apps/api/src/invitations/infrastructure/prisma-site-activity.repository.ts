import { Prisma, type PrismaClient } from "@prisma/client";

import type { AnalyticsDay, AnalyticsWindow } from "../domain/analytics-window";
import { ANALYTICS_TIME_ZONE } from "../domain/analytics-window";
import type { SiteActivitySource } from "../domain/site-activity";
import type {
  SiteActivityCounts,
  SiteActivityRepository,
  SiteActivityRetentionRepository,
} from "../application/site-activity";

// The `SiteActivityDay` table on PostgreSQL (T8; S8): the one counted upsert of an opened anonymous page, the one bounded
// read of the administrator's window, and the two statements of the retention command. This adapter is the only writer of
// the table, so the counting rule and the retention rule each have one implementation.
//
// The day is computed in SQL, never in JavaScript: `at AT TIME ZONE 'America/Mexico_City'` asks PostgreSQL's own zone
// database for the calendar day, so the same request counts in the same row whatever zone the API process runs in. The
// instant comes from the use case's clock instead of `now()` only so a suite can observe the zone's midnight exactly; in
// production it is the request's own instant. Nothing about the visitor is read or written here.

export class PrismaSiteActivityRepository
  implements SiteActivityRepository, SiteActivityRetentionRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * One opening: insert the pair with a count of one, or increment the row that already exists. The primary key is the
   * conflict target, so a retry and two concurrent requests both add one and never duplicate a row (S8).
   */
  async increment(source: SiteActivitySource, at: Date): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO "SiteActivityDay" ("day", "source", "count")
      VALUES (
        (${at}::timestamptz AT TIME ZONE ${ANALYTICS_TIME_ZONE})::date,
        ${source}::"SiteActivitySource",
        1
      )
      ON CONFLICT ("day", "source")
      DO UPDATE SET "count" = "SiteActivityDay"."count" + 1
    `);
  }

  /** The counted pages of every day inside the window, in one range read over the primary key's leading column. */
  async aperturesByDay(window: AnalyticsWindow): Promise<Map<AnalyticsDay, SiteActivityCounts>> {
    const rows = await this.prisma.$queryRaw<Array<{ day: string; source: string; count: number }>>(
      Prisma.sql`
        SELECT to_char("day", 'YYYY-MM-DD') AS "day", "source"::text AS "source", "count"
        FROM "SiteActivityDay"
        WHERE "day" >= ${window.from}::date AND "day" <= ${window.to}::date
        ORDER BY "day", "source"
      `,
    );

    const byDay = new Map<AnalyticsDay, SiteActivityCounts>();
    for (const row of rows) {
      const counts = byDay.get(row.day) ?? { landing: 0, chooser: 0 };
      if (row.source === "LANDING_VIEW") {
        counts.landing = row.count;
      } else if (row.source === "CHOOSER_VIEW") {
        counts.chooser = row.count;
      }
      byDay.set(row.day, counts);
    }

    return byDay;
  }

  /** How many rows the retention cutoff would delete; a dry run stops here. */
  async countOlderThan(day: AnalyticsDay): Promise<number> {
    const rows = await this.prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
      SELECT count(*)::int AS "count"
      FROM "SiteActivityDay"
      WHERE "day" < ${day}::date
    `);

    return rows[0]?.count ?? 0;
  }

  /** Deletes the rows older than the cutoff and answers how many it deleted, in one statement (S8). */
  async deleteOlderThan(day: AnalyticsDay): Promise<number> {
    return this.prisma.$executeRaw(Prisma.sql`
      DELETE FROM "SiteActivityDay"
      WHERE "day" < ${day}::date
    `);
  }
}
