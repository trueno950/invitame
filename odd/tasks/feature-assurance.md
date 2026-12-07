# Feature assurance

Prove that every invitation option sold works for guests in every design before publishing; fix what the proof finds.
Owner decisions 2026-12-06: full plan (matrix + per-skin browser tests); remove «Recordatorios por WhatsApp» from Deluxe.

## Specs

- S1 — L1 verbatim: «verificar que realmente funcionene todas las opciones que ofrecemos, prueba no se si es por diseno o
  por cada diseno seria una prueba, porque si lo publicamos y tiene bugs eso esta mal hayq eu asegurarnos que realmente
  funcione las opciones».
- S2 — Fast matrix: every one of the 13 renderer keys, rendered with every guest feature enabled (rich fixture), draws
  every feature section it should, with working links/forms (form actions, field names, hrefs), es and en, no React
  warnings, no thrown error; baptism-ornamental-01 joins `renderer-placement.test.ts`.
- S3 — Browser proof, once per presentation path (default, stationery, editorial, scenes), on a real published
  invitation: RSVP (open, with companions) recorded and seen by the owner; guestbook post visible; guest album upload
  accepted; guest pass QR shown on the personal page and check-in works; calendar `.ics` downloads a valid event; copy
  CLABE copies; map, music, livestream links/players present and pointing to the owner's values; countdown ticks;
  opening animation appears and can be skipped (motion allowed) and is absent with reduced motion.
- S4 — Owner decision: «Quitarlo de Deluxe por ahora» — WHATSAPP_REMINDERS no longer granted to Deluxe (seed + additive
  migration unlinking it by key; Feature row and reminder code stay), docs updated.
- S5 — Every defect the proof finds is fixed with a pinning test; nothing is weakened or skipped.

## Tasks

- T1 — S4 — inline — commit: 1c15a56
- T2 — S2, S5 — writer A — commit: a6948f2
- T3 — S3, S5 — writer B — commits: media-origin fix + browser proof (see git log)
- T4 — verify + e2e full run + delivery (ask owner) — parent — commit: pending

## Log

- L1 — see S1.
- L2 — Explore: e2e only ever renders birthday-map-01 (default skin); zero browser proof for gallery, album, pass,
  .ics, countdown, map, music, itinerary, lodging, livestream, gift registry, opening animation; WHATSAPP_REMINDERS
  sold in Deluxe but no WhatsApp sender is configured (every attempt `skipped: not_configured`).
- L3 — T2: no defect; 13 renderers × all features es/en. T3: found that the web refused every media URL served from
  the API's public origin when it calls the API on an internal one (production topology) — guest pages with photos
  failed; fixed by reading MEDIA_PUBLIC_BASE_URL in the web (fallback API_ORIGIN, other hosts refused). Full run:
  web 3136/3136, API 2623, DB 596, e2e 67/67, typecheck/lint/format/docs clean. Deploy note: set
  MEDIA_PUBLIC_BASE_URL on the Railway web service.
