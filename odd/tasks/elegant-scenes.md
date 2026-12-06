# Elegant line: «Escenas inmersivas» for bodas and XV años

Third and last of the premium layouts for bodas and XV años (design `design/elegant-premium/`, chosen artboard
`03-escenas-inmersivas.html`). It follows `odd/tasks/elegant-stationery.md` (skin seam, retirement of the old layouts)
and `odd/tasks/elegant-editorial.md` (PRESENTATIONS lookup, per-design sample features).

## Specs

- S1 — New layout (L1). «Escenas inmersivas» for bodas and XV años: each section is a scene of roughly one phone screen
  with its own background drawn from the theme, alternating light (background/soft/surface) and deep (ink/accent)
  scenes, a monogram medallion or gold thread at every scene boundary, a hero with an arch, names and date, the message,
  family, celebration, dress code, gift registry and a closing. Wedding (rings, olive, primer baile) and XV años (tiara,
  rose petals, vals) differ in art and copy.
- S2 — Feature sections as scenes (skin `"scenes"` on the shared block): countdown as four large tiles, itinerary on a
  glowing gold vertical line with icon badges, map on a dark illustrated card with pins, luminous gift tiles, hotels in
  a horizontal scroll-snap carousel, livestream as a cinema screen, music as a record player, gallery as a full-width
  scroll-snap carousel, RSVP as a full scene with large choice chips, QR pass as a VIP card, guestbook as floating
  notes. Same data, forms and behaviour; default, stationery and editorial outputs unchanged.
- S3 — Themes: eight elegant themes; text contrast ≥ 4.5:1 on light AND deep scenes; headings always legible.
- S4 — Catalog: bodas and XV años offer the three premium layouts, eight themes each (86 → 102 templates).
- S5 — Unchanged guarantees: server-first, NO new client islands (motion only through CSS: scroll-snap, transitions,
  keyframes), every animation off under reduced motion, nothing hidden when motion is off, ≤ 30rem, es/en.
- S6 — Tests and docs as in the previous two layouts.

## Tasks

- T1 — S2, S3, S5, S6: `skin: "scenes"` for every feature section. Route: writer. Commit: —
- T2 — S1, S3, S4, S5, S6: scenes layout renderers and every registry/seed/test seam. Route: writer. Commit: —
- T3 — S6: visual review at 390px, e2e, verify, review, delivery. Route: parent. Commit: —

## Log

- L1 — Owner (2026-12-05): order «02 → 01 → 03»; 02 merged (#125, ad9ab5c), 01 merged (#126, 3660584); «dale» to
  deliver 01 and continue with «Escenas inmersivas».
- L2 — Commits: 1500e80 (T1 skin), 9272d5c (T2 layout), carousel containment + features closing seam (T1b), 1bbfb02
  (seam keys by boundary; preview name no longer widens narrow phones), stationery locked-stamp wrap (pre-existing
  320px overflow found by verify). Verify (Risk item 3): S1–S6 met; 114 block renders and 44 renderer renders
  byte-identical vs 3660584; scenes forms identical; contrast ≥ 4.5 on deep and light scenes; 102 templates. Native
  review of the skin commit approved without findings. E2E 43/43. Countdown shows three tiles (no seconds in the data).
