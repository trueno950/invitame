import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { INITIAL_OPERATIONAL_SETTINGS } from "../../settings/domain/operational-settings";
import type { AnalyticsWindow } from "../domain/analytics-window";
import { InvalidAnalyticsWindowError } from "../domain/analytics-window";
import type {
  SiteActivityCounts,
  SiteActivityRepository,
  SiteActivitySource,
} from "./site-activity";
import { SITE_ACTIVITY_READER, SITE_ACTIVITY_REPOSITORY } from "./site-activity";
import { GetAdminSiteActivityUseCase, RecordSiteActivityUseCase } from "./site-activity.use-cases";

// Opening counters of the landing and of the public chooser (T8; S8). The ports are in-memory fakes, so this suite owns
// the rule: one opening increments today's row of the source the request named, and the administrator reads every day
// of the window once, ascending, with zeros where nothing was opened — aperturas, never people (L12). The SQL, the
// zone's day cut, and the check constraint are proved in the `*.db-spec.ts` suite.

/** 2026-11-29 02:00 UTC is 2026-11-28 in Ciudad de México. */
const NOW = new Date("2026-11-29T02:00:00.000Z");

class FakeSiteActivityRepository implements SiteActivityRepository {
  readonly increments: Array<{ source: SiteActivitySource; at: Date }> = [];
  readonly windows: Array<{ from: string; to: string }> = [];
  readonly days = new Map<string, SiteActivityCounts>();
  fail = false;

  async increment(source: SiteActivitySource, at: Date): Promise<void> {
    if (this.fail) {
      throw new Error("counter unavailable");
    }
    this.increments.push({ source, at });
  }

  async aperturesByDay(window: AnalyticsWindow): Promise<Map<string, SiteActivityCounts>> {
    this.windows.push({ from: window.from, to: window.to });
    return new Map(this.days);
  }
}

describe("recording one opening of a site page (T8; S8)", () => {
  it("counts a landing opening at the instant of the request", async () => {
    const activity = new FakeSiteActivityRepository();

    await new RecordSiteActivityUseCase(activity, () => NOW).execute({ source: "LANDING_VIEW" });

    assert.deepEqual(activity.increments, [{ source: "LANDING_VIEW", at: NOW }]);
  });

  it("keeps the two pages apart", async () => {
    const activity = new FakeSiteActivityRepository();
    const record = new RecordSiteActivityUseCase(activity, () => NOW);

    await record.execute({ source: "CHOOSER_VIEW" });
    await record.execute({ source: "CHOOSER_VIEW" });
    await record.execute({ source: "LANDING_VIEW" });

    assert.deepEqual(
      activity.increments.map((increment) => increment.source),
      ["CHOOSER_VIEW", "CHOOSER_VIEW", "LANDING_VIEW"],
    );
  });

  it("hands a counter failure to its caller, which logs it instead of answering it", async () => {
    const activity = new FakeSiteActivityRepository();
    activity.fail = true;

    await assert.rejects(
      new RecordSiteActivityUseCase(activity, () => NOW).execute({ source: "LANDING_VIEW" }),
      /counter unavailable/,
    );
    assert.deepEqual(activity.increments, []);
  });

  it("names the ports the invitations module declares", () => {
    assert.equal(typeof SITE_ACTIVITY_REPOSITORY, "symbol");
    assert.equal(typeof SITE_ACTIVITY_READER, "symbol");
  });
});

describe("the administrator's site aperturas (T8; S8)", () => {
  it("answers every day of the window once, ascending, with zeros where nothing was opened", async () => {
    const activity = new FakeSiteActivityRepository();
    activity.days.set("2026-11-28", { landing: 4, chooser: 1 });

    const read = await new GetAdminSiteActivityUseCase(activity, () => NOW).execute({
      from: "2026-11-27",
      to: "2026-11-28",
    });

    assert.deepEqual(read, {
      days: [
        { day: "2026-11-27", landing: 0, chooser: 0 },
        { day: "2026-11-28", landing: 4, chooser: 1 },
      ],
    });
    assert.deepEqual(activity.windows, [{ from: "2026-11-27", to: "2026-11-28" }]);
  });

  it("fills a whole empty window with zeros instead of answering nothing", async () => {
    const activity = new FakeSiteActivityRepository();

    const read = await new GetAdminSiteActivityUseCase(activity, () => NOW).execute({
      from: "2026-11-26",
      to: "2026-11-28",
    });

    assert.deepEqual(read.days, [
      { day: "2026-11-26", landing: 0, chooser: 0 },
      { day: "2026-11-27", landing: 0, chooser: 0 },
      { day: "2026-11-28", landing: 0, chooser: 0 },
    ]);
  });

  it("reads the configured default window when the request names neither bound", async () => {
    const activity = new FakeSiteActivityRepository();
    const settings = {
      current: async () => ({
        ...INITIAL_OPERATIONAL_SETTINGS,
        analyticsDefaultWindowDays: 7,
        updatedAt: new Date(0),
      }),
    };

    const read = await new GetAdminSiteActivityUseCase(activity, () => NOW, settings).execute({
      from: null,
      to: null,
    });

    assert.equal(read.days.length, 7);
    assert.equal(read.days[0]?.day, "2026-11-22");
    assert.equal(read.days.at(-1)?.day, "2026-11-28");
  });

  it("refuses a reversed or over-wide window before reading anything", async () => {
    const activity = new FakeSiteActivityRepository();
    const read = new GetAdminSiteActivityUseCase(activity, () => NOW);

    await assert.rejects(
      read.execute({ from: "2026-11-28", to: "2026-11-27" }),
      InvalidAnalyticsWindowError,
    );
    await assert.rejects(
      read.execute({ from: "2026-06-01", to: "2026-11-28" }),
      InvalidAnalyticsWindowError,
    );
    assert.deepEqual(activity.windows, []);
  });
});
