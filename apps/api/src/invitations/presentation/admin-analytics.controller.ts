import { Controller, Get, Inject, Query } from "@nestjs/common";

import { AdminOnly } from "../../auth/access-control/access-control";
import {
  GetAdminFunnelAnalyticsUseCase,
  GetAdminViewsAnalyticsUseCase,
} from "../application/admin-analytics.use-cases";
import { GetAdminSiteActivityUseCase } from "../application/site-activity.use-cases";
// The global ValidationPipe reads this class from emitted metadata, so it is a value import.
// biome-ignore lint/style/useImportType: the pipe needs the class at runtime.
import { AdminAnalyticsWindowDto } from "./dto/admin-analytics.dto";
import {
  type AdminFunnelAnalyticsResponse,
  type AdminSiteActivityResponse,
  type AdminViewsAnalyticsResponse,
  mapAdminAnalyticsError,
  toAdminFunnelAnalyticsResponse,
  toAdminSiteActivityResponse,
  toAdminViewsAnalyticsResponse,
} from "./admin-analytics.response";

/**
 * The administrator's analytics (M9 T11; S2, S3, S7, L12). `@AdminOnly()` on the class: the global guard answers 401
 * without an active session and 403 to a user whose stored role is not `ADMIN`, before any input is validated. Both
 * routes are read-only, bounded, and computed on read: only views have a table, while the funnel reads the columns the
 * invitation and payment rows already carry.
 *
 * - `GET /admin/analytics/views?from&to` → 200 `{ days: [{ day, public, guest }], topInvitations: [{ invitationId,
 *   slug, public, guest }] }`, every day of the window ascending with zeros filled in, and at most twenty invitations
 *   ordered by total views descending and then by slug.
 * - `GET /admin/analytics/funnel?from&to` → 200 `{ days: [{ day, draftsCreated, checkoutsStarted, paymentsApproved,
 *   firstPublications }] }` for the same window.
 * - `GET /admin/analytics/site-activity?from&to` → 200 `{ days: [{ day, landing, chooser }] }` for the same window
 *   (T8; S8): how many times the landing and the public chooser were opened, counted as aperturas and never as people.
 *
 * A day is the calendar day in `America/Mexico_City` and both bounds are `YYYY-MM-DD`. The window is the last thirty
 * days ending today when the request names neither bound, may not be reversed, and may hold at most ninety days; a
 * malformed day is 400 from the DTO, and a reversed or over-wide window is 400 `INVALID_ANALYTICS_WINDOW` from the use
 * case, both before any query.
 */
@AdminOnly()
@Controller("admin/analytics")
export class AdminAnalyticsController {
  constructor(
    @Inject(GetAdminViewsAnalyticsUseCase)
    private readonly getViews: GetAdminViewsAnalyticsUseCase,
    @Inject(GetAdminFunnelAnalyticsUseCase)
    private readonly getFunnel: GetAdminFunnelAnalyticsUseCase,
    @Inject(GetAdminSiteActivityUseCase)
    private readonly getSiteActivity: GetAdminSiteActivityUseCase,
  ) {}

  @Get("views")
  async readViews(@Query() query: AdminAnalyticsWindowDto): Promise<AdminViewsAnalyticsResponse> {
    try {
      return toAdminViewsAnalyticsResponse(
        await this.getViews.execute({ from: query.from ?? null, to: query.to ?? null }),
      );
    } catch (error) {
      return mapAdminAnalyticsError(error);
    }
  }

  @Get("funnel")
  async readFunnel(@Query() query: AdminAnalyticsWindowDto): Promise<AdminFunnelAnalyticsResponse> {
    try {
      return toAdminFunnelAnalyticsResponse(
        await this.getFunnel.execute({ from: query.from ?? null, to: query.to ?? null }),
      );
    } catch (error) {
      return mapAdminAnalyticsError(error);
    }
  }

  /** The aperturas of the landing and of the public chooser of the same window (T8; S8). */
  @Get("site-activity")
  async readSiteActivity(
    @Query() query: AdminAnalyticsWindowDto,
  ): Promise<AdminSiteActivityResponse> {
    try {
      return toAdminSiteActivityResponse(
        await this.getSiteActivity.execute({ from: query.from ?? null, to: query.to ?? null }),
      );
    } catch (error) {
      return mapAdminAnalyticsError(error);
    }
  }
}
