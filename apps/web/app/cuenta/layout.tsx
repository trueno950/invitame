import type { Metadata } from "next";
import type { ReactNode } from "react";

import { NO_INDEX_ROBOTS } from "../../lib/seo/site.ts";

/**
 * The signed-in customer area (odd/tasks/launch-readiness.md; S4): `/cuenta` and every page under it is one person's
 * own workspace — their invitations, their guests, their payments — so the whole area answers
 * `robots: { index: false, follow: false }`. The rule lives here, once, instead of on each page, and the pages keep the
 * shells they already draw.
 *
 * This is not a guard: `proxy.ts` and every page still check the session on the server.
 */
export const metadata: Metadata = {
  robots: NO_INDEX_ROBOTS,
};

export default function AccountLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
