import type { Page } from "@playwright/test";

import { FEATURE_COPY } from "../lib/customer/copy.ts";
import { t } from "../lib/i18n/dictionary.ts";
import { guestText } from "../lib/i18n/guest-texts.ts";
import { LANGUAGE_COOKIE } from "../lib/i18n/guest-locale.ts";
import { expect, openEditorSection, signIn, test, waitForSaved } from "./support/customer.ts";
import {
  createPublishedInvitation,
  FIXTURE_CONTENT,
  newGuestContext,
  type PublishedInvitation,
} from "./support/invitation-fixture.ts";

/**
 * The invitation language the owner chooses and the switch the guest uses (F14; S2.14, L19, L35, L36, F15).
 *
 * Every fixed guest text comes from the typed dictionary of the locale the page renders, the guest's own words stay as
 * written, and the document language of the invitation says which one it is. With «Español e inglés» the ES / EN switch is
 * a pair of plain links, so it remembers the choice in a cookie and works with the script off; «Solo inglés» renders
 * English with no switch at all.
 */

/** The fixed heading of the features block, in both dictionaries: the sentence that proves which locale rendered. */
const BLOCK_HEADING = {
  es: guestText("es", "block.heading"),
  en: guestText("en", "block.heading"),
};

/** One of the three options of «Idioma de tu invitación», chosen in «Funciones» where the owner sets it (L19.1). */
async function chooseLanguage(page: Page, option: string): Promise<void> {
  await openEditorSection(page, "Funciones");
  const choice = page.getByRole("radio", { name: new RegExp(option) });
  // A choice is one deliberate action that is sent at once (L19.1). The status line may still read the previous save
  // when the click lands, so the choice's own round trip is what this waits for, and the line is read after it.
  const flush = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname.startsWith("/cuenta/invitaciones/"),
  );

  await choice.check();
  await expect(choice).toBeChecked();
  expect((await flush).ok(), "the editor stored the language").toBe(true);
  await waitForSaved(page);
}

/** The invitation's wrapper element: the one element that states the locale the page rendered (L19.3). */
function invitationBody(page: Page) {
  return page.locator("main[lang]");
}

// Each case creates and publishes its own invitation before it can prove anything, and one editor save is a
// full round trip through the web and its API: the budget is the journey, never a latency claim.
test.describe.configure({ timeout: 120_000 });

test.describe("invitation language", () => {
  test("offers the ES / EN switch with both languages, renders English in English, and remembers the choice across a reload (F14; L19.2, L19.3)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    const invitation = await createPublishedInvitation(page, { packageName: "Basic" });
    await chooseLanguage(page, FEATURE_COPY.languageChoice["es-en"].label);

    const guest = await newGuestContext(browser, clientIp);
    const guestPage = await guest.newPage();
    await guestPage.goto(invitation.path);

    // An invitation that offers both languages starts in Spanish and draws the switch above the invitation (L19.3).
    await expect(invitationBody(guestPage)).toHaveAttribute("lang", "es");
    await expect(guestPage.getByText(BLOCK_HEADING.es, { exact: true })).toBeVisible();
    const spanishSwitch = guestPage.getByRole("group", { name: t("es", "language.group") });
    await expect(spanishSwitch.getByRole("link", { name: "ES", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );

    // The English link carries the guest's choice and comes back to the clean address, which is now English.
    await spanishSwitch.getByRole("link", { name: "EN", exact: true }).click();
    await expect(guestPage).toHaveURL(invitation.path);
    await expect(invitationBody(guestPage)).toHaveAttribute("lang", "en");
    await expect(guestPage.getByText(BLOCK_HEADING.en, { exact: true })).toBeVisible();
    await expect(guestPage.getByText(BLOCK_HEADING.es, { exact: true })).toHaveCount(0);
    const englishSwitch = guestPage.getByRole("group", {
      name: t("en", "language.group"),
    });
    await expect(englishSwitch.getByRole("link", { name: "EN", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );
    // What the owner wrote stays exactly as written, in either language (L19.2).
    await expect(
      guestPage.getByRole("heading", { level: 1, name: FIXTURE_CONTENT.celebrantName }),
    ).toBeVisible();

    // The choice is remembered for this invitation's own page, so a reload renders English again (L19.3).
    const remembered = (await guest.cookies()).find((cookie) => cookie.name === LANGUAGE_COOKIE);
    expect(remembered?.value).toBe("en");
    expect(remembered?.path).toBe(invitation.path);

    await guestPage.reload();
    await expect(invitationBody(guestPage)).toHaveAttribute("lang", "en");
    await expect(guestPage.getByText(BLOCK_HEADING.en, { exact: true })).toBeVisible();

    // ES goes back, and the page it comes back to is Spanish again.
    await guestPage.getByRole("link", { name: "ES", exact: true }).click();
    await expect(guestPage).toHaveURL(invitation.path);
    await expect(invitationBody(guestPage)).toHaveAttribute("lang", "es");
    await expect(guestPage.getByText(BLOCK_HEADING.es, { exact: true })).toBeVisible();

    await guest.close();
  });

  test("switches the language with JavaScript disabled, because the switch is a pair of plain links (F14; L19.3)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    const invitation = await createPublishedInvitation(page, { packageName: "Basic" });
    await chooseLanguage(page, FEATURE_COPY.languageChoice["es-en"].label);

    const guest = await newGuestContext(browser, clientIp, { javaScriptEnabled: false });
    const guestPage = await guest.newPage();
    await guestPage.goto(invitation.path);

    await expect(invitationBody(guestPage)).toHaveAttribute("lang", "es");
    // The switch is server-rendered markup, so the script being off changes nothing about it (L19.3).
    const english = guestPage.getByRole("link", { name: "EN", exact: true });
    await expect(english).toBeVisible();
    await english.click();

    await expect(guestPage).toHaveURL(invitation.path);
    await expect(invitationBody(guestPage)).toHaveAttribute("lang", "en");
    await expect(guestPage.getByText(BLOCK_HEADING.en, { exact: true })).toBeVisible();

    await guest.close();
  });

  test("renders an English-only invitation in English with no switch at all (F14; L19.1, L19.3)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    const invitation: PublishedInvitation = await createPublishedInvitation(page, {
      packageName: "Basic",
    });
    await chooseLanguage(page, FEATURE_COPY.languageChoice.en.label);

    const guest = await newGuestContext(browser, clientIp);
    const guestPage = await guest.newPage();
    await guestPage.goto(invitation.path);

    await expect(invitationBody(guestPage)).toHaveAttribute("lang", "en");
    await expect(guestPage.getByText(BLOCK_HEADING.en, { exact: true })).toBeVisible();
    await expect(guestPage.getByText(BLOCK_HEADING.es, { exact: true })).toHaveCount(0);
    // There is nothing for the guest to choose: the owner stored one language (L19.3).
    await expect(guestPage.getByRole("group", { name: t("en", "language.group") })).toHaveCount(0);
    await expect(guestPage.getByRole("link", { name: "EN", exact: true })).toHaveCount(0);
    await expect(
      guestPage.getByRole("heading", { level: 1, name: FIXTURE_CONTENT.celebrantName }),
    ).toBeVisible();

    await guest.close();
  });
});
