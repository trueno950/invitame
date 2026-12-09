import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LANDING_COPY, headingText } from "../landing/copy.ts";
import {
  NO_INDEX_ROBOTS,
  OPEN_GRAPH_LOCALE,
  PRIVATE_PATHS,
  PUBLIC_PAGES,
  SHARE_IMAGE_ALT,
  SHARE_IMAGE_HEADING,
  SITE_NAME,
  metadataBaseOf,
  publicSiteMetadata,
  robotsPolicy,
  sitemapEntries,
  sitemapUrl,
} from "./site.ts";

// The public SEO surface of the launch (odd/tasks/launch-readiness.md; S4): the landing's title,
// description, and share card, the `robots.txt` rules that keep every private page out of search
// indexes, and the `sitemap.xml` of the public pages. Nothing here reads a hardcoded production
// domain: the product's own origin is configuration (`PUBLIC_WEB_ORIGIN`), and without it the
// absolute URLs are omitted instead of being invented.

const ORIGIN = "https://invitame.mx";

const DISALLOWED = ["/i/", "/cuenta", "/admin", "/crear/vista", "/colaboraciones", "/api"];

describe("robotsPolicy", () => {
  it("offers the public pages and refuses every private path, without a sitemap line", () => {
    assert.deepEqual(robotsPolicy(undefined), {
      rules: { userAgent: "*", allow: "/", disallow: DISALLOWED },
    });
  });

  it("adds the sitemap absolute URL once an origin is configured", () => {
    assert.deepEqual(robotsPolicy(ORIGIN), {
      rules: { userAgent: "*", allow: "/", disallow: DISALLOWED },
      sitemap: "https://invitame.mx/sitemap.xml",
    });
    assert.equal(sitemapUrl(ORIGIN), "https://invitame.mx/sitemap.xml");
  });

  it("keeps every path it disallows out of the sitemap", () => {
    const listed = sitemapEntries(ORIGIN).map((entry) => entry.url);

    for (const path of PRIVATE_PATHS) {
      assert.ok(
        !listed.some((url) => new URL(url).pathname.startsWith(path)),
        `${path} is not a public page`,
      );
    }
  });
});

describe("sitemapEntries", () => {
  it("lists the public pages as absolute URLs", () => {
    assert.deepEqual(
      sitemapEntries(ORIGIN).map((entry) => entry.url),
      [
        "https://invitame.mx/",
        "https://invitame.mx/crear",
        "https://invitame.mx/ingresar",
        "https://invitame.mx/privacidad",
        "https://invitame.mx/terminos",
        "https://invitame.mx/reembolsos",
      ],
    );
  });

  it("describes each page with its own change frequency and priority", () => {
    const entries = sitemapEntries(ORIGIN);

    assert.equal(entries.length, PUBLIC_PAGES.length);
    assert.deepEqual(
      entries.map(({ changeFrequency, priority }) => ({ changeFrequency, priority })),
      PUBLIC_PAGES.map(({ changeFrequency, priority }) => ({ changeFrequency, priority })),
    );
    assert.equal(entries[0]?.priority, 1);
  });

  it("publishes nothing while no origin is configured", () => {
    // The sitemap protocol wants absolute URLs: with no configured origin there is no honest one to publish.
    assert.deepEqual(sitemapEntries(undefined), []);
  });
});

describe("metadataBaseOf", () => {
  it("turns the configured origin into the base URL of absolute share URLs", () => {
    assert.deepEqual(metadataBaseOf(ORIGIN), new URL("https://invitame.mx/"));
  });

  it("stays absent while no origin is configured", () => {
    assert.equal(metadataBaseOf(undefined), undefined);
  });
});

describe("publicSiteMetadata", () => {
  const expected = {
    title: "InvitaMe | Invitaciones digitales para tu celebración",
    description:
      "Elige un diseño para XV años, boda, cumpleaños, baby shower o bautizo, personalízalo con tus datos y comparte tu invitación en minutos.",
  };

  it("keeps the landing's own title and description", () => {
    const metadata = publicSiteMetadata(undefined);

    assert.equal(metadata.title, expected.title);
    assert.equal(metadata.description, expected.description);
    // The strings are the landing copy's, read and never restated (lib/landing/copy.ts is its owner).
    assert.equal(metadata.title, LANDING_COPY.metadata.title);
    assert.equal(metadata.description, LANDING_COPY.metadata.description);
  });

  it("carries the Open Graph card of the landing", () => {
    assert.deepEqual(publicSiteMetadata(ORIGIN).openGraph, {
      title: expected.title,
      description: expected.description,
      locale: OPEN_GRAPH_LOCALE,
      type: "website",
      siteName: SITE_NAME,
    });
    assert.equal(OPEN_GRAPH_LOCALE, "es_MX");
    assert.equal(SITE_NAME, "InvitaMe");
  });

  it("carries a large-image card for X and the other Twitter clients", () => {
    assert.deepEqual(publicSiteMetadata(ORIGIN).twitter, {
      card: "summary_large_image",
      title: expected.title,
      description: expected.description,
    });
  });

  it("sets metadataBase only from the configured origin", () => {
    assert.deepEqual(publicSiteMetadata(ORIGIN).metadataBase, new URL("https://invitame.mx/"));
    assert.equal("metadataBase" in publicSiteMetadata(undefined), false);
  });
});

describe("share image copy", () => {
  it("draws the landing heading exactly as the landing states it", () => {
    assert.equal(SHARE_IMAGE_HEADING, "Tu invitación digital, lista hoy y en el WhatsApp de todos");
    assert.equal(SHARE_IMAGE_HEADING, headingText(LANDING_COPY.hero.heading));
  });

  it("describes the image for assistive technology and for a card without images", () => {
    assert.match(SHARE_IMAGE_ALT, /InvitaMe/u);
    assert.match(SHARE_IMAGE_ALT, /Tu invitación digital/u);
  });
});

describe("NO_INDEX_ROBOTS", () => {
  it("asks every crawler neither to index nor to follow a private page", () => {
    assert.deepEqual(NO_INDEX_ROBOTS, { index: false, follow: false });
  });
});
