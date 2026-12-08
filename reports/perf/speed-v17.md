# Speed v17: smaller JavaScript, fonts and icons (after Task 2 → now)

Lighthouse 12.8.2 (performance only), median of 3 runs per row, production build served locally (`next start`).
Desktop = Lighthouse desktop preset; mobile = default mobile emulation (Moto G-class CPU, slow 4G).
Before: 2026-12-07 · After: 2026-12-07. Page weight = all bytes transferred; image/font weight are part of it.

| Page | Device | Score | LCP | Page weight | Images | Fonts | JS |
|---|---|---|---|---|---|---|---|
| Home | desktop | 100 → **100** | 0.81 s → **0.80 s** | 1158 → **900 KB** (-22%) | 77 → **77 KB** | 189 → **65 KB** | 504 → **413 KB** |
| Home | mobile | 88 → **88** | 3.55 s → **3.39 s** | 783 → **544 KB** (-31%) | 34 → **34 KB** | 189 → **65 KB** | 369 → **301 KB** |
| City page (Agra) | desktop | 100 → **100** | 0.73 s → **0.69 s** | 1123 → **991 KB** (-12%) | 24 → **24 KB** | 211 → **211 KB** | 501 → **410 KB** |
| City page (Agra) | mobile | 84 → **89** | 3.92 s → **3.11 s** | 906 → **795 KB** (-12%) | 11 → **11 KB** | 211 → **211 KB** | 388 → **320 KB** |
| Accommodation | desktop | 100 → **100** | 0.71 s → **0.80 s** | 1089 → **957 KB** (-12%) | 102 → **102 KB** | 107 → **107 KB** | 501 → **410 KB** |
| Accommodation | mobile | 89 → **90** | 3.39 s → **3.11 s** | 793 → **682 KB** (-14%) | 68 → **68 KB** | 107 → **107 KB** | 408 → **342 KB** |
| Blog post | desktop | 100 → **100** | 0.71 s → **0.68 s** | 999 → **866 KB** (-13%) | 18 → **18 KB** | 65 → **65 KB** | 529 → **439 KB** |
| Blog post | mobile | 91 → **94** | 3.25 s → **2.94 s** | 669 → **556 KB** (-17%) | 19 → **19 KB** | 65 → **65 KB** | 394 → **327 KB** |

Desktop LCP target ≤ 1.5 s: **met on every page**.

LCP element after:

- Home: `<img alt="Ganga ghats at Bithoor, Kanpur" fetchpriority="high" decoding="async" data-nimg="fill" class="object`
- City page (Agra): `<img alt="Agra, Uttar Pradesh — the Taj Mahal at sunrise" fetchpriority="high" decoding="async" data-nimg="fil`
- Accommodation: `<h1 class="mt-3 max-w-3xl text-[38px] font-bold leading-[1.08] tracking-tight text-wh…">`
- Blog post: `<h1 class="mt-3 text-[32px] font-bold leading-[1.12] tracking-tight text-ink md:text-…" data-blog-title="true"`

## What changed in v17

- **Animations without a library.** framer-motion (~47 KB compressed JavaScript on every page) is gone. Fade-ups, toasts, the newsletter popup, the itinerary result and filtered card grids now use CSS (`.fade-up`, `.pop-in`, `.rise-in`, `.fade-in` in `globals.css`). The scroll fade-up is a CSS scroll-driven animation, so it ships no script and never hides anything that is already on screen.
- **One dictionary per visitor.** The Hindi, Bhojpuri and Urdu UI dictionaries (~35 KB compressed together) used to load for everyone. Now they download only for visitors who choose that language (`loadDict` in `src/i18n/LanguageProvider.tsx`). A returning Hindi reader's dictionary starts downloading as soon as the page script runs.
- **No form-validation library on first load.** Review stats imported the review form's zod schema (~31 KB). The plain types and constants now live in `src/lib/reviews/basics.ts`; zod loads only when the review form is opened.
- **Hindi caption font on demand.** Noto Serif Devanagari (125 KB, used for small Hindi captions such as city names) loads only when such text is about to scroll into view, and never before the page has finished loading. Hindi and Bhojpuri readers still get it straight after load. This is why Home's font weight dropped from 189 to 65 KB. City pages show a Hindi name in the hero, so they still load it.
- **Icons.** The generated app icons are re-encoded as palette PNGs, with no visible difference. The apple-touch icon dropped from 66 KB to 22 KB and the favicon from 9 KB to 4 KB.

## Tried and dropped

- `experimental.inlineCss` (stylesheet inside the HTML): Next.js sends the CSS twice (in a `<style>` tag and in the page data). Home's compressed HTML grew from 45 KB to 105 KB and mobile LCP got worse (3.1 s → 3.8 s).
- Not preloading the two Latin fonts: First Contentful Paint got slower (1.4 s → 1.7 s) and LCP did not improve.

## Why mobile LCP is still about 3 s, and what 1 s would take

- **Lighthouse mobile is a simulation.** It models a mid-range phone on slow 4G: about 1.6 Mbit/s, 150 ms latency and a CPU four times slower. A page that weighs about 300 KB before its first paint cannot finish under that model in 1 s. The network alone needs about 1.5 s.
- **The page itself paints early.** In the unthrottled trace, the hero text and photo paint at about 0.23 s, the same moment as first paint.
- **Why Lighthouse still reports ~3 s.** Its estimate adds every file requested before that paint, which is all of the JavaScript.
- **The floor.** The Next.js and React runtime alone is about 107 KB compressed, and the site's own interactive parts (header, language switcher, saves, reviews, chatbot launcher) are about 125 KB more.
- **Desktop already meets 1 s.** LCP is 0.68–0.80 s on every page measured.
- **Getting mobile toward 1–1.5 s would need an architecture change.** The header, footer and translations would have to render on the server for each language (separate `/hi`, `/ur`… URLs) instead of in the browser, so most pages could ship far less JavaScript. That is a large change to how languages work and has not been done.
