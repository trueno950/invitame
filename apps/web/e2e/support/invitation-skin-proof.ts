import { readFile } from "node:fs/promises";

import type { Browser, BrowserContext, Page } from "@playwright/test";

import { CHECK_IN_COPY, GUEST_ALBUM_OWNER_COPY, GUEST_COPY } from "../../lib/customer/copy.ts";
import { guestFormats, guestText } from "../../lib/i18n/guest-texts.ts";
import { icsTimestamp } from "../../lib/invitation-features/calendar.ts";
import { guestAlbumPhotoAlt } from "../../lib/invitation-features/guest-album.ts";
import { googleMapsUrl, wazeUrl } from "../../lib/invitation-features/map-links.ts";
import { startInstant } from "../../lib/invitation-features/start-instant.ts";
import { expect, newCustomerEmail, randomClientIp, signIn, test } from "./customer.ts";
import { EDGE_CLIENT_IP_HEADER, WEB_ORIGIN } from "./environment.ts";
import {
  createPublishedInvitation,
  newGuestContext,
  type PublishedInvitation,
} from "./invitation-fixture.ts";
import {
  ALBUM_UPLOADER,
  addGuest,
  CHECK_IN_GUEST,
  CONFIGURED_FEATURES,
  configureGuestFeatures,
  GUESTBOOK_SIGNATURE,
  type InvitationSkin,
  SKIN_DATE,
  SKIN_LOCALE,
  SKIN_TIME_ZONE,
  solidPng,
  uploadGalleryPhoto,
} from "./invitation-skins.ts";

/**
 * The browser proof of one presentation path (feature-assurance S3, S5; L2): an owner creates and configures one real
 * Deluxe invitation per skin, and a series of guest browsers prove, on that same published invitation, that every
 * promised guest feature works — the answer with its companions, the guestbook, the album, the pass and the check-in,
 * the calendar, the clipboard, the map, the playlist, the stream, the countdown, and the opening animation.
 *
 * One invitation per skin replaces the four invitations a case-per-feature design would create, and the journey is
 * serial because every case reads the same published snapshot: the setup signs in once, walks the production chooser,
 * publishes, and configures every feature through the editor, and each case then opens its own guest browser. Nothing
 * reaches the API directly and nothing is mocked, so the package gate, the autosave, the media pipeline, and the stored
 * shape are part of what the proof covers.
 */

/** Everything one skin's cases share: the published invitation and the owner session the setup left behind. */
interface SkinSetup {
  readonly invitation: PublishedInvitation;
  /** The owner's signed-in cookies, so a case that needs the owner asks for no second sign-in code (S25). */
  readonly cookies: Awaited<ReturnType<BrowserContext["cookies"]>>;
}

/**
 * The countdown of the default line recomputes the days, hours, and minutes every thirty seconds, so its value can take
 * up to a minute to change; the premium skins count the seconds and change within one. Both bounds are the app's own
 * cadence, never a promise of speed.
 */
const COUNTDOWN_TICK_TIMEOUT_MS = 70_000;
const COUNTDOWN_SECOND_TIMEOUT_MS = 10_000;

/** The guest page's own words for one key, in the language these journeys render, so no label is written twice. */
function text(key: Parameters<typeof guestText>[1]): string {
  return guestText(SKIN_LOCALE, key);
}

/** The guest formats of that same language: the accessible names the block builds its links with. */
const formats = guestFormats(SKIN_LOCALE);

/**
 * One owner browser restored from the setup's cookies, with this case's own client address: the session is the owner's,
 * and no guest browser ever shares it.
 */
async function ownerContext(
  browser: Browser,
  setup: SkinSetup,
  clientIp: string,
): Promise<{ readonly context: BrowserContext; readonly page: Page }> {
  const context = await browser.newContext({
    baseURL: WEB_ORIGIN,
    locale: "es-MX",
    storageState: { cookies: [...setup.cookies], origins: [] },
    extraHTTPHeaders: { [EDGE_CLIENT_IP_HEADER]: clientIp },
  });

  return { context, page: await context.newPage() };
}

/**
 * Registers the whole proof of one presentation path. Each skin gets its own spec file so the four run in their own
 * workers with their own database rows, client addresses, and owner; within one skin every case runs in order against
 * the invitation the setup published.
 */
export function registerInvitationSkinProof(skin: InvitationSkin): void {
  const ownerEmail = newCustomerEmail();
  /** The one invitation of this skin, published and configured once by the setup. */
  let setup: SkinSetup | undefined;
  /** The start instant the countdown and the calendar of this celebration are built from. */
  const start = startInstant(SKIN_DATE, skin.time, SKIN_TIME_ZONE);

  const skinSetup = (): SkinSetup => {
    if (setup === undefined) {
      throw new Error("The skin's invitation was not created.");
    }
    return setup;
  };

  test.describe(skin.name, () => {
    test.describe.configure({ mode: "serial", timeout: 180_000 });

    test.beforeAll(async ({ browser }) => {
      // The setup creates and publishes one invitation and configures every feature, which is a series of full round
      // trips: the hook gets the same budget as the journey it prepares.
      test.setTimeout(180_000);
      const context = await browser.newContext({
        baseURL: WEB_ORIGIN,
        locale: "es-MX",
        extraHTTPHeaders: { [EDGE_CLIENT_IP_HEADER]: randomClientIp() },
      });
      const page = await context.newPage();

      await signIn(page, ownerEmail);
      const invitation = await createPublishedInvitation(page, {
        packageName: "Deluxe",
        design: skin.design,
      });
      await configureGuestFeatures(page);
      await uploadGalleryPhoto(page);
      setup = { invitation, cookies: await context.cookies() };

      await context.close();
    });

    test("serves the map, the playlist, the stream, and the program the owner configured", async ({
      browser,
      clientIp,
    }) => {
      const guest = await newGuestContext(browser, clientIp);
      const page = await guest.newPage();

      await page.goto(skinSetup().invitation.path);

      // The map: one pair of «Cómo llegar» links per place, built from the addresses the owner stored and nothing else.
      const map = page.locator('[data-feature="map"]');

      await expect(map).toBeVisible();
      for (const place of skin.places) {
        await expect(
          map.getByRole("link", {
            name: formats.mapDirectionsAria(place.name, text("map.googleMaps")),
          }),
        ).toHaveAttribute("href", googleMapsUrl(place));
        await expect(
          map.getByRole("link", { name: formats.mapDirectionsAria(place.name, text("map.waze")) }),
        ).toHaveAttribute("href", wazeUrl(place));
      }

      // The playlist: one button that opens the owner's own link, and no embedded player (S7).
      await expect(
        page.locator('[data-feature="music"]').getByRole("link").first(),
      ).toHaveAttribute("href", CONFIGURED_FEATURES.playlistUrl);

      // The stream: the facade opens the owner's link, and the tap frames the resolved YouTube video (F9; L12.3).
      const stream = page.locator('[data-feature="livestream"]');
      const facade = stream.getByRole("link", { name: text("livestream.play") });

      await expect(facade).toHaveAttribute("href", CONFIGURED_FEATURES.livestream.url);
      await expect(stream).toContainText(CONFIGURED_FEATURES.livestream.note);
      await facade.click();
      await expect(stream.locator('[data-livestream-player="loaded"] iframe')).toHaveAttribute(
        "src",
        `https://www.youtube-nocookie.com/embed/${CONFIGURED_FEATURES.livestream.videoId}`,
      );

      // The plan of the day, the hotels, the WhatsApp contact, and the owner's own gallery photo: the rest of the
      // configured features, each one with the value the owner stored.
      await expect(page.locator('[data-feature="itinerary"]')).toContainText(
        CONFIGURED_FEATURES.itinerary.title,
      );
      await expect(page.locator('[data-feature="lodging"]')).toContainText(
        CONFIGURED_FEATURES.lodging.hotelName,
      );
      await expect(page.locator('[data-feature="whatsapp"]').getByRole("link")).toHaveAttribute(
        "href",
        new RegExp(`^https://wa\\.me/${CONFIGURED_FEATURES.whatsappDigits}`),
      );
      await expect(page.locator('[data-feature="gallery"] img').first()).toHaveAttribute(
        "alt",
        CONFIGURED_FEATURES.galleryAlt,
      );

      await guest.close();
    });

    test("downloads a valid calendar, copies the CLABE, and keeps the countdown running", async ({
      browser,
      clientIp,
    }) => {
      const guest = await newGuestContext(browser, clientIp);

      await guest.grantPermissions(["clipboard-read", "clipboard-write"], { origin: WEB_ORIGIN });

      const page = await guest.newPage();

      await page.goto(skinSetup().invitation.path);

      // The countdown: the server's own target instant, and a value the browser keeps recomputing (S3).
      const countdown = page.locator('[data-feature="countdown"] [data-countdown]');

      await expect(
        page.locator('[data-feature="countdown"] [data-countdown-target]'),
      ).toHaveAttribute("data-countdown-target", start.toISOString());
      await expect(countdown).toHaveAttribute("data-countdown", "upcoming");

      const before = await countdown.getAttribute("aria-label");

      expect(before, "the countdown states its value").not.toBeNull();
      await expect
        .poll(() => countdown.getAttribute("aria-label"), {
          message: "the countdown recomputes its value in the browser",
          timeout: skin.countsSeconds ? COUNTDOWN_SECOND_TIMEOUT_MS : COUNTDOWN_TICK_TIMEOUT_MS,
        })
        .not.toBe(before);

      // The calendar: the guest page's own download, saved by the browser, with a whole VEVENT in it (F3; S4).
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page
          .locator('[data-feature="calendar"]')
          .getByRole("link", { name: text("calendar.download") })
          .click(),
      ]);

      expect(download.suggestedFilename()).toBe("invitacion.ics");

      const path = await download.path();

      if (path === null) {
        throw new Error("The browser saved no calendar file.");
      }

      const calendar = await readFile(path, "utf8");

      expect(calendar.startsWith("BEGIN:VCALENDAR")).toBe(true);
      expect(calendar).toContain("BEGIN:VEVENT");
      expect(calendar).toContain(`DTSTART:${icsTimestamp(start)}`);
      expect(calendar).toContain("SUMMARY:");
      expect(calendar).toContain(skin.summary);
      expect(calendar).toContain(skin.places[0]?.name ?? "");
      expect(calendar).toContain("END:VEVENT");
      expect(calendar).toContain("END:VCALENDAR");

      // The CLABE: one tap writes the compact number to the clipboard, and the page says so in words (F2; L4.5).
      const copy = page.locator('[data-feature="gift-registry"] [data-copy-clabe]');

      await page.bringToFront();
      await expect(copy).toHaveAttribute("data-copy-clabe", CONFIGURED_FEATURES.giftRegistry.clabe);
      await copy.getByRole("button", { name: text("giftRegistry.copyClabe") }).click();
      await expect(copy.getByRole("status")).toHaveText(text("giftRegistry.copied"));

      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        CONFIGURED_FEATURES.giftRegistry.clabe,
      );

      await guest.close();
    });

    test("answers with companions, shows the pass, and records the entry at the door", async ({
      browser,
      clientIp,
    }) => {
      const owner = await ownerContext(browser, skinSetup(), clientIp);

      // The owner reserves three seats and hands the guest their own link, which the page reveals exactly once (S4).
      const link = await addGuest(owner.page, skinSetup().invitation, {
        name: CHECK_IN_GUEST.name,
        seats: CHECK_IN_GUEST.seats,
        tableLabel: CHECK_IN_GUEST.tableLabel,
      });

      // The guest answers on their own page: it is the personal card of a package that grants the guest list (G3).
      const guest = await newGuestContext(browser, clientIp);
      const page = await guest.newPage();

      await page.goto(link.path);

      const card = page.locator('[data-feature="guest-rsvp"]');

      await expect(card).toBeVisible();
      await card.locator('input[name="attending"][value="si"]').check();
      await card.locator('select[name="partySize"]').selectOption(CHECK_IN_GUEST.seats);
      await card.locator('input[name="companionName-1"]').fill(CHECK_IN_GUEST.companions[0] ?? "");
      await card.locator('input[name="companionName-2"]').fill(CHECK_IN_GUEST.companions[1] ?? "");
      await card.locator(`input[name="companionChild-${CHECK_IN_GUEST.child + 1}"]`).check();
      await card.locator('textarea[name="dietaryNotes"]').fill(CHECK_IN_GUEST.dietary);
      await card.getByRole("button", { name: text("guestPage.submit") }).click();

      await expect(page.getByText(text("notice.rsvp.received"))).toBeVisible();

      // The pass: the QR of this guest's own check-in address, with the table and the confirmed people beside it.
      const pass = page.locator('[data-feature="pass"]');

      await expect(pass.getByRole("img", { name: text("guestPage.passAlt") })).toHaveAttribute(
        "src",
        // The page draws the QR as an inline SVG document and never as markup or a request (S4).
        /^data:image\/svg\+xml,/u,
      );
      await expect(pass).toContainText(text("guestPage.passTable"));
      await expect(pass).toContainText(CHECK_IN_GUEST.tableLabel);
      await expect(pass).toContainText(text("guestPage.passPeople"));

      // The owner's guest list carries the companions, the child, and the dietary note the answer named (L6.4).
      await owner.page.goto(`/cuenta/invitaciones/${skinSetup().invitation.id}/asistencia`);

      const row = owner.page.getByRole("row", { name: new RegExp(CHECK_IN_GUEST.name) });

      await expect(row).toContainText(CHECK_IN_GUEST.companions[0] ?? "");
      await expect(row).toContainText(CHECK_IN_GUEST.companions[1] ?? "");
      await expect(row).toContainText(CHECK_IN_GUEST.dietary);

      // The party counted apart: the guest and the other adult, and the one child between them.
      await expect(
        owner.page
          .getByText(GUEST_COPY.totalAttending, { exact: true })
          .locator("xpath=following-sibling::p"),
      ).toHaveText(CHECK_IN_GUEST.seats);

      // The check-in page the QR encodes records the arrival, and states what the pass admits (G4; S4).
      await owner.page.goto(`/cuenta/acceso/${skinSetup().invitation.slug}/${link.token}`);
      await expect(
        owner.page.getByRole("heading", {
          name: CHECK_IN_COPY.registeredHeading(CHECK_IN_GUEST.name),
        }),
      ).toBeVisible();

      const detail = (label: string) =>
        owner.page.getByText(label, { exact: true }).locator("xpath=following-sibling::dd");

      await expect(detail(CHECK_IN_COPY.seatsLabel)).toHaveText(CHECK_IN_GUEST.seats);
      await expect(detail(CHECK_IN_COPY.partyLabel)).toHaveText(CHECK_IN_GUEST.seats);
      await expect(detail(CHECK_IN_COPY.checkInLabel)).not.toHaveText("");

      await guest.close();
      await owner.context.close();
    });

    test("publishes a guestbook message a fresh guest can read", async ({ browser, clientIp }) => {
      const poster = await newGuestContext(browser, clientIp);
      const page = await poster.newPage();

      await page.goto(skinSetup().invitation.path);

      const wall = page.locator('[data-feature="guestbook"]');

      await expect(wall).toBeVisible();
      await wall.getByLabel(text("guestbook.nameLabel")).fill(GUESTBOOK_SIGNATURE.name);
      await wall.getByLabel(text("guestbook.messageLabel")).fill(GUESTBOOK_SIGNATURE.message);
      await wall.getByRole("button", { name: text("guestbook.submit") }).click();

      await expect(page.getByText(text("notice.guestbook.signed"))).toBeVisible();
      await expect(
        page
          .locator('[data-feature="guestbook"]')
          .getByText(GUESTBOOK_SIGNATURE.message, { exact: true }),
      ).toBeVisible();

      // A guest who shares no cookie with the author reads the same wall, so the message is stored (L10.6).
      const reader = await newGuestContext(browser, randomClientIp());
      const readerPage = await reader.newPage();

      await readerPage.goto(skinSetup().invitation.path);
      await expect(
        readerPage
          .locator('[data-feature="guestbook"]')
          .getByText(GUESTBOOK_SIGNATURE.message, { exact: true }),
      ).toBeVisible();

      await reader.close();
      await poster.close();
    });

    test("accepts a guest's photo and shows it once the owner publishes it", async ({
      browser,
      clientIp,
    }) => {
      const uploader = await newGuestContext(browser, clientIp);
      const page = await uploader.newPage();

      await page.goto(skinSetup().invitation.path);

      const album = page.locator('[data-feature="guestAlbum"]');

      await expect(album).toBeVisible();
      await album.locator('input[name="file"]').setInputFiles({
        name: "album-invitada.png",
        mimeType: "image/png",
        buffer: solidPng(12, 12),
      });
      await album.getByLabel(text("album.uploaderLabel")).fill(ALBUM_UPLOADER);
      await album.getByRole("button", { name: text("album.upload") }).click();

      // The upload was accepted, and the page says the photo is waiting for the owner (L11.3).
      await expect(page.getByText(text("notice.album.uploaded"))).toBeVisible();

      // The owner reviews the queue and publishes the photo, which is the only way it reaches the invitation.
      const owner = await ownerContext(browser, skinSetup(), clientIp);

      await owner.page.goto(`/cuenta/invitaciones/${skinSetup().invitation.id}/album`);
      await owner.page
        .getByRole("button", { name: new RegExp(`^${GUEST_ALBUM_OWNER_COPY.publishAction}`) })
        .click();
      // The page offers to hide the photo only once it is published; a guest who reads the album earlier finds none.
      await expect(
        owner.page.getByRole("button", {
          name: new RegExp(`^${GUEST_ALBUM_OWNER_COPY.hideAction}`),
        }),
      ).toBeVisible();

      // A guest who was not the uploader reads it on the album, named after the person who left it (L11.5).
      const reader = await newGuestContext(browser, randomClientIp());
      const readerPage = await reader.newPage();

      await readerPage.goto(skinSetup().invitation.path);
      await expect(
        readerPage
          .locator("[data-guest-album-grid]")
          .getByRole("img", { name: guestAlbumPhotoAlt(ALBUM_UPLOADER) }),
      ).toBeVisible();

      await reader.close();
      await owner.context.close();
      await uploader.close();
    });

    test("plays and skips the opening animation, and never draws it with reduced motion", async ({
      browser,
      clientIp,
    }) => {
      // A guest who allows motion sees the envelope of the invitation's own design, and one tap skips it (F10; L14.2).
      const moving = await newGuestContext(browser, clientIp, { reducedMotion: "no-preference" });
      const page = await moving.newPage();

      await page.goto(skinSetup().invitation.path);

      const overlay = page.locator("[data-opening-animation]");

      await expect(overlay).toBeVisible();
      await expect(overlay).toContainText(skin.celebrant);
      await overlay.click({ position: { x: 8, y: 8 } });
      await expect(overlay).toHaveCount(0);
      await expect(page.locator('[data-feature="map"]')).toBeVisible();

      // The session keeps the one play: a reload shows the invitation directly, on a page that is fully interactive.
      await page.reload();
      await page.getByRole("link", { name: text("livestream.play") }).click();
      await expect(page.locator('[data-livestream-player="loaded"]')).toBeVisible();
      await expect(page.locator("[data-opening-animation]")).toHaveCount(0);

      // A guest who asked for less motion never sees it, on a page that proves the script itself did run.
      const still = await newGuestContext(browser, randomClientIp());
      const stillPage = await still.newPage();

      await stillPage.goto(skinSetup().invitation.path);
      await stillPage.getByRole("link", { name: text("livestream.play") }).click();
      await expect(stillPage.locator('[data-livestream-player="loaded"]')).toBeVisible();
      await expect(stillPage.locator("[data-opening-animation]")).toHaveCount(0);

      await still.close();
      await moving.close();
    });
  });
}
