import { expect, type Page } from "@playwright/test";

import { PAYMENT_PROVIDER_ORIGIN } from "./environment.ts";
import {
  type AttemptAnswer,
  type AttemptStatus,
  CHECKOUTS_PATH,
  type CheckoutAnswer,
  type NotificationAnswer,
  PROVIDER_CHECKOUT_PAGE,
} from "./payment-provider-server.ts";

/**
 * What a customer and the provider do at Mercado Pago, for the paid journeys (launch-readiness S11). The API talks to the
 * harness-only server of `payment-provider-server.ts`; the browser is sent to the provider's real address, which the
 * web's allow-list requires, and every request to it is answered here, so no run reaches Mercado Pago.
 */

/**
 * The plan the paid journeys buy, by the name the seed gives it. The seed prices nothing, so `paid-price.setup.ts`
 * sets this price in the administrator panel, as the owner of the product does before opening.
 */
export const PAID_PACKAGE = { name: "Basic", pesos: 299 } as const;

/** How long the checkout and the return take: each one crosses the web, its API, and the provider. */
const NAVIGATION_TIMEOUT_MS = 30_000;

async function ask<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(new URL(`${CHECKOUTS_PATH}/${path}`, PAYMENT_PROVIDER_ORIGIN), {
    method: body === undefined ? "GET" : "POST",
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    throw new Error(`The harness provider refused ${path} with ${response.status}.`);
  }
  return (await response.json()) as T;
}

/** Answers the provider's page to this browser: a blank document on the provider's own origin. */
export async function standInForProvider(page: Page): Promise<void> {
  await page.route("https://www.mercadopago.com.mx/**", (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: "<!doctype html><title>Mercado Pago</title><h1>Mercado Pago</h1>",
    }),
  );
}

/** Waits until the browser left for the provider's page, exactly as the provider addressed it, and answers its id. */
export async function arriveAtCheckout(page: Page): Promise<string> {
  await expect(page).toHaveURL(new RegExp(`^${PROVIDER_CHECKOUT_PAGE.replaceAll(".", "\\.")}`), {
    timeout: NAVIGATION_TIMEOUT_MS,
  });
  const id = new URL(page.url()).searchParams.get("pref_id") ?? "";
  // Nothing may be added to an address that belongs to the provider.
  expect(page.url()).toBe(`${PROVIDER_CHECKOUT_PAGE}?pref_id=${id}`);

  return id;
}

/** The customer goes back to a checkout they already opened, from its tab or its address. */
export async function openCheckout(page: Page, id: string): Promise<void> {
  await page.goto(`${PROVIDER_CHECKOUT_PAGE}?pref_id=${id}`);
}

export function readCheckout(id: string): Promise<CheckoutAnswer> {
  return ask<CheckoutAnswer>(id);
}

/** The customer pays the checkout with a card, and the provider answers with this status. The browser stays there. */
export function payCheckout(id: string, status: AttemptStatus): Promise<AttemptAnswer> {
  return ask<AttemptAnswer>(`${id}/payments`, { status });
}

/** The provider ends the review of one attempt; the customer and their browser take no part in it. */
export async function endReview(
  id: string,
  attempt: AttemptAnswer,
  status: Exclude<AttemptStatus, "in_process">,
): Promise<void> {
  await ask(`${id}/payments/${attempt.paymentId}`, { status });
}

/** The owner of the account returns one charge from the provider's own panel, without asking the API. */
export async function refundFromPanel(id: string, attempt: AttemptAnswer): Promise<void> {
  await ask(`${id}/payments/${attempt.paymentId}/refund`, {});
}

/** The provider notifies the API about one attempt, signed with the secret both were given. */
export function notifyPayment(id: string, attempt: AttemptAnswer): Promise<NotificationAnswer> {
  return ask<NotificationAnswer>(`${id}/payments/${attempt.paymentId}/notification`, {});
}

/**
 * The provider sends the browser back. The provider's own page starts the navigation, as it does in production: that is
 * what decides whether the browser sends the session cookie, so a test that typed the address would prove nothing.
 */
export async function returnFromProvider(page: Page, attempt: AttemptAnswer): Promise<void> {
  await Promise.all([
    page.waitForURL((url) => url.origin === new URL(attempt.returnUrl).origin, {
      timeout: NAVIGATION_TIMEOUT_MS,
    }),
    page.evaluate((url) => window.location.assign(url), attempt.returnUrl),
  ]);
}
