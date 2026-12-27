# Launch readiness — what the repository can do before the first paid release

Status: T1 to T20 are merged to `master` (T11 to T15 as #132, `ab3bd93`; T16 to T18 as #133, `d7b3c0b`; T19 as #134,
`1ff76a2`; T20 as #135, `59ba37a`); T21 is on `fix/admin-list-filters`, not published.
Complements `odd/tasks/m10-release.md` (infrastructure, CI, backups, runbooks are already there); this document covers
the product-side gaps found on 2026-12-08. Delivery: `ask-on-risk`. Runners: `node --test` specs, `test:db`, `test:e2e`.

## Specs

- S1 — Prices: «Basic $299 · Premium $549 · Deluxe $899» (MXN, per invitation). There is no production database yet,
  so the amounts are set in `/admin` at the first release (m10 T8); the release checklist names them.
- S2 — Payments at launch: «no vamos a dar nada gratos no conviene». The first release charges; the Mercado Pago
  sandbox test runs before it. Supersedes m10 S2 («Gratis (recomendado)»).
- S3 — Legal: «haz un oque consideres», then «no quiero agrgear nada de eso es una pagina sencilla» and the contact
  «hola@invitame.com». Short privacy notice, terms, and refund policy pages: the responsible party is the brand
  «InvitaMe» (no person, legal entity, or address), the only contact is hola@invitame.com, no placeholders remain, no
  page shows a draft note («quita Borrador: este texto está pendiente de revisión legal.»), each page is linked from the landing footer, and repeats the FAQ
  refund rule word for word.
- S4 — Sharing and search: the landing has a title, description, and Open Graph preview image; private pages
  (`/i/`, `/cuenta`, `/admin`, `/crear/vista`) are kept out of search indexes.
- S5 — Conversion measurement: know how many visitors start an invitation and how many pay (audit first).
- S6 — Verification: browser tests and a visual check of the landing on desktop and phone with real catalog data.
- S7 — Phone preview in development: «Sí» — `WEB_DEV_ALLOWED_ORIGINS` lets `next dev` serve a LAN address.

- S8 — Conversion counters: «8 si» (approval of the T4 proposal in L4): a daily `SiteActivityDay(day, source, count)`
  aggregate with sources `LANDING_VIEW` and `CHOOSER_VIEW`, no visitor identifier, counted on the server when the
  landing and `/crear` render, shown on `/admin/analitica` as «aperturas» (not «personas»), and purged with the same
  90-day retention as `InvitationView`. Additive migration only.
- S9 — Invoices: «11 no facturamos». No page promises an invoice (CFDI).
- S10 — Testimonials: «12 crealo». A testimonials section on the landing fed only by real testimonials given with
  permission; it renders nothing while the list is empty, so no testimonial is ever invented.
- S11 — Paid journey in the browser: «una prueba de navegador con el pago simulado. Si se aprueba, publica; si se
  rechaza, no publica.» The journey runs the production adapter (`PAYMENTS_MODE=mercadopago`) against a harness-only
  provider: `PAYMENTS_MODE=simulated` is refused in production, so it would prove code that never charges.
- S12 — Confirmation without the notification: «que la API consulte el pago a Mercado Pago cuando el cliente regresa,
  para no depender solo del aviso.» What the provider answers passes through the same transaction as a notification
  (event id, amount and currency against the snapshot, guarded transition), so either one may arrive first. A provider
  that does not answer changes no payment. Pressing «Pagar y publicar» again is also a return: the checkout asks first,
  so a payment that was already approved is never charged twice, and no other checkout opens while the provider cannot
  say that the earlier ones (the newest ten) were not paid.
- S13 — Required by S12 and not stated by the owner: an approval pays its checkout even after a rejected card. Mercado
  Pago documents `rejected` as «El pago fue rechazado (el usuario puede intentar pagar nuevamente)», and both attempts
  carry our payment id. The m7 S4 rule made `failed` terminal, so that approval was ignored: a charged customer read
  «No se cobró tu paquete». `failed -> paid` becomes legal; every other ignored pair stays ignored.
- S14 — Paying again after a refund: «Si le reembolsas a un cliente y vuelve a pagar la misma invitación, se le cobra,
  pero no puede publicarla.» The refund claim belongs to the payment, so another approved payment of the invitation
  publishes it, and one that is being returned never does. «La del reembolso necesita una migración que solo agrega, sin
  borrar nada.» «Sin reembolso tras publicar» does not change. Assumptions, not stated by the owner: until the refund is
  confirmed no other checkout opens, because the first charge still stands; the API asks the provider for that
  confirmation too, as in S12; and the administrator can send the same refund again, because one that the provider did
  not accept would otherwise block the customer for good.
- S15 — Payment in review: «Si un pago sigue en revisión, el cliente puede abrir otro y podrían cobrarle los dos.» While
  the provider says that an attempt is in review, no other checkout opens and the customer reads why. A payment that the
  customer did not finish is not in review and blocks nothing: Mercado Pago documents `pending` as «El usuario aún no ha
  completado el proceso de pago» and `in_process` as «El pago está en proceso de revisión».
- S16 — Approval that is not accepted: «Si llega un pago aprobado con un monto o una moneda que no coinciden, no se
  acepta, pero tampoco queda aviso en los registros.» Each approval that is recorded and pays nothing leaves one error
  line. Assumption: the two other ways an approval pays nothing leave it too, because the customer was charged there as
  well: a payment already paid or refunded, and a reference that is not ours.
- S17 — Two charges on one checkout: «si a un cliente se le cobra dos veces en el mismo intento de pago y se le devuelve
  un cobro, el sistema da todo el pago por reembolsado.» «El sistema miraría todos los cobros de ese intento antes de
  darlo por reembolsado.» While another charge for the same amount stands, the payment stays `paid` and publishes.
  Assumption, not stated by the owner: «Reembolsar» returns every charge of that payment, because a claimed payment
  publishes nothing, so returning one of them would leave the customer charged for nothing.
- S18 — Every order in the panel: «una lista completa de pedidos, con todos los estados y filtros. Cuando alguien te
  escriba «pagué y no aparece», ahí lo encontrarías.» `/admin/pagos` lists the payments of every state, newest first, a
  page at a time, filtered by state and by the start of the invitation's link. The refund stays where the rule allows it.
  Assumptions, not stated by the owner: each row also shows the plan and the owner's e-mail address, which
  `/admin/invitaciones` already shows; there is no search by e-mail address, because the filters travel in the page's
  address; an invitation whose checkout was never opened is not an order.
- S19 — The filters of the administrator's lists: «Los cuatro detalles de la revisión. El principal: buscar «ana y daniel»
  con espacios muestra todos los pedidos sin avisar.» «Incluiría la búsqueda de invitaciones, que tiene el mismo problema
  con los espacios.» In `/admin/pagos` and `/admin/invitaciones`, a text that cannot be a link lists nothing, says why, and
  stays in the field; «Limpiar filtros» also clears the controls; and an address with a broken page cursor opens the first
  page. In `/admin/pagos`, a refund returns to the filters and the page it was asked from.

## Tasks

| ID | Task | Specs | Route | Commit |
| --- | --- | --- | --- | --- |
| T1 | Dev phone preview (`next.config.ts`, `turbo.json`) | S7 | inline | 32adb5b |
| T2 | Legal draft pages and footer links | S3 | worker | (this commit) |
| T3 | Metadata, Open Graph image, robots, sitemap | S4 | worker | (this commit) |
| T4 | Conversion measurement audit | S5 | explore | audit only, see L4 |
| T5 | Record S1-S2 in m10 and the release checklist | S1, S2 | inline | 94d3b69 (m10), this commit (docs) |
| T6 | Browser tests and visual check | S6 | inline | 8bfd628 |
| T7 | Simplify the legal pages: brand as responsible party, hola@invitame.com, no placeholders | S3 | worker | a95af40 |
| T8 | Landing and chooser opening counters | S8 | worker | (this commit) |
| T9 | Check that no page promises an invoice | S9 | inline | none found |
| T10 | Testimonials section that hides while empty | S10 | inline | (this commit) |
| T11 | `failed -> paid`, and the events of one payment decided one at a time | S13 | inline | 3fca3d3 |
| T12 | Provider lookup behind the port, shared intake, `POST /invitations/:id/payment/confirm`, and the check before a repeated checkout | S12 | inline | 4103ee6 |
| T13 | The return page confirms through that route, and the provider's address is followed untouched | S11, S12 | inline | 51d8d8c, d2065e0 |
| T14 | Paid journey in the browser against a harness-only provider | S11, S12, S13 | inline | 141d214 |
| T15 | No other checkout while an earlier one may have been paid | S12 | inline | 61c93c2 |
| T16 | Refund claim per payment, paying again after a refund, and sending a refund again | S14 | inline | API 23c414f, 895fd9a; web c098641 |
| T17 | No other checkout while an attempt is in review | S15 | inline | 9e903be, 2503775 |
| T18 | One error line for an approval that pays nothing | S16 | inline | 5d0134d |
| T19 | A returned charge refunds its payment only when no other one stands | S17 | inline | 7a3fb98, 2538625 |
| T20 | Every payment state in `/admin/pagos`, with filters and pages | S18 | inline | f832707 |
| T21 | The four notes of the review of T20, also in the invitation search where they apply | S19 | inline | (this commit) |

## Log

- L1 — Owner: «si hoy fueramos a salir a prod que mejorarias?» then «con todos en orden, todo lo que puedas hace».
- L2 — Owner answers: prices «Basic $299 · Premium $549 · Deluxe $899»; legal «haz un oque consideres»; Railway
  «Sí, solo lectura»; phone preview to master «Sí»; payments «no vamos a dar nada gratos no conviene».
- L3 — Evidence: Railway lists two unrelated projects and no InvitaMe project, so production does not exist yet
  (m10 T8). The landing merge `9c66ac7` was pushed straight to protected `master` (admin bypass,
  `enforce_admins: false`), so its CI checks never ran before merge; from now on work goes through a branch and a PR.
- L4 — T4 audit (explorer): `/admin/analitica` already answers per day, for administrators only, drafts created (with an
  account), checkouts started, payments approved, and first publications; invitation opens are counted in
  `InvitationView` (90-day retention script, Railway schedule not created yet). Missing: landing visits, «Crear mi
  invitación» clicks, and anonymous chooser starts (unobservable: the pre-account choice lives only in the URL). No
  third-party tracker exists. Smallest fill: a `SiteActivityDay(day, source, count)` aggregate mirroring
  `InvitationView`, sources `LANDING_VIEW` and `CHOOSER_VIEW`, shown on `/admin/analitica` and added to the retention
  purge. It needs an additive migration, so it waits for the owner's approval; counts are labelled «aperturas», not
  «personas», because deduplication would need visitor identifiers.
- L5 — T6 evidence: `pnpm build` passed. Browser suite on disposable Postgres and Mailpit: the first run failed 25
  specs with «the e2e database has no published template; seed the catalog with `pnpm db:seed`» because the local
  procedure in `docs/development/quality-gates.md` omitted the seed CI runs; the seed step is now documented. Seeded
  run: 61 passed, 1 `beforeAll` timeout (xv-editorial-01 setup, 180 s) with its 5 dependents not run; that file alone:
  6 passed in 35 s, so the timeout was load, not a defect. Visual check with Playwright Chromium at 1440 and 390 px of
  the gallery and the price cards with real catalog data (local prices $199/$399/$599 are dev data; S1 prices are set
  in `/admin` at the release).

- L6 — Owner, after the advice that a natural person can be the responsible party: «de los datos leges no soy una empresa
  como le hacemos», then «no quiero agrgear nada de eso es una pagina sencilla», then the contact «hola@invitame.com».
  The parent advised that a Mexican privacy notice needs at least a responsible party and a contact; the owner chose the
  brand and one email. S3 rewritten; T7 opened.
- L7 — Owner: «quita Borrador: este texto está pendiente de revisión legal.» S3 rewritten: no draft note on any page.
- L8 — Owner: «8 si, 9 que recomiendas, 11 no facturamos 12 crealo». S8-S10 added; T8-T10 opened. T9: `grep -i "factura|CFDI"` over `apps/web/lib` and `apps/web/app` finds no promise of an invoice.
- L9 — T8 evidence: independent verify (gentle-ai-verify) met every item: the migration applies to a fresh database and
  on top of master's 44 migrations; `POST /public/site-activity` refused 7 bad-secret variants (403) and 8 bad bodies
  (400) with zero counts; API 2643/2643, web 3210/3210, db specs 15/15. Native review `review-b47b2276f8e65be5`
  (high tier) approved and acknowledged; its non-blocking findings fixed here: `/admin/analitica` shows the site table's
  own notice instead of hiding the whole page when that read fails, and the retention purge deletes the two tables in
  sequence (each delete idempotent, so a failed run is safe to rerun). Also fixed a master defect from T2: `/privacidad`,
  `/terminos`, and `/reembolsos` are now reserved invitation slugs.
- L10 — Owner: «9 que recomiendas», then «continua». The recommendation (Railway email notifications, a free external
  uptime monitor on both `/health` routes, a daily manual check of the P1 events) is recorded in
  `docs/development/runbooks.md` §10 as a proposal; no row is filled until the owner names the responsible person.
- L11 — Owner, 2026-12-21: «Si tuvieras que validar algo para asegurarnos que realmente funciona que seria?». Proposed:
  «1. **Ahora, sin tus cuentas:** una prueba de navegador con el pago simulado. Si se aprueba, publica; si se rechaza, no
  publica. 2. **También ahora:** que la API consulte el pago a Mercado Pago cuando el cliente regresa, para no depender
  solo del aviso. Esto cambia cómo se confirman los cobros, así que necesito tu aprobación. 3. **Antes de abrir:** una
  compra real con tarjeta en producción, y el reembolso de otra sin publicar. […] ¿Apruebas que haga el 1 y el 2?».
  Owner: «si». S11 and S12 added; item 3 stays with the owner (m10 T8).
- L12 — Evidence behind S12 and S13. No browser spec paid before this work: 15 spec files, no payment word. The signed
  notification was the only confirmation, and Mercado Pago does not say whether a retry renews its timestamp, which the
  API accepts for five minutes. Provider documentation read on 2026-12-21: the payment search answers by
  `external_reference` (`/reference/payments/_payments_search/get`), its Node SDK types the answer as
  `{ paging, results }` with a numeric `transaction_amount`, and a merchant order holds several payments, `rejected`
  being «Payment was rejected. The user may retry payment.».
- L13 — T11 and T12 evidence. T11: 4 of 45 use-case tests failed before the change for the expected reason; the database
  race test failed (39/40) with the domain rule alone, because an approval that landed together with the rejection of an
  earlier card was lost, and passes (40/40) with the payment row locked. T12: the lookup asks about the newest three open
  checkouts and not only the last one, because a customer can go back to the page of a refused checkout and pay it there;
  that rule was seen failing first. The other lookup tests were first run after the code, so twelve one-line faults were
  injected into it and each one fails a test. API 2665/2665, payments database spec 41/41. Known limit, unchanged by this
  work: the provider's search answers payments of the last three months, so neither the lookup nor the administrator's
  refund finds an older one.
- L14 — T13 and T14 evidence. T13: the client test failed before the change (`api.confirmPayment is not a function`) and
  the redirect test failed showing `&seccion=publicar` appended to Mercado Pago's own address, a defect found while
  designing T14 and older than this work. T14: four journeys on a second deployment that charges. Each was seen failing
  with the compiled app broken on purpose: without the check before charging again, the customer who had paid was sent to
  a second checkout; with a failed payment kept final, the second card never paid; without the payment gate, the refused
  payment published; with a return page that only reads, the approved payment stayed unconfirmed. The shared chooser
  fixture had a race of its own (it pressed a control before the stylesheet hid the other width's), reproduced with
  stylesheets delayed two seconds and fixed by waiting for each step to load.
- L15 — Browser suite with this code, on a loaded 8 GB machine: one run with three browsers passed 64 of 72, failed two,
  and skipped the six that depend on one of them; the two files passed 12 of 12 with two browsers, which is what CI uses.
  One failure was a write that took 5.18 s against Prisma's 5 s transaction limit. The other is older than this work:
  «accepts a guest's photo…» (`invitation-skin-proof.ts`) reads the guest page without waiting for the owner's
  publication to finish. Not changed here.
- L16 — Independent verifier over `2dfaf9b..141d214`, 2026-12-22: S11 and S13 met, S1 to S10 not altered, S12 met except
  one blocker. It ran the production adapter and the repository on PostgreSQL: 25 rounds of a notification and a lookup
  of the same approval at once gave one `applied` event each, and no unreadable answer changed a row. Blocker: when the
  payment search failed, «Pagar y publicar» opened another checkout although the earlier one was approved, which a test
  of T12 had pinned on purpose. T15 answers `503 PAYMENT_PROVIDER_UNAVAILABLE` instead, also after an approval whose
  amount or currency was refused, and asks about ten checkouts and not three, because the oldest of four was never asked
  about. The cost: while the provider's search is down, a customer who already opened a checkout has to wait; a first
  checkout asks nothing. Each rule was seen failing first. API 2668/2668, payments database spec 44/44 (three new races
  and refunds), paid journeys 5/5, the first one now going back without paying and resuming the same checkout.
- L17 — A refused search would now stop every retry, so its request was checked again (provider documentation read on
  2026-12-22). The reference labels `range`, `begin_date`, and even the payer and collector ids as required, while the
  provider's own guide searches by `external_reference` alone, as this API does, and answers up to 30 results. Only the
  real provider can confirm it, and that costs nothing: the release steps go back without paying and press the button
  again (`docs/development/runbooks.md` §1, `docs/development/payments.md`).
- L18 — Not changed, owner decision: a refund claim closes the invitation and not the payment (m7 T2). Reproduced on
  `2dfaf9b` and on this branch: a customer who was refunded can pay the same invitation again, is charged, and publishing
  answers `PAYMENT_REQUIRED`. S13 adds a second way in: a customer who paid two open checkouts now has two `paid` rows,
  and «Reembolsar» on the duplicate would keep them from publishing with the other one. The runbook (§2) returns the
  duplicate from the provider's panel instead, which a database test covers. The fix is a claim that belongs to the
  payment: an additive migration and a change of the refund rule.
- L19 — Recheck of that one blocker by the same verifier over `61c93c2`, 2026-12-22: fixed. With the search answering
  500, HTML, an oversized body, a network error, or a timeout, two presses opened nothing and changed no row; once it
  recovered, the next press answered already paid and the invitation published. The legitimate paths still reach the
  provider: a first checkout with the search down, an abandoned one, a refused card, an attempt still in review, and a
  payment that never got its reference. It found two wrong statements in the runbook, now corrected: a failed
  `create-checkout` gives the same 503, and two charges on one checkout are one `paid` payment. Reproduced: returning one
  of them before publishing leaves that payment `refunded` and the draft unpublishable, and after publishing the
  invitation stays published. That behavior is older than this work and belongs to the decision of L18.
- L20 — Whole browser suite on `61c93c2` with two browsers, 2026-12-22: 70 of 72 passed, the paid journeys among them, and
  two ran out of time while the same machine, already swapping, prepared the review copy and deleted temporary files: an
  autosave that took more than 5 s, and a journey that reached its 30 s limit. Repeated on their own, the first passed at
  once; the second reached its limit once more, with saves of 2 to 4 s, and passed in 14 s when the machine was quieter.
  The waits that T14 added to the shared fixture took 0 ms in that failing run.
- L21 — Native review, 2026-12-22: the whole branch exceeds what the tool accepts (`lens_context_budget_exceeded`), so a
  chain of two commits with the same final tree was built in a separate worktree. The API and its documents (27 files,
  1467 lines) are `high` and due for review, which waits for the owner's consent. The web and the browser harness (20
  files, 986 lines) are `medium` and not due (`under_budget`).
- L22 — The rest of the database specs, 2026-12-22: 606 of 607. The one that failed is older than this work and fails on
  any branch since 2026-12-11, so the CI job that runs it would have been red: the guest album spec pins the use case's
  clock to 2026-12-10 and dated its expired invitation from the real clock. The product was right; the untouched spec
  passes with the clock at that date. Its invitation now expires before both clocks: 607/607 on an empty database. The
  184 payment unit tests pass with the clock moved to 2026-12-10 and to 2028.
- L23 — Owner, 2026-12-22, to the consent question for the API part: «granted». Native review
  `review-9051e2ab368f54ea` (high tier; risk, resilience, and reliability) approved it with no correction and was
  acknowledged. Its ten notes do not block, and each was checked against the code. Eight change nothing: two assume that
  a customer can change the package of an invitation, which a trigger refuses and a database test proves; two ask for
  the web part, which is on this same branch and must ship with it; two are about payments that an earlier version left
  `failed` with an ignored approval, and no production database exists to hold one; the last two are the documented
  limit of ten checkouts and a cancelled attempt, whose status the adapter tests already cover. Two are real and wait
  for the owner, because both touch payments again and fit in the same change as L18: an attempt still in review lets
  the customer open another checkout, so both could be charged (older than this work; it needs a new state and copy),
  and an approval refused for its amount or currency stops the next checkout but leaves only its `PaymentEvent`, with
  no log line to notice it by.
- L24 — Delivery, 2026-12-22. The owner answered «si» to pushing `feat/payment-confirmation` and opening one pull request
  to `master`, above the 400-line budget because the API and the web must ship together: #132, opened at `866f9f6`. In
  CI, Quality gates and Database tests passed, and Browser tests failed: 70 passed, one failed, and the one after it did
  not run. It is the race that L15 had noted and left alone, in the guest album test. The CI trace shows the publication
  saved from 957 to 1273 ms and the guest's page read from 1029 to 1268 ms, and the owner's page with the photo
  published, so the product was right. With the publication delayed 1.5 s on purpose, the old test failed in the four
  designs with the same error and the corrected one passed in all four; it also passed in all four without the delay
  (`3713105`). A search for another press followed by a page load with nothing awaited in between found no other case.
- L25 — Owner, 2026-12-22, after #132 was merged by squash as `ab3bd93` («mergea») and `master` passed its three CI jobs.
  To «¿empiezo con las tres fallas de pago? Actualizaría tu `master` local con tu sesión de `git` y trabajaría en una
  rama nueva. La del reembolso necesita una migración que solo agrega, sin borrar nada.» the owner answered «si». S14 to
  S16 quote the three failures as they were listed; they settle L18 and the two notes of L23. Publishing the branch is
  not part of that answer. High-risk items: 1 (migration) and 4 (row locks), so one independent verifier at the end.
- L26 — Provider documentation read on 2026-12-22 for S15 (reference of `GET /v1/payments/{id}` and the result tables of
  Checkout API). An `in_process` payment (`pending_contingency`, `pending_review_manual`) is answered «menos de 2 días
  hábiles» and by e-mail; `authorized` is authorized and not captured; `in_mediation` is a dispute, so the money was
  taken; `pending` waits for the customer (voucher, transfer, or card challenge) and is cancelled after 30 days. The
  pages do not state that a review ends without the customer, only that its result is sent to them.
- L27 — T18 evidence, 2026-12-22. Three tests failed first because no line existed, and two faults injected afterwards
  (reporting events that charged nobody, reporting applied approvals) each fail one. On PostgreSQL, two deliveries of the
  same refused approval at once leave one event and one line. The line is an error, the one of a lookup stays
  information, and the wiring test compares whole lines, so an identifier cannot be added unnoticed. API 2671/2671,
  payments database spec 44/44.
- L28 — T16 evidence, API part, 2026-12-22. RED first: 19 unit tests and 7 database tests, one of them the failure as the
  owner read it (paid again after the refund, and the publication refused). GREEN: API 2683/2683, payments database spec
  53/53, and the other database specs unchanged (563). Nine faults injected one at a time — each lock, the condition of
  the hold, the refusal, the question to the provider — were each noticed by a test. The migration ran over rows stored
  with the previous schema: it copied the claim only to payments still `paid`, left every other column of `Payment` and
  all of `Invitation` with the same digest, and dropping the column drops its check too. The approval lifts the hold by
  id alone on purpose: with a condition on the column, PostgreSQL would not wait for a claim that is being stored, and a
  paid invitation would stay unpublishable.
- L29 — T16 evidence, web part, 2026-12-22. RED first: 13 unit tests, because a payment that is being returned read «Pago
  confirmado», its refusal had no text, and the administrator list did not say that a refund was waiting; and the new
  journey, on the builds that predate the change. GREEN: web 3214/3214 and the six paid journeys. The journey returns a
  payment in `/admin/pagos` against the harness provider, which now answers refunds, and nothing notifies the API:
  pressing «Pagar de nuevo» is what confirms the refund. Its first run failed the older S11 journey in the shared helper
  that opens an editor tab: a page that has just arrived shows the tabs of both widths until its stylesheet does. A
  stylesheet delayed 1.5 s on purpose reproduced the same error, and the helper now waits for the page. Found and left for
  the owner, because it is older and nobody asked for it: after a rejected or returned payment the pages state the amount
  of that payment, and the next checkout charges the price in force. They differ only when the price changed in between,
  and the provider's page states the real one before charging.
- L30 — T17 evidence, 2026-12-22. RED first: nine API tests, one web test, and the new journey on the builds that
  predate the change, where pressing «Pagar y publicar» with a payment in review sent the customer back to the
  provider's page. GREEN: API 2689/2689, web 3214/3214, payments database spec 53/53, and the seven tests of the paid
  journeys. Ten faults injected afterwards were each noticed. The provider's answer says separately whether an attempt
  is in review, because one attempt can be refused, or returned, while another one waits. The same checkout is not
  resumed either: it is still open at the provider, and a second card there could be charged too. Three choices nobody
  asked for, so they are marked as such. A status that Mercado Pago does not document counts as a review, because the
  cost of guessing wrong is a second charge. A paid invitation still answers that it is paid, and one that is being
  returned still answers that, whatever another attempt does. The return page keeps saying «Estamos confirmando tu
  pago», instead of «No se cobró tu paquete», to a customer whose first card was refused while the second is in review.
- L31 — Whole checks on `9e903be`, 2026-12-22: API 2689/2689, web 3214/3214, the 45 database spec files 616/616, and the
  whole browser suite with two workers 74/74. The changed screens were also looked at, at 1440 and 390 px: a refund that
  waits, the refusal it causes, the refunded payment, a payment in review and its refusal, and the administrator list.
  Two details were found and left for the owner, because both are older than this work. On a phone the administrator's
  payment list makes the whole page wider than the screen (163 px with no refund waiting): the text for screen readers
  in its buttons falls outside the table's own scroll box. The payment return page prints its sentence twice.
- L32 — Independent verification of T16 to T18 on `9e903be`, and its corrections, 2026-12-22. S1 to S13 did not change,
  S14 and S16 are met, the migration ran over rows of the previous schema, and six races between refunds, approvals, and
  publications, 150 rounds each, broke no rule and never deadlocked. S15 failed on one path: with one card in review and
  another one approved on the same checkout, returning the approved one before the review ended made the API forget the
  review, and the next press opened another checkout. The lookup asked only about payments whose stored status could
  still change, and that status describes one attempt, not its checkout. It asks about every checkout of the package now
  (`2503775`; RED first, three unit tests and one database test). Two consequences were accepted: a charge on a checkout
  whose payment was already returned stops the next checkout until it goes back too, and a provider that does not answer
  also stops a customer who pays again after a refund. The other finding came from this branch: a publication refused by
  a claim answered «already published» for a draft when the approval of another payment lifted the hold in between, in 4
  of 150 rounds (`895fd9a`; RED first, one database test). Two notes stay as they are. The migration marks a payment made
  after a confirmed refund as being returned, because it could not publish either, and no production database has such a
  row. The refund of a duplicate whose notification is lost is not asked about while the other payment stands, so its row
  keeps saying that it waits. The same verifier then checked the correction once, 35 checks of 35: the path is closed for
  every status an earlier checkout can have, and paying again after a refund still works. It left one note for the owner:
  a customer who was charged on a checkout already returned reads that the payment service is not available and to try
  again in a few minutes, which waiting never solves. An approval for another amount has read the same since T15. The
  runbook says how to return that charge, which is what lets the customer pay again.
- L33 — Checks after the corrections, 2026-12-22: API 2692/2692, web 3214/3214, the 45 database spec files 618/618, and
  the whole browser suite with two workers 74/74. The native review refuses the whole branch for its size, so a separate
  copy holds it as two candidates with the same final tree: the API (31 files, 1733 lines) and the web with the documents
  (23 files). Both are `high`, and each one waits for the owner's consent.
- L34 — Owner, 2026-12-23, to the consent question for the API part: «granted». Native review
  `review-cc8a9f57f941d5ec` (high tier; risk, resilience, and reliability) approved it with no correction and was
  acknowledged. Its five notes do not block, and each was checked against the code. Two are the same case, older than
  this work: with two approved charges on one checkout, the notification that one of them went back moves the whole
  payment to `refunded`, although the other charge stands. This branch changes what follows, because the customer cannot
  pay a third time until that charge goes back too. The second charge leaves its error line when it arrives, and the
  runbook (§2) says to let the customer publish before returning it. Deciding that notification from every attempt on
  the checkout, as the lookup does, would remove the case; it waits for the owner. Two were already known: no test runs
  the copy of the migration, which was checked by hand twice (L28, L32) and will first run on an empty database, and a
  duplicate whose refund notification is lost keeps saying that it waits. The last one asks for an identifier in the
  error line, which names none on purpose; the query of the runbook finds the charge.
- L35 — Owner, 2026-12-23, to the consent question for the web and the documents: «granted». Native review
  `review-93e9bec7da868197` (high tier; risk, readability, and reliability) approved them with no correction and was
  acknowledged. Its four notes do not block and were checked against the code. Three are settled here: the architecture
  document did not say that a refund already asked for can be sent again after a publication; the recovery of the
  migration did not say that the previous web goes back with the previous API, because the new one refuses an answer
  without the new field; and the S14 journey now also reads the text of the refund that waits in the administrator's
  list, and passed again. The fourth, a comment of `admin-payments-client.ts` that still says «never-published», is left
  for the next change of that file: the tool rates any change there as high risk and would ask to review one comment.
- L36 — Delivery, 2026-12-23. The owner answered «si» to pushing `fix/payment-gaps` and opening one pull request to
  `master`, above the 400-line budget for the same reason as #132: #133, opened at `e752126`. In CI, Quality gates and
  Database tests passed, and Browser tests failed: 73 passed and one failed, the lock screen that opens with the right
  code after ten wrong ones (F13; L33 of `odd/tasks/guest-features-v2.md`). This branch does not touch that test, and it
  had failed on `master` on 2026-12-02 and 2026-12-05. The CI trace shows the test at fault: from the second attempt on
  it waited for a sentence that was already on screen, so the answer to the tenth attempt emptied the field after the
  right code was typed and before the button was pressed. One of the ten had been lost the same way: nine reached the
  server, one short of the budget the test says it spends. Each attempt now waits for its own answer, as the sign-in
  test already does. With the tenth answer 300 ms late on purpose, the old test fails with the same error and the
  corrected one passes; without the delay its file passes 4/4. No other test repeats an attempt without waiting.
  Seen on the way and not changed: a guest on a slow connection who types another code before the answer arrives loses
  it too, and nothing on the screen says that the first one is still being checked.
- L37 — Merge, 2026-12-23. The corrected test (`227bbdc`) was pushed after the owner's «si» and CI passed the three gates,
  74 of 74 browser tests. The owner answered «SI» to «¿Hago el merge del #133?»: squashed as `d7b3c0b`, and CI passed again
  on `master`.
- L38 — Owner, 2026-12-24, to «¿Lo corrijo ahora?» about the two charges of L34, on a new branch and with nothing
  published without asking: «dale». S17 quotes how it was explained.
- L39 — T19 evidence, 2026-12-24. RED first: five adapter tests, and the new browser journey on the adapter of `master`,
  whose API answered `processed` to the returned duplicate. The ignored delivery stores nothing on purpose: a stored
  event would make a later lookup of the same charge a duplicate, and a payment whose charges all went back could stay
  `paid`. Each charge the search lists as approved is read again by its id, for the same reason. Four older tests got a
  server that answers the search; what they check did not change. Checks: format, docs, lint and types of both
  applications, `git diff --check`, API 2699/2699, web 3214/3214, payment database specs 55/55, paid browser project 8/8.
  Risk: item 1 (a refund cannot be undone). The comment of `admin-payments-client.ts` left by L35 is corrected.
- L40 — Independent verification of T19 on `7a3fb98`, 2026-12-24: S17 is met and nothing blocks. It walked 287 states of
  two charges through the real use cases and adapter: when every notification arrives, no payment stays `paid` after all
  its money went back, and none becomes `refunded` while an approved charge stands, except one charged after the refund.
  Corrected here, RED first: «Reembolsar» returned every approved charge the search listed, so it trusted the provider to
  list only ours; it now checks the reference. The runbook got three clarifications. Accepted: a refund made in the panel
  whose last notification is lost leaves the payment `paid`, as before for one charge and now for two; «Reembolsar» and
  the return of the customer settle it when the invitation was never published. Older and not changed: with a second
  charge for another amount and both returned, a lost notification leaves the refund waiting, because the lookup reads
  the newest one, which is refused for its amount.
  Checks: format, docs, lint and types of the API, `git diff --check`, API 2700/2700. The S14 and S17 journeys failed once
  at the checkout page while another project held the processor, and passed when repeated with the machine free.
- L41 — Owner, 2026-12-24, to the consent question for T19: «granted». Native review `review-a2754edcc2d9990e` (high tier;
  risk, resilience, and reliability) approved `2538625` with no correction and was acknowledged. Its three notes do not
  block and are left for the next change of the adapter: an ignored returned charge leaves no log line; a search that does
  not list a standing charge yet, or lists it in review, still marks the payment as refunded, as before; and no test has
  one unreadable charge next to one that stands.
- L42 — Owner, 2026-12-24: «dale» twice, to publish and to merge T19. #134 merged by squash as `1ff76a2`; CI green.
- L43 — Owner, 2026-12-27: «la parte administrativa ya esta? donde podamos gestionar precios, paquetes, invitaciones a
  eliminar crear, ocultar, ver pedidos, etc». Answered from the code: deleting an invitation, creating one for a customer,
  and the orders that are not paid are missing. Then «dale» to «¿Quieres que haga la lista completa de pedidos?»: S18, T20.
- L44 — T20 evidence, 2026-12-27. RED first: 11 API tests and 8 web tests, and the phone check of the browser journey (865
  px on a 390 px screen: the hidden text of «Reembolsar» left the table's scroll box, an older defect of this page).
  GREEN: API 2705/2705, web 3223/3223, payment database specs 57/57, the paid browser project 9/9, then S14 and S18 again
  after the phone fix, administrator session and forms 13/13, format, docs, lint, types, `git diff --check`. The whole
  browser suite was not run here; CI runs it. No migration: the list reads by the `createdAt` index that already exists.
  `GET /admin/payments` changed its answer from a list to `{ items, nextCursor }`; the web is its only reader.
  Risk: none (the changed answer was asked for, and no guard, stored row, or refund rule changed).
- L45 — Owner, 2026-12-27, to the consent question for T20: «granted». Native review `review-42ec1c9e1f35814f` (high tier;
  risk and reliability) approved `f832707` with no correction and was acknowledged. Four notes that do not block: S19.
- L46 — Owner, 2026-12-27: «dale» to publish T20, then «mergea el #135 cuando pase CI». CI green (browser 76/76); merged by
  squash as `59ba37a`; CI on `master` green.
- L47 — Owner, 2026-12-27: «si» to correcting the four notes, with the invitation search included: S19, T21.
- L48 — T21 evidence, 2026-12-27. RED first: the new unit tests did not compile without the code, and the browser journey
  proved the note the review had only inferred: after «Limpiar filtros» the state field still said `pagado`. GREEN: the
  paid browser project 10/10. No API code, stored row, or refund rule changed. Risk: none.
