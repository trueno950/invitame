# Visual theme «A · Rosa y vino»

Status: **current** (M2 T8t, T8l, T8f; S35, S37, S43). The owner approved version 3 of the concept «A · Rosa y vino» on
2026-11-05 (L41 of `odd/tasks/m2-identity.md`). The tokens, fonts, ornaments, shared components, `/ingresar`,
`/cuenta`, and the full concept landing page at `/` (T8l: every section and the draw-on bouquet, with the launch
copy of `odd/tasks/launch-landing.md` that leads to «Crear mi invitación») are implemented. The invitation pages
reuse the theme in a wide workspace instead of the centered card (M4 T8; S11, S12), described in
[Customer workspace](#customer-workspace). The administrator pages under `/admin` do not use this
theme: they have their own neutral administration theme, described in [Administration theme](#administration-theme).

## Principles

- Light backgrounds only, never a dark theme.
- Elegant and warm: wine and pale pink with gold hairlines, a display serif, and a script for accents.
- Ornaments are fine-line botanical engraving in wine and gold, like letterpress invitations. No AI-painted
  flowers ("Flores de línea fina, sin IA").
- Text meets WCAG AA (4.5:1) and component borders reach 3:1. A test enforces both (see Accessibility).

## Color tokens

Every color lives in the `@theme` block of `apps/web/app/globals.css`. Tailwind's default palette is reset
(`--color-*: initial`), so a class such as `bg-orange-50` produces nothing; use the token utilities
(`bg-surface`, `text-ink`, `border-field-border`, `ring-gold/45`, …). Shadows mix their color from the tokens.

| Token | Value | Role |
| --- | --- | --- |
| `background` | `#FFF7F5` | Page background. |
| `surface` | `#FFFFFF` | Cards, panels, fields, and the quiet button. |
| `rose-50` | `#FDEEF2` | Pale pink tint: status notes, the page wash, invalid fields, hover fills. |
| `rose-100` | `#F8D7E0` | Pink tint: note borders, selection, small fills; light text on deep wine. |
| `ink` | `#3B1424` | Text and headings. |
| `muted` | `#6B3A4C` | Secondary text: intros, hints, descriptions. Derived from S35. |
| `placeholder` | `#8A6070` | Field placeholders (from the approved concept); passes 4.5:1 on white and `rose-50`. |
| `primary` | `#8C1C3A` | Wine: buttons, links, eyebrows, focus outlines. |
| `primary-deep` | `#6E1530` | Deep wine: button gradient and hover, error note text, shadows. |
| `on-primary` | `#FFFFFF` | Text on `primary` and `primary-deep`. |
| `field-border` | `#A06E7E` | Field and quiet-button outlines; reaches 3:1 on `surface` and `background`. |
| `rose` | `#E9A3B5` | Flowers, inner card hairline, link underline. |
| `gold` | `#C29A54` | Ornaments and hairlines only, never small text. |
| `leaf` | `#8FAF8C` | Botanicals only. |

The S35 values are fixed by the test; a new color is a new token with a documented role, not a literal in a
class or a stylesheet.

Radii: `rounded-field` (1 rem) for fields and notes, `rounded-panel` (1.6 rem) for the inner card,
`rounded-card` (2 rem) for the outer card frame; buttons are `rounded-full`. Shadows: `shadow-soft` (header and
small cards), `shadow-paper` (the main card), and `shadow-button` (the wine button). The `paper-wash` utility
draws the pale pink wash behind the customer pages; the landing draws its own washes from the same tokens.

## Typography

`apps/web/app/layout.tsx` loads every family through `next/font/local` from woff2 files committed in
`apps/web/app/fonts/` (Latin subset, `display: swap`) and sets their variables on `<html>`; the `@theme inline` block
maps the three product fonts to utilities. The build fetches no font over the network (S43); a unit test in
`apps/web/lib/theme/fonts.test.ts` fails if any `apps/web` source imports `next/font/google` again, if a font file
the layout names is missing, is not woff2, if a file cannot draw the weight the layout declares for it, or if a
family has no license next to it.

Status: **current** (T6b, T7b; S2, S5, S8, S13). Nineteen families are loaded: three for the product interface
and the landing, and sixteen display faces for the guest invitation themes.

| Utility | Font | Weights | Use |
| --- | --- | --- | --- |
| `font-display` | Cormorant Garamond | 500, 600, normal and italic | Headings, the wordmark's "Invita", large numbers; the italic for the accented words of the landing headings. |
| `font-script` | Great Vibes | 400 | Names and accents only: the wordmark's "Me", the names on the landing's sample stationery, and «Para cada celebración»; couple and guest names on future invitations. Never body text, labels, buttons, or anything a person must read quickly. |
| `font-sans` | Jost | 400, 500 | Interface and body text, labels, buttons, fields (the default body font). |

The invitation display fonts are not utilities, because the face depends on the theme of the stored
`TemplateVersion` and not on the place in the page: each is exposed as a CSS variable on `<html>`
(`--font-cinzel-decorative`, `--font-luckiest-guy`, `--font-bangers`, `--font-chewy`, `--font-lilita-one`,
`--font-pacifico`, `--font-press-start-2p`, `--font-baloo-2`, `--font-quicksand`, `--font-fredoka`,
`--font-playfair-display`, `--font-josefin-sans`, `--font-fraunces`, `--font-caveat`, `--font-nunito`,
`--font-lora`, `--font-bodoni-moda`, `--font-italiana`, and the already-loaded `--font-great-vibes`) and the renderer
points `--inv-display` at the one its theme names. All eighteen are declared with `preload: false`, because a guest
page renders one theme and must not download eighteen faces. They are used for names and titles only; body text stays Jost 400/500, so no
Jost 600/700 file was added and emphasis inside a layout uses Jost 500 (the variable file does draw 100–900, so
a real bold is a deliberate, documented change later, never a silent one).

Add a weight or the italic only when a page uses it, so the build ships no unused font files.

### Font files and licenses

Each family has its own folder under `apps/web/app/fonts/` with its woff2 files and the license google/fonts ships
for it, copied byte for byte: `OFL.txt` for the SIL Open Font License 1.1 families (`ofl/<family>/OFL.txt`) and
`LICENSE.txt` for the Apache License 2.0 families (`apache/<family>/LICENSE.txt`) in the
[google/fonts](https://github.com/google/fonts) repository. The files are the same Latin-subset files
`next/font/google` used to download.

| Folder | Files | Declared weights | License |
| --- | --- | --- | --- |
| `cormorant-garamond/` | `cormorant-garamond-latin-normal.woff2`, `cormorant-garamond-latin-italic.woff2` (variable) | `500 600` | `OFL.txt` |
| `great-vibes/` | `great-vibes-latin-normal.woff2` | `400` | `OFL.txt` |
| `jost/` | `jost-latin-normal.woff2` (variable) | `400 500` | `OFL.txt` |
| `cinzel-decorative/` | `cinzel-decorative-latin-normal.woff2` | `400` | `OFL.txt` |
| `luckiest-guy/` | `luckiest-guy-latin-normal.woff2` | `400` | `LICENSE.txt` (Apache 2.0) |
| `bangers/` | `bangers-latin-normal.woff2` | `400` | `OFL.txt` |
| `chewy/` | `chewy-latin-normal.woff2` | `400` | `LICENSE.txt` (Apache 2.0) |
| `lilita-one/` | `lilita-one-latin-normal.woff2` | `400` | `OFL.txt` |
| `pacifico/` | `pacifico-latin-normal.woff2` | `400` | `OFL.txt` |
| `press-start-2p/` | `press-start-2p-latin-normal.woff2` | `400` | `OFL.txt` |
| `baloo-2/` | `baloo-2-latin-normal.woff2` | `700` | `OFL.txt` |
| `quicksand/` | `quicksand-latin-normal.woff2` | `600` | `OFL.txt` |
| `fredoka/` | `fredoka-latin-normal.woff2` | `600` | `OFL.txt` |
| `playfair-display/` | `playfair-display-latin-normal.woff2` | `700` | `OFL.txt` |
| `josefin-sans/` | `josefin-sans-latin-normal.woff2` | `600` | `OFL.txt` |
| `fraunces/` | `fraunces-latin-normal.woff2` | `700` | `OFL.txt` |
| `caveat/` | `caveat-latin-normal.woff2` | `700` | `OFL.txt` |
| `nunito/` | `nunito-latin-normal.woff2` | `700` | `OFL.txt` |
| `lora/` | `lora-latin-normal.woff2` | `700` | `OFL.txt` |
| `bodoni-moda/` | `bodoni-moda-latin-normal.woff2` | `500` | `OFL.txt` |
| `italiana/` | `italiana-latin-normal.woff2` | `400` | `OFL.txt` |

The nine rows from `baloo-2/` to `lora/` are the display faces of the baby shower and themed baptism boards in
`design/celebration-themes/` (T7b; S13): Baloo 2, Quicksand, Fredoka, Playfair Display, Josefin Sans, Fraunces,
Caveat, Nunito, and Lora. All nine families ship the SIL Open Font License 1.1 (`ofl/<family>/OFL.txt`). Their
fallbacks are the board's stacks, so the serif faces (Playfair Display, Fraunces, Lora) pair with Times New Roman
and the rest with Arial.

The last two rows are the elegant line's title faces from the theme board in `design/elegant-line/` (E3b; S4):
Bodoni Moda at 500 and Italiana at its only weight, 400. Both ship the SIL Open Font License 1.1
(`ofl/bodonimoda/OFL.txt` and `ofl/italiana/OFL.txt`), both are serif display faces, so both use the Times New
Roman fallback.

The fallback faces keep the fonts `next/font/google` used: `adjustFontFallback: "Times New Roman"` for Cormorant
Garamond, Cinzel Decorative, Playfair Display, Fraunces, Lora, Bodoni Moda, and Italiana, and `"Arial"` for the
other families.
`next/font/local` computes the fallback metrics
from the files, so the ascent and descent match the old ones and `size-adjust` differs by up to about five points
(Great Vibes); it affects only the fallback shown before a font loads. `apps/web/app/fonts/.gitattributes` marks the
woff2 files as binary and keeps `git diff --check` from flagging the trailing spaces of the upstream license text,
for `OFL.txt` and `LICENSE.txt` alike.

To add or update a font, a weight, or a style:

1. Request `https://fonts.googleapis.com/css2?family=<Family>:<axes>&display=swap` with a modern browser
   User-Agent, so the answer names woff2 files, and keep only the `/* latin */` blocks. When several weights point
   to one file, it is a variable font: keep that one file and declare the weight range (`"500 600"`).
2. Treat downloads as untrusted: save each in a new empty temporary directory outside the repository, execute
   nothing from it, check that each font starts with the woff2 signature `wOF2`, and record its source URL, size,
   and SHA-256 in the change description.
3. Copy the files and the family's license from google/fonts into `apps/web/app/fonts/<family>/` — `OFL.txt` for
   an SIL family, `LICENSE.txt` for an Apache 2.0 family; confirm which one the family ships under `ofl/` or
   `apache/` before copying, and never rename or reflow it. Add the files to the `src` list in `layout.tsx` with
   their weight and style, and update the table above.
4. Run `pnpm --filter @invitame/web test` and `pnpm build`, and compare the pages before and after.

A theme display font is a title face only: one file, the single weight suited to display titles (`600` or `700` for
the nine faces added by T7b, `500` for Bodoni Moda and `400` for Italiana in E3b), `preload: false`, and the theme
declaration points `--inv-display` at it with the theme board's fallback stack behind that variable.

## Ornaments

Static SVG files in `apps/web/public/ornaments/`, adapted from the approved concept's line art (shimmer
animation and draw-on hooks removed, numbers rounded):

| File | Use |
| --- | --- |
| `corner-floral.svg` (about 38 KB, 12 KB gzipped) | A spray of roses, buds, leaves, and gold sprigs in two corners of the customer pages (one flipped); on the landing, the hero, gallery, and closing bouquets, and the drawn hero bouquet with reduced motion. |
| `bouquet-draw.svg` (about 38 KB, 12 KB gzipped) | The same bouquet with its own draw-on CSS, for the landing hero only (see Motion). |
| `garland.svg`, `card-corner.svg`, `arch-sprig.svg`, `envelope-spray.svg`, `doily.svg`, `crest.svg`, `swash.svg`, `petal.svg` | Landing line art: the garland on the sample cards and phones, the corners of the XV card, the sprig on the hero arch, the spray on the envelope, the doilies behind the step medallions, the laurel around the closing seal, the gold underline of «enamoran», and the drifting petals. |
| `icon-*.svg` | Landing line icons: cards, quill, calendar, and envelope for the four steps. |
| `envelope.svg`, `wax-seal.svg`, `crown.svg`, `balloons.svg`, `bunting.svg`, `damask.svg`, `paper-fiber.svg`, `deckle-mask.svg` | Sample stationery of the landing: the envelope, the wax seal, the XV crown, the party balloons and bunting, the wine damask band, the paper fibre on every card, and the deckled edge of the garden card. |
| `flourish-divider.svg` | The gold flourish between the eyebrow and the heading. |
| `rose-bud.svg` | The bullet of eyebrows. |
| `wordmark-rose.svg` | The small rose after the wordmark. |

Rules: fine-line engraving in wine (`primary`, `primary-deep`) and gold, with at most a faint `rose` wash; no
filled illustrations or gradients beyond the gold stroke. The one exception is the sample stationery of the
landing, which depicts printed invitations as the approved concept draws them (a wax seal, colored balloons and
bunting, a damask band); it stays on the sample cards and never becomes a page ornament. Ornaments are
decoration, so they render through `Ornament` (`app/_components/ornament.tsx`) as `<img alt="" aria-hidden="true">`
with intrinsic sizes, never carry meaning, and never sit under text where they reduce its contrast. The landing
renders its drawings the same way through `Art` (`app/_components/landing/art.tsx`) and loads the ones below the
first screen lazily. Keep each file under 40 KB.

## Components

- `app/_components/ui.ts`: the shared classes. `primaryButton` (wine with white text, one per form),
  `quietButton` (white pill with a `field-border` outline), `textButton` (underlined wine link), `fieldLabel`,
  `textField`, `fieldHint`, `statusNote` (ink on `rose-50`), `errorNote` (deep wine on white with a wine edge, so
  an error never relies on color alone), and `focusRing`.
- `app/_components/wordmark.tsx`: "Invita" in the display serif, "Me" in the wine script, and the rose; read by
  assistive technology as "InvitaMe".
- `app/_components/ornament.tsx`: the decorative images above.
- `app/_components/customer-shell.tsx`: the frame of `/ingresar` and `/cuenta` (the
  paper wash, corner flowers, the header with the wordmark, and one centered card with the eyebrow, flourish,
  heading, and intro). `CustomerPageFrame` is the paper and header both customer frames share.
- `app/_components/customer-workspace-shell.tsx`: the wide frame of the invitation pages (see
  [Customer workspace](#customer-workspace)), with the same paper, corner flowers, and header, and a compact
  page header (eyebrow, heading, intro, and optional actions on the right) instead of the centered card. The
  `pageActionButton` class is a page header's one main action at its own width.
- `app/_components/sign-out-button.tsx`: the wine «Cerrar sesión» button shared by customers and administrators,
  with its failure note; the administration sidebar passes its own `className`.
- `app/_components/landing/`: the landing sections (`hero.tsx`, `sections.tsx`, `closing.tsx`), the sample
  stationery (`stationery.tsx`), the drawings (`art.tsx`), and the three action shapes (`actions.tsx`):
  `CreateInvitationLink` (the wine button that starts a new invitation in the public chooser `/crear`, the
  landing's main action), `SignInLink` (the button to `/ingresar`, or `/cuenta` with a session), and `AnchorLink`
  (a button-shaped link that only scrolls). `landing.module.css` holds the concept's styles on the tokens: every
  color is a token or a `color-mix` of tokens, and the hero illustration and sample cards scale with container
  query units.
- The enrollment QR code (`app/admin/activar/qr-code.tsx`) is drawn in `ink` on `surface` with a 4-module quiet
  zone and a gold hairline, the highest-contrast pair, so a phone camera reads it reliably. Below it, the setup
  key for manual entry is set in monospace `ink` on a pink tint, in groups of 4 and selectable as a whole, with a
  visually hidden caption that names it for screen readers.

## Motion

Motion is decoration and stays short: buttons press to 97 % scale in 150 ms with `ease-out-soft`, and colors
fade on hover. With `prefers-reduced-motion: reduce`, an unlayered rule in `globals.css` ends every transition and
animation at once, and smooth scrolling is enabled only without that preference. The ornament files contain no
animation, except `bouquet-draw.svg`.

The landing moves only `transform` and `opacity`: the sample cards and the hero phone float, sparkles twinkle, and
petals drift down behind the illustration. The concept's moving gold shimmer is left static, so nothing repaints
once the page settles. With reduced motion every animation ends at its final frame and the petals are hidden.

The hero bouquet draws itself on load without a script: `public/ornaments/bouquet-draw.svg` carries its own CSS.
Each group of strokes is dashed with `pathLength="1"` and its dash offset runs to zero in 1.1 s, staggered by
105 ms (about 2.9 s in total); the shading fades in. At the end the dash is dropped so joins render cleanly, and the
finished drawing is identical to `corner-floral.svg`. Chromium does not pass the page's reduced-motion preference
into an SVG image, so `DrawnBouquet` (`app/_components/landing/art.tsx`) wraps the image in a `<picture>` whose
`(prefers-reduced-motion: reduce)` source is `corner-floral.svg`: with reduced motion the bouquet appears already
drawn.

## Accessibility

- `apps/web/lib/theme/contrast.test.ts` reads the tokens from the `@theme` block and checks, with the WCAG
  relative-luminance helper in `apps/web/lib/theme/contrast.ts`: 4.5:1 for `ink` and `muted` on `background` and
  `surface`, white on `primary` and `primary-deep`, `primary` on `background` and `surface`, placeholders, the
  colors of `statusNote` and `errorNote` (taken from their classes in `ui.ts`), and light pink on deep wine; and
  3:1 for `field-border` on `surface` and `background`. A missing token fails the test.
- Focus is a 2 px wine outline: on `focus-visible` for buttons and links, on every focus for text fields.
- Gold is never used for text that must be read; `ring-gold/*` hairlines are decoration, not component borders.

## Guest invitation themes

Status: **current** (T6b, T7c; S2, S3, S5, S7, S8, S13). A themed template is a **layout** plus a **theme**: the
layout is an allow-listed renderer that codes the page structure once, and the theme is an allow-listed palette, a
licensed display font, and an original motif that the layout applies. Each combination is its own catalog template
and `TemplateVersion`.

- Layouts, from the directions in `design/birthday-adventure-v2/`: `birthday-map-01` (Mapa, `01-mapa-aventura.html`),
  `birthday-poster-01` (Cartel, `02-cartel-fiesta.html`), and `birthday-story-01` (Cuento, `03-cuento-ilustrado.html`).
  These three replaced the first single design, `birthday-adventure-01` (its own palette, typography, and section
  order), which was deleted with its files, tests, seed template, and catalog rows once they shipped (S11).
- Baby showers and themed baptisms (T7c, S13), from `design/celebration-themes/`, each ship one layout, «Clásica»:
  `baby-shower-classic-01` with eight themes (Osito y miel, Nubes y estrellas, Safari bebé, Globos aerostáticos,
  Arcoíris boho, Lunita, Amigos del bosque, Conejito dulce) and `baptism-classic-01` with six (Paloma y olivo,
  Angelitos, Cielo y nubes, Floral suave, Corderito, Luz de estrella). A theme is a seven-color palette, one licensed
  display font used at the single weight it is loaded with, and an original geometric motif; every text pair reaches
  4.5:1, and a test pins the palettes and the weights. The baby shower layout asks for the hosts, date, time, place,
  address, message, and an RSVP contact, and shows the baby's name, the gender reveal, the gift registry, and a photo
  only when the invitation has them. The themed baptism layout asks for the child's name and date, the parents, the
  godparents, the ceremony (place, address, time), the reception (place, address, time), the message, and an RSVP
  contact, with the photo and the gift registry optional. Both take exactly `{componentKey, theme}` as configuration;
  the formal baptism stays in the elegant line (T8).
- Birthday themes, from `design/kids-themes/01-tablero-temas.html`, in this order:

| Key | Catalog name | Display font | Motif |
| --- | --- | --- | --- |
| `ice-kingdom` | Reino de hielo | Cinzel Decorative | Copos de nieve |
| `rescue-team` | Equipo de rescate | Luckiest Guy | Huellas y estrellas |
| `spider-hero` | Héroe arácnido | Bangers | Telarañas |
| `classic-mouse` | Ratón clásico | Chewy | Lunares |
| `dinosaurs` | Dinosaurios | Lilita One | Montañas y huevos |
| `under-the-sea` | Bajo el mar | Pacifico | Burbujas y olas |
| `fairytale-princess` | Princesa de cuento | Great Vibes | Coronas y estrellas |
| `blocks-and-pixels` | Bloques y píxeles | Press Start 2P | Bloques |

- Guardrail (S5): a palette may be inspired by a popular character or brand and a font may be the official one only
  when its license allows commercial use. No theme carries character artwork, a logo, or a protected name — not in
  its key, its catalog name, or its marketing. The motifs are original shapes drawn in
  `app/_components/renderers/birthday/motif.ts`; the paper-cut illustrations below are original drawings too, and
  the dinosaur is a generic long-necked friend, never character artwork.
- Configuration: exactly `{ "componentKey": <layout key>, "theme": <theme key> }`, both required; an extra key,
  another layout's key, an unknown theme, and a wrongly typed value are refused by the API before publication and by
  the web parser again (`lib/renderers/birthday-themes.ts`), so a drifted snapshot never renders. The content is the
  same eight fields every birthday layout reads (`lib/renderers/birthday-content.ts`), so the creator form is shared.
- Colors reach the markup as CSS variables on the invitation root: `--inv-background`, `--inv-surface`, `--inv-soft`,
  `--inv-ink`, `--inv-accent`, `--inv-decoration-one`, `--inv-decoration-two`, plus `--inv-display` for the font. The
  root also carries `data-theme` and `data-component-key`. No color is a literal in a component or a stylesheet.
- `--inv-on-accent` is the theme's contrast partner rather than one of the seven board colors: white, the color of
  text and decoration on the `accent` surface. It exists because `globals.css` resets `--color-*`, so a
  Tailwind default-palette utility such as `text-white` compiles to **nothing** and the element silently inherits
  the ink color (about 2.2:1 on an accent band). `birthday-themed-renderers.test.ts` fails if any themed renderer
  source uses a default-palette color utility again.
- Contrast: `ink` and `accent` reach 4.5:1 on `background`, `surface`, and `soft`, and white reaches 4.5:1 on
  `accent`, for all eight themes; `lib/renderers/birthday-themes.test.ts` pins the palettes to the board and checks
  every pair with `lib/theme/contrast.ts`. Decoration colors never carry text.
- Background: the theme `background` paints the page, not only the centred column. Each renderer opens with a
  `fixed inset-0 -z-10` layer filled with `--inv-background`; the guest `<main>` is `isolate`, so the layer stays
  behind the invitation's content and above the site's paper wash, and it covers the whole viewport on a long page.
- Rendering: server components with no client script, mobile-first at 390 px, a real `<img>` for `mainPhoto` with its
  alt text, and headings tied to their sections.
- Decoration (T6b, T7c, I3a; S4, S5): the theme motif or illustration is decoration, so it never sits under text.
  Each layout puts it in its own zone — a `div` marked `data-decoration` and `aria-hidden`, outside every
  `data-section` — and a layout has up to three of them: the header scene, a strip between sections, and a footer
  strip. Zones hold `preserveAspectRatio="xMidYMid meet"` (motif, divider, footer) or `slice` (header scene), so
  shapes keep their proportions in any box instead of stretching. Every motif's element groups carry unique React
  keys. `DecorationZone` (`app/_components/renderers/illustrations/decoration.ts`) is the only place a layout draws
  decoration, so the rule is written once.

## Paper-cut theme illustrations

Status: **current** (I3a–I3e; S1-S4). The owner chose the «Papel recortado» artboard,
`design/theme-illustrations/01-papel-recortado.html`, from the three hand-built SVG samples (L3) and asked for the
real stack to implement it. All 22 guest themes now have one — 8 birthday, 8 baby shower, 6 baptism — so every
themed layout draws an illustration instead of its motif strip, and existing invitations change look (pre-launch,
accepted). A theme that has none, such as one added later, keeps exactly the motif strip its layout drew before,
byte for byte; because no catalog theme is without a drawing any more, `theme-illustrations.test.ts` proves that
strip by rendering `DecorationZone` with an unregistered key and each layout shape's own fallback, compared against
the motif component rendered in the same test, and by removing one registry entry for a single render of each
real layout.

- Shape of an illustration (`app/_components/renderers/illustrations/types.ts`): `ThemeIllustration` names the theme
  key and three `IllustrationDrawing` parts — `scene` (header diorama, `390 × 200`, `xMidYMid slice`), `divider`
  (`390 × 56`, `meet`), and `footer` (`390 × 62`, `meet`). Each part gives its `viewBox` and a `draw(id)` function;
  `id(name)` answers an id unique to that render, so two invitations on one page never share a `<filter>`, a
  `<clipPath>`, or a reusable sheet (`frame.ts` owns the `aria-hidden` SVG and the `useId` prefix).
- Shared primitives (`primitives.ts`), the technique the artboard documents: `cutSheets` draws every element as its
  own cut sheet — a 3–4 px offset ink shadow, the fill, and an optional white cut hairline — from shapes defined once
  in `<defs>`; `tornEdge` draws the irregular torn line with notches of different depth; `grain` multiplies one
  `feTurbulence` over the scene; `THEME_PAINTS` is the only palette a drawing can name, the eight theme variables.
  Tints are `opacity` on a theme color, never a color of their own.
- Registries (`illustrations/registry.ts`): an allow-listed map keyed by theme key, with one file per occasion so a
  worker adding themes never touches another occasion — `registry-birthday.ts` (8), `registry-baby-shower.ts` (8),
  and `registry-baptism.ts` (6), merged into `THEME_ILLUSTRATIONS`, which holds exactly the catalog's 22 theme keys
  and nothing else. Adding a theme is one drawing file `<theme-key>.ts` next to the registry plus one line in its
  occasion's registry; the occurrence test fails if a theme drawing is not registered, or a registered theme has no
  file. `themeIllustration` answers `undefined` for a theme without a drawing (including `constructor` and
  `__proto__`, through `Object.hasOwn`), and the layout then keeps its motif strip.
- Budget: one theme's three parts stay under 40 KB of markup, checked by the test suite per theme, so a heavy drawing
  cannot creep into every guest page. Today the lightest is `little-moon` at about 11 KB and the heaviest
  `classic-mouse` at about 39 KB, after the richer birthday and baby shower scenes (L6).
- Placement in the five layouts, chosen per layout from the Cartel artboard: `birthday-poster-01` opens its accent
  band with the scene and bleeds the divider and the footer full width; `birthday-map-01` bleeds the scene over the
  top of the page and keeps the strips in the column; `birthday-story-01` opens the page sheet with the scene,
  clipped to the sheet's rounded top, and closes it with the footer; `baby-shower-classic-01` puts the scene in the
  strip above the accent band, the divider before the message, and the footer after the RSVP; and
  `baptism-classic-01` does the same, with its divider between the reception place card and the features block. Each
  zone is its own `aria-hidden`, `data-decoration` block outside every `data-section`, so a drawing never sits under
  text.
- Coverage: all 22 themes are drawn (I3a–I3d). Every drawing is original SVG code — layered paper shapes, no
  character artwork, logo, or protected name (S3) — and the per-theme tests prove, for each of the 22, that the
  markup stays inside the palette and the budget, carries no text or script, repeats no React key, and gets its own
  grain-filter id per render. The I3e pass refined six drawings (dove wing tips, lamb wool tufts, star ray lengths,
  safari palm leaves, carrot contrast, block hills depth) without widening any of those rules.
- Choosing (T9, T10b; S9, S10; T3, T4; S1-S7): the owner of a new invitation walks four steps — Ocasión, Diseño,
  Tema, Plan — following `design/chooser-flow/02-vista-previa-protagonista.html` on a desktop and
  `03-movil-recorrido-guiado.html` on a phone. Each step is a server URL of the same page with no client script:
  `?paso=1|2|3|4&ocasion=<category>&diseno=<componentKey>&tema=<versionId>&paquete=<packageId>`, and the old
  `ocasiones=1` flag is still accepted as the occasion step. `resolveChooserStep` (`lib/customer/template-steps.ts`)
  reads every value against the creator catalog — the finer selection wins, so a version decides its design and its
  occasion — and a missing, unknown, or stale value never renders an error page: it falls back to the nearest step that
  still holds. A change of an earlier choice keeps the later ones that are still valid (S1): the plan is always kept,
  the design when the new occasion offers the same `componentKey`, and the theme when that design offers the same theme
  key. Step 1 offers the occasions as pills, one per catalog category that publishes templates, so no name is written
  in code and no occasion is offered empty. Step 2 shows the occasion's designs, each with a live miniature of the real
  renderer. Step 3 shows the chosen design in each of its themes as comparable miniatures, and a design with a single
  style (the templates of other categories) shows that one style and moves on. Step 4 shows the plans, the summary, and
  the create form. A plan the query does not name is the catalog's default — the featured one — so the flow can always
  create, and a plan without a price keeps the existing «sin precio» wording. A create the API refuses comes back to
  step 4 with the same `ocasion`, `diseno`, `tema`, and `paquete` in its URL and the message shown
  (`?paso=4&…&error=<code>#paso-plan`), so the written-out selection is never lost (S12).
- One markup, two layouts (S6, S7). On a wide screen the four steps are the accordion of the left column: the open one
  holds its choices, and a closed one states the value already chosen with a visible «Cambiar» back to its own step. The
  center column shows the plan switcher — one link per catalog plan in the price ladder, the current one marked, the
  featured one with «El más elegido» — above the example invitation, and «Abrir a pantalla completa» opens that example
  as a page of its own. The right column is the summary: the four choices with «Cambiar» each, the price and the
  duration of the chosen plan, how many features it includes, the host-only features beside the invitation, «Puedes
  cambiar de plan antes de pagar», «Comparar planes» (a features × plans table with ✓/— and the duration in days, in a
  native `<details>`), and «Crear mi invitación». On a phone the same four sections are one decision per screen: every
  closed section is laid out nowhere, the top bar states «Paso N de 4» and «Atrás: <step>», a «Tu elección» summary
  reopens any choice with «Cambiar», and a fixed bottom bar carries the way back and the step's primary action. The plan
  step stacks the plans with their duration, their price, and their features, and its last block «Tu invitación» repeats
  every choice, editable, before the same create action.
- The example invitation and its plan marks (T2; S5): the center column of the workspace and `/crear/vista/<versionId>`
  render the real, allow-listed renderer with one fixed sample per category (`lib/renderers/samples.ts`, photo
  `public/samples/birthday-mateo.svg`, an original illustration) — never a stored screenshot — and with the sample's
  features, so the visitor sees what the product renders today. Every guest-visible section states in text the plan that
  includes it («Incluido en Premium»), and with a plan chosen, the sections that plan does not include become a locked
  card that says «Disponible en <Plan>» and offers «Agregar», a server URL to the plan that grants it
  (`lib/customer/feature-plans.ts`). The tier of a feature is data, not code: the cheapest active package whose
  `includedFeatureKeys` holds the key — priced packages first and by ascending price, unpriced ones after every priced
  one, the catalog's own order for a tie — so a catalog edit moves the marks with no code change. Host-only features —
  co-hosts, the guest list, the password, the English invitation, the opening animation — are listed beside the
  invitation in the summary, never inside it. Every miniature is the same renderer drawn at 390 px and scaled down
  inside a frame with `contain: paint`; the scale on the wrapper is also what makes the renderer's `position: fixed`
  background layer relative to the frame instead of the page.
- The full example and its addresses (S2, S3, S4): every design carries a bordered «Ver invitación completa» button and
  every theme a bordered «Ver completa», each at least 44 px high with an icon and a label, because the owner could not
  find the old text link. The button opens `/crear/vista/<versionId>` with the whole choice in its query, so the page
  states the plan it shows and offers both ways out: «Cerrar y volver» returns to `/crear` with the same occasion,
  design, theme, plan, and the fragment of the step the visitor came from (`#paso-tema`), and «Usar este tema» keeps the
  design and the theme on screen and advances to `paso=4#paso-plan`, never back to choosing. The plan switcher stays in
  the full view too, so comparing plans never loses the place, and a version that names nothing, is retired, or is
  refused by its renderer answers a friendly notice with the same way back.
- Samples: one fixed sample per category, and a renderer that refuses it (a drifted configuration, a category
  without a sample, an unregistered key) only loses its miniature. `samples.test.ts` proves the birthday sample
  passes every registered renderer's own props parser, for every theme.

## Elegant layouts

Status: **current** for «Papelería en capas», «Editorial de lujo» and «Escenas inmersivas» (T2; S1;
`odd/tasks/elegant-stationery.md`, `odd/tasks/elegant-editorial.md`, `odd/tasks/elegant-scenes.md`), «Arco y foto»
(E3c) and «Ornamental» (E4b; `odd/tasks/elegant-line.md` S4, S5). Bodas and XV años offer the three premium
directions of `design/elegant-premium/`: «Papelería en capas», «Editorial de lujo» and «Escenas inmersivas». The
owner removed the wedding and XV años templates of the two older directions, so those two occasions publish no
other layout. Baptism keeps «Clásica», «Arco y foto» and «Ornamental».

- «Papelería en capas» (`xv-stationery-01`, `wedding-stationery-01`) is one shared server component,
  `app/_components/renderers/elegant-stationery/stationery-layout.ts`, with two thin renderers: the invitation as a
  suite of paper — sealed envelope, a main card with a double gold rule and engraved corners, the monogram and the
  script names, the photo as a framed print, a message slip, the family card, the ceremony and reception card, one
  insert per detail, the shared features block, the reply line, and the closing seal. Wedding and XV años differ in
  their art: olive branches, rings and a two-family crest for the wedding; a floral crown, a butterfly and the
  celebrant's monogram for the XV años, whose special moment is the vals. It reads the wedding and XV años content
  contracts (`lib/renderers/wedding-content.ts`, `xv-content.ts`) unchanged, so the versions the removed
  directions used render as they are and the creator form does not change.
- «Editorial de lujo» (`xv-editorial-01`, `wedding-editorial-01`) is one shared server component,
  `app/_components/renderers/elegant-editorial/editorial-layout.ts`, with two thin renderers: the invitation as a
  bridal-magazine spread — a full-bleed cover print (the client's own photograph, or original line art when the
  invitation has none: a floral still life with the rings for a wedding, a tiara over roses for an XV años), the
  names very large in the theme's display face with a thin «15 · 05 · 2027» date line in lining figures and the place
  the day starts, numbered chapters with hairline rules and small-caps kickers («01 — Nuestra historia», «02 — La
  celebración»…, renumbered over the chapters the customer keeps), the message as an italic pull-quote, the family
  and padrinos as an aligned two-column list, the ceremony and the reception, the dress code beside its own small
  drawing, the gift registry, the shared features block with its own `skin`, the reply line, and a closing with the
  monogram and the thanks. A theme whose display face is the line's script keeps it for the names and the monogram
  only, and the numerals take the line's text face, so nothing is ever tracked script (S3). It reads the same
  wedding and XV años content contracts as «Papelería en capas», so the two directions render one snapshot.
- «Escenas inmersivas» (`xv-scenes-01`, `wedding-scenes-01`) is one shared server component,
  `app/_components/renderers/elegant-scenes/scenes-layout.ts`, with two thin renderers: the invitation read as a
  sequence of scenes of about one phone screen each — the sealed envelope with the monogram on its wax seal, the hero
  inside a three-line gold arch with the occasion's line art (two interlocking rings and an olive branch for a
  wedding, a tiara and rose petals for an XV años) or the client's own photograph as a framed print inside the arch,
  the names very large in the theme's display face with the date and a badge with the day's two places, the message,
  the family and the padrinos, the celebration, the dress code beside its own drawing, the gift registry as a light
  tile, the shared features block with its own `skin`, the reply line, and the closing medallion. Deep scenes
  (`--inv-ink`, `--inv-accent`) alternate with light ones (`--inv-background`, `--inv-soft`); the tone of each scene
  is assigned in render order, so a scene the customer switched off never leaves two equal backgrounds side by side,
  and a monogram medallion or a gold thread bridges every boundary. All eight text pairs of the layout measure 4.5:1
  or better in the eight themes (S3). It moves only through `motion-safe` CSS (the cover's scroll cue), draws a still
  scene under reduced motion, hides nothing, and ships no client script. It reads the same wedding and XV años
  content contracts as the other two directions, so the three render one snapshot.
- «Arco y foto» (`baptism-arch-01`) is one shared server component,
  `app/_components/renderers/elegant-arch/arch-layout.ts`, with a thin renderer that keeps its own content parser;
  the formal baptism reuses the themed baptism schema exactly. It opens with the photo in an arch, or with a
  theme-colored wash and the theme's ornament when there is none, and the name sits on the theme's ink at 80 % over
  the photo, measuring 7.87-9.80:1 against the worst-case white pixel.
- «Ornamental» (`baptism-ornamental-01`) is one shared component,
  `app/_components/renderers/elegant-ornamental/ornamental-layout.ts`, with a thin renderer: a centered stationery
  card with a double hairline rule over paper textured only with theme colors, an original laurel monogram (sprays
  beside an opaque medallion) above the name, foil-like gradient hairlines, the day in the theme's display face, and
  the photo as an oval cameo (or an oval wash with the theme's ornament), then the family and sponsors, both places,
  gift registry, the shared features block, the message, and the RSVP in one centered column. It reads the arch
  baptism parser instead of declaring a second schema, so the creator form does not change.
  `ORNAMENTAL_NAME_FONT` sets every ornamental and stationery name in Great Vibes, the only licensed script face.
- All of them share the eight themes of `lib/renderers/elegant-themes.ts`: seven colors, one licensed display font
  at a single weight, and one original fine-line ornament drawn only through theme variables; every text pair keeps
  4.5:1.
- The nine keys are registered in the web registry and the public props checks, expose ceremony and reception as
  event facts (with «Boda de <uno> y <dos>» as the wedding title), and preview their category's fixed sample. In the
  chooser, XV años and weddings group «Papelería en capas», «Editorial de lujo» and «Escenas inmersivas»; baptism
  groups «Clásica», «Arco y foto», and «Ornamental», each design offering its own themes on the theme step (step 3).
  The chooser's full example reads the example's facts through the parser of the design on screen, so an occasion
  with three designs previews each with its own layout.
- XV años and wedding fields have Spanish labels and short editor sections; lists are multi-line text with one name
  per line, times are time inputs, and optional fields say «(opcional)». There is no client script, and decoration
  never sits behind text.
- Refinement with the owner's references (`odd/tasks/elegant-refine.md`; proposals in `design/elegant-refine/`): in
  the three premium layouts and their skins no card, insert, photo, note or stamp is rotated; music sits right after
  the hero or cover through the block's `only: ["music"]` slot (the main block takes `exclude: ["music"]`); the
  countdown shows días, horas, minutos and segundos; the calendar section shows the month with the day in a heart
  («El gran día»); a gift registry link gets a QR; the dress code shows the theme's own colours to avoid (plus white
  for the bride on weddings); the family block opens with «Con la bendición de Dios y el amor de nuestros/mis
  padres»; up to three gallery photographs appear in each layout's own frames (oval lace frame, torn full-bleed band,
  closing photo) and nothing is drawn without photos; the closing reads «¡Gracias!» (bodas) or «¡Te esperamos!»
  (XV años). Watercolour floral art is planned as licensed public-domain/CC0 PNGs in named slots; the current art is
  the original line drawing.

## Guest invitation features

Status: **current** (F2, F3, F6, F7, M6 G3, M8 S3-S4; S3, S4, S7). The API decides which features an invitation
shows: the pinned package's feature keys intersected with the implemented allow-list `COUNTDOWN`, `MAP`, `WHATSAPP`,
`MUSIC`, `GIFT_REGISTRY`, `RSVP`, `GUEST_LIST`, `QR_PASS`, and `GALLERY`, plus add-to-calendar, which is always on and
is not a catalog feature; WhatsApp also needs a stored phone, music a stored allow-listed playlist link, and the
gallery at least one stored photo. The web renders one
themed **features block** in every layout, gates each layout's own gift registry block with the `giftRegistry` flag,
and never reads a package or a feature name to choose a code path.

- Placement and shape: each layout (`birthday-map-01`, `birthday-poster-01`, `birthday-story-01`,
  `baby-shower-classic-01`, `baptism-classic-01`) places `InvitationFeaturesBlock`
  (`app/_components/invitation-features/`) after its own details, before its closing message. One block serves the
  five designs, so every invitation behaves the same. With no feature data the renderer receives no `features`
  prop and renders exactly the markup it rendered before the block existed.
- Theme: the block carries no palette. Every color comes from the CSS variables the layout already sets on its
  root (`--inv-surface`, `--inv-soft`, `--inv-ink`, `--inv-accent`, `--inv-on-accent`) and the display font from
  `--inv-display`, so the block looks native in each of the eight birthday themes, the eight baby shower themes,
  and the six baptism themes. Counters sit on the softer surface, the cards on `surface`, and every action is a
  44 px pill on `accent` with `on-accent` as its text color, which is the pair a themed palette pins at 4.5:1.
- Countdown: days, hours, and minutes to the event start, computed in the invitation's IANA zone
  (`lib/invitation-features/start-instant.ts`, `countdown.ts`). It is rendered on the server at request time, so it
  reads without JavaScript, and `CountdownIsland` is the block's only client component: it ticks once a minute,
  says «¡Hoy es el día!» on the event's day, «¡Es hoy!» from the start for the four hours the calendar event lasts,
  and «La celebración ya pasó» after that, and has no animation, so reduced motion needs no special case.
- Map: «Cómo llegar» per place, with two buttons to Google Maps and Waze. The links come from the layout's own
  address fields (`lib/invitation-features/map-links.ts`): no embedded map, no API key, and a baptism shows its
  ceremony and its reception.
- Calendar: a Google Calendar link and a `.ics` download
  (`/i/<slug>/calendario.ics`, `lib/invitation-features/calendar.ts`) for a four-hour event at the start time in
  the invitation's zone. The file follows RFC 5545 literally — UTC timestamps, escaped text, lines folded at 75
  octets, CRLF, and a slug-based UID so a re-download updates the same event — and its route answers
  `text/calendar; charset=utf-8`, `attachment; filename="invitacion.ics"`, and `Cache-Control: no-store`.
- WhatsApp: one button to `wa.me/<digits>` with a neutral prefilled Spanish greeting that names the celebration.
  The number is the creator's stored E.164 contact; it is never logged, and a phone stored without the WhatsApp
  package key is never shown.
- Music (F6; S7): «Escucha nuestra playlist» with one external button that names the service («Abrir en Spotify»,
  «Abrir en Apple Music», «Abrir en YouTube», «Abrir en Deezer», «Abrir en SoundCloud») for the link the creator
  stored, with `target="_blank"` and `rel="noopener noreferrer"`. There is no embedded player and no third-party
  script, so the guest page keeps its own cookies and contrast; a link the API did not accept is never shown.
- Gift registry (F7; S7): the text stays an ordinary content field of the layouts that declare it (baby shower,
  baptism, XV años, and wedding), and each of those layouts renders its «Mesa de regalos» block only while
  `features.giftRegistry` is true and the content has a value. A renderer called with no `features` prop — the
  template chooser previews and `lib/renderers/samples.ts` — keeps the content-alone rule it had before this batch.
  The birthday layouts declare no gift registry field, so they never render one.
- Galería (M8 S3, S4): when the public read answers photos, the same block renders «Galería» — a two-column grid on a
  phone and three columns from the small breakpoint up (`grid-cols-2 sm:grid-cols-3`) of the photos in the creator's
  order. Every image is a plain `<img>` (not `next/image`: the bytes live on the API's public origin, which is not in
  this app's image configuration), carries the `width`/`height` the API stored so the page reserves its space, and uses
  `loading="lazy"` and `decoding="async"` so twelve photos never delay the invitation. The alt text is the creator's own,
  or «Foto de la galería» when they wrote none. Each photo is a link to its full image with `target="_blank"` and
  `rel="noopener noreferrer"`. The card, the grid, and the hairline around each photo use only the theme's variables
  (`--inv-surface`, `--inv-soft`, `--inv-ink`, `--inv-accent`), and the section has no client script. An empty or absent
  gallery renders nothing at all, so a package without `GALLERY` looks exactly as it did before this milestone.
- Creator side of the media (M8 S2, S4): the draft page's content form adds «Subir foto» right under the template's own
  photo link field — a file input that accepts only `image/jpeg,image/png,image/webp` and one submit — and the
  «Galería» section below the content form when the pinned package grants `GALLERY`. Both post to server actions that
  forward the file to the API as multipart; nothing here needs JavaScript, and the link field keeps working for a
  creator who already hosts the photo elsewhere. A successful main-photo upload writes the answered URL into the
  template's photo field, so every layout keeps rendering it unchanged. The gallery section shows the photo count of
  twelve, one upload form, and per photo its thumbnail, its alt text (≤ 120 characters), «Subir», «Bajar», and
  «Quitar», each its own small form so one submit never carries another control's value. An archived invitation shows
  the photos with no form, and a media read that fails leaves the rest of the draft editable with one short note.
- Attendance (M6 G3; S1, S4): when the public read says `features.rsvp.mode` is `open`, the same block ends with
  «Confirma tu asistencia»: the guest's name, «¿Asistirás?» with sí/no radios, the party size from 1 to the
  invitation's own limit, an optional phone, an optional message of at most 280 characters, and one reserved field
  no person sees — positioned off-screen, out of the tab order (`tabindex="-1"`), `autocomplete="off"`, and
  `aria-hidden`, so a bot fills it and the API answers success without storing anything. The deadline is named in
  the invitation's own zone («Confirma antes del 5 de diciembre de 2026 a las 18:00»); once it passes, the card
  keeps its place and shows «La confirmación de asistencia cerró el …» instead of the form. The card is a plain
  server-rendered form that posts to a server action: no client script, no client validation, and the server action
  forwards the browser's address from the incoming request headers, which is what the API's per-address rate limit
  counts. Every answer — stored, updated, or dropped by the honeypot — comes back to the same page, and the notice
  is one of the page's own Spanish sentences: «¡Gracias! Recibimos tu respuesta.» as a status, or a `role="alert"`
  sentence for a refused, closed, rate-limited, or failed submission. A repeat from the same normalized name and
  phone updates that response instead of duplicating it, so a guest who answers again sees one thank-you. A
  package with the guest list (`guest-list`) shows nothing here: its personal links are the way in (G4).
- Personal page (M6 G4; S1, S4): `/i/[slug]/g/[token]` renders the same layouts and the same features block as the
  public page, so a guest reads the invitation in its own theme. The block's heading becomes the greeting
  («Hola, Ana», from the first word of the stored name) and its first card states the seats
  («Tienes 4 lugares reservados a tu nombre.», singular when it is one). The last cards are the guest's own:
  «Tu asistencia» repeats the open form's sí/no card with three differences — it never asks for a name or a phone
  (the guest record already holds them), the party select stops at the guest's own seats, and there is no honeypot,
  because the API counts this answer against the guest's own link — and it shows the answer the guest already gave
  («Nos dijiste que vienen 2 personas.») with the closing note in place of the form once the deadline passed. The
  personal page keeps the notice of the open form («¡Gracias! Recibimos tu respuesta.») as a status above the
  invitation and a `role="alert"` sentence for a refusal, a closed form, a rate limit, or an outage.
- Access pass (M6 G4; S4): a confirmed guest of a package that grants `QR_PASS` ends with «Tu pase de acceso», one
  white card whose QR is drawn on the server as SVG and handed to an `<img>` as a data URL — no client script, no
  third-party request, and no raw HTML in the page. The code encodes the creator's check-in URL only
  (`/cuenta/acceso/<slug>/<token>`, see [Web boundary](../architecture/overview.md#web-boundary-current)), so a
  screenshot of the pass leaks nothing the guest's own link does not already carry: no name, no seats, no phone, and
  no invitation id. The card says «Muéstralo en la entrada. Es personal: no lo compartas.» and sits last, after the
  answer.
- Degradation: an unsupported zone turns off only the countdown and the calendar (the two features that read a
  wall clock); a snapshot whose facts cannot be read turns off the whole block. Neither is a guest-visible error.
- Creator side: the draft page (`/cuenta/invitaciones/[id]`) has a «Funcionalidades» section after the content
  form. It offers the time zone select with Spanish place labels only («Ciudad de México y centro del país»,
  «Cancún y Quintana Roo», ...), shows the WhatsApp field only while the pinned package
  includes WhatsApp and the «Enlace de tu playlist» field only while it includes MUSIC (and carries a stored value
  in a hidden field otherwise, so saving another field never clears it), notes «La mesa de regalos se muestra con el
  paquete Deluxe.» when the package lacks the gift registry, lists the automatic features the guests will see, and
  saves through a server action that mirrors the content form's notice/error redirects. An archived invitation shows
  the section read-only.

## Customer workspace

Status: **current** (M4 T8; S11, S12). The owner tried the invitation pages and found the same problem as in the
administration pages: a 30 rem card in the middle of the screen, too much scrolling, and inputs that were all
plain text. The customer «Rosa y vino» theme stays; the invitation pages simply use the width.

- Where it applies: `/cuenta/invitaciones`, `/crear`, and `/cuenta/invitaciones/[id]` render
  inside `customer-workspace-shell.tsx`, a server component that keeps the paper wash, the corner flowers, the
  header with the wordmark, and the eyebrow with its bud, and replaces the card with a compact page header and up
  to `max-w-6xl` of content. `/cuenta` and `/ingresar` keep the centered `CustomerShell`.
- List: the drafts are a card grid (`sm:grid-cols-2 xl:grid-cols-3`) with the status badge, the public slug, the
  creation date, and «Editar»; «Nueva invitación» is the header action, and an empty account sees the empty state
  in one small panel.
- Create: the chooser is the four-step workspace («Paso a paso») described in
  [Guest invitation themes](#guest-invitation-themes) — Ocasión, Diseño, Tema, Plan — one workspace on a desktop and one
  decision per screen on a phone, with the example invitation in the middle marked with the plan that includes each of
  its sections. Every choice is a link to a step URL, so it works from the keyboard and needs no JavaScript; the create
  form posts the published version id and the chosen plan, and each plan states its price in force, its duration in
  days, and the features it includes.
- Detail: two columns from `lg` up. The form takes two thirds and its fields are grouped into the short sections
  `contentSections` derives from the property names: «Festejado» (`celebrantName`, `age`), «Cuándo» (`date`,
  `time`), «Dónde» (`location`, `address`), «Contenido» (`mainPhoto`, `message`), and one last «Otros datos» group
  for any property those do not name, keeping the schema order. Each section is a fieldset with two columns of
  fields from `sm` up; a multi-line field spans both. The side third holds the status badge, the slug as text, what
  is still missing («Faltan: …»), and the archive form, and stays in view (`lg:sticky`). An archived draft and a
  retired version keep the same layout, with the stored content in place of the form.
- Attendance (M6 G3; S1, S4): below «Funcionalidades», the detail page adds an «Asistencia» section while the
  package includes RSVP. It writes the deadline with a `datetime-local` field read in the invitation's own zone (the
  zone is named under the field and travels in a hidden field, so the action reads the same wall clock the creator
  saw), the party limit as a select from 1 to 10 personas, and saves through a server action with the same
  notice/error query the other sections use; a refused save lists its Spanish issue sentences under the error. An
  archived invitation shows the same pair read-only. The section links to
  `/cuenta/invitaciones/[id]/asistencia`, which lists the answers newest first with the totals (personas que
  asisten, no asistirán, respuestas), marks an answer that was updated, and keeps the table scrollable in its own
  box on a phone. «Descargar CSV» goes through a route handler that forwards the owner's session, passes the API's
  own `text/csv` type and attachment filename through, and answers `Cache-Control: no-store`; an ended session goes
  to sign-in, a missing or foreign invitation is 404, and an outage is 503 rather than an empty file.
- Guest list (M6 G4; S1, S4): when the pinned package grants `GUEST_LIST`, the same page keeps its frames and shows
  the guests instead of the open answers. Six compact totals (invitados, lugares, personas que asisten, no
  asistirán, sin responder, en la entrada) sit in a grid of two columns on a phone and six from `xl`; below them a
  status line repeats the deadline and the party limit next to «Descargar CSV» — the same route handler, which in this
  mode exports the guest list with pending guests and check-in times. The table has one row per guest with the name,
  the stored phone and note under it, the seats, ¿asiste?, the confirmed party, the first check-in on the
  invitation's clock, and the row's actions: «Editar» and «Quitar» are links that reload the page with `?editar=<id>` or
  `?quitar=<id>`, which show one prefilled form or one confirmation panel above the table — removing a guest also
  deletes the answer they gave, so it is never one click — and «Generar nuevo enlace» is a one-click form with the
  warning «El enlace anterior dejará de funcionar y la persona necesitará el nuevo.» beside its button. «Agregar
  invitado» is the same kind of server-rendered form (name, seats 1-10, optional phone and note). Every control is a
  plain form posting to a server action, so the page needs no client script.
- One-time personal link (M6 G4; S4): creating a guest or rotating their link answers the plain token exactly once,
  and the attendance page shows the full link in «Enlace personal de …» — a read-only field to select by hand, because
  «Copiar enlace» would need a script — with «Compartir por WhatsApp», which opens `wa.me` with a neutral Spanish
  message naming the guest and carrying the link. The panel says «Cópialo ahora: este enlace se muestra una sola vez»
  and is gone after the render that showed it; the list itself never holds a link, and a line above the table says so.
- Check-in page (M6 G4; S4): `/cuenta/acceso/<slug>/<token>` is the page a QR opens. It uses the customer workspace
  frames, the status note «Puedes volver a mostrar el mismo pase: el registro no se duplica.», and three cards — the
  seats, the confirmed party, and the first check-in on the invitation's clock. Every refusal is one Spanish sentence
  in the same frames («Este invitado todavía no confirma que asistirá…», «No encontramos este pase…», «Esta
  invitación no incluye el pase de acceso…»), with the two ways back; a signed-out visitor is sent through sign-in
  and returned to the same pass.
- Inputs: `contentFields` derives each control from that property of the pinned schema and never from the template
  name. `format: "date"` is an `input type="date"`; `format: "time"`, or a `pattern` that accepts every 24-hour
  time and refuses anything else, is `input type="time"`; `format: "uri"` is `input type="url"` with
  `inputMode="url"`; an `integer` or `number` is `input type="number"` with the schema's `minimum`/`maximum` as
  `min`/`max` and `step="1"` for an integer, so a browser refuses a negative age; a string whose `maxLength` is
  above 200 becomes a `<textarea>` with that `maxLength` and a rows hint, and every other string a text input with
  its `maxLength`.
- Partial drafts: the schema's `required` is never the HTML `required` attribute, because a draft may stay
  incomplete until publication (S7); those fields are marked «Necesario para publicar» in their label, next to one
  line saying that the draft can be saved with empty fields. `format`, `pattern`, `minimum`, `maximum`, and
  `maxLength` are also checked on the server by `parseContentForm`, which refuses instead of clamping and answers
  the existing `invalid-form` message.

## Administration theme

Status: **current**. The owner asked for an administration look apart from the customer theme, a denser dashboard
in the spirit of shadcn/ui, with less scrolling. It is built with Tailwind and no component library; its only
added dependency is the `lucide-react` icon set, and the pages stay server components whose forms work without
JavaScript.

- Tokens: the `@theme static` block of `app/globals.css` declares the `admin-*` colors, a zinc palette
  (`admin-background`, `admin-surface`, `admin-subtle`, `admin-border`, `admin-input`, `admin-ink`,
  `admin-muted`, `admin-placeholder`, `admin-primary`, `admin-primary-deep`, `admin-on-primary`, and the
  `danger`, `success`, and `warning` pairs of the badges and notes). `lib/theme/contrast.test.ts` checks their text
  pairs at 4.5:1 and the field border at 3:1, like the customer tokens.
- Scope: `app/admin/layout.tsx` wraps every administrator page in the `admin-theme` utility. It points the
  customer tokens (`primary`, `ink`, `muted`, `field-border`, the radii, and the fonts) at the administration
  palette and the system sans-serif font, so the sign-in form, the enrollment flow, and the sign-out button,
  which are shared components, render neutral inside `/admin` without a second copy.
- Classes: `app/admin/_components/admin-ui.ts` holds the administration's buttons, fields, cards, tables, notes,
  and badges. A badge always names the state in text, so color is never the only signal.
- Frames: `app/admin/_components/admin-shell.tsx` is the panel and catalog frame, with a sidebar (a scrollable top
  bar on small screens) holding the navigation and «Cerrar sesión», a breadcrumb bar, and a compact header with
  the page's actions. Every sidebar entry carries a `lucide-react` icon; the group titles (General, Catálogo), shown from
  the `lg` breakpoint up, are small uppercase labels with no hover or pointer, so they never read as links.
  `app/admin/_components/admin-centered-shell.tsx` is the centered card of sign-in, enrollment, and the
  unavailable notices, which show no navigation.
- Selects: every administration `<select>` goes through `app/admin/_components/admin-select.tsx`, which hides the
  native arrow and draws a chevron inset from the right border like the field's text.
- Icons: `lucide-react` is the only icon set. Icons are decorative (`aria-hidden`) next to a visible label, at
  `size-4` in the sidebar and buttons and `size-3.5` in the breadcrumb and small buttons.
- Layout: catalog lists are tables (`app/admin/catalogo/_components/catalog-table.tsx`); single-form pages
  (create pages and the category and feature edit pages) pass `width="form"` to `AdminShell`, which centers the
  header and the form card in one reading-width column; forms are cards with two-column fields; the package and
  template edit pages put the main forms in two thirds of the
  width and the price, its history, or the versions in the remaining third.
- Components: repeated administration markup lives in one component, not inline. In
  `app/admin/_components/`: `AdminCard` and `AdminCardEmpty` (`admin-card.tsx`), `StatusBadge`
  (`status-badge.tsx`), `NewRecordLink` (`new-record-link.tsx`), `AdminBrandMark` (`admin-brand-mark.tsx`),
  `AdminDetailLayout` (`admin-detail-layout.tsx`), and `AdminSelect` (`admin-select.tsx`). In
  `app/admin/catalogo/_components/`: `FormBody`, `SubmitFooter`, and the fields (`fields.tsx`), and
  `RecordBasicsFields` (`record-basics.tsx`). New administration markup that repeats goes into one of them
  instead of being written inline.

## Where each piece lives

| Piece | Path |
| --- | --- |
| Tokens, font mapping, `paper-wash`, base styles, reduced motion | `apps/web/app/globals.css` |
| Font loading | `apps/web/app/layout.tsx` |
| Font files and their licenses | `apps/web/app/fonts/<family>/` |
| Shared classes and components | `apps/web/app/_components/` |
| Ornament files | `apps/web/public/ornaments/` |
| Contrast helper and test, font loading test | `apps/web/lib/theme/` |
| Invitation theme tokens, shared content parser, layout parsers and registries | `apps/web/lib/renderers/` |
| Themed invitation components, display-font bridge, and motifs | `apps/web/app/_components/renderers/` |
| Themed pages | `apps/web/app/ingresar/`, `apps/web/app/cuenta/`, `apps/web/app/page.tsx` |
| Invitation media (upload forms, gallery manager, creator actions) | `apps/web/app/cuenta/invitaciones/_components/media-section.tsx`, `apps/web/lib/customer/invitation-media.ts` |
| Media API client and its parsers | `apps/web/lib/server/media-api.ts` |
| Customer workspace (invitation pages) | `apps/web/app/cuenta/invitaciones/`, `apps/web/app/_components/customer-workspace-shell.tsx` |
| Administration classes and frames | `apps/web/app/admin/_components/` |
| Landing sections, styles, and drawings | `apps/web/app/_components/landing/` |
| Landing copy and its claim test | `apps/web/lib/landing/` |
