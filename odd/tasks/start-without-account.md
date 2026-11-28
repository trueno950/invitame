# Start without an account

A visitor picks occasion, design, palette and package without a session; the account is asked for only at «Crear mi
invitación», in a dialog over the chooser (design `design/start-without-account/01-ventana-sobre-tu-eleccion.html`).
After the 6-digit code the visitor lands in the editor with the invitation already created from the choice.

## Specs

- S1 — Owner request (L1): «habria manera de que el usuario elija y haga todo el proceso y ya al pagar le pida la
  cuenta o en que momento lo hacemos?». Agreed answer (L2): the chooser is public; the account is asked at «Crear mi
  invitación»; payment stays at publication, as today.
- S2 — Public chooser. A visitor without a session opens the chooser (occasion → design → palette → package, with the
  sample preview and the «Ver completa» preview page) at a public address, `/crear` (preview `/crear/vista/<versionId>`),
  with the same steps, query parameters, samples and copy as today. The landing's «Crear mi invitación» and «Empezar»
  links, and «Diseños para cada celebración», lead there. `/cuenta/invitaciones/nueva` (and its `vista` page) answer a
  redirect to the same choice at `/crear`, keeping the query, so old links keep working. A signed-in customer uses the
  same `/crear` and creates directly with «Crear mi invitación», exactly as today (no dialog). The public chooser shows
  the public header (InvitaMe, «Diseños», «Precios», «Ingresar») instead of the account navigation when signed out.
- S3 — Public catalog read. The API answers the published chooser catalog anonymously (a new `@Public()` route under
  `public/catalog`), with only what the chooser needs to render and to create: published template versions (version
  id, occasion/category, component key, theme configuration, sample, display names) and active packages with the id the
  create form submits. No draft/unpublished template, no archived package, no owner, status, timestamp or audit data.
  Creating an invitation still requires a session and still validates the version and package on the API.
- S4 — Save dialog (artboard 01). Signed out, «Crear mi invitación» opens a modal dialog over the chooser — on a phone a
  bottom sheet — that shows the sample of the chosen design (tag «Muestra») and the choice, eyebrow «Tu elección está
  lista», title «¿A qué correo te la guardamos?», intro «Te enviamos un código de 6 dígitos. Al escribirlo, abrimos tu
  invitación en el editor con todo lo que elegiste.», the field «Correo electrónico» and «Enviar código», the progress
  «1 · Correo», «2 · Código», «3 · Editor», and the note «Empiezas gratis. Pagas solo cuando decidas publicarla.». The
  code step reuses the /ingresar copy and behavior (code sent note, «Enviar un código nuevo», invalid/expired code
  errors, rate limits) plus «Cambiar correo», and its button reads «Guardar y abrir el editor». A correct code signs
  the visitor in and creates the invitation from the choice, landing in its editor (as today's `?notice=created`). A
  refused creation lands where today's failed creation lands, with the choice kept.
- S5 — Dialog accessibility. Native modal dialog semantics: labelled by its title, focus moves into it on open, Escape
  and the close button («Cerrar y seguir eligiendo») close it and return focus to «Crear mi invitación», the choice is
  unchanged after closing, the background is inert. Without JavaScript the button cannot sign in (codes need
  JavaScript, as on /ingresar): it shows the existing no-JavaScript line instead of failing silently.
- S6 — Tests and docs. Unit tests for the new route, projection and web helpers; a browser journey: signed out from the
  landing → chooser → dialog → email code from Mailpit → editor of a new draft holding the chosen version and package;
  closing the dialog keeps the choice; the signed-in path still creates without a dialog; the old address redirects.
  Architecture/docs that describe the chooser address or the public catalog are updated.

## Tasks

| ID | Task | Specs | Route | Commit |
| --- | --- | --- | --- | --- |
| T1 | API public chooser catalog read | S3, S6 | worker | d6a599a |
| T2 | Web public chooser at /crear, redirects, landing links, public header | S2, S6 | worker, finished inline | f5154f8, e08a8a5, 4c1dab3 |
| T3 | Web save dialog: email, code, create, accessibility | S4, S5, S6 | inline | 60d711d, 9b3cb56 |
| T4 | Browser journeys and full verification | S6 | inline | 60d711d, d1f11bc, 4c1dab3 |

## Log

- L1 — Owner (verbatim): «No ahora vamos a seguir mejorando, veo que la parte del landing que muestra Diseños para cada
  celebración, veo que por ejemplo el comportamiento actual es si no estas logueado y le das empezar te pide iniciar,
  habria manera de que el usuario elija y haga todo el proceso y ya al pagar le pida la cuenta o en que momento lo
  hacemos?»
- L2 — Proposal: public chooser, account at «Crear mi invitación» (a server-owned draft needs an owner: autosave,
  uploads, claim safety), straight into the editor after the code, payment at publication. Owner: «si me convence».
- L3 — Design `design/start-without-account/` (01 Ventana sobre tu elección, 02 Ingreso con tu elección a la vista,
  03 Último paso «Guardar»). The owner handed off 01 to implement; 02 and 03 are alternatives.
- L4 — Evidence before work: the chooser reads `GET /catalog/templates` and `/catalog/packages` (session-gated); the
  only anonymous catalog route is `GET /public/catalog/packages`, which drops ids on purpose for the landing. Sign-in
  (`app/ingresar/sign-in-form.tsx`) always lands on `/cuenta`. Decision (parent, under standing authorization): the new
  public chooser read answers published version ids and active package ids, because they are catalog identifiers the
  create form must submit and the API still authorizes and validates creation; the landing's price route is unchanged.
  After the code, the dialog submits the same create form the signed-in path uses, so no return-path cookie is needed.
- L5 — T1 `d6a599a`: `GET /public/catalog/chooser/templates` and `GET /public/catalog/chooser/packages`, the creator shape
  minus the version `schema`, reusing the creator read's selection; the web parsers accept both unchanged. API 2570/2570,
  catalog db-specs 126/126. Native review `review-7b3a9f07d0f1ad1a` approved; its suggestion R1-001 (the version
  `configuration` travels verbatim, already readable by any signed-in creator) is a follow-up: pin the allowed keys if
  configuration ever gains non-presentation data.
- L6 — T2: the worker stalled twice while generating one tool call's arguments (a large write), the second time after
  being told to move files and edit in small steps; the parent finished T2 inline from its partial work (`f5154f8`).
  Gallery cards preselect their occasion (`/crear?ocasion=<category>`).
- L7 — T3/T4: save dialog `60d711d`; the verifier (independent, because native review assess was unavailable) found
  /ingresar unchanged with no props (0 differing lines), the flow safe (no email or code in a URL, the API still
  authorizes creation), S5 met; its copy finding («Muestra») and the desktop choice list fixed in `9b3cb56`. The browser
  suite exposed a shipped defect: package cards printed the v2 feature keys raw (`CO_HOSTS`, `GUESTBOOK`…); fixed in
  `39e1e4b`, with `WHATSAPP_REMINDERS` left unlabeled on purpose because the reminders are off. New journeys pass 15 of
  15 (`reducedMotion: "reduce"`: a click during the smooth scroll to a step anchor hit nothing). CI run 287 failed: `/crear`
  was not a reserved invitation address (API tests not rerun after T2) and a test change of the lock loop waited for a
  load a refusal never fires; both fixed in `4c1dab3`. CI run 288 green: quality, database, browser 39 passed, 0 skipped.
- L8 — Independent verification of risk item 2 (security): the two public chooser routes answer an explicit
  projection of published templates and active packages only (no schema, owner, status, audit or timestamp; the
  class-level `@Public()` predates the feature and nothing was widened); creation still requires a session and posts
  only `{templateVersionId, packageId}`; the dialog's email and code travel only in POST bodies to `/api/auth`, with no
  return path; the old-address redirect stays same-origin `/crear` for hostile queries. No blockers. Its probes are kept
  as regression tests (`public-chooser-projection.spec.ts`, `public-choice-boundaries.test.ts`); the stale T3
  placeholder comment in `app/crear/page.tsx` was removed. Advisories kept as follow-ups: the class-level `@Public()`
  makes a future handler on that controller public by default; the public reads have no pagination, rate limit or
  `Cache-Control`, like the existing public price list.
