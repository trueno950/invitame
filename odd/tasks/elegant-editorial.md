# Elegant line: «Editorial de lujo» for bodas and XV años

Second of the three premium layouts for bodas and XV años (design `design/elegant-premium/`, chosen artboard
`01-editorial-de-lujo.html`). It follows `odd/tasks/elegant-stationery.md`, which added the feature-block skin seam and
retired «Arco y foto» and «Ornamental» for these occasions.

## Specs

- S1 — New layout (L1). A layout «Editorial de lujo» for bodas and XV años renders the invitation as a bridal-magazine
  spread: cover with a large art-directed print (the client's photo when present, original line art otherwise), names
  set very large in the theme display face with a thin date line, numbered chapters («01 — Nuestra historia», «02 — La
  celebración»…) with hairline rules, a pull-quote message, family and padrinos as an aligned two-column list, details,
  and a closing. Wedding and XV años differ in art (floral still life and rings vs tiara and roses) and copy.
- S2 — Feature sections in the layout's language. Every feature section is an editorial block (skin `"editorial"` on the
  shared block): large thin countdown numerals, timeline with line icons, illustrated map card, store tiles, hotel
  feature cards, framed livestream screen, slim music strip, magazine mosaic gallery, reply card with large choice
  chips, minimal ticket pass, handwritten guestbook notes; one filled accent action per section, the rest outlined or
  underlined text actions with arrows. Same data, forms and behaviour as today; default output unchanged.
- S3 — Themes: the eight elegant themes; text contrast ≥ 4.5:1; headings always legible (no letter-spaced script).
- S4 — Catalog: bodas and XV años offer «Papelería en capas» and «Editorial de lujo», eight themes each.
- S5 — Unchanged guarantees: other layouts render exactly as before; server-first, no new client islands, mobile-first,
  ≤ 30rem, reduced motion, es/en.
- S6 — Tests and docs: renderer tests for both occasions × 8 themes, skin tests, per-key suites, docs.

## Tasks

- T1 — S2, S3, S5, S6: `skin: "editorial"` for every feature section. Route: writer. Commit: —
- T2 — S1, S3, S4, S5, S6: editorial layout renderers (web + API registry, chooser metadata, samples, seed, omittable
  families, event facts, per-key suites). Route: writer. Commit: —
- T3 — S6: visual review at 390px, e2e, verify, review, delivery. Route: parent. Commit: —

## Log

- L1 — Owner (2026-12-05): «me gustaron los 3, no podemos incluirlos como disenos? …»; decisions «deja solo estos 3 los
  dos antiguos eliminalos aun no estamos en prod» and order «02 → 01 → 03». 02 merged in PR #125 (ad9ab5c). Owner: «si»
  to deliver 02 and continue with «Editorial de lujo».
- L2 — Commits: f583b25 (T1 editorial skin), 462eb20 (T2 layout), d536b65 (parent: features on the 24px page margin
  after screenshots showed them flush to the edge), fallback to the default look for an unknown skin (review
  advisory). Verify (Risk item 3): S1–S6 met; 74 block renders and 280 renderer renders byte-identical vs ad9ab5c;
  editorial forms identical to default; catalog 86 templates. Native review of the skin commit approved. E2E 43/43.
  The layout commit (additive, ~3.3k lines) is over the reviewer budget; covered by verify and tests.
