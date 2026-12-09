import { IsIn } from "class-validator";

// The body of the one site traffic write (T8; S8): which of the two anonymous pages was opened. The allow-list is the
// domain's, so the transport and the use case can never disagree, and the global ValidationPipe refuses a missing value,
// an unknown source, an unknown field, and a body that is not an object before the counter is reached.
//
// Nothing else is accepted on purpose: no visitor identifier, no page path, no day, and no count. The day is decided by
// PostgreSQL in `America/Mexico_City` and the count is always one, so a caller can only ever say «this page was opened».

import { SITE_ACTIVITY_SOURCES, type SiteActivitySource } from "../../domain/site-activity";

export class RecordSiteActivityDto {
  @IsIn(SITE_ACTIVITY_SOURCES)
  source!: SiteActivitySource;
}
