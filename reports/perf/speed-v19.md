# Speed v19 (images 79% smaller)

Lighthouse 12.8.2 (performance only), median of 5 runs per row, production build served locally (`next start`).
Desktop = Lighthouse desktop preset; mobile = default mobile emulation (Moto G-class CPU, slow 4G).
Before: 2026-12-12 · After: 2026-12-13. Page weight = all bytes transferred; image/font weight are part of it.

| Page | Device | Score | LCP | Page weight | Images | Fonts | JS |
|---|---|---|---|---|---|---|---|
| Home | desktop | 100 → **100** | 0.77 s → **0.75 s** | 959 → **879 KB** (-8%) | 146 → **67 KB** | 65 → **65 KB** | 409 → **412 KB** |
| Home | mobile | 92 → **91** | 3.10 s → **3.31 s** | 599 → **563 KB** (-6%) | 71 → **37 KB** | 65 → **65 KB** | 310 → **312 KB** |
| City page (Agra) | desktop | 100 → **100** | 0.80 s → **0.68 s** | 986 → **969 KB** (-2%) | 29 → **12 KB** | 211 → **211 KB** | 406 → **409 KB** |
| City page (Agra) | mobile | 90 → **86** | 3.46 s → **3.39 s** | 818 → **808 KB** (-1%) | 21 → **11 KB** | 211 → **211 KB** | 325 → **327 KB** |
| Accommodation | desktop | 100 → **100** | 0.80 s → **0.79 s** | 944 → **893 KB** (-5%) | 101 → **49 KB** | 107 → **107 KB** | 406 → **409 KB** |
| Accommodation | mobile | 91 → **88** | 3.17 s → **3.17 s** | 682 → **646 KB** (-5%) | 65 → **31 KB** | 107 → **107 KB** | 341 → **343 KB** |
| Blog post | desktop | 100 → **100** | 0.70 s → **0.68 s** | 853 → **834 KB** (-2%) | 18 → **2 KB** | 65 → **65 KB** | 429 → **434 KB** |
| Blog post | mobile | 95 → **93** | 2.93 s → **3.26 s** | 569 → **550 KB** (-3%) | 19 → **2 KB** | 65 → **65 KB** | 331 → **334 KB** |

Desktop LCP target ≤ 1.5 s: **met on every page**.

LCP element after:

- Home: `<img alt="Ganga ghats at Bithoor, Kanpur" fetchpriority="high" decoding="async" data-nimg="fill" class="object`
- City page (Agra): `<img alt="Agra, Uttar Pradesh — the Taj Mahal at sunrise" fetchpriority="high" decoding="async" data-nimg="fil`
- Accommodation: `<h1 class="mt-3 max-w-3xl text-[38px] font-bold leading-[1.08] tracking-tight text-wh…">`
- Blog post: `<h1 class="mt-3 text-[32px] font-bold leading-[1.12] tracking-tight text-ink md:text-…" data-blog-title="true"`

## What changed (v19)

- **Every stored image re-encoded from its untouched original** (`scripts/images/optimize.ts`, runs on every build):
  AVIF at quality 33 (stepping down to 24 where needed to reach −75%), heroes 1280 px wide (was 1600),
  "about" photos 1024 px, cards 640 px (was 800; cards show at ≤ 400 CSS px), team portraits 560 px.
  Logo 512 → 256 px palette PNG; press badges palette PNG.
  **68 files: 5,162 KB → 1,061 KB (−79%)**; 59 files are ≥ 75% smaller. The other 9 were already small
  (6–90 KB) and stop at the quality floor rather than turn blurry.
- **What visitors download**: next/image now encodes at quality 50 instead of 75 (`next.config.ts`).
  Image bytes per page load (Lighthouse, above): Home desktop 146 → 67 KB, mobile 71 → 37 KB;
  Accommodation 101 → 49 KB / 65 → 31 KB; Agra 29 → 12 KB / 21 → 11 KB.
- Checked by eye at display size (JK Temple hero, Naveen Market, Sangrahalaya, the jhumka stall at the lowest
  quality): no visible difference.

## Why load time didn't drop by seconds

Images were already a small part of each page (37–146 KB out of 550–990 KB). The rest is the site's
JavaScript (~310–430 KB: React/Next.js plus the language switcher, Kio chat, carousel, saved places and
reviews) and fonts. Desktop pages already finish in 0.7–0.8 s. On Lighthouse's simulated slow phone the
time to show the main photo stays at ~3.1–3.6 s (run-to-run spread; a 5-run re-measure of Home gave 3.31 s),
because the phone spends that time running JavaScript, not downloading photos. Cutting 6 seconds is not
possible from images: the whole simulated mobile load is about 3 s.

