# Technical follow-ups after guest features v2

The six technical follow-ups the owner listed after the 14 guest features shipped (`odd/tasks/guest-features-v2.md`),
fixed in one pass. Task IDs `T<n>`. Delivery: work-unit commits to `master`, CI green, browser suite with no skips.

## Specs

- S1 — Guestbook total cap: an invitation's guestbook holds at most 1,000 entries that count (the visible ones; an entry
  the owner hides frees its place, as the album does in L26 of guest-features-v2). A signature over the cap is refused
  with 409 `GUESTBOOK_FULL` and stores nothing; the guest page shows one neutral Spanish sentence (and its English
  value) for it. The count and the write happen in one transaction with the invitation locked, as the album's cap does.
- S2 — Owner pagination of the album and the guestbook: `/cuenta/invitaciones/<id>/album` and the guestbook moderation
  list no longer stop at a fixed newest-N; the owner pages through every entry with a server-rendered «Ver más» link
  (cursor in the query, no client script needed), newest first, with the per-state counts unchanged. The API list
  endpoints accept an optional cursor and a bounded page size; an older web without a cursor gets the first page.
- S3 — English-only lock screen: for an invitation whose effective language is `en`, the lock screen renders in English
  on the first visit, before any language choice; `es-en` keeps the cookie, then Spanish. The locked answer may carry
  the effective language only — still no invitation fact (L18.3 of guest-features-v2).
- S4 — The React «unique key» warning in the editor (pre-existing): find the list that renders without stable keys and
  give it stable keys; no warning in the console while opening every editor tab.
- S5 — The flaky sign-in-code expiry db-spec: find the cause (timing, clock, or shared rows) and make the test
  deterministic without weakening what it proves.
- S6 — Anonymous `Cache-Control`: every public invitation answer (`/public/invitations/**`, success and error, including
  423) carries `Cache-Control: no-store`, so no shared cache keeps a guest's page, a lock answer, or a personal link
  answer.

## Tasks

| ID | Task | Specs | Route | Commit |
| --- | --- | --- | --- | --- |
| T1 | API: guestbook cap, list cursors, lock language, no-store | S1, S2, S3, S6 | worker | |
| T2 | Sign-in-code expiry flake | S5 | worker | |
| T3 | Web: cap notice, «Ver más» pages, English lock screen, editor keys | S1-S4 | worker (after T1) | |

## Log

- L1 — Owner request, verbatim: «Si solucionar todos esos tecnicos podemos trabajarlo en una pasada». The list it answers
  (assistant's status message): guestbook total cap; owner album/guestbook pagination; in an «Solo inglés» invitation
  the lock screen is Spanish on the first visit; a React «key» warning in the editor (pre-existing); a database test that
  fails now and then; anonymous answers send no `Cache-Control`.
- L2 — Parent decisions: the cap is 1,000 counted entries (hidden ones free space), matching the album's rule; the locked
  answer may carry the effective language, because a language is not an invitation fact; `no-store` rather than
  `private`, because the public answers are per-request decisions (lock, expiry, rate limits).
