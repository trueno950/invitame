import type { Page } from "@playwright/test";

import {
  COLLABORATOR_COPY,
  INVITATION_COPY,
  INVITATION_NOTICE_COPY,
  SAVE_CHOICE_COPY,
  SIGN_IN_COPY,
} from "../lib/customer/copy.ts";
import { CREATE_INVITATION } from "../lib/landing/copy.ts";
import { expect, sessionCookie, test } from "./support/customer.ts";
import {
  chooseFirstDesign,
  chooseFirstTheme,
  chooseOccasion,
  continueToPackageStep,
} from "./support/invitation-fixture.ts";
import { receiveSignInCode } from "./support/mailpit.ts";

/**
 * Start without an account (odd/tasks/start-without-account.md; S2, S4, S5, S6): a visitor chooses at the public
 * `/crear`, and the account is asked for only at «Crear mi invitación», in a dialog over the choice.
 */

const DRAFT_URL = /\/cuenta\/invitaciones\/([0-9a-f-]{36})/;
const ACTION_TIMEOUT_MS = 30_000;
/**
 * «Basic» is not the step's preselected package, and it is the one package without co-hosts, so the co-hosts page
 * proves the draft holds the package the visitor chose.
 */
const CHOSEN_PACKAGE = "Basic";

/** From the landing to the package step, signed out, with the seed's «Basic» package chosen. */
async function chooseSignedOut(page: Page): Promise<void> {
  // The landing's links are Next.js links: a click while React is still hydrating the page can be dropped, and a person
  // simply clicks again. The journey waits for the page to settle so it tests the chooser, not that race.
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: CREATE_INVITATION.label }).first().click();
  // The first render of `/crear` reads the catalog from the API; a cold server shared by parallel journeys is slow.
  await expect(page).toHaveURL("/crear", { timeout: ACTION_TIMEOUT_MS });
  await chooseOccasion(page);
  await chooseFirstDesign(page);
  await chooseFirstTheme(page);
  await continueToPackageStep(page);

  const chosen = page
    .getByRole("list", { name: INVITATION_COPY.packageLabel })
    .getByRole("link")
    .filter({ hasText: CHOSEN_PACKAGE });
  await chosen.click();
  await expect(chosen).toHaveAttribute("aria-current", "true");
}

test.describe("start without an account", () => {
  // The chooser's links end in a step anchor (`#paso-tema`), and the site scrolls to it smoothly unless motion is
  // reduced: a click while the page is still scrolling lands where the element was, not where it is, and nothing
  // navigates. Reduced motion makes that scroll instant, so each click hits the control it names.
  test.use({ reducedMotion: "reduce" });

  // Each journey walks the landing, three chooser steps, and the dialog, every one a server round trip.
  test.slow();

  test("chooses signed out, saves with an email code, and lands in the editor of the chosen draft (S2, S4)", async ({
    customerEmail,
    page,
  }) => {
    await chooseSignedOut(page);
    expect(await sessionCookie(page.context())).toBeUndefined();

    await page.getByRole("button", { name: SAVE_CHOICE_COPY.trigger }).click();
    await expect(page.getByRole("dialog", { name: SAVE_CHOICE_COPY.title })).toBeVisible();
    // The title names the step, so the rest of the journey finds the one open dialog by its role alone.
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(SAVE_CHOICE_COPY.free)).toBeVisible();
    await expect(dialog.getByLabel(SIGN_IN_COPY.emailLabel)).toBeFocused();

    await dialog.getByLabel(SIGN_IN_COPY.emailLabel).fill(customerEmail);
    await dialog.getByRole("button", { name: SIGN_IN_COPY.sendCode }).click();
    await expect(
      dialog.getByRole("status").filter({ hasText: SIGN_IN_COPY.codeRequested(customerEmail) }),
    ).toBeVisible();
    await expect(page.getByRole("dialog", { name: SIGN_IN_COPY.codeHeading })).toBeVisible();

    await dialog.getByLabel(SIGN_IN_COPY.codeLabel).fill(await receiveSignInCode(customerEmail));
    await dialog.getByRole("button", { name: SAVE_CHOICE_COPY.saveAndOpen }).click();

    await expect(page).toHaveURL(DRAFT_URL, { timeout: ACTION_TIMEOUT_MS });
    // The one-time notice drops `?notice=` from the address once shown, so it is asserted by its sentence.
    await expect(page.getByText(INVITATION_NOTICE_COPY.created)).toBeVisible();
    expect(await sessionCookie(page.context())).toBeDefined();

    // The draft holds the package the visitor chose: «Basic» is the package without co-hosts.
    const id = DRAFT_URL.exec(new URL(page.url()).pathname)?.[1];
    await page.goto(`/cuenta/invitaciones/${id}/coanfitriones`);
    await expect(page.getByText(COLLABORATOR_COPY.notAvailable)).toBeVisible();
  });

  test("closes with Escape and with its button, gives the focus back, and keeps the choice (S5)", async ({
    page,
  }) => {
    await chooseSignedOut(page);
    const choice = page.url();
    const trigger = page.getByRole("button", { name: SAVE_CHOICE_COPY.trigger });
    const dialog = page.getByRole("dialog", { name: SAVE_CHOICE_COPY.title });

    await trigger.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await dialog.getByRole("button", { name: SAVE_CHOICE_COPY.close }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(page.url()).toBe(choice);
  });

  test("redirects the old account address to /crear with the whole query (S2)", async ({
    page,
  }) => {
    await page.goto("/cuenta/invitaciones/nueva?ocasion=birthday&paso=1");
    await expect(page).toHaveURL("/crear?ocasion=birthday&paso=1");
  });
});
