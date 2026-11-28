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
- S7 — The flaky administrator second-factor counter db-spec (`apps/api/src/auth/administrator-sign-in.prisma.db-spec.ts`,
  «gates a pre-enrollment session, then enrolls, then requires the second factor»: `failedVerificationCount` read 1 where
  2 was expected, once in 5 full runs): find the cause and make it deterministic without weakening what it proves; if
  the cause is product code (a lost increment), fix it test-first.

## Tasks

| ID | Task | Specs | Route | Commit |
| --- | --- | --- | --- | --- |
| T1 | API: guestbook cap, list cursors, lock language, no-store | S1, S2, S3, S6 | worker | 9eac31a, 764fcc0, bda69f5, 6fef964 |
| T2 | Sign-in-code expiry flake | S5 | worker | 28bbcd6 |
| T3 | Web: cap notice, «Ver más» pages, English lock screen, editor keys | S1-S4 | worker (after T1) | 2c0c8ee |
| T4 | Administrator second-factor counter flake | S7 | worker | see L5 |

## Log

- L1 — Owner request, verbatim: «Si solucionar todos esos tecnicos podemos trabajarlo en una pasada». The list it answers
  (assistant's status message): guestbook total cap; owner album/guestbook pagination; in an «Solo inglés» invitation
  the lock screen is Spanish on the first visit; a React «key» warning in the editor (pre-existing); a database test that
  fails now and then; anonymous answers send no `Cache-Control`.
- L2 — Parent decisions: the cap is 1,000 counted entries (hidden ones free space), matching the album's rule; the locked
  answer may carry the effective language, because a language is not an invitation fact; `no-store` rather than
  `private`, because the public answers are per-request decisions (lock, expiry, rate limits).
- L3 — T2 found a second flake (the administrator second-factor counter, 1 failure in 5 full runs). Asked «¿La agrego a
  esta pasada?», the owner answered verbatim: «si». Added as S7 / T4.
- L4 — T1-T3 evidence: API 2559/2559, invitations db-specs 256/256, media db-specs 35/35, web 2706/2706; native reviews
  `review-8a56706f66cf6927` (lock language + no-store) and `review-c1b640845d2a486c` (guestbook cap + paging) approved,
  album paging and the web assessed medium and not due; R1-001 (the cap comment overstated the bound) fixed in `6fef964`;
  the editor key warning reproduced on «Contenido» and gone on every tab; full browser suite 36 passed, 0 skipped.
- L5 — T4 evidence: the cause was T2's own fix. The sign-in-code expiry spec froze the process clock one hour ahead, and
  Better Auth's verification cleanup (`findVerificationValue`, a global delete by the calling process's clock) then
  purged the parallel administrator suites' live two-factor challenges, so a wrong TOTP failed on the missing challenge
  before the counter increment (1 instead of 2). Fix: `createAuth` gained `disableVerificationCleanup` (omitted keeps
  the cleanup on), set only by that spec, with a planted-row guard (RED 0 !== 1, GREEN). Before: 3 of 11 full db-spec
  runs failed; after: 0 of 20. Native review `review-dcdd18d7edf0702b` approved; its two notes (the option's comment said
  `false`, the default path was untested) fixed in the follow-up commit, with the omitted-option assertion shown to fail
  against a flipped default.
- L6 — CI run 285 (`f205c13`) failed one browser journey unrelated to that commit: `e2e/invitations.spec.ts` asserted
  `?notice=archived` in the address, but the one-time notice drops it from the address after showing it, so the
  assertion raced the cleanup. The journey now asserts the tab it returns to and the notice's visible sentence; locally
  3 of 3 repeats and the full suite (36 passed, 0 skipped) are green.
