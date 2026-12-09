# Launch readiness — what the repository can do before the first paid release

Status: in progress on `feat/production-readiness`. Complements `odd/tasks/m10-release.md` (infrastructure, CI,
backups, runbooks are already there); this document covers the product-side gaps found on 2026-12-08.

## Specs

- S1 — Prices: «Basic $299 · Premium $549 · Deluxe $899» (MXN, per invitation). There is no production database yet,
  so the amounts are set in `/admin` at the first release (m10 T8); the release checklist names them.
- S2 — Payments at launch: «no vamos a dar nada gratos no conviene». The first release charges; the Mercado Pago
  sandbox test runs before it. Supersedes m10 S2 («Gratis (recomendado)»).
- S3 — Legal: «haz un oque consideres». Draft privacy notice, terms, and refund policy pages, each visibly marked as a
  draft pending legal review, linked from the landing footer, consistent with the existing FAQ refund answer.
- S4 — Sharing and search: the landing has a title, description, and Open Graph preview image; private pages
  (`/i/`, `/cuenta`, `/admin`, `/crear/vista`) are kept out of search indexes.
- S5 — Conversion measurement: know how many visitors start an invitation and how many pay (audit first).
- S6 — Verification: browser tests and a visual check of the landing on desktop and phone with real catalog data.
- S7 — Phone preview in development: «Sí» — `WEB_DEV_ALLOWED_ORIGINS` lets `next dev` serve a LAN address.

## Tasks

| ID | Task | Specs | Route | Commit |
| --- | --- | --- | --- | --- |
| T1 | Dev phone preview (`next.config.ts`, `turbo.json`) | S7 | inline | |
| T2 | Legal draft pages and footer links | S3 | worker | |
| T3 | Metadata, Open Graph image, robots, sitemap | S4 | worker | |
| T4 | Conversion measurement audit | S5 | explore | |
| T5 | Record S1-S2 in m10 and the release checklist | S1, S2 | inline | |
| T6 | Browser tests and visual check | S6 | inline | |

## Log

- L1 — Owner: «si hoy fueramos a salir a prod que mejorarias?» then «con todos en orden, todo lo que puedas hace».
- L2 — Owner answers: prices «Basic $299 · Premium $549 · Deluxe $899»; legal «haz un oque consideres»; Railway
  «Sí, solo lectura»; phone preview to master «Sí»; payments «no vamos a dar nada gratos no conviene».
- L3 — Evidence: Railway lists two unrelated projects and no InvitaMe project, so production does not exist yet
  (m10 T8). The landing merge `9c66ac7` was pushed straight to protected `master` (admin bypass,
  `enforce_admins: false`), so its CI checks never ran before merge; from now on work goes through a branch and a PR.
