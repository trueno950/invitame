# Launch readiness — what the repository can do before the first paid release

Status: in progress on `feat/production-readiness`. Complements `odd/tasks/m10-release.md` (infrastructure, CI,
backups, runbooks are already there); this document covers the product-side gaps found on 2026-12-08.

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
