import {
  INITIAL_OPERATIONAL_SETTINGS_READER,
  type OperationalSettingsReader,
} from "../../settings/application/operational-settings";
import type { AnalyticsClock } from "./admin-analytics";
import { type AdminAnalyticsQuery, windowOfRequest } from "./admin-analytics.use-cases";
import type { SiteActivityClock, SiteActivityRepository } from "./site-activity";
import type { SiteActivitySource } from "../domain/site-activity";

// The opening counters of the landing and of the public chooser (T8; S8, L4, L8 «8 si»). Two use cases and nothing
// else: the web server's one counted write, which the pages never wait for, and the administrator's bounded read, which
// fills every day of the window with zeros exactly like the invitation aperturas so the table never has a gap to guess.
//
// The read resolves its window with the same rule as the other analytics reads — the configured default ending today in
// Ciudad de México, never wider than ninety days, never reversed — so a page asks one question and every card answers
// the same period.

/** One opening to count: which of the two anonymous pages the web server served. */
export interface RecordSiteActivityInput {
  source: SiteActivitySource;
}

/**
 * Counts one served opening of the landing or of the chooser. The web server's request awaits this write and the page
 * that started it does not: the web call is fire-and-forget and logs its own failure, so a visitor's page is identical
 * whether the counter is healthy or not (S8). The rejection is deliberately not swallowed here, so the route answers it
 * and a test can observe it.
 */
export class RecordSiteActivityUseCase {
  constructor(
    private readonly activity: SiteActivityRepository,
    private readonly now: SiteActivityClock = () => new Date(),
  ) {}

  async execute(input: RecordSiteActivityInput): Promise<void> {
    await this.activity.increment(input.source, this.now());
  }
}

/** The site aperturas read: every day of the window, the landing and the chooser counted separately (S8). */
export interface AdminSiteActivity {
  days: Array<{ day: string; landing: number; chooser: number }>;
}

/**
 * `GET /admin/analytics/site-activity`: how many times the landing and the public chooser were opened in each day of the
 * window (S8). Both counts are aperturas, never people (L12), and a day with nothing opened answers a zero, so the page
 * shows the whole window.
 */
export class GetAdminSiteActivityUseCase {
  constructor(
    private readonly activity: SiteActivityRepository,
    private readonly now: AnalyticsClock = () => new Date(),
    // The configured default window (M9 T13; S5, S8), read on every request: the ninety-day maximum stays fixed.
    private readonly settings: OperationalSettingsReader = INITIAL_OPERATIONAL_SETTINGS_READER,
  ) {}

  async execute(query: AdminAnalyticsQuery): Promise<AdminSiteActivity> {
    const window = await windowOfRequest(query, this.settings, this.now);
    const byDay = await this.activity.aperturesByDay(window);

    return {
      days: window.days.map((day) => ({
        day,
        landing: byDay.get(day)?.landing ?? 0,
        chooser: byDay.get(day)?.chooser ?? 0,
      })),
    };
  }
}
