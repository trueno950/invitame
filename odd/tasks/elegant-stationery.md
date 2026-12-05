# Elegant line: «Papelería en capas» for bodas and XV años

First of three new layouts that replace «Arco y foto» and «Ornamental» for bodas and XV años (design
`design/elegant-premium/`, chosen artboard `02-papeleria-en-capas.html`; 01 and 03 follow as their own features).

## Specs

- S1 — New layout (L1, L2). A layout «Papelería en capas» for bodas and XV años renders the invitation as a stationery
  suite: sealed envelope, main card (double gold rule, engraved corners, monogram, script names, day between month and
  year), message slip, family card, and one insert card per feature, as in the artboard. Wedding and XV años look
  different: wedding uses olive branches, rings and a two-family crest; XV años uses a floral crown, a butterfly and the
  celebrant's monogram, and its special moment is the vals.
- S2 — Feature sections in the layout's language (L1: «las secciones que ofrecemos algunos se ven muy simples hablo de
  las funcionalidades»). Every feature section this layout shows (countdown, itinerary, map, dress code, gift registry,
  lodging and transport, livestream, music, gallery, RSVP, pass, guestbook, guest album, WhatsApp) is styled as an
  insert of the suite with the same data and behavior as today; no generic app card and no identical dark pill buttons.
  Countdown shows designed numerals; RSVP is a reply card with large choice chips; the pass is a ticket.
- S3 — Themes. The layout works with the eight elegant themes (the seven colour roles and the display font of
  `elegant-themes.ts`), keeping text contrast ≥ 4.5:1.
- S4 — Catalog (L2: «deja solo estos 3 los dos antiguos eliminalos aun no estamos en prod»). Bodas and XV años offer
  the new layout with its eight themes; the wedding and XV años templates of «Arco y foto» and «Ornamental» are no
  longer offered. Baptism keeps its own templates.
- S5 — Example. The chooser miniature and the full example show the new layout with a future sample date, so the
  countdown never reads «La celebración ya pasó».
- S6 — Unchanged guarantees. Guest pages of other layouts render exactly as before; renderers stay server-first (no
  new client script beyond the existing islands), mobile-first and no wider than 30rem; reduced motion respected;
  Spanish and English copy.
- S7 — Tests and docs: renderer tests for both occasions and every theme, feature-section tests, chooser/e2e updated,
  docs describing the elegant line updated.

## Tasks

Decisions (L3): the shared `InvitationFeaturesBlock` gains an optional `skin` prop (`"stationery"` now; absent =
today's markup, byte-identical) so every layout keeps one data/behaviour path and only the presentation changes; the
layout passes it when it builds the block. The new layout is two component keys, `wedding-stationery-01` and
`xv-stationery-01`, sharing `app/_components/renderers/elegant-stationery/` and the existing wedding/XV content
schemas and parsers (same fields as Arco y foto), so no content migration is needed. Removing the old wedding/XV
layouts is code and seed only: unregistered keys already disappear from the public catalog; no data migration (not in
production); local invitations created with them stop rendering.

- T1 — S2, S3, S6, S7: `skin: "stationery"` for every feature section, default unchanged. Route: writer. Commit: 6c14cd1
- T2 — S1, S3, S5, S6, S7: stationery layout renderers (web + API registry, chooser metadata, samples, seed with eight
  themes, omittable families, per-key test suites). Route: writer + parent (event facts, placement rows,
  `stationery.thanks`, lining figures). Commit: 81c487f
- T3 — S4, S7: remove the wedding and XV «Arco y foto» and «Ornamental» layouts everywhere (keep baptism). Route:
  writer after T2 + parent deletions of the 12 retired files. Commit: 07a1dc8
- T4 — S5, S7: future sample dates, docs, visual review at 390/1440, e2e, handoff. Route: inline/writer. Commit: —

## Log

- L1 — Owner (2026-12-05): «vale ahora quieri quye mires los disenos de boda y xv anos son bastantes simples, vamos a
  mejorar esos asi como las secciones que ofrecemos algunos se ven muy simples hablo de las funcionalidades enfocate
  ahora en 100 diseno». Design `design/elegant-premium/` with 01 Editorial de lujo, 02 Papelería en capas, 03 Escenas
  inmersivas.
- L2 — Owner: «me gustaron los 3, no podemos incluirlos como disenos? o cual es el plan si elejimos solo uno luego me
  propondras otra tanda?» Decisions: current designs — «deja solo estos 3 los dos antiguos eliminalos aun no estamos en
  prod»; order — «02 → 01 → 03 (Recomendado)». Assumption: removal applies to bodas and XV años only; baptism keeps
  «Arco y foto», «Ornamental» and «Clásica».
- L3 — Implementation map (explorer): renderers are server components in `.ts` with `createElement`; registry
  `apps/web/lib/renderers/registry.ts` mirrored by the API allow-list `apps/api/src/catalog/domain/renderers/
  renderer-registry.ts` (pinned by `registry-sync.test.ts`); `InvitationFeaturesBlock` exports only the block (props:
  features, facts, calendarHref, now, locale) and six client islands are pinned by `features-block.test.ts`; the seed
  only creates (no archive path); per-key suites: registry, samples, invitation-render, renderer-placement,
  omittable-section-groups, seed-contract, elegant layout specs; perf fixture uses `xv-arch-01`.
- L4 — Parent screenshots (390×844, xv-stationery-burgundy-gold and wedding-stationery-champagne): the suite renders
  well, but insert headings set in a script display font with capitals and tracking are illegible («C O N F I R M A
  T U…»), the music sleeve is a mostly empty square with the vinyl cut off, and the RSVP chips show both the native
  radio and the icon. Follow-up T1b fixes them; T3 runs in parallel.
- L5 — Verification: independent verify (Risk item 3) met S1–S7; default block output byte-identical on 38 feature
  sets and 21 renderer cases vs b1ae621; skin forms identical; retirement complete (9 keys, 70 templates). Native review
  of 6c14cd1 (skin) approved (a CRITICAL «style=""» claim refuted; the «Boda» postmark advisory fixed). Follow-ups fixed:
  postmark without words, «Vals de XV años» in the XV sample plan, reduced motion on the chips. E2E 42/43 with the
  known flaky editor-autosave wait in password-lock; that spec plus chooser-flow then passed 8/8 serially.
  81c487f (layout, additive) and 07a1dc8 (retirement, not in production) are medium risk and over the reviewer budget;
  not natively reviewed (covered by verify + tests).
