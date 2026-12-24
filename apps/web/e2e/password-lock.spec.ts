import type { Page } from "@playwright/test";

import { LOCK_SCREEN_COPY, PASSWORD_COPY } from "../lib/customer/copy.ts";
import { INVITATION_ACCESS_COOKIE } from "../lib/server/invitation-access-cookie.ts";
import { expect, signIn, test } from "./support/customer.ts";
import {
  createPublishedInvitation,
  FIXTURE_CONTENT,
  FIXTURE_PHOTO_URL,
  newGuestContext,
  type PublishedInvitation,
} from "./support/invitation-fixture.ts";

/**
 * The password-protected invitation, proven through the browser (F13; S2.13, L18, L32, L33, L36, F15).
 *
 * Each case owns its invitation: an owner on the «Deluxe» package — the only one that grants `PASSWORD_PROTECTION` —
 * sets a code from the «Publicar» tab, and a separate guest browser with its own client address then proves what a guest
 * meets: the lock screen with no invitation fact in it, the one neutral refusal, the open invitation with its
 * `HttpOnly` cookie on a reload, the same journey with the script off, the right code after ten wrong ones, and the
 * invitation opening again once the owner removes the code.
 */

/** How long a server action's answer has to land on an owner page. */
const ACTION_TIMEOUT_MS = 30_000;

/** The access code every case sets: inside the 4-to-40 rule and unmistakably not a guess. */
const CODE = "fiesta-privada-2026";

/** A code that is not the invitation's, still inside the rule the screen enforces. */
const WRONG_CODE = "no-es-la-clave";

/** The facts a locked answer never carries (L18.2, L18.3): the owner's own words, the venue, and the stored photo. */
const LOCKED_FACTS = [
  FIXTURE_CONTENT.message,
  FIXTURE_CONTENT.location,
  FIXTURE_CONTENT.address,
  FIXTURE_PHOTO_URL,
];

/** The one refusal sentence a wrong code and a spent budget share (L18.3). */
const REFUSALS = new RegExp(
  `${LOCK_SCREEN_COPY.rejected.replace(".", "\\.")}|${LOCK_SCREEN_COPY.limited.replace(".", "\\.")}`,
  "u",
);

/**
 * Sets the code from the «Publicar» tab of the invitation's editor, as the owner does: the field, the save, and the one
 * line the owner can paste next to the link (L18.1). The save posts natively and lands back on the same tab.
 */
async function setPassword(page: Page, invitation: PublishedInvitation): Promise<void> {
  await page.goto(`/cuenta/invitaciones/${invitation.id}?seccion=publicar`);
  await page.getByLabel(PASSWORD_COPY.label, { exact: true }).fill(CODE);
  await page.getByRole("button", { name: PASSWORD_COPY.save }).click();

  await expect(page.getByLabel(PASSWORD_COPY.shareLead)).toHaveValue(
    PASSWORD_COPY.shareMessage(invitation.url, CODE),
  );
  await expect(page.getByText(PASSWORD_COPY.active)).toBeVisible();
}

// Each case creates and publishes its own invitation before it can prove anything, and one editor save is a
// full round trip through the web and its API: the budget is the journey, never a latency claim.
test.describe.configure({ timeout: 120_000 });

test.describe("password-protected invitation", () => {
  test("locks the page with no invitation fact, answers one neutral refusal, and keeps the right code open across a reload (F13; L18, L32, L33)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    const invitation = await createPublishedInvitation(page, { packageName: "Deluxe" });
    await setPassword(page, invitation);

    const guest = await newGuestContext(browser, clientIp);
    const guestPage = await guest.newPage();
    const response = await guestPage.goto(invitation.path);

    expect(response?.status()).toBe(200);
    // The celebration's name is the one fact a locked answer carries; every other invitation fact is absent.
    await expect(
      guestPage.getByRole("heading", { level: 1, name: FIXTURE_CONTENT.celebrantName }),
    ).toBeVisible();
    await expect(guestPage.getByText(LOCK_SCREEN_COPY.privateLine)).toBeVisible();
    await expect(guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel)).toBeVisible();

    const html = await guestPage.content();
    for (const fact of LOCKED_FACTS) {
      expect(html, "the locked page carries no invitation fact").not.toContain(fact);
    }

    // A wrong code comes back as the screen's one neutral sentence, and it never says which refusal it was (L18.3).
    await guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel).fill(WRONG_CODE);
    await guestPage.getByRole("button", { name: LOCK_SCREEN_COPY.submit }).click();
    await expect(guestPage).toHaveURL(`${invitation.path}?acceso=rejected`);
    // The screen's own sentence, not the router's announcement region: the refusal is one neutral line.
    await expect(guestPage.getByText(LOCK_SCREEN_COPY.rejected, { exact: true })).toBeVisible();

    // The right code opens the invitation it belongs to.
    await guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel).fill(CODE);
    await guestPage.getByRole("button", { name: LOCK_SCREEN_COPY.submit }).click();
    await expect(guestPage).toHaveURL(invitation.path);
    await expect(guestPage.getByText(FIXTURE_CONTENT.message)).toBeVisible();
    // The place and its address are on the invitation itself and again in the map card, so the first one is enough.
    await expect(
      guestPage.getByText(FIXTURE_CONTENT.address, { exact: true }).first(),
    ).toBeVisible();

    // The access lives in one cookie no script can read, scoped to this invitation's own page (L18.2).
    const access = (await guest.cookies()).find(
      (cookie) => cookie.name === INVITATION_ACCESS_COOKIE,
    );
    expect(access, "the unlock stored the invitation's access cookie").toBeDefined();
    expect(access?.httpOnly).toBe(true);
    expect(access?.path).toBe(invitation.path);
    expect(access?.sameSite).toBe("Lax");

    // A reload stays inside: the cookie carries the access, and the code is not asked for again (L18.2).
    await guestPage.reload();
    await expect(guestPage.getByText(FIXTURE_CONTENT.message)).toBeVisible();
    await expect(guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel)).toHaveCount(0);

    await guest.close();
  });

  test("unlocks from the same screen with JavaScript disabled, because the form posts natively (F13; L18, L32)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    const invitation = await createPublishedInvitation(page, { packageName: "Deluxe" });
    await setPassword(page, invitation);

    // The owner's editor needs the script it is built on; the guest's browser does not, and that is what this proves.
    const guest = await newGuestContext(browser, clientIp, { javaScriptEnabled: false });
    const guestPage = await guest.newPage();

    await guestPage.goto(invitation.path);
    await expect(guestPage.getByText(LOCK_SCREEN_COPY.privateLine)).toBeVisible();

    await guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel).fill(CODE);
    await guestPage.getByRole("button", { name: LOCK_SCREEN_COPY.submit }).click();

    await expect(guestPage).toHaveURL(invitation.path);
    await expect(guestPage.getByText(FIXTURE_CONTENT.message)).toBeVisible();
    await expect(guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel)).toHaveCount(0);

    await guest.close();
  });

  test("still opens with the right code after ten wrong ones from the same address (F13; L33)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    const invitation = await createPublishedInvitation(page, { packageName: "Deluxe" });
    await setPassword(page, invitation);

    const guest = await newGuestContext(browser, clientIp);
    const guestPage = await guest.newPage();
    await guestPage.goto(invitation.path);

    // The soft budgets of the address and the invitation are spent here: ten failures in a row, each one answered by
    // the screen's own sentence instead of a page that leaks why (L18.3, L33). The sentence of the attempt before is
    // still on screen, so each attempt waits for its own answer, which empties the field: a code typed too early is
    // wiped and never sent.
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      const answer = guestPage.waitForResponse(
        (response) => response.request().method() === "POST",
      );
      await guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel).fill(`${WRONG_CODE}-${attempt}`);
      await guestPage.getByRole("button", { name: LOCK_SCREEN_COPY.submit }).click();
      await answer;
      await expect(guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel)).toHaveValue("");
      await expect(guestPage.getByText(REFUSALS)).toBeVisible();
    }

    // «La correcta siempre entra» (L33): a spent budget still verifies a code, so the guest who does know it opens the
    // invitation even when someone on the same venue network has been guessing.
    await guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel).fill(CODE);
    await guestPage.getByRole("button", { name: LOCK_SCREEN_COPY.submit }).click();
    await expect(guestPage).toHaveURL(invitation.path);
    await expect(guestPage.getByText(FIXTURE_CONTENT.message)).toBeVisible();

    await guest.close();
  });

  test("opens again to a fresh guest once the owner removes the code (F13; L18.1, L32)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    const invitation = await createPublishedInvitation(page, { packageName: "Deluxe" });
    await setPassword(page, invitation);

    // A guest who never unlocked it, so nothing but the stored state can open the page.
    const guest = await newGuestContext(browser, clientIp);
    const guestPage = await guest.newPage();
    await guestPage.goto(invitation.path);
    await expect(guestPage.getByText(LOCK_SCREEN_COPY.privateLine)).toBeVisible();

    await page.goto(`/cuenta/invitaciones/${invitation.id}?seccion=publicar`);
    await page.getByRole("button", { name: PASSWORD_COPY.remove }).click();
    // The block states the stored state in words once the write lands (the confirmation line is transient).
    await expect(page.getByText(PASSWORD_COPY.off)).toBeVisible({ timeout: ACTION_TIMEOUT_MS });

    await guestPage.goto(invitation.path);
    await expect(guestPage.getByText(FIXTURE_CONTENT.message)).toBeVisible();
    await expect(guestPage.getByLabel(LOCK_SCREEN_COPY.fieldLabel)).toHaveCount(0);
    await expect(guestPage.getByText(LOCK_SCREEN_COPY.privateLine)).toHaveCount(0);

    await guest.close();
  });
});
