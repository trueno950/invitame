import type { MetadataRoute } from "next";

import { readPublicWebOrigin } from "../lib/server/config.ts";
import { sitemapEntries } from "../lib/seo/site.ts";

/**
 * `sitemap.xml` of the public pages (odd/tasks/launch-readiness.md; S4): the landing, the chooser, the sign-in page, and
 * the three legal pages. No invitation is listed, because a guest's page belongs to one celebration and is never a
 * public page.
 *
 * The entries are absolute and come from the product's configured public origin (`PUBLIC_WEB_ORIGIN`). The sitemap
 * protocol wants absolute URLs, so a deployment without a domain yet answers an empty sitemap instead of a list of
 * relative ones.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries(readPublicWebOrigin());
}
