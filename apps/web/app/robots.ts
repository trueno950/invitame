import type { MetadataRoute } from "next";

import { readPublicWebOrigin } from "../lib/server/config.ts";
import { robotsPolicy } from "../lib/seo/site.ts";

/**
 * `robots.txt` of the public site (odd/tasks/launch-readiness.md; S4): every crawler may read the landing, the chooser,
 * the sign-in page, and the legal pages, and none may read a guest's invitation (`/i/`), the owner's account
 * (`/cuenta`), the administrator's panel (`/admin`), the chooser's design sample (`/crear/vista`), the co-host
 * acceptance (`/colaboraciones`), or the web-to-API proxy (`/api`).
 *
 * The sitemap line is absolute and appears only when the product's public origin is configured (`PUBLIC_WEB_ORIGIN`);
 * a deployment without a domain yet publishes the rules alone instead of a relative address. `robots.txt` is a
 * request, not a guard: the private routes state the same rule in their own metadata, and the pages themselves still
 * check the session or the invitation token.
 */
export default function robots(): MetadataRoute.Robots {
  return robotsPolicy(readPublicWebOrigin());
}
