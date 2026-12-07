# Speed: before / after (Task 2)

Lighthouse 12.8.2 (performance only), median of 3 runs per row, production build served locally (`next start`).
Desktop = Lighthouse desktop preset; mobile = default mobile emulation (Moto G-class CPU, slow 4G).
Before: 2026-12-07 · After: 2026-12-07. Page weight = all bytes transferred; image/font weight are part of it.

| Page | Device | Score | LCP | Page weight | Images | Fonts | JS |
|---|---|---|---|---|---|---|---|
| Home | desktop | 100 → **100** | 0.82 s → **0.81 s** | 1612 → **1158 KB** (-28%) | 145 → **77 KB** | 561 → **189 KB** | 518 → **504 KB** |
| Home | mobile | 82 → **88** | 4.30 s → **3.55 s** | 1248 → **783 KB** (-37%) | 112 → **34 KB** | 561 → **189 KB** | 383 → **369 KB** |
| City page (Agra) | desktop | 100 → **100** | 0.78 s → **0.73 s** | 1512 → **1123 KB** (-26%) | 27 → **24 KB** | 583 → **211 KB** | 515 → **501 KB** |
| City page (Agra) | mobile | 88 → **84** | 3.47 s → **3.92 s** | 1291 → **906 KB** (-30%) | 11 → **11 KB** | 583 → **211 KB** | 402 → **388 KB** |
| Accommodation | desktop | 100 → **100** | 0.67 s → **0.71 s** | 1658 → **1089 KB** (-34%) | 283 → **102 KB** | 479 → **107 KB** | 515 → **501 KB** |
| Accommodation | mobile | 88 → **89** | 3.12 s → **3.39 s** | 1307 → **793 KB** (-39%) | 193 → **68 KB** | 479 → **107 KB** | 422 → **408 KB** |
| Blog post | desktop | 100 → **100** | 0.72 s → **0.71 s** | 1424 → **999 KB** (-30%) | 57 → **18 KB** | 437 → **65 KB** | 543 → **529 KB** |
| Blog post | mobile | 89 → **91** | 3.55 s → **3.25 s** | 1094 → **669 KB** (-39%) | 58 → **19 KB** | 437 → **65 KB** | 408 → **394 KB** |

Desktop LCP target ≤ 1.5 s: **met on every page**.

LCP element after:

- Home: `<img alt="Ganga ghats at Bithoor, Kanpur" fetchpriority="high" decoding="async" data-nimg="fill" class="object`
- City page (Agra): `<img alt="Agra, Uttar Pradesh — the Taj Mahal at sunrise" fetchpriority="high" decoding="async" data-nimg="fil`
- Accommodation: `<h1 class="mt-3 max-w-3xl text-[38px] font-bold leading-[1.08] tracking-tight text-wh…">`
- Blog post: `<h1 class="mt-3 text-[32px] font-bold leading-[1.12] tracking-tight text-ink md:text-…" data-blog-title="true"`

## What changed

- **Photos:** `npm run images:optimize` (runs before every build) resized and recompressed them, stripping EXIF.
  - The originals are backed up in `images-original/`, which is never deployed.
  - `public/images` went from 5.9 MB to 3.7 MB. Team portraits were up to 428 KB each; they are now 16–65 KB.
- **Fonts:** the language switcher and the "choose your language" popup were downloading the Urdu Nastaliq font (234 KB) and Noto Sans Devanagari (117 KB) on English pages. Those labels now use fonts already on the device. The webfonts load only when that language is picked.
- **Home hero:** the fade carousel stacked every slide, so all of them downloaded at once. Now only the first slide loads with the page (preload plus `fetchpriority="high"`). The next slide loads after the page has loaded.
- **Accommodation:** each stay gallery downloaded every photo. Now only the first photo loads, and the others load when someone swipes or taps next.
- **Images in general:** `next/image` serves AVIF/WebP at 640–1920 px with `sizes`, and everything below the fold is lazy and async.
- **Blog body images** (Supabase uploads) are rewritten at display time into optimised `srcset` images.
- **Caching:** `/images`, `/brand` and `/badges` are cached for 7 days; the image optimiser cache TTL is also 7 days.
- **Uploads:** blog-editor images are resized to ≤ 1600 px and saved as WebP q80 in the browser.
- **Already in place and checked:** maps and Spotify embeds are lazy (`loading="lazy"`), the chatbot code loads only when it is opened, and fonts use `display: swap`.

## Not changed / notes

- Mobile LCP (3–4 s) is dominated by Lighthouse's simulated slow-4G throttling of the text and hero. Desktop is well under 1.5 s.
- **Blurriness check:** I took 2× screenshots of Home, Agra, Tourism cards and Team after the change. Cards and portraits are sharp.
  - The first home hero, *Ganga ghats at Bithoor*, looks soft. This is not caused by compression: the team's original is only 738 px wide. A ≥ 1600 px photo of it would fix it.
- **Logo:** `public/brand/logo.png` (408 KB, 512×512) is unchanged.
  - There is no vector source, and tracing it into an SVG would alter the logo.
  - Lossless PNG re-compression saved nothing.
  - On pages it is served through the image optimiser at 48–96 px (about 1–3 KB).
