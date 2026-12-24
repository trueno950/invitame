import { createHmac, randomInt, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

/**
 * The stand-in for Mercado Pago's API (launch-readiness S11), which `payment-provider-main.ts` starts as a harness
 * process. The API under test runs its production adapter against this server, so the paid journeys prove the code that
 * charges in production and never reach the real provider. It implements only the documented requests that adapter
 * makes: a Checkout Pro preference, the payment search by our reference, one payment, a full refund, and the signed
 * notification.
 *
 * The `/__e2e` paths are what a person does at the provider: paying a checkout with a card that is approved, refused, or
 * left in review, the end of that review, a charge returned from its panel, and the notification sent afterwards. Nothing notifies on its
 * own, because a journey must be able to prove that a payment is confirmed without it.
 */

export const PROVIDER_READY_PATH = "/__e2e/ready";
export const CHECKOUTS_PATH = "/__e2e/checkouts";
/** The address the provider sends a browser to: a host the API and the web both allow-list. */
export const PROVIDER_CHECKOUT_PAGE = "https://www.mercadopago.com.mx/checkout/v1/redirect";

/** What the provider answers to a card: `in_process` is a review, which it ends on its own as one of the other two. */
export type AttemptStatus = "approved" | "rejected" | "in_process";

/** What one checkout charges, as the API opened it. */
export interface CheckoutAnswer {
  /** Our own payment id, which the administrator's payment list shows. */
  readonly reference: string;
  readonly amount: number;
  readonly currency: string;
}

/** One attempt to pay a checkout. */
export interface AttemptAnswer {
  readonly paymentId: number;
  /** Where the provider sends the browser afterwards, with the query it appends. */
  readonly returnUrl: string;
}

/** What the API answered to the signed notification of one attempt. */
export interface NotificationAnswer {
  readonly status: number;
  readonly body: unknown;
}

interface Checkout {
  readonly id: string;
  /** Our own payment id, which every attempt on this checkout carries. */
  readonly reference: string;
  readonly amount: number;
  readonly currency: string;
  readonly returnUrl: string;
  readonly notificationUrl: string;
}

interface Attempt {
  readonly id: number;
  status: AttemptStatus | "refunded";
  readonly checkout: Checkout;
  readonly createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
}

interface Provider {
  readonly accessToken: string;
  readonly webhookSecret: string;
  /** Each checkout under the idempotency key it was asked with, so a repeated request answers the same one. */
  readonly checkouts: Map<string, Checkout>;
  readonly attempts: Attempt[];
}

/** An answer this server ends a request with, thrown so each handler reads as its successful path. */
class Refusal extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`refused with ${status}`);
    this.status = status;
  }
}

async function jsonOf(request: IncomingMessage): Promise<Record<string, unknown>> {
  let body = "";
  request.setEncoding("utf8");
  for await (const chunk of request) {
    body += chunk;
  }
  try {
    return JSON.parse(body) as Record<string, unknown>;
  } catch {
    throw new Refusal(400);
  }
}

function answer(response: ServerResponse, status: number, body?: unknown): void {
  if (body === undefined) {
    response.writeHead(status).end();
    return;
  }
  response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}

/** One payment as the provider's API answers it, reduced to the documented fields a consumer may read. */
function paymentOf(attempt: Attempt): Record<string, unknown> {
  return {
    id: attempt.id,
    status: attempt.status,
    external_reference: attempt.checkout.reference,
    transaction_amount: attempt.checkout.amount,
    currency_id: attempt.checkout.currency,
    date_created: attempt.createdAt,
    date_last_updated: attempt.updatedAt,
    date_approved: attempt.approvedAt,
  };
}

/** `POST /checkout/preferences`: the documented fields the journey depends on are required, not assumed. */
async function openCheckout(provider: Provider, request: IncomingMessage): Promise<unknown> {
  const key = request.headers["x-idempotency-key"];
  const body = (await jsonOf(request)) as {
    items?: Array<{ unit_price?: unknown; currency_id?: unknown }>;
    external_reference?: unknown;
    back_urls?: { success?: unknown; failure?: unknown; pending?: unknown };
    notification_url?: unknown;
  };
  const item = body.items?.[0];
  const returnUrl = body.back_urls?.success;

  if (
    typeof key !== "string" ||
    typeof body.external_reference !== "string" ||
    typeof item?.unit_price !== "number" ||
    typeof item.currency_id !== "string" ||
    typeof returnUrl !== "string" ||
    body.back_urls?.failure !== returnUrl ||
    body.back_urls.pending !== returnUrl ||
    typeof body.notification_url !== "string"
  ) {
    throw new Refusal(400);
  }

  const checkout = provider.checkouts.get(key) ?? {
    id: randomUUID(),
    reference: body.external_reference,
    amount: item.unit_price,
    currency: item.currency_id,
    returnUrl,
    notificationUrl: body.notification_url,
  };
  provider.checkouts.set(key, checkout);

  return { id: checkout.id, init_point: `${PROVIDER_CHECKOUT_PAGE}?pref_id=${checkout.id}` };
}

/** `GET /v1/payments/search`: the attempts of one reference, oldest first unless the caller asks otherwise. */
function searchPayments(provider: Provider, query: URLSearchParams): unknown {
  const results = provider.attempts
    .filter((attempt) => attempt.checkout.reference === query.get("external_reference"))
    .map(paymentOf);
  if (query.get("sort") === "date_created" && query.get("criteria") === "desc") {
    results.reverse();
  }

  return { paging: { total: results.length, limit: 30, offset: 0 }, results };
}

/** A customer paid one checkout. The return address carries the query the provider appends to a `back_url`. */
function pay(provider: Provider, checkout: Checkout, status: unknown): AttemptAnswer {
  if (status !== "approved" && status !== "rejected" && status !== "in_process") {
    throw new Refusal(400);
  }

  const now = new Date().toISOString();
  const attempt: Attempt = {
    id: randomInt(1_000_000_000, 100_000_000_000),
    status,
    checkout,
    createdAt: now,
    updatedAt: now,
    approvedAt: status === "approved" ? now : null,
  };
  provider.attempts.push(attempt);

  const returnUrl = new URL(checkout.returnUrl);
  for (const [name, value] of Object.entries({
    collection_id: String(attempt.id),
    collection_status: status,
    payment_id: String(attempt.id),
    status,
    external_reference: checkout.reference,
    payment_type: "credit_card",
    merchant_order_id: "1",
    preference_id: checkout.id,
    site_id: "MLM",
    processing_mode: "aggregator",
    merchant_account_id: "null",
  })) {
    returnUrl.searchParams.set(name, value);
  }

  return { paymentId: attempt.id, returnUrl: returnUrl.href };
}

/** The provider ends the review of one attempt, with nobody asking for it. */
function endReview(attempt: Attempt, status: unknown): AttemptAnswer {
  if (attempt.status !== "in_process" || (status !== "approved" && status !== "rejected")) {
    throw new Refusal(400);
  }
  attempt.status = status;
  attempt.updatedAt = new Date().toISOString();
  attempt.approvedAt = status === "approved" ? attempt.updatedAt : null;

  return { paymentId: attempt.id, returnUrl: attempt.checkout.returnUrl };
}

/** The whole amount of an approved payment goes back at once. */
function giveBack(attempt: Attempt): void {
  if (attempt.status !== "approved") {
    throw new Refusal(400);
  }
  attempt.status = "refunded";
  attempt.updatedAt = new Date().toISOString();
}

/** `POST /v1/payments/:id/refunds`, as the API asks for it. */
function refund(request: IncomingMessage, attempt: Attempt): unknown {
  if (typeof request.headers["x-idempotency-key"] !== "string") {
    throw new Refusal(400);
  }
  giveBack(attempt);

  return { payment_id: attempt.id, amount: attempt.checkout.amount, status: "approved" };
}

/** Sends the notification of one attempt, signed with the documented manifest, and answers what the API said. */
async function notify(provider: Provider, attempt: Attempt): Promise<NotificationAnswer> {
  const url = new URL(attempt.checkout.notificationUrl);
  const id = String(attempt.id);
  const requestId = randomUUID();
  const timestamp = String(Date.now());
  const digest = createHmac("sha256", provider.webhookSecret)
    .update(`id:${id};request-id:${requestId};ts:${timestamp};`)
    .digest("hex");
  url.searchParams.set("data.id", id);
  url.searchParams.set("type", "payment");

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-request-id": requestId,
      "x-signature": `ts=${timestamp},v1=${digest}`,
    },
    body: JSON.stringify({ action: "payment.updated", type: "payment", data: { id } }),
  });

  return { status: response.status, body: await response.json() };
}

/** What a journey does at the provider, or asks it: the harness-only half, reachable from this machine alone. */
async function control(provider: Provider, request: IncomingMessage, url: URL): Promise<unknown> {
  const [id, action, attemptId, notification] = url.pathname
    .slice(CHECKOUTS_PATH.length + 1)
    .split("/");
  const checkout = [...provider.checkouts.values()].find((stored) => stored.id === id);
  if (checkout === undefined) {
    throw new Refusal(404);
  }

  if (request.method === "GET" && action === undefined) {
    return {
      reference: checkout.reference,
      amount: checkout.amount,
      currency: checkout.currency,
    } satisfies CheckoutAnswer;
  }
  if (request.method === "POST" && action === "payments" && attemptId === undefined) {
    return pay(provider, checkout, (await jsonOf(request)).status);
  }
  const attempt = provider.attempts.find((stored) => String(stored.id) === attemptId);
  if (request.method === "POST" && notification === undefined && attempt !== undefined) {
    return endReview(attempt, (await jsonOf(request)).status);
  }
  if (request.method === "POST" && notification === "refund" && attempt !== undefined) {
    giveBack(attempt);
    return {};
  }
  if (request.method === "POST" && notification === "notification" && attempt !== undefined) {
    return notify(provider, attempt);
  }

  throw new Refusal(404);
}

async function handle(provider: Provider, request: IncomingMessage): Promise<unknown> {
  const url = new URL(request.url ?? "/", "http://provider.invalid");

  if (url.pathname.startsWith(`${CHECKOUTS_PATH}/`)) {
    return control(provider, request, url);
  }
  // Everything else is the provider's own API, which answers nothing to a caller without the credential.
  if (request.headers.authorization !== `Bearer ${provider.accessToken}`) {
    throw new Refusal(401);
  }
  if (request.method === "POST" && url.pathname === "/checkout/preferences") {
    return openCheckout(provider, request);
  }
  if (request.method === "GET" && url.pathname === "/v1/payments/search") {
    return searchPayments(provider, url.searchParams);
  }

  const [, id, refunds] = /^\/v1\/payments\/(\d+)(\/refunds)?$/.exec(url.pathname) ?? [];
  const attempt = provider.attempts.find((stored) => String(stored.id) === id);
  if (request.method === "GET" && refunds === undefined && attempt !== undefined) {
    return paymentOf(attempt);
  }
  if (request.method === "POST" && refunds !== undefined && attempt !== undefined) {
    return refund(request, attempt);
  }

  throw new Refusal(404);
}

/** A provider with its own checkouts and payments; the caller decides where it listens. */
export function createPaymentProviderServer(credentials: {
  readonly accessToken: string;
  readonly webhookSecret: string;
}): Server {
  const provider: Provider = { ...credentials, checkouts: new Map(), attempts: [] };

  return createServer((request, response) => {
    if (request.url === PROVIDER_READY_PATH) {
      answer(response, 204);
      return;
    }
    handle(provider, request).then(
      (body) => answer(response, 200, body),
      (error: unknown) => answer(response, error instanceof Refusal ? error.status : 500),
    );
  });
}
