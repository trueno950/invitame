# Checkout and payments

This document describes the current, implemented payment core of the API (Milestone 7, S1, S3, S4) and its Mercado
Pago adapter and refund rule (`odd/tasks/mercadopago-payments.md`). It is the
operational companion of the code: the state machine and the entitlement rule live in
`apps/api/src/payments/domain/`, the use cases in `apps/api/src/payments/application/`, the adapters in
`apps/api/src/payments/infrastructure/`, and the SQL in `apps/api/src/payments/infrastructure/prisma-payment.repository.ts`.
The tables and their invariants are in [`../database/model.md`](../database/model.md).

## Shape

- `PaymentProvider` (`apps/api/src/payments/application/payment-provider.port.ts`) is the port: `createCheckout`
  answers the provider's reference and the browser redirect, `verifyWebhook` verifies one delivery from the raw
  body plus headers and answers either a normalized event or a refusal, and `findPayment` asks the provider what became
  of one checkout and answers the same normalized event. The application never sees a provider's status names, payload
  shape, signature scheme, or ids as anything but an opaque reference.
- One function writes a payment's status: `recordPaymentEvent` (`application/payment-event-intake.ts`). A verified
  notification and a lookup both end there, so the same fact is applied once whichever arrives first. An approval that
  is recorded and pays nothing — another amount or currency, a payment already paid or refunded, a reference that is not
  ours — is a customer who was charged for nothing, so it also leaves one `payment-approval-not-applied` error line with
  its outcome only (`odd/tasks/launch-readiness.md` S16;
  [runbooks §2](runbooks.md#an-approval-that-paid-nothing)).
- A normalized event is exactly `{ eventId, type, providerReference, amountMinor, currency, occurredAt }` with
  `type` in `paid`, `failed`, `expired`, `refunded`. It is validated field by field
  (`application/normalized-payment-event.ts`) and is the only form a provider payload takes in the domain.
- Checkout copies the package's current price into `Payment.amountMinor` and `Payment.currency` and never re-reads
  it. Retiring the catalog price and publishing another leaves the payment as the owner saw it (S1).
- The publication gate (`infrastructure/payment-gate.ts`) implements the invitations module's `INVITATION_PAYMENT_GATE`
  port. A package whose current price is 0 needs no payment; otherwise a `paid` payment for this invitation and its
  current package is required. A price the catalog cannot answer fails closed with reason `PAYMENT_PRICE_UNAVAILABLE`.
- The simulated adapter (`infrastructure/simulated-payment-provider.ts`) has no account and no network: the redirect
  points at the web's `/cuenta/invitaciones/<invitationId>/pago/simulado/<paymentId>` page, and the button on that page calls
  `POST /payments/simulated/<paymentId>/emit`, which builds and signs an event and hands it to the same verified
  intake the public route uses.

## Modes

`PAYMENTS_MODE` decides what the API charges and which adapter it binds.

| Mode | Where | Behavior |
| --- | --- | --- |
| `free` | Any environment. Default in development and test. | Today's Milestone 5 behavior: publication needs no payment, `POST /invitations/:id/checkout` answers 409 `PAYMENTS_DISABLED`, `GET /invitations/:id/payment` answers `paymentRequired: false`, and every webhook delivery is refused. No provider is bound that can charge. |
| `simulated` | Development and test only; refused in production. | The full flow with the simulated provider: checkout, the signed webhook, the owner read, and the publication gate. |
| `mercadopago` | Any environment; the production mode that charges. | Mercado Pago Checkout Pro in MXN behind the same port (`infrastructure/mercadopago-payment-provider.ts`): the checkout, the verified notification, the owner read, the publication gate, and the administrator refund. |

Production must set `PAYMENTS_MODE` explicitly: there is no default there, because the default would decide whether
money is charged. `simulated` is refused at startup in production, because its adapter can mint a valid signature
from a configuration value, so a deployment that ran it could grant publication to an event the API itself produced.

## Environment

| Variable | When | Rule |
| --- | --- | --- |
| `PAYMENTS_MODE` | Production: yes. Elsewhere: no. | `free`, `simulated`, or `mercadopago`. Defaults to `free` in development and test; required in production. |
| `PAYMENTS_SIMULATED_SECRET` | With `simulated` | The HMAC-SHA256 key of the simulated adapter, at least 32 characters, and different from `BETTER_AUTH_SECRET`, `AUTH_PROXY_SECRET`, and `AUTH_PROXY_SECRET_PREVIOUS`. Never logged, echoed, returned, or committed. |
| `PAYMENTS_RETURN_BASE_URL` | With `simulated` or `mercadopago` | The web origin the simulated redirect and the Mercado Pago `back_urls` point at, `http` or `https` (`https` in production), default `http://localhost:3000`. It is an origin only: no path, query, or fragment. |
| `PAYMENTS_WEBHOOK_BASE_URL` | With `mercadopago` | The public API origin Mercado Pago notifies; the notification URL is `<origin>/payments/webhooks/mercadopago`. An origin only, `https` in production. |
| `MERCADOPAGO_ACCESS_TOKEN` | With `mercadopago` | The API credential, sent as a Bearer token. Different from every other secret here. Never logged, echoed, returned, or committed. |
| `MERCADOPAGO_WEBHOOK_SECRET` | With `mercadopago` | The notification signature secret from the Mercado Pago panel. Different from the access token and from every auth secret. Never logged, echoed, returned, or committed. |
| `MERCADOPAGO_API_BASE_URL` | No | `https://api.mercadopago.com` by default; an origin only, so a sandbox proxy is a configuration change. `https` in production. |

Every message from `apps/api/src/config/environment.ts` names a variable and never echoes its value. In `free` mode
neither the secret nor the return origin is read, so an existing deployment needs no new variable to keep working.

## Trying the simulated flow locally

1. Apply the migration to your development database: `pnpm db:migrate` (it adds only
   `20261121120000_add_payments`).
2. Give a package a current price through the admin API. Prices are not seeded, so a package without one answers
   409 `PAYMENT_PRICE_UNAVAILABLE` — which is the fail-closed answer, not a bug.
3. Start the API with the mode and a secret:
   `PAYMENTS_MODE=simulated PAYMENTS_SIMULATED_SECRET="<at least 32 characters>" pnpm --filter @invitame/api dev`.
4. Create a draft with that package and open it in the web at `http://localhost:3000/cuenta/invitaciones/<id>`: the
   side column shows «Pagar y publicar» with the amount, and the button starts the checkout. From a shell,
   `POST /invitations/:id/checkout` with the owner session does the same; its answer carries `redirectUrl`, which
   points at the web's simulated page for that payment.
5. `POST /payments/simulated/<paymentId>/emit` with `{ "outcome": "paid" }` (or `"failed"`) and the owner session
   signs an event and posts it through the public intake; the simulated page's «Pagar» and «Simular rechazo» buttons
   do exactly that. The same input twice is a duplicate no-op, because the simulated event id is derived from the
   payment and the outcome. The return page `/cuenta/invitaciones/<id>/pago` then reads the state from the API, and
   the draft's publish button works once the payment is `paid`.

## Simulated signature scheme

`POST /payments/webhooks/simulated` accepts one header:

```text
x-invitame-signature: t=<unix seconds>,v1=<hex HMAC-SHA256>
```

The digest is `HMAC-SHA256(secret, "<t>.<raw body>")` rendered as lower-case hex. The signature covers the exact bytes
of the body, which is why the route reads `request.rawBody` and not the parsed JSON. Verification
(`infrastructure/simulated-signature.ts`) refuses, with one 400 and no detail:

- a missing, duplicated, unknown, or malformed header field;
- a digest that is not 64 lower-case hex characters, or that does not match (`crypto.timingSafeEqual`, after a length
  check, so the comparison is constant-time);
- a timestamp more than five minutes away from the API's clock, in either direction (replay protection);
- a body that is not the normalized event shape.

The rejection is a single `400 { "code": "PAYMENT_WEBHOOK_REJECTED" }`: a caller cannot tell a missing signature from
a stale one or a forged one. Nothing is written for a refused delivery.

## Mercado Pago

The adapter (`infrastructure/mercadopago-payment-provider.ts`) talks to Mercado Pago over HTTPS with the access
token, a 5 second timeout per request, and one structured `mercadopago-request-failed` log line per failure that
names only a category (status, timeout, network, unreadable answer) — never a body, a token, or a payer datum.

- **Checkout.** `createCheckout` posts a Checkout Pro preference: one item with the snapshot amount in MXN,
  `external_reference` = our `paymentId`, `back_urls` to `<PAYMENTS_RETURN_BASE_URL>/cuenta/invitaciones/<id>/pago`,
  `auto_return: "approved"`, `notification_url` = `<PAYMENTS_WEBHOOK_BASE_URL>/payments/webhooks/mercadopago`, and
  `X-Idempotency-Key` = the payment's idempotency key. It answers the preference's `init_point` as `redirectUrl`, and
  `providerReference` stays our `paymentId`, the one identifier both sides echo.
- **Notification signature.** `POST /payments/webhooks/mercadopago` reads `x-signature` (`ts=<ts>,v1=<hex>`),
  `x-request-id`, and the query's `data.id`, and verifies `v1` as HMAC-SHA256 with `MERCADOPAGO_WEBHOOK_SECRET` over
  `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`, constant-time, with the timestamp within ±5 minutes. Any
  failure is the same `400 PAYMENT_WEBHOOK_REJECTED` with no detail, and nothing is written.
- **Re-read, never trust the payload.** A verified payment notification re-reads `GET /v1/payments/<data.id>` and
  keeps only `external_reference`, `status`, `transaction_amount` (exact cents), `currency_id`, and the event time.
  The event time is `date_approved` for an approval and the payment's `date_last_updated` (then `date_created`) for a
  refusal, a refund, or a chargeback, so a refund event carries the refund instant and not the original charge.
  The event id is `mercadopago-<data.id>-<status>`, so a redelivery is a duplicate. `approved` → `paid`,
  `rejected`/`cancelled` → `failed`, `refunded`/`charged_back` → `refunded`; `pending`, `authorized`, `in_process`,
  and `in_mediation` are authentic but decide nothing. An authentic delivery of another topic or a status that
  decides nothing answers `200 { outcome: "ignored" }` and writes nothing, so Mercado Pago stops retrying. A signed
  delivery that names no topic at all is malformed rather than undecided, so it is refused with the same
  `400 PAYMENT_WEBHOOK_REJECTED` and is retried instead of being dropped silently.
  The existing intake still checks the snapshot amount and currency and the guarded transitions.
- **Lookup.** `findPayment` reads `GET /v1/payments/search?external_reference=<paymentId>`, newest attempt first, and
  keeps only the attempts whose `external_reference` is exactly ours. One approved attempt is a `paid` event, whatever
  happened to the others. With none approved, one whose money went back is a `refunded` event, and the checkout is
  `failed` only when every attempt was refused. No attempt, or one that is not decided yet, decides nothing. The answer
  also says whether an attempt is in review, whatever the others decided: `in_process`, `authorized`, `in_mediation`, or
  a status that Mercado Pago does not document. `pending` is not one of them, because it waits for the customer. The
  event is normalized by the same code as the notification's re-read, so both carry the event id
  `mercadopago-<id>-<status>`. The provider answers payments of the last three months, so an older one is not found here
  nor by the refund below.
- **Two charges on one checkout** (`odd/tasks/launch-readiness.md` S17). The notification of a returned charge is not
  enough to say that the payment was returned. The adapter searches the other attempts and reads by its id each one
  listed as approved, because the search can be late. While one of them stands for the same amount and currency, the
  delivery decides nothing (`ignored`, nothing stored) and the payment stays `paid`. If the provider does not answer,
  the delivery is refused, and the provider sends it again.
- **Refund.** `refund` returns every approved charge of the payment, because a payment that is being returned publishes
  nothing. For each one it posts `POST /v1/payments/<id>/refunds` with no amount (a full refund) and an
  `X-Idempotency-Key` derived from our payment and that charge, after finding the charges through
  `GET /v1/payments/search?external_reference=<paymentId>`. A search that answers the payment as `refunded` or
  `charged_back` is the same success without a second refund request, so a retried administrator action confirms the
  refund that already landed instead of failing.

## Confirming without the notification

A notification can be late, lost, or refused, and the customer has already been charged. So the API also asks the
provider when the customer comes back (`application/payment-lookup.use-cases.ts`, `odd/tasks/launch-readiness.md`
S12), in two places:

- `POST /invitations/:id/payment/confirm`, which the return page calls: it asks, and then answers exactly what
  `GET /invitations/:id/payment` answers. The one difference is a refused payment with another attempt in review: it
  reads `pending`, because the customer may still be charged, and nothing is stored for that.
- `POST /invitations/:id/checkout`, before it opens anything: a customer who paid and closed the browser is answered
  `409 PAYMENT_ALREADY_PAID` instead of being sent to pay again. Another checkout opens only when the provider answered
  about every earlier one and approved none; otherwise the answer is `503 PAYMENT_PROVIDER_UNAVAILABLE`, because a
  second charge costs the customer more than a few minutes of waiting. An approval that paid nothing, for another amount
  or currency or on a payment that was already returned, counts as a charge too, until it is returned as well. An
  attempt that is still in review answers `409 PAYMENT_IN_REVIEW` (`odd/tasks/launch-readiness.md` S15): the provider can
  approve it later on its own, so the customer is not sent back to that checkout either. Mercado Pago's own text gives
  the review less than two business days. A payment that is being returned answers `409 PAYMENT_REFUND_PENDING` until the
  provider confirms the refund ([below](#refunds-sin-reembolso-tras-publicar)). The first checkout of an invitation has
  nothing to ask about.

What a lookup may do is narrow on purpose:

- It asks only about checkouts that the configured provider opened for the invitation's current package, up to the
  newest ten, and only while no payment covers the invitation. The status stored here does not leave one out: a customer
  can go back to the page of a refused or a returned checkout and pay it there, and one attempt can be returned while
  another one on the same checkout is still in review.
- What the provider answers passes through the intake like any notification: the event id, the amount and currency
  against the snapshot, and the guarded transition. A lookup confirms a refund only when an administrator asked for it
  here: a payment that covers the invitation is never asked about, so a refund made in the provider's panel arrives by
  its notification alone.
- On the return page, a provider that does not answer changes nothing and is not an error: the customer sees the stored
  state, the notification may still arrive, and the next return asks again. The lookups of one request run together,
  so the customer waits for one 5 second timeout at most.
- `PaymentEvent.payloadSha256` of an event a lookup recorded is the digest of the normalized event, because no
  delivery exists to digest.
- Each transition a lookup applies logs `payment-recorded-by-lookup` with the event type and nothing else. A few are
  normal, because the browser can return first; one for every sale means the notifications are not arriving
  ([runbooks §2](runbooks.md#2-payment-webhook-or-refund-incident)).

There is no separate rate limit: a request makes one bounded read per checkout of the owner's own invitation, ten at
most, and a second checkout exists only after the provider refused, cancelled, or returned the payment of the first.

## Refunds: «Sin reembolso tras publicar»

An administrator may ask for a full refund only while the payment is `paid` and its invitation was never published
(`apps/api/src/payments/application/refund.use-cases.ts`). "Never published" reads `Invitation.firstPublishedAt`,
which the first publish sets and nothing clears, because `publishedAt` is cleared on unpublish and archive. The
admin click only asks the provider: the payment becomes `refunded` when the provider says so, in the notification of the
refund or in the answer to a lookup, and a `refunded` payment no longer opens the publication gate.

The claim is the payment's own, `Payment.refundRequestedAt` (`odd/tasks/launch-readiness.md` S14). It is stored before
the provider is called, once, and nothing clears it. From then on:

- That payment pays for nothing, although it stays `paid` until the provider confirms the refund. Another approved
  payment of the same invitation still publishes it, so a customer who paid twice gets one back and publishes with the
  other.
- No other checkout opens until the refund is confirmed (`409 PAYMENT_REFUND_PENDING`), because the first charge still
  exists. Once the payment is `refunded`, the customer pays the same invitation again and publishes it.
- An administrator can send the same refund again, even if another payment published the invitation meanwhile, which is
  how one that the provider did not accept is retried. The idempotency key is derived from the payment, so it is still
  one refund.

A publish that races a claim is settled by the database. A claim that leaves nobody paying for the invitation also
writes `Invitation.refundRequestedAt`, in the same transaction, and publishing is a guarded update of that row that
requires the column to be `NULL`: exactly one of the two lands. The approval of another payment clears the column.

In the `simulated` mode nothing confirms a refund, so an invitation whose only payment is claimed there cannot be paid
again.

## Adding a real provider adapter

1. Add the provider key to `PAYMENTS_MODE` in `apps/api/src/config/environment.ts`, plus the settings variant that
   carries its credentials (each variant carries only what its adapter needs) and its startup validation. Never echo a
   credential in an error message.
2. Add `apps/api/src/payments/infrastructure/<provider>-payment-provider.ts` implementing `PaymentProvider`:
   - `createCheckout` opens the provider's session with the payment's `amountMinor`, `currency`, and
     `idempotencyKey`, and answers the provider's reference and redirect URL. Never read the amount from a request.
   - `verifyWebhook` implements the provider's documented signature scheme over the raw body and the documented
     headers, refuses a stale delivery, then maps the payload to `NormalizedPaymentEvent` and validates it with
     `parseNormalizedPaymentEvent`. No provider status name, payload key, or customer datum may escape this file.
   - `findPayment` answers the event that decides one checkout, a refund included, with the very event id its
     notification carries, or `event: null` while nothing is decided. `inReview` says whether an attempt can still
     charge the customer without them doing anything, whatever the others decided; when a status leaves that in doubt,
     answer `true`. It answers `{ ok: false }` instead of throwing when the provider fails.
   - Anything that is not one of the four normalized types is a refusal, not a new domain status.
3. Add the case to `createPaymentProvider` in `apps/api/src/payments/payments.module.ts`. Nothing else changes: the
   checkout use case, the intake, the gate, the routes, and the tables are provider-neutral.
4. Add fixture tests with the provider's sandbox: a valid event, a forged signature, a stale timestamp, a duplicate
   delivery, an out-of-order delivery, and a mismatching amount or currency.
5. Document the provider's scheme and its environment variables next to this file.

## Production checklist for the owner

The provider is Mercado Pago (owner decision, `odd/tasks/owner-followups.md` L2). Before production charges money:

1. Keep `PAYMENTS_MODE=free` to publish without payment, or set `PAYMENTS_MODE=mercadopago` with the variables above.
2. Set `PAYMENTS_MODE` explicitly. It is required in production, and `simulated` is refused there.
3. Put every provider credential in the deployment's secret storage, never in `apps/api/.env` committed to the
   repository, a log line, a response, a fixture, or a documentation example.
4. Set the package prices through the admin API; a package without a current price cannot be published while the API
   charges (`402 INVITATION_PAYMENT_REQUIRED` with reason `PAYMENT_PRICE_UNAVAILABLE`).
5. Apply the migration (`pnpm db:migrate`) before starting the API that reads the tables.
6. Register the webhook URL (`https://<api origin>/payments/webhooks/<provider>`) with the provider and confirm that
   the provider's own retries are enabled: a duplicate delivery is a no-op by design.
7. Verify the provider's sandbox events end to end: forged, unsigned, stale, duplicate, out-of-order, and failed
   events, plus a price change after checkout (the payment must keep its amount). Then confirm the notifications
   really arrive: a paid checkout whose `PaymentEvent` came with a `payment-recorded-by-lookup` log line and no later
   delivery was confirmed by the lookup alone, which hides a wrong webhook URL or secret. Confirm the lookup too, which
   costs nothing: open a checkout, go back without paying, and press «Pagar y publicar» again. The provider's page must
   open a second time; a `503` there means the provider refuses the payment search, and no customer could retry.
8. Run one sandbox pass with test credentials: a refund of a never-published paid invitation, and the refusal of a
   published one.

## Routes and codes

Owner routes require the session; the owner comes only from the session, and another customer's invitation or payment
answers the same 404 as an unknown one.

| Route | Success | Refusals |
| --- | --- | --- |
| `POST /invitations/:id/checkout` | `200 { paymentId, redirectUrl, amountMinor, currency }` | `409 PAYMENTS_DISABLED`, `409 PAYMENT_NOT_REQUIRED`, `409 PAYMENT_PRICE_UNAVAILABLE`, `409 PAYMENT_ALREADY_PAID`, `409 PAYMENT_IN_REVIEW`, `409 PAYMENT_REFUND_PENDING`, `409 INVITATION_PACKAGE_LOCKED_BY_PAYMENT`, `409 INVITATION_NOT_EDITABLE`, `404 INVITATION_NOT_FOUND`, `503 PAYMENT_PROVIDER_UNAVAILABLE` |
| `GET /invitations/:id/payment` | `200 { paymentRequired, status, amountMinor, currency, paidAt, refundRequestedAt }` | `404 INVITATION_NOT_FOUND` |
| `POST /invitations/:id/payment/confirm` | The same `200` body, after asking the provider about a payment that is not confirmed yet; a refused one reads `pending` while another attempt is in review | `404 INVITATION_NOT_FOUND` |
| `POST /payments/webhooks/:provider` (public) | `200 { outcome: "processed" }`, `200 { outcome: "duplicate" }`, `200 { outcome: "ignored" }` | `400 PAYMENT_WEBHOOK_REJECTED` (no detail), `404 PAYMENT_PROVIDER_NOT_FOUND` |
| `GET /admin/payments?slug=<prefix>&status=<state>&limit=<1..50>&cursor=<opaque>` (admin) | `200 { items, nextCursor }`: the payments of every state, newest first, each with the invitation slug, the plan's name, the owner's e-mail address, `createdAt`, `paidAt`, `refundRequestedAt`, and `refundable` | `401`, `403`, `400` for another status or limit, `400 INVALID_CURSOR` |
| `GET /admin/payments/:paymentId` (admin) | `200 { paymentId, invitationId, invitationSlug, status, amountMinor, currency, provider, createdAt, paidAt, events: [{ type, outcome, receivedAt, processedAt }] }`, newest 50 events first; read-only and not audited | `401`, `403`, `400` for an id that is not a UUID, `404 PAYMENT_NOT_FOUND` |
| `POST /admin/payments/:paymentId/refund` (admin) | `200 { outcome: "requested" }`; the state changes only when the provider says so | `401`, `403`, `404 PAYMENT_NOT_FOUND`, `409 PAYMENT_NOT_REFUNDABLE`, `409 INVITATION_ALREADY_PUBLISHED`, `503 PAYMENT_PROVIDER_UNAVAILABLE` |
| `POST /payments/simulated/:paymentId/emit` (owner) | `200 { outcome: "processed" }`, `200 { outcome: "duplicate" }` | `409 PAYMENT_SIMULATED_DISABLED`, `404 PAYMENT_NOT_FOUND`, `400` for an outcome other than `paid` or `failed` |

`POST /invitations/:id/checkout` answers 200 and not 201: a repeated checkout resumes the same pending payment, with
the same idempotency key and the same snapshot, instead of creating a second resource.

## Package change

An invitation pins its package at creation and the `Invitation_pinned_fields_immutable` trigger refuses any later
change, so the API has no package-change route. If such a capability is added later it must refuse an invitation with
a `paid` payment (409 `INVITATION_PACKAGE_LOCKED_BY_PAYMENT`) instead of losing the payment; the checkout already
refuses that state today, and the gate never grants publication from a paid payment for another package.

## Web flow

The web is a server-first client of the owner routes (M7 T2; S1, S4). Nothing on a page decides whether an
invitation is paid: the state always comes from the API, so a query parameter, a cookie, or a client value can never
make a page say "paid", and the API's publication gate stays the only guard.

- **Client** (`apps/web/lib/server/invitations-api.ts`): `checkout(id)`, `payment(id)`, `confirmPayment(id)`, and
  `emitSimulatedPayment(paymentId, outcome)`. Each answer is parsed strictly — a redirect URL is kept as text and
  allow-listed by its caller, an amount is a non-negative whole number of minor units, a status is one of the five
  stored ones — and every documented refusal becomes its own typed failure (`payments-disabled`,
  `payment-not-required`, `payment-price-unavailable`, `payment-already-paid`, `payment-in-review`,
  `payment-refund-pending`, `payment-package-locked`, `payment-provider-unavailable`, `simulated-payment-disabled`,
  `payment-not-found`). An id that is not a UUID sends no request at all: an unreadable invitation is `not-found` and an
  unreadable payment is `payment-not-found`.
- **Draft page** (`/cuenta/invitaciones/<id>`): the side column shows the panel above the publish form, and its states
  are the API's — hidden when the deployment sells nothing (so a free draft renders exactly as it did before M7),
  «Pagar y publicar» with the amount while the gate asks for a payment, «Pago confirmado» with the date once it is
  paid, «Intentar de nuevo» after a `failed` or `expired` payment, and «Pagar de nuevo» while a payment is being
  returned and after it was (launch-readiness S14). That button stays during the refund because pressing it is what
  makes the API ask the provider: the checkout opens if the money went back, and the page says that it has not
  otherwise. A payment in review works the same way: the button stays, and pressing it says that the payment is still in
  review and that no other one opens meanwhile (launch-readiness S15). An amount the API requires but the page cannot format renders a note instead of a button, so no one pays
  a total nobody displayed. While a payment is due, the publish button is disabled with a hint; the API's 402
  `INVITATION_PAYMENT_REQUIRED` remains what actually refuses the publication, and its copy now points at «Pagar y
  publicar» instead of at a capability this milestone does not have.
- **Checkout redirect allow-list** (`checkoutRedirectPath` in `apps/web/lib/customer/invitation-payment.ts`): a
  checkout's `redirectUrl` is followed only when it is an absolute `http`/`https` URL whose origin is exactly the web
  origin of the request that submitted the form (`requestOrigin`), whose path is exactly
  `/cuenta/invitaciones/<that invitation's UUID>/pago/simulado/<UUID>`, and which carries no credentials, query,
  fragment, or trailing slash. The one external address it follows is Mercado Pago's Checkout Pro `init_point`: an
  `https` URL with no credentials or fragment whose host is `mercadopago` or `mercadolibre` on `.com` or `.com.mx`
  (or a subdomain of those), the same rule the API adapter applies before answering it. Anything else — another
  origin, `www.mercadopago.evil.com`, a protocol-relative URL, `javascript:` or `data:`, a relative path, another
  invitation's id — fails closed with the page's own error notice (`payment-redirect-refused`) instead of being
  followed, and a simulated redirect whose request origin cannot be determined is refused. `PAYMENTS_RETURN_BASE_URL`
  must therefore name the web origin the owner actually browses: a different host or port than the request's own is
  refused, which is the fail-closed answer and not a bug. An address that passes is followed exactly as it was answered:
  the editor's tab parameter (`seccion`) is added to this site's own pages only.
- **Return page** (`/cuenta/invitaciones/<id>/pago`): the provider sends the browser here, and the page renders
  `POST /invitations/:id/payment/confirm`, so an approved payment is confirmed on arrival even when its notification
  is late or lost — «Estamos confirmando tu pago» with an «Actualizar» link while it is pending or absent, «Pago
  confirmado» with the amount and the date plus the way back to publish, «El pago no se completó» with a retry button
  that starts the checkout again, and a package that needs no payment goes straight back to the invitation. A
  `refunded` payment says so with its own message, and so does one that is being returned, with the same «Actualizar»
  link. Mercado Pago's return query (`status`, `collection_status`, `payment_id`, and the rest) is dropped before the
  page reads its own notices: it is never payment state. A reload asks again, because the answer is never cached.
- **Admin refunds** (`/admin/pagos`, «Operación → Pagos»): an enrolled administrator sees the payments of every state,
  newest first and fifty per page (`GET /admin/payments`; launch-readiness S18), filtered by state and by the start of the
  invitation's link. Each row shows the owner's address, the plan, and the payment's id, and a «Reembolsar» form only
  where the API marks it `refundable`. An invitation whose checkout was never opened has no payment, so it is not here.
  A text that cannot be a link lists nothing and says what a link accepts, and an address with a broken page cursor opens
  the first page (launch-readiness S19; the invitation search does the same). The server action calls
  `POST /admin/payments/:paymentId/refund`, returns to the filters and the page it was sent from, says the refund was
  requested and that the state updates when Mercado Pago confirms it, and maps each refusal code to its own Spanish
  sentence. Until that confirmation the row says since when the refund was asked for, and its button is «Solicitar de
  nuevo», which sends the same one. The API's admin guard is what authorizes the refund; the hidden button is not.
- **Admin payment detail** (`/admin/pagos/<id>`, M9 T7; S4, S6): each row of that list links to its payment's
  read-only detail (`GET /admin/payments/:paymentId`), which shows the state, the amount, the adapter key, the created
  and paid instants, and the newest fifty events the verified intake stored — with a Spanish label for each event type
  and outcome, newest first — plus a link to `/admin/invitaciones/<invitationId>`. It shows no card data and no payer
  datum, because the API sends none, and viewing a payment writes no `AdminAction` row (L9).
- **Simulated page** (`/cuenta/invitaciones/<id>/pago/simulado/<paymentId>`): the development-only page the simulated
  checkout redirects to, under `/cuenta` so the session proxy covers it. It shows «Pago de prueba», says that no real
  charge happens, and offers «Pagar» and «Simular rechazo», each one a server action that calls
  `POST /payments/simulated/<paymentId>/emit` and redirects to the return page. A payment that cannot be read, is
  already paid, or belongs to a deployment that sells nothing shows «Este pago de prueba no está disponible».
- **Forms and copy**: every payment form is a server action (`apps/web/app/cuenta/invitaciones/actions.ts`), so it
  works without JavaScript like the rest of the draft page. Each new failure has its Spanish sentence in
  `INVITATION_ERROR_COPY`, the payment text lives in `PAYMENT_COPY` (`apps/web/lib/customer/copy.ts`), and no page
  shows an English message or a raw code. One unexpected failure is logged once as `invitation_call_failed` with the
  error class, the client's failure kind, and the class of its cause — never a body, a cookie, an id, or an amount.
