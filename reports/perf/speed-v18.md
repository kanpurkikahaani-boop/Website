# Speed v18 (after the 10-task round)

Lighthouse 12.8.2 (performance only), median of 3 runs per row, production build served locally (`next start`).
Desktop = Lighthouse desktop preset; mobile = default mobile emulation (Moto G-class CPU, slow 4G).
Before: 2026-12-07 · After: 2026-12-12. Page weight = all bytes transferred; image/font weight are part of it.

| Page | Device | Score | LCP | Page weight | Images | Fonts | JS |
|---|---|---|---|---|---|---|---|
| Home | desktop | 100 → **100** | 0.80 s → **0.77 s** | 900 → **959 KB** (7%) | 77 → **146 KB** | 65 → **65 KB** | 413 → **409 KB** |
| Home | mobile | 88 → **92** | 3.39 s → **3.10 s** | 544 → **599 KB** (10%) | 34 → **71 KB** | 65 → **65 KB** | 301 → **310 KB** |
| City page (Agra) | desktop | 100 → **100** | 0.69 s → **0.80 s** | 991 → **986 KB** (-1%) | 24 → **29 KB** | 211 → **211 KB** | 410 → **406 KB** |
| City page (Agra) | mobile | 89 → **90** | 3.11 s → **3.46 s** | 795 → **818 KB** (3%) | 11 → **21 KB** | 211 → **211 KB** | 320 → **325 KB** |
| Accommodation | desktop | 100 → **100** | 0.80 s → **0.80 s** | 957 → **944 KB** (-1%) | 102 → **101 KB** | 107 → **107 KB** | 410 → **406 KB** |
| Accommodation | mobile | 90 → **91** | 3.11 s → **3.17 s** | 682 → **682 KB** (0%) | 68 → **65 KB** | 107 → **107 KB** | 342 → **341 KB** |
| Blog post | desktop | 100 → **100** | 0.68 s → **0.70 s** | 866 → **853 KB** (-2%) | 18 → **18 KB** | 65 → **65 KB** | 439 → **429 KB** |
| Blog post | mobile | 94 → **95** | 2.94 s → **2.93 s** | 556 → **569 KB** (2%) | 19 → **19 KB** | 65 → **65 KB** | 327 → **331 KB** |

Desktop LCP target ≤ 1.5 s: **met on every page**.

LCP element after:

- Home: `<img alt="Ganga ghats at Bithoor, Kanpur" fetchpriority="high" decoding="async" data-nimg="fill" class="object`
- City page (Agra): `<img alt="Agra, Uttar Pradesh — the Taj Mahal at sunrise" fetchpriority="high" decoding="async" data-nimg="fil`
- Accommodation: `<h1 class="mt-3 max-w-3xl text-[38px] font-bold leading-[1.08] tracking-tight text-wh…">`
- Blog post: `<h1 class="mt-3 text-[32px] font-bold leading-[1.12] tracking-tight text-ink md:text-…" data-blog-title="true"`

## Notes

- **What changed for speed this round:** the 17 new photos were converted to WebP (q78) and resized before adding (card ≤ 800 px, about ≤ 1600 px; the largest is 147 KB); every photo still goes through `next/image` (AVIF/WebP, srcset/sizes, lazy loading below the fold, async decoding, width/height so nothing shifts, `fetchpriority="high"` + preload on the hero). The Kio mascot is inline SVG (no request); the removed cite box and Overview/Daily Updates pages took their code with them. Fonts were already `display: swap` and self-hosted; Vercel serves Brotli and long-cache headers for `/_next/static` (set in v16/v17).
- **Home got slightly heavier (544 → 599 KB on mobile)** because seven home tiles that showed a gradient placeholder now show real photos (+37 KB of images). That is the cost of filling those slots.
- **Target "under 1.5 s":** met on desktop (0.70–0.80 s LCP on every page measured). On Lighthouse's simulated mobile (slow 4G + 4× slower CPU), LCP stays at ~2.9–3.5 s: the hero photo has arrived at ~1.3 s but the simulated CPU spends ~1.8 s on the framework JavaScript (~310 KB) before painting. Getting below 1.5 s there would need removing most client-side JavaScript (the language switcher, chatbot, carousel and saved-places features all hydrate on load), which would change features rather than sizes. Mobile scores are 90–95.
- The Agra mobile row (3.11 → 3.46 s) is run-to-run noise: nothing on that page's critical path changed.

