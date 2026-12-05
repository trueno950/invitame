# Chooser flow: easy to go back, a full example, plans visible

The public chooser `/crear` becomes one workspace on desktop (design `design/chooser-flow/02-vista-previa-protagonista.html`)
and a guided one-decision-per-screen flow on a phone (`design/chooser-flow/03-movil-recorrido-guiado.html`). The
example invitation shows every feature section, marked with the plan that includes it, to help close the sale.

## Specs

- S1 — Going back (L1: «si queremos seleccionar otro o nos confundimos debe ser facil regresar»). Every earlier choice
  (occasion, design, theme, plan) is one visible control away on every screen, and changing it keeps the later choices
  that are still valid: changing the theme or design keeps the plan; changing the occasion keeps the plan, and keeps the
  design and theme only when the new occasion offers them. The occasion is part of the flow (step 1 of 4: Ocasión,
  Diseño, Tema, Plan), not a link outside it.
- S2 — Full view is visible (L1: «Ver completa casi ni se ve esa opcion»). Every design and every theme option carries a
  clearly visible button to open the full example invitation (a bordered button with an icon and a label, at least
  44px high), not a text link.
- S3 — Leaving the full view returns to the same place (L1: «cuando entramos ahi al salir no regresamos al misma
  pantalla»). Closing the full view returns to the chooser with the same occasion, design, theme, plan and step, for a
  signed-in and a signed-out visitor alike; the plan choice is never lost on the way in or out.
- S4 — The full view's main action advances (L1: «si le damos elegir esta plantilla no slleva a elgir el diseno
  nuevamente»). Its primary action keeps the shown design and theme and moves the visitor forward to the plan choice; it
  never sends them back to choose a design or theme.
- S5 — A real example with every feature and its plan (L1: «quiero tambien que el usuario pueda ver un ejemplo real con
  todas las funcionalidades pero senalando o de alguna manera que vea que esos vienen con ciertos planes o pagos»). The
  example invitation of the chosen design and theme renders every guest-visible feature section with realistic sample
  content, and each section shows, in text (not color only), which plan includes it. With a plan selected, sections the
  plan does not include are shown locked with «Disponible en <Plan>» and an action that switches to that plan.
- S6 — Desktop workspace (artboard 02). On wide screens, the choices sit on the left (Ocasión, Diseño, Tema; a closed
  section shows its value and «Cambiar»), the example invitation sits in the center under a plan switcher «Básico |
  Premium | Deluxe» (Premium marked «El más elegido»), and a summary on the right lists the four choices (each
  editable), the price, how many features the plan includes, «Puedes cambiar de plan antes de pagar», «Comparar
  planes» (features × plans table, ✓/—, with the duration in days) and «Crear mi invitación».
- S7 — Phone flow (artboard 03). On a phone, one decision per screen with «Atrás» naming the previous step, «Paso N de
  4», a summary of the choices with «Cambiar» per choice, and a fixed bottom action. The plan step shows the plans
  stacked with duration, price, «El más elegido» and the list of features; the last screen «Tu invitación» shows every
  choice editable and «Crear mi invitación».
- S8 — Unchanged guarantees. Creating still works as today: signed out, «Crear mi invitación» opens the save dialog;
  signed in, it creates directly; the API still validates version and package. Old addresses
  (`/cuenta/invitaciones/nueva`, its `vista`) still redirect keeping the query. The chooser stays server-first: the
  choice lives in the address, client code only where the browser needs it. No price is invented: a package without a
  price shows the existing «sin precio» wording.
- S9 — Tests and docs. Unit tests for the new address/state helpers and the sample features; browser journey covering
  S1–S5; existing chooser tests updated to the new labels; docs describing the chooser updated.

## Tasks

Decisions (L3): server-first — the choice stays in the address (`ocasion`, `diseno`, `tema`, `paquete`, `paso`); the
steps become 1 Ocasión, 2 Diseño, 3 Tema, 4 Plan; one markup serves both layouts (desktop: all sections as an accordion
plus the center preview; phone: only the open step). The plan tier of a feature is data-driven: the cheapest active
package whose `includedFeatureKeys` holds it. The preview marks travel inside `InvitationFeatures` so every renderer
passes them through untouched. Host-only features (Coanfitriones, Lista de invitados, Invitación con contraseña,
Invitación en inglés, Animación de apertura) are listed beside the invitation, not inside it.

- T1 — S6: public chooser packages carry `durationDays` (API projection + web parser). Route: writer (context backstop). Commit: 1ec7cc6
- T2 — S5, S9: sample features for every occasion, preview marks (badge / locked card with unlock link) in
  `InvitationFeaturesBlock`, data-driven feature→plan tiers. Route: writer. Commit: d3dc6a8
- T3 — S1, S3, S4, S9: chooser state for 4 steps (occasion inside the flow, keep valid choices on change, full-query
  preview address, close/advance addresses, default plan). Route: writer + parent fix in `invitations.ts`. Commit: 142cca4
- T4 — S2, S3, S4, S6, S7, S8: `/crear` workspace and phone flow, `/crear/vista` with marks, close and advance;
  structural tests. Route: writer (context backstop) + parent polish (theme tile alignment). Commit: 142cca4
- T5 — S8, S9: e2e journey and helpers, docs (`docs/design/theme.md`, quality gates, runbooks), full checks.
  Route: writer (context backstop). Commit: see L5

- T6 — S2, S5, S6, S7: layout refinement after the owner's review (L8): compact hero, wider and taller example,
  compact plan switcher, two-column theme tiles, two layouts at 1024–1279px, desktop full view with a side panel,
  phone hero only on step 1. Route: writer (context backstop) + parent fix (stacked plan switcher). Commit: 420c9b3

## Log

- L1 — Owner request (2026-12-04): «creo podemos mejorar los flujos cuando estamos eligiendo diseno si es xv anos,
  bautizo cumpleaos etc, podemos seleccionar pero si queremos seleccionar otro o nos confundimos debe ser facil
  regresar, veo que igual al estar en el tema podemos seleccionar Ver completa casi ni se ve esa opcion y cuando
  entramos ahi al salir no regresamos al misma pantalla y si le damos elegir esta plantilla no slleva a elgir el diseno
  nuevamente ejemplos asi son los que quiero evitar, quiero tambien que el usuario pueda ver un ejemplo real con todas
  las funcionalidades pero senalando o de alguna manera que vea que esos vienen con ciertos planes o pagos para que
  entienda si elijo esta tengo esas opciones, no se como podemos hacer eso para que el usaurio le sea facil intuitivo y
  facil de elejor, luego mejoramos los disenos lo mas importante es el flujo para enganchar la venta»
- L2 — Design `design/chooser-flow/` with three artboards (01 Pasos con resumen editable, 02 Vista previa protagonista,
  03 Móvil recorrido guiado). Owner (2026-12-04): «si la sos y el 3 como recomiendas» — chosen: 02 for desktop and 03 for
  the phone; 01 is an alternative.
- L3 — Implementation map (explorer): the preview passes no `features`, so it shows no feature section;
  `InvitationFeaturesBlock` sections are keyed (`countdown`, `itinerary`, `gift-registry`, `lodging`, `livestream`,
  `map`, `calendar`, `whatsapp`, `music`, `gallery`, `rsvp`, `pass`, `guestAlbum`, `guestbook`); the chooser package
  payload has no duration; tests run with `node --test` and Playwright.
- L4 — Commits so far: 0d8d645 (design directions + design system resync), 1ec7cc6 (T1), d3dc6a8 (T2). Slice
  boundary: the branch passes ~7.9k authored lines, mostly the three self-contained artboards (~5.9k); the code slices
  are T1 (API + parser), T2 (preview marks + samples), T3+T4 (chooser state + page).
- L5 — T5 verified: e2e 43/43 at CI parallelism (`--workers=2`), new `e2e/chooser-flow.spec.ts` 4/4; one flaky
  co-hosts autosave wait under 8 workers passed serially. docs:check, format, lint, typecheck, test (api 2574, web
  2870) and build pass. Known UX notes: on desktop the theme step offers «Crear mi invitación» directly (the plan is
  chosen in the switcher above the example), and the switcher and the plan step share the list name «Plan».
- L6 — Independent verify (Risk item 3): S1–S9 met; guest block markup identical to e591c29 on 29 feature sets and a
  themed renderer; preview inert; `durationDays` additive, landing unchanged. Advisories applied: deploy-order rule
  in `docs/development/deployment.md` (API before web), and `preview-inert.test.ts` pinning the inert preview. The
  always-on `calendar` section carries no plan badge on purpose (no catalog key).
- L7 — Native review: the full range exceeded the reviewer context budget, so the high-risk unit d3dc6a8 (T2) was
  reviewed alone (lenses risk + reliability) and approved; three non-blocking advisories stay as follow-ups: broaden
  the guest-markup baseline to every section (R3-001), assert RSVP/pass inertness on the sample (R3-002), assert the
  complete section set in `feature-plans.test.ts` (R3-003). Design handoff 02 marked implemented.
- L8 — Owner (2026-12-05): «mejoro bastante, pero quiero que lo veas tu con herramienras que tengas instaladas, y le
  des una reafinacion mas siento que hay espacio reducidos en la vista previa, se nota muy angosto pero dale en general
  una revision para que veas si esta bien distribuido y aplica correcciones». Parent screenshots (1920/1440/1280/1024/
  390): hero takes ~290px, example frame fixed at 390px and cut at the fold, tall plan cards duplicated, 10px «Ver
  completa» labels, cramped three columns at 1024px, desktop full view a single 390px column with a fixed bar over
  the invitation, phone hero repeated on every step, «Paso N de 4» shown twice. The T3+T4 commit was split into
  9696a92 (state), f334505 (sections), a6805e7 (pages) so native review fits its budget; reviews approved so far:
  d3dc6a8 (T2), 1ec7cc6 (T1), 9696a92 (state; advisories: default plan becomes explicit after any navigation,
  `previewPath` drops a carried `error`).
- L9 — Native review by slices: f334505..HEAD (pages, e2e, docs, T6) approved with non-blocking advisories; f334505
  (sections) stopped at `corrupted_or_unverifiable_authority` after its reviewer raised a BLOCKER that is a false
  positive on the split commit (it claimed `ChooserStep` still had three steps; at f334505 `CHOOSER_STEPS` is
  `[1, 2, 3, 4]`, from 9696a92) — the correction could not run on a detached historical commit. Its WARNING (a design
  without themes would get a «Ver invitación completa» link to an empty version id) and the «Vista previa en vivo»
  caption floating outside the frame were fixed in the follow-up commit.
- L10 — Owner: «reintenta». Retried the sections review twice: f334505 alone (abandoned as operator_disposition after
  the reviewer flagged that the desktop action bar is hidden while the pages, changed in the next commit, still used
  it) and 9696a92..a6805e7 (sections + pages together). Both reviewers raised the same BLOCKER — «ChooserStep only has
  steps 1-3» — and the refuter upheld it; the review then stopped at `corrupted_or_unverifiable_authority` (no
  correction route on a detached historical commit). Evidence it is false: `git show 9696a92:apps/web/lib/customer/
  template-steps.ts` declares `CHOOSER_STEPS = [1, 2, 3, 4]`; at a6805e7 `tsc --noEmit` exits 0 and
  `chooser-view.test.ts` passes 17/17. The reviewer only sees changed paths, not that unchanged file. Its WARNING
  (missing origin shown as «not found» on /crear/vista) remains a follow-up.
- L11 — Owner (2026-12-05): «1» — accepts the sections slice (f334505) without a native approval: the BLOCKER is
  disproved by evidence (L10) and the unit, structural and browser tests cover it. Native review of the branch is
  closed. Open follow-ups: default plan becomes explicit after navigation; `previewPath` drops a carried `error`;
  missing origin shows «not found» on /crear/vista; layout tests read source strings; broaden the guest-markup
  baseline; RSVP/pass inertness on the sample; full section set in `feature-plans.test.ts`.
