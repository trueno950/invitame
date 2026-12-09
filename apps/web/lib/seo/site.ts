import type { Metadata, MetadataRoute } from "next";

import { headingText, LANDING_COPY } from "../landing/copy.ts";

/**
 * The public SEO surface of the launch (odd/tasks/launch-readiness.md; S4): the landing's title, description, and share
 * card, the `robots.txt` rules that keep every private page out of search indexes, and the `sitemap.xml` of the public
 * pages.
 *
 * The values live here, away from the route files, so `node --test` proves them without a build. The landing title,
 * description, and heading are read from `LANDING_COPY`, which owns the copy: the page and its share card never drift.
 *
 * No production domain is hardcoded, because none exists yet: the absolute URLs (the sitemap line of `robots.txt`, the
 * entries of `sitemap.xml`, and `metadataBase`) are built from the product's configured public origin
 * (`PUBLIC_WEB_ORIGIN`, `lib/server/config.ts`), and without one they are omitted instead of invented.
 */

/** The product's name as a search result, a share card, and the share image read it. */
export const SITE_NAME = "InvitaMe";

/** The Open Graph locale of the product copy: neutral Mexican Spanish. */
export const OPEN_GRAPH_LOCALE = "es_MX";

/**
 * The paths no search engine may crawl (S4): a guest's invitation page and a guest's own answer page (`/i/`), the
 * owner's account (`/cuenta`), the administrator's panel (`/admin`), the chooser's design sample (`/crear/vista`), the
 * co-host acceptance (`/colaboraciones`), and the web-to-API proxy (`/api`). `robots.txt` cannot revoke what it
 * disallows, so the private routes state the same rule in their own metadata.
 */
export const PRIVATE_PATHS = [
  "/i/",
  "/cuenta",
  "/admin",
  "/crear/vista",
  "/colaboraciones",
  "/api",
] as const;

/** The robots rule of every private page: nothing of it is indexed, and no crawler follows its links. */
export const NO_INDEX_ROBOTS: NonNullable<Metadata["robots"]> = { index: false, follow: false };

/** One page of the public sitemap, with the hint a crawler reads next to its URL. */
interface PublicPage {
  readonly path: string;
  readonly changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
  readonly priority: number;
}

/**
 * The pages a search engine may index and a visitor may land on: the landing, the chooser, the way back into an
 * account, and the legal pages the footer links to. An invitation is private, so no `/i/` page is ever listed.
 */
export const PUBLIC_PAGES: readonly PublicPage[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/crear", changeFrequency: "monthly", priority: 0.9 },
  { path: "/ingresar", changeFrequency: "yearly", priority: 0.3 },
  { path: "/privacidad", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terminos", changeFrequency: "yearly", priority: 0.3 },
  { path: "/reembolsos", changeFrequency: "yearly", priority: 0.3 },
];

/** The landing heading, exactly as the hero states it, drawn on the share image. */
export const SHARE_IMAGE_HEADING = headingText(LANDING_COPY.hero.heading);

/** What assistive technology — and a card that cannot load the image — reads instead of the share image. */
export const SHARE_IMAGE_ALT = `${SITE_NAME}: ${SHARE_IMAGE_HEADING}`;

/** The base URL every relative share URL is resolved against, or nothing while no origin is configured. */
export function metadataBaseOf(origin: string | undefined): URL | undefined {
  return origin === undefined ? undefined : new URL(origin);
}

/** The absolute address of the sitemap of this deployment. */
export function sitemapUrl(origin: string): string {
  return new URL("/sitemap.xml", origin).href;
}

/**
 * `robots.txt` of the public site (S4): the public pages are offered to every crawler, every private path is refused,
 * and the sitemap is named only when an absolute origin is configured — a relative `Sitemap:` line names nothing.
 */
export function robotsPolicy(origin: string | undefined): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: [...PRIVATE_PATHS] },
    ...(origin === undefined ? {} : { sitemap: sitemapUrl(origin) }),
  };
}

/**
 * `sitemap.xml` of the public pages (S4). The sitemap protocol wants absolute URLs, so a deployment without a
 * configured public origin publishes no entries rather than a list of relative ones.
 */
export function sitemapEntries(origin: string | undefined): MetadataRoute.Sitemap {
  if (origin === undefined) {
    return [];
  }

  return PUBLIC_PAGES.map((page) => ({
    url: new URL(page.path, origin).href,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}

/**
 * The metadata of the public site (S4): the landing's own title and description, its Open Graph card (Mexican Spanish,
 * the website type, and the product's name as the site name), and a large-image card for X and the other Twitter
 * clients. The share image itself is the route-level `app/opengraph-image.tsx`, which Next.js names in both cards; the
 * absolute URL of that image comes from `metadataBase`, which only a configured public origin provides.
 */
export function publicSiteMetadata(origin: string | undefined): Metadata {
  const { title, description } = LANDING_COPY.metadata;
  const metadataBase = metadataBaseOf(origin);

  return {
    ...(metadataBase === undefined ? {} : { metadataBase }),
    title,
    description,
    openGraph: {
      title,
      description,
      locale: OPEN_GRAPH_LOCALE,
      type: "website",
      siteName: SITE_NAME,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
