import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { after, before, describe, it } from "node:test";

import { Prisma, PrismaClient } from "@prisma/client";

import { requireLocalDatabaseUrl } from "../../../test/database";
import { PurgeInvitationViewsUseCase } from "../application/invitation-view-retention";
import { resolveAnalyticsWindow } from "../domain/analytics-window";
import { PrismaInvitationViewRepository } from "./prisma-invitation-view.repository";
import { PrismaSiteActivityRepository } from "./prisma-site-activity.repository";

// The opening counters of the landing and the public chooser on real PostgreSQL (T8; S8): the counted upsert of the two
// allow-listed sources, the Ciudad de México day cut, the check constraint that keeps a count non-negative, the daily
// read of the administrator's page, and the retention of the rows with the view rows. Every instant is explicit, so no
// assertion depends on the wall clock. Runs only through `pnpm --filter @invitame/api test:db` with an explicit
// DATABASE_URL.
//
// The table has no per-run key — a count belongs to a day and a source, not to a run — so this suite draws two days at
// random (one far older than the retention cutoff, one far newer), deletes those days' rows before it starts, and
// deletes them again when it finishes. A rerun, and a rerun that happens to draw the same days, therefore starts from
// the same state instead of counting a previous run's rows.

/** 2026-11-29 02:00 UTC is 2026-11-28 in Ciudad de México, so retention keeps days from 2026-08-30 on. */
const NOW = new Date("2026-11-29T02:00:00.000Z");
const RETENTION_CUTOFF = "2026-08-30";
const MILLISECONDS_PER_DAY = 86_400_000;

/** The UTC midnight of a day written `YYYY-MM-DD`, which is how a `DATE` column is addressed. */
function midnight(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/** The day a whole number of days after a day, for fixtures written independently of the API's own helpers. */
function dayAfter(day: string, days: number): string {
  return new Date(midnight(day).getTime() + days * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);
}

/** A random calendar day between two years, both ends included; 1970 to 1989 is always older than the cutoff. */
function randomDay(fromYear: number, toYear: number): string {
  const start = Date.UTC(fromYear, 0, 2);
  const end = Date.UTC(toYear, 11, 30);
  const days = Math.floor((end - start) / MILLISECONDS_PER_DAY);

  return new Date(start + randomInt(0, days) * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);
}

/** What a case throws to roll its transaction back: the retention command is table-wide and must not delete for real. */
class RolledBackPurge extends Error {}

describe("site activity on real PostgreSQL (T8; S8)", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: requireLocalDatabaseUrl() } } });
  const activity = new PrismaSiteActivityRepository(prisma);
  // One day older than every retention cutoff and one far in the future: no other suite and no other day of this run
  // can be confused with them, and the retention case keeps the future one.
  const oldDay = randomDay(1970, 1989);
  const recentDay = randomDay(2050, 2099);
  const days = [oldDay, dayAfter(recentDay, 0), dayAfter(recentDay, 1), dayAfter(recentDay, 2)];

  /** Deletes exactly this run's days, so a rerun observes the same rows it writes. */
  async function deleteOwnDays(client: PrismaClient = prisma): Promise<void> {
    await client.siteActivityDay.deleteMany({ where: { day: { in: days.map(midnight) } } });
  }

  before(async () => {
    await deleteOwnDays();
  });

  after(async () => {
    try {
      await deleteOwnDays();
    } finally {
      await prisma.$disconnect();
    }
  });

  /** The stored rows of one of the suite's days, as `[source, count]` pairs in the table's own order. */
  async function rowsOn(day: string, client: PrismaClient = prisma) {
    const rows = await client.$queryRaw<Array<{ source: string; count: number }>>(
      Prisma.sql`
        SELECT "source"::text AS "source", "count"
        FROM "SiteActivityDay"
        WHERE "day" = ${day}::date
        ORDER BY "source"
      `,
    );

    return rows.map((row) => [row.source, row.count]);
  }

  describe("the counted upsert", () => {
    it("counts two openings of one page as one row of two and keeps the two pages apart", async () => {
      const at = new Date(`${recentDay}T12:00:00.000Z`);

      await activity.increment("LANDING_VIEW", at);
      await activity.increment("LANDING_VIEW", at);
      await activity.increment("CHOOSER_VIEW", at);

      assert.deepEqual(await rowsOn(recentDay), [
        ["CHOOSER_VIEW", 1],
        ["LANDING_VIEW", 2],
      ]);
    });

    it("cuts the day at Ciudad de México midnight, not at UTC midnight", async () => {
      // The instant is 05:59:59.999 UTC of this day, which is still the previous one in the zone; one millisecond later
      // the zone's day has changed. Both writes land on days no other case of this suite writes.
      const base = dayAfter(recentDay, 2);
      const earlier = dayAfter(recentDay, 1);

      await activity.increment("LANDING_VIEW", new Date(`${base}T05:59:59.999Z`));
      await activity.increment("LANDING_VIEW", new Date(`${base}T06:00:00.000Z`));

      assert.deepEqual(await rowsOn(earlier), [["LANDING_VIEW", 1]]);
      assert.deepEqual(await rowsOn(base), [["LANDING_VIEW", 1]]);
    });

    it("refuses a negative count", async () => {
      await assert.rejects(
        prisma.siteActivityDay.update({
          where: {
            day_source: { day: midnight(recentDay), source: "LANDING_VIEW" },
          },
          data: { count: -1 },
        }),
        /SiteActivityDay_count_non_negative/,
      );
      assert.deepEqual(
        await rowsOn(recentDay),
        [
          ["CHOOSER_VIEW", 1],
          ["LANDING_VIEW", 2],
        ],
        "a refused write leaves the counted rows as they were",
      );
    });
  });

  describe("the administrator's read", () => {
    it("answers each counted day of the window once, with both pages", async () => {
      const window = resolveAnalyticsWindow({ from: recentDay, to: recentDay }, NOW);

      const byDay = await activity.aperturesByDay(window);

      assert.deepEqual([...byDay], [[recentDay, { landing: 2, chooser: 1 }]]);
    });
  });

  describe("the retention command", () => {
    it("deletes the rows older than the cutoff, keeps the kept ones, and rolls the table-wide run back", async () => {
      // A row of an older day than the cutoff, written by this run, and the recent row the command must keep.
      await activity.increment("CHOOSER_VIEW", new Date(`${oldDay}T12:00:00.000Z`));
      assert.deepEqual(await rowsOn(oldDay), [["CHOOSER_VIEW", 1]]);

      await assert.rejects(
        prisma.$transaction(async (transaction) => {
          const inTransaction = transaction as unknown as PrismaClient;
          const purge = new PurgeInvitationViewsUseCase(
            new PrismaInvitationViewRepository(inTransaction),
            new PrismaSiteActivityRepository(inTransaction),
            () => NOW,
          );
          /** Every suite's site rows older than the cutoff, read in the transaction that is about to delete them. */
          const olderSiteRows = async () => {
            const rows = await inTransaction.$queryRaw<Array<{ count: number }>>(Prisma.sql`
              SELECT count(*)::int AS "count" FROM "SiteActivityDay" WHERE "day" < ${RETENTION_CUTOFF}::date
            `);

            return rows[0]?.count ?? 0;
          };
          /** Every suite's view rows older than the cutoff, read in the same transaction. */
          const olderViewRows = async () => {
            const rows = await inTransaction.$queryRaw<Array<{ count: number }>>(Prisma.sql`
              SELECT count(*)::int AS "count" FROM "InvitationView" WHERE "day" < ${RETENTION_CUTOFF}::date
            `);

            return rows[0]?.count ?? 0;
          };

          const viewsToDelete = await olderViewRows();
          const siteToDelete = await olderSiteRows();
          assert.ok(siteToDelete >= 1, "this run's older site row is older than the cutoff");

          assert.deepEqual(await purge.execute({ dryRun: true }), {
            dryRun: true,
            deletedViews: viewsToDelete,
            deletedSiteActivity: siteToDelete,
          });
          assert.deepEqual(
            await rowsOn(oldDay, inTransaction),
            [["CHOOSER_VIEW", 1]],
            "a dry run deletes nothing",
          );

          assert.deepEqual(await purge.execute({ dryRun: false }), {
            dryRun: false,
            deletedViews: viewsToDelete,
            deletedSiteActivity: siteToDelete,
          });
          // Both tables lose exactly the rows older than the cutoff: the older site day goes and the kept days stay.
          assert.deepEqual(await rowsOn(oldDay, inTransaction), []);
          assert.deepEqual(await rowsOn(recentDay, inTransaction), [
            ["CHOOSER_VIEW", 1],
            ["LANDING_VIEW", 2],
          ]);
          assert.equal(await olderSiteRows(), 0);

          // Idempotent: the same command on the same day deletes nothing the second time.
          assert.deepEqual(await purge.execute({ dryRun: false }), {
            dryRun: false,
            deletedViews: 0,
            deletedSiteActivity: 0,
          });

          throw new RolledBackPurge();
        }),
        RolledBackPurge,
      );

      // Rolled back: the table holds exactly what this run wrote, so the table-wide command deleted nothing for real.
      assert.deepEqual(await rowsOn(oldDay), [["CHOOSER_VIEW", 1]]);
    });
  });
});
