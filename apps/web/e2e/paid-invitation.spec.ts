import type { Browser, Page } from "@playwright/test";

import { INVITATIONS_COPY, INVITATIONS_PATHS } from "../lib/admin/invitations/copy.ts";
import {
  PAYMENTS_COPY,
  PAYMENTS_NOTICE_COPY,
  PAYMENTS_PATHS,
  PAYMENTS_STATUS_LABELS,
} from "../lib/admin/payments/copy.ts";
import { INVITATION_COPY, INVITATION_ERROR_COPY, PAYMENT_COPY } from "../lib/customer/copy.ts";
import { type Administrator, enrollOn, expect, test } from "./support/administrator.ts";
import { openEditorSection, randomClientIp, signIn } from "./support/customer.ts";
import { EDGE_CLIENT_IP_HEADER, PAID_WEB_ORIGIN } from "./support/environment.ts";
import {
  completeDraft,
  createDraft,
  FIXTURE_CONTENT,
  newGuestContext,
  publishDraft,
} from "./support/invitation-fixture.ts";
import {
  arriveAtCheckout,
  endReview,
  notifyPayment,
  openCheckout,
  PAID_PACKAGE,
  payCheckout,
  readCheckout,
  refundFromPanel,
  returnFromProvider,
  standInForProvider,
} from "./support/payment-provider.ts";

/**
 * Paying for an invitation (launch-readiness S11 to S19): an approved payment publishes, and one that was refused,
 * returned, or is still in review does not. These journeys run on the deployment that charges, whose API uses the
 * production Mercado Pago adapter against the harness-only provider, so what they prove is the code that charges a
 * customer. What they cannot prove is the real provider's side: a purchase with a real card in production does that
 * before opening.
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

/** Presses the payment button in the open editor, and answers the checkout the browser was sent to. */
async function startCheckout(page: Page, button: string = PAYMENT_COPY.pay): Promise<string> {
  await openEditorSection(page, "Publicar");
  await expect(page.getByText(TOTAL)).toBeVisible();
  await expect(publishButton(page)).toBeDisabled();
  await page.getByRole("button", { name: button, exact: true }).click();

  return arriveAtCheckout(page);
}

/** The return page says the payment is confirmed, for the amount that was charged. */
async function expectPaid(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: PAYMENT_COPY.paidHeading })).toBeVisible(
    { timeout: ANSWER_TIMEOUT_MS },
  );
  await expect(page.getByText(TOTAL)).toBeVisible();
}

/** The administrator's payment list, in a browser of their own. */
async function openPayments(browser: Browser, administrator: Administrator): Promise<Page> {
  const context = await browser.newContext({
    baseURL: PAID_WEB_ORIGIN,
    extraHTTPHeaders: { [EDGE_CLIENT_IP_HEADER]: randomClientIp() },
  });
  const page = await context.newPage();
  await enrollOn(page, administrator);
  await page.goto(PAYMENTS_PATHS.index);

  return page;
}

/** An administrator asks for the refund of what one checkout charged. */
async function requestRefund(
  browser: Browser,
  administrator: Administrator,
  checkout: string,
): Promise<void> {
  const { reference } = await readCheckout(checkout);
  const page = await openPayments(browser, administrator);
  const payment = page.getByRole("row").filter({ hasText: reference });
  await payment.getByRole("button", { name: PAYMENTS_COPY.refund }).click();
  await expect(page.getByText(PAYMENTS_NOTICE_COPY["refund-requested"])).toBeVisible({
    timeout: ANSWER_TIMEOUT_MS,
  });
  await expect(payment.getByRole("button", { name: PAYMENTS_COPY.refundAgain })).toBeVisible();
  await expect(payment.getByText(new RegExp(PAYMENTS_COPY.refundRequestedOn(".+")))).toBeVisible();
  await page.context().close();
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
    expect(await readCheckout(checkout)).toMatchObject({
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

  test("a payment in review opens no other checkout, and publishes once it is approved (S15)", async ({
    page,
  }) => {
    const id = await createDraft(page, { packageName: PAID_PACKAGE.name });
    await completeDraft(page);
    const checkout = await startCheckout(page);
    const attempt = await payCheckout(checkout, "in_process");
    await returnFromProvider(page, attempt);
    await expect(
      page.getByRole("heading", { level: 1, name: PAYMENT_COPY.pendingHeading }),
    ).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });

    // The checkout is still open at the provider, so going back to it could charge the customer twice.
    await openPublishing(page, id);
    await page.getByRole("button", { name: PAYMENT_COPY.pay, exact: true }).click();
    await expect(page.getByText(INVITATION_ERROR_COPY["payment-in-review"])).toBeVisible({
      timeout: ANSWER_TIMEOUT_MS,
    });
    await expect(page).toHaveURL(new RegExp(`/cuenta/invitaciones/${id}\\?`));
    await expect(publishButton(page)).toBeDisabled();

    await endReview(checkout, attempt, "approved");
    expect(await notifyPayment(checkout, attempt)).toEqual({
      status: 200,
      body: { outcome: "processed" },
    });
    await openPublishing(page, id);
    await expect(page.getByRole("heading", { name: PAYMENT_COPY.paidHeading })).toBeVisible();
    await publishDraft(page, id);
  });

  test("a customer who got a refund pays the same invitation again and publishes it (S14)", async ({
    page,
    browser,
    administrator,
  }) => {
    const id = await createDraft(page, { packageName: PAID_PACKAGE.name });
    await completeDraft(page);
    const returned = await startCheckout(page);
    await returnFromProvider(page, await payCheckout(returned, "approved"));
    await expectPaid(page);

    await requestRefund(browser, administrator, returned);

    // No notification said that the money went back, so the invitation is still waiting for it. Asking to pay again is
    // what makes the API ask the provider, and only then does another checkout open.
    await openPublishing(page, id);
    await expect(page.getByText(PAYMENT_COPY.refundPendingHint)).toBeVisible();
    const checkout = await startCheckout(page, PAYMENT_COPY.payAgain);
    expect(checkout).not.toBe(returned);

    await returnFromProvider(page, await payCheckout(checkout, "approved"));
    await expectPaid(page);
    await page.getByRole("link", { name: PAYMENT_COPY.backToInvitation }).click();
    await publishDraft(page, id);
  });

  test("an administrator finds an order that was not paid, and finds it again once it is (S18)", async ({
    page,
    browser,
    administrator,
    customerEmail,
  }) => {
    await createDraft(page, { packageName: PAID_PACKAGE.name });
    await completeDraft(page);
    const checkout = await startCheckout(page);
    const { reference } = await readCheckout(checkout);

    const panel = await openPayments(browser, administrator);
    const order = panel.getByRole("row").filter({ hasText: reference });
    const search = async (filters: { slug?: string; status: string }) => {
      await panel.getByLabel(PAYMENTS_COPY.slugLabel).fill(filters.slug ?? "");
      await panel.getByLabel(PAYMENTS_COPY.statusLabel).selectOption({ label: filters.status });
      await panel.getByRole("button", { name: PAYMENTS_COPY.search }).click();
      await panel.waitForURL((url) => url.searchParams.get("slug") === (filters.slug ?? ""));
    };

    await search({ status: PAYMENTS_STATUS_LABELS.pending });
    await expect(order).toContainText(customerEmail);
    await expect(order).toContainText(PAID_PACKAGE.name);
    await expect(order).toContainText(PAYMENTS_STATUS_LABELS.pending);
    await expect(order.getByRole("button", { name: PAYMENTS_COPY.refund })).toHaveCount(0);

    const slug = await order.getByRole("link").innerText();
    await search({ slug, status: PAYMENTS_STATUS_LABELS.paid });
    await expect(panel.getByText(PAYMENTS_COPY.emptyFiltered)).toBeVisible();

    // Clearing the filters clears what the controls show too, so the next search does not bring them back (S19).
    await panel.getByRole("link", { name: PAYMENTS_COPY.clearFilters }).click();
    await expect(order).toBeVisible();
    await expect(panel.getByLabel(PAYMENTS_COPY.statusLabel)).toHaveValue("");
    await expect(panel.getByLabel(PAYMENTS_COPY.slugLabel)).toHaveValue("");

    await notifyPayment(checkout, await payCheckout(checkout, "approved"));
    await search({ slug, status: PAYMENTS_STATUS_LABELS.paid });
    await expect(order).toContainText(PAYMENTS_STATUS_LABELS.paid);
    await expect(order.getByRole("button", { name: PAYMENTS_COPY.refund })).toBeVisible();

    // On a phone only the table scrolls sideways, never the page.
    await panel.setViewportSize({ width: 390, height: 844 });
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    // The refund comes back to the search it was asked from (S19).
    await order.getByRole("button", { name: PAYMENTS_COPY.refund }).click();
    await expect(panel.getByText(PAYMENTS_NOTICE_COPY["refund-requested"])).toBeVisible({
      timeout: ANSWER_TIMEOUT_MS,
    });
    await expect(panel.getByLabel(PAYMENTS_COPY.slugLabel)).toHaveValue(slug);
    await expect(order).toBeVisible();
    await panel.context().close();
  });

  test("the administrator's lists explain a text that is no link, and open the first page for a broken address (S19)", async ({
    browser,
    administrator,
  }) => {
    const panel = await openPayments(browser, administrator);

    for (const [path, copy] of [
      [PAYMENTS_PATHS.index, PAYMENTS_COPY],
      [INVITATIONS_PATHS.index, INVITATIONS_COPY],
    ] as const) {
      await panel.goto(path);
      await panel.getByLabel(copy.slugLabel).fill("ana y daniel");
      await panel.getByRole("button", { name: copy.search }).click();
      await expect(panel.getByText(copy.unreadableSlug)).toBeVisible();
      await expect(panel.getByLabel(copy.slugLabel)).toHaveValue("ana y daniel");
      await expect(panel.getByRole("table")).toHaveCount(0);

      await panel.goto(`${path}?slug=ana&cursor=cortado`);
      await expect(panel).toHaveURL(new RegExp(`${path}\\?slug=ana$`));
      await expect(panel.getByRole("heading", { level: 1, name: copy.heading })).toBeVisible();
    }
    await panel.context().close();
  });

  test("a customer charged twice on one checkout still publishes once a charge goes back (S17)", async ({
    page,
  }) => {
    const id = await createDraft(page, { packageName: PAID_PACKAGE.name });
    await completeDraft(page);
    const checkout = await startCheckout(page);
    const kept = await payCheckout(checkout, "approved");
    const duplicate = await payCheckout(checkout, "approved");
    await notifyPayment(checkout, kept);
    await notifyPayment(checkout, duplicate);

    await refundFromPanel(checkout, duplicate);
    expect(await notifyPayment(checkout, duplicate)).toEqual({
      status: 200,
      body: { outcome: "ignored" },
    });

    await openPublishing(page, id);
    await expect(page.getByRole("heading", { name: PAYMENT_COPY.paidHeading })).toBeVisible();
    await publishDraft(page, id);

    // With the other charge returned too, nothing pays for the invitation any more.
    await refundFromPanel(checkout, kept);
    expect(await notifyPayment(checkout, kept)).toEqual({
      status: 200,
      body: { outcome: "processed" },
    });
  });
});
