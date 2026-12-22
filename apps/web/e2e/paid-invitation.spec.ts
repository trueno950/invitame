import type { Page } from "@playwright/test";

import { INVITATION_COPY, INVITATION_ERROR_COPY, PAYMENT_COPY } from "../lib/customer/copy.ts";
import { expect, openEditorSection, signIn, test } from "./support/customer.ts";
import {
  completeDraft,
  createDraft,
  FIXTURE_CONTENT,
  newGuestContext,
  publishDraft,
} from "./support/invitation-fixture.ts";
import {
  arriveAtCheckout,
  notifyPayment,
  openCheckout,
  PAID_PACKAGE,
  payCheckout,
  readCheckout,
  returnFromProvider,
  standInForProvider,
} from "./support/payment-provider.ts";

/**
 * Paying for an invitation (launch-readiness S11, S12, S13): an approved payment publishes and a refused one does not.
 * These journeys run on the deployment that charges, whose API uses the production Mercado Pago adapter against the
 * harness-only provider, so what they prove is the code that charges a customer. What they cannot prove is the real
 * provider's side: a purchase with a real card in production does that before opening.
 *
 * The provider notifies nobody unless a journey asks for it, so a payment confirmed without a notification was confirmed
 * by the API asking.
 */

/** How long a page that asks the provider takes to answer, on a machine shared by several browsers. */
const ANSWER_TIMEOUT_MS = 30_000;

/** The amount as every payment page states it. */
const TOTAL = PAYMENT_COPY.total(`$${PAID_PACKAGE.pesos.toFixed(2)} MXN`);

const publishButton = (page: Page) =>
  page.getByRole("button", { name: INVITATION_COPY.publish, exact: true });

/** Opens the publishing tab of one invitation, on a page loaded now. */
async function openPublishing(page: Page, id: string): Promise<void> {
  await page.goto(`/cuenta/invitaciones/${id}`);
  await openEditorSection(page, "Publicar");
}

/** Presses «Pagar y publicar» in the open editor, and answers the checkout the browser was sent to. */
async function startCheckout(page: Page): Promise<string> {
  await openEditorSection(page, "Publicar");
  await expect(page.getByText(TOTAL)).toBeVisible();
  await expect(publishButton(page)).toBeDisabled();
  await page.getByRole("button", { name: PAYMENT_COPY.pay, exact: true }).click();

  return arriveAtCheckout(page);
}

/** The return page says the payment is confirmed, for the amount that was charged. */
async function expectPaid(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: PAYMENT_COPY.paidHeading })).toBeVisible(
    { timeout: ANSWER_TIMEOUT_MS },
  );
  await expect(page.getByText(TOTAL)).toBeVisible();
}

test.describe.configure({ timeout: 120_000 });

test.describe("paid invitation", () => {
  test.beforeEach(async ({ page, customerEmail }) => {
    await standInForProvider(page);
    await signIn(page, customerEmail);
  });

  test("an approved payment is confirmed on return, without its notification, and the invitation publishes (S11, S12)", async ({
    page,
    browser,
    clientIp,
  }) => {
    const id = await createDraft(page, { packageName: PAID_PACKAGE.name });
    await completeDraft(page);

    // The customer first goes back without paying. Pressing the button again asks the provider about that checkout, and
    // resumes it because nobody paid it.
    const abandoned = await startCheckout(page);
    await page.goto(`/cuenta/invitaciones/${id}`);
    const checkout = await startCheckout(page);
    expect(checkout).toBe(abandoned);
    expect(await readCheckout(checkout)).toEqual({
      amount: PAID_PACKAGE.pesos,
      currency: "MXN",
    });

    const attempt = await payCheckout(checkout, "approved");
    await returnFromProvider(page, attempt);
    await expectPaid(page);

    // The notification arrives afterwards and finds the payment already recorded.
    expect(await notifyPayment(checkout, attempt)).toEqual({
      status: 200,
      body: { outcome: "duplicate" },
    });

    await page.getByRole("link", { name: PAYMENT_COPY.backToInvitation }).click();
    const invitation = await publishDraft(page, id);

    const guest = await newGuestContext(browser, clientIp);
    const guestPage = await guest.newPage();
    const answer = await guestPage.goto(invitation.url);
    expect(answer?.status()).toBe(200);
    await expect(guestPage.getByText(FIXTURE_CONTENT.celebrantName).first()).toBeVisible();
    await guest.close();
  });

  test("a refused payment never publishes, and a second card on the same checkout does pay (S11, S13)", async ({
    page,
  }) => {
    const id = await createDraft(page, { packageName: PAID_PACKAGE.name });
    await completeDraft(page);

    const checkout = await startCheckout(page);
    await returnFromProvider(page, await payCheckout(checkout, "rejected"));
    await expect(
      page.getByRole("heading", { level: 1, name: PAYMENT_COPY.failedHeading }),
    ).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });

    // The disabled button is a courtesy: the API is what refuses, also to whoever enables it with the browser's tools.
    await openPublishing(page, id);
    await expect(publishButton(page)).toBeDisabled();
    await publishButton(page).evaluate((button: HTMLButtonElement) => {
      button.disabled = false;
      button.click();
    });
    await expect(page.getByText(INVITATION_ERROR_COPY["payment-required"])).toBeVisible({
      timeout: ANSWER_TIMEOUT_MS,
    });

    await openCheckout(page, checkout);
    await returnFromProvider(page, await payCheckout(checkout, "approved"));
    await expectPaid(page);

    await page.getByRole("link", { name: PAYMENT_COPY.backToInvitation }).click();
    await publishDraft(page, id);
  });

  test("a customer who paid and never came back is not charged again (S12)", async ({ page }) => {
    const id = await createDraft(page, { packageName: PAID_PACKAGE.name });
    await payCheckout(await startCheckout(page), "approved");

    // The browser was closed on the provider's page and no notification arrived, so the invitation still asks for a
    // payment. Asking for it again is what finds the one already made.
    await openPublishing(page, id);
    await page.getByRole("button", { name: PAYMENT_COPY.pay, exact: true }).click();

    await expect(page.getByText(INVITATION_ERROR_COPY["payment-already-paid"])).toBeVisible({
      timeout: ANSWER_TIMEOUT_MS,
    });
    await expect(page).toHaveURL(new RegExp(`/cuenta/invitaciones/${id}\\?`));
    await expect(page.getByRole("heading", { name: PAYMENT_COPY.paidHeading })).toBeVisible();
    await expect(publishButton(page)).toBeEnabled();
  });

  test("the notification alone confirms a payment whose customer never came back (S11)", async ({
    page,
  }) => {
    const id = await createDraft(page, { packageName: PAID_PACKAGE.name });
    const checkout = await startCheckout(page);
    const attempt = await payCheckout(checkout, "approved");

    expect(await notifyPayment(checkout, attempt)).toEqual({
      status: 200,
      body: { outcome: "processed" },
    });

    // Opening the invitation asks the provider nothing, so what it shows is what the notification recorded.
    await openPublishing(page, id);
    await expect(page.getByRole("heading", { name: PAYMENT_COPY.paidHeading })).toBeVisible();
    await expect(publishButton(page)).toBeEnabled();
  });
});
