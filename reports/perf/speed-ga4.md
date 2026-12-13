# GA4 tag: before → after (localhost, GA off by design)

Lighthouse 12.8.2 (performance only), median of 3 runs per row, production build served locally (`next start`).
Desktop = Lighthouse desktop preset; mobile = default mobile emulation (Moto G-class CPU, slow 4G).
Before: 2026-12-13 · After: 2026-12-13. Page weight = all bytes transferred; image/font weight are part of it.

| Page | Device | Score | LCP | Page weight | Images | Fonts | JS |
|---|---|---|---|---|---|---|---|
| Home | desktop | 100 → **100** | 0.70 s → **0.68 s** | 879 → **881 KB** (0%) | 67 → **67 KB** | 65 → **65 KB** | 412 → **413 KB** |
| Home | mobile | 76 → **90** | 3.54 s → **3.23 s** | 563 → **565 KB** (0%) | 37 → **37 KB** | 65 → **65 KB** | 312 → **313 KB** |
| City page (Agra) | desktop | 100 → **100** | 0.72 s → **0.79 s** | 968 → **970 KB** (0%) | 12 → **12 KB** | 211 → **211 KB** | 409 → **410 KB** |
| City page (Agra) | mobile | 87 → **89** | 3.18 s → **3.24 s** | 807 → **809 KB** (0%) | 11 → **11 KB** | 211 → **211 KB** | 327 → **328 KB** |
| Accommodation | desktop | 100 → **100** | 0.82 s → **0.65 s** | 893 → **894 KB** (0%) | 49 → **49 KB** | 107 → **107 KB** | 409 → **410 KB** |
| Accommodation | mobile | 91 → **91** | 3.17 s → **3.17 s** | 646 → **648 KB** (0%) | 31 → **31 KB** | 107 → **107 KB** | 343 → **344 KB** |
| Blog post | desktop | 100 → **100** | 0.70 s → **0.71 s** | 836 → **842 KB** (1%) | 3 → **3 KB** | 65 → **65 KB** | 434 → **435 KB** |
| Blog post | mobile | 92 → **92** | 3.31 s → **3.27 s** | 552 → **557 KB** (1%) | 4 → **4 KB** | 65 → **65 KB** | 334 → **335 KB** |

Desktop LCP target ≤ 1.5 s: **met on every page**.

LCP element after:

- Home: `<img alt="Ganga ghats at Bithoor, Kanpur" fetchpriority="high" decoding="async" data-nimg="fill" class="object`
- City page (Agra): `<img alt="Agra, Uttar Pradesh — the Taj Mahal at sunrise" fetchpriority="high" decoding="async" data-nimg="fil`
- Accommodation: `<h1 class="mt-3 max-w-3xl text-[38px] font-bold leading-[1.08] tracking-tight text-wh…">`
- Blog post: `<h1 class="mt-3 text-[32px] font-bold leading-[1.12] tracking-tight text-ink md:text-…" data-blog-title="true"`

## With GA switched on (live hostname mapped to the local build)

Home, 3 runs each. gtag.js was requested once, async, after hydration; the sandbox can't reach Google, so its download (and the `/g/collect` hits) aren't in these numbers.

| Run | Mobile score | Mobile LCP | Mobile TBT | Desktop score | Desktop LCP |
|---|---|---|---|---|---|
| 1 | 88 | 3.16 s | 259 ms | 99 | 0.84 s |
| 2 | 91 | 3.24 s | 111 ms | 100 | 0.81 s |
| 3 | 87 | 3.88 s | 102 ms | 100 | 0.82 s |
| **Median** | **88** | **3.24 s** | **111 ms** | **100** | **0.82 s** |

Before (no GA): Home mobile LCP 3.54 s / desktop 0.70 s. LCP is unchanged within run-to-run noise: the tag loads with `afterInteractive`, after the largest image has painted. On the live site gtag.js adds one cached third-party script (~100 KB compressed) after the page is interactive; check with PageSpeed Insights after deploying.
