# Elegant line refinement with the owner's references

Second round on the three premium layouts for bodas and XV años («Papelería en capas», «Editorial de lujo», «Escenas
inmersivas») using the patterns of the owner's 15 reference invitations. Proposals: `design/elegant-refine/`
(01 Papelería floral, 02 Editorial fotográfico, 03 Escenas jardín). Watercolour art arrives later as licensed PNGs;
this feature implements everything that does not depend on them.

## Specs

- S1 — Aligned cards (L2: «arrgeka los cards de lado no se se ve raro se que es como algo del diseno pero prefiero que
  esten alineados»). No card, insert, postcard, polaroid, note, tile, stamp or badge is rotated in any of the three
  premium layouts or their feature skins; everything sits straight and aligned to the column.
- S2 — Countdown with seconds in the three premium skins (días, horas, minutos, segundos), ticking live; the default
  look of the other layouts keeps its current units.
- S3 — «El gran día»: the three premium skins show the month calendar of the event date with the day marked by a heart
  (with the calendar feature), plus the existing «Agregar al calendario» action.
- S4 — Music near the top: in the three premium layouts the music section («Dale play a nuestra canción») sits right
  after the hero/cover instead of among the other features, drawn as a player card (title, provider, play action that
  opens the song).
- S5 — Dress code with the colours to avoid: the premium layouts show swatches of the celebration's own palette (the
  theme colours) with «Te pedimos evitar estos colores» (bodas add white/ivory for the bride), without new content
  fields.
- S6 — Gift registry with a QR: the premium skins draw a QR for the gift registry link when one exists, next to the
  store button.
- S7 — Parents and padrinos as an emotional block: an intro line («Con la bendición de Dios y el amor de nuestros
  padres» / «de mis padres» for XV años) above the family rows in the three layouts.
- S8 — Photo-forward: when the invitation has gallery photos, the premium layouts use up to three of them in their own
  frames through the page (an oval or arch frame, a full-bleed band with torn edges, and a closing photo) besides the
  cover photo; without photos nothing empty is drawn.
- S9 — Emotional closing «¡Te esperamos!» (XV años) / «¡Gracias!» (bodas) with the closing photo when present.
- S10 — Unchanged guarantees: other layouts render exactly as before; server-first, no new client islands except
  extending existing ones; reduced motion; ≤ 30rem; es/en; contrast ≥ 4.5:1; tests and docs.

## Tasks

- T1 — S1, S2, S3, S6, S10: feature block and premium skins (straight cards, seconds, month calendar with heart, gift
  QR, `only`/`exclude` section props for layouts). Route: writer. Commit: —
- T2 — S1, S4, S5, S7, S8, S9, S10: the three premium layouts (straight cards, music after the hero, dress-code
  swatches, parents intro, photo frames from the gallery, closing). Route: writer. Commit: —
- T3 — S10: visual review at 390px, e2e, verify, review, delivery. Route: parent. Commit: —

## Log

- L1 — Owner (2026-12-06): «'/Users/joelmay/Desktop/ejemplos xv' '/Users/joelmay/Desktop/ejemplos bodas' en estas dos
  carpetas te puse ejemplos, creo estos te pueden ayudar para afinar aun mas nuestros disenos de boda y xv anos dale un
  vsitazo y dale otra ronda a afinar aun mas el diseno de nuestras invitaciones». Decisions: art from free-licensed
  PNGs the owner downloads; scope «Mejoras de funciones», «Fotos protagonistas», «Afinar los 3 diseños»; proposals
  first (design/elegant-refine/).
- L2 — Owner: «si la 2 y arrgeka los cards de lado no se se ve raro se que es como algo del diseno pero prefiero que
  esten alineados» — implement the improvements that do not need the watercolour art now, and straighten every
  tilted card.
- L3 — Commits: 969ba89 (T1 block), cb7d64d (T2 layouts), c4c4c33 (full-example column on narrow phones + docs),
  de81f87 (review advisories: seconds tick stops once the celebration starts; impossible calendar days refused), and
  the scenes gift-QR note contrast fix (verify found 4.05–4.35:1 on three themes). Verify (Risk item 3): S1–S9 met;
  default block byte-identical on 51 feature sets and 223 non-premium renders vs 6d42444; QR encodes the store link;
  forms identical. Native review of the block commit approved. E2E 43/43. Watercolour art still pending (owner PNGs).
