import { Body, Controller, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";

import { Public } from "../../auth/access-control/access-control";
import { WebProxyOnlyGuard } from "../../auth/access-control/web-proxy-only.guard";
import { RecordSiteActivityUseCase } from "../application/site-activity.use-cases";
// The global ValidationPipe reads this class from emitted metadata, so it is a value import.
// biome-ignore lint/style/useImportType: the pipe needs the class at runtime.
import { RecordSiteActivityDto } from "./dto/site-activity.dto";

/**
 * The one write of the site opening counters (T8; S8, L4, L8 «8 si»). The landing and `/crear` are anonymous server
 * renders, so the web server is the only place that knows a page was opened; it calls this route after its own response,
 * with the web-to-API proxy secret and no cookie.
 *
 * - `POST /public/site-activity` with `{ source: "LANDING_VIEW" | "CHOOSER_VIEW" }` → 204, no body.
 *
 * `@Public()` and `WebProxyOnlyGuard` together are the whole authorization: the global guard reads no session (a visitor
 * of the landing has none), and the proxy guard refuses every caller that does not present the web-to-API secret — a
 * browser that found the path cannot inflate a count. The DTO holds the request to the two allow-listed sources, so no
 * other page, path, day, count, or visitor identifier can ever be written. The write is one counted upsert of today's
 * row; a failure answers 5xx and the web logs it, because the page that counted has already been served.
 *
 * Counting happens here and not in the browser for the same reason the guest's own page counts on the server: a script the
 * visitor runs is not a count the product can explain, and nothing about the visitor is sent, stored, or read.
 */
@Controller("public/site-activity")
@Public()
@UseGuards(WebProxyOnlyGuard)
export class SiteActivityController {
  constructor(
    @Inject(RecordSiteActivityUseCase)
    private readonly record: RecordSiteActivityUseCase,
  ) {}

  @Post()
  @HttpCode(204)
  async recordOpening(@Body() body: RecordSiteActivityDto): Promise<void> {
    await this.record.execute({ source: body.source });
  }
}
