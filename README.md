# Kanpur Ki Kahaani

*The Stories of the Manchester of the East*: a tourism and city guide for Kanpur and five nearby cities (Lucknow, Agra, Prayagraj, Varanasi and Ayodhya), built for an academic digital marketing project.

Stack: **Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Supabase (Postgres, Auth, Storage) · Tiptap · Vercel Cron · lucide-react · Embla Carousel · Framer Motion · Open-Meteo**.

Most pages are still prerendered (static or ISR). v2 adds server features:
- the newsletter API;
- an admin-only blog editor;
- a news aggregator refreshed daily by Vercel Cron.

**👉 To switch these on, follow [`SETUP.md`](SETUP.md)** (Supabase project, migrations, Google sign-in, env vars). Without Supabase the site still builds and runs: the blog falls back to the built-in stories and the news page shows its directory.

---

## 1. Run it locally

Requirements: Node.js 20.9+ (22 recommended) and npm.

```bash
npm install
cp .env.example .env.local   # optional; see section 4
npm run dev                  # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build (static + ISR pages, plus server routes for the API and admin) |
| `npm run test:news` | Unit tests for news classification and feed parsing (fixtures, no network) |
| `npm run test:rls` | Security tests: applies the migrations to a local Postgres and attacks every table as anon, non-admin, unverified admin and admin (needs `PGHOST`/`PGPORT`/`PGUSER`) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint (`eslint-config-next`, core-web-vitals + TypeScript rules) |
| `npm run typecheck` | Generates route types, then runs `tsc --noEmit` |
| `npm run check` | typecheck + lint + build in one go |

`dev`, `build` and `typecheck` first run `scripts/scan-assets.mjs`. This script checks which images and logo files exist in `/public` and writes `src/generated/assets.json`. Run it again (or just restart dev) after you add images.

---

## 2. Edit content (no component changes needed)

All copy, prices, links and image paths live in typed files under **`src/data/`**. If you mistype a field, TypeScript flags it, and `npm run typecheck` will tell you where.

| File | Controls |
|---|---|
| `site.ts` | Site name, tagline, description, social links, Kanpur coordinates |
| `nav.ts` | Navbar and footer menus (one source for both) |
| `places.ts` | Places to visit in Kanpur and the five cities: category, area, duration, planner hints (`zone`, `bestSlot`, `interests`) |
| `cities.ts` | The five nearby cities: about copy, distances, times, airports, itineraries, map position. **Distances are marked `// VERIFY`** |
| `food.ts` | Food & Night Life tabs and each city's "Must-Try Food" |
| `shopping.ts`, `outdoor.ts`, `festivals.ts`, `history.ts` | Explore pages |
| `newsSources.ts` | News feeds (top national + Hindi papers and their city desks) and the newspaper directory. Each feed and link is checked live; dead ones are skipped automatically |
| `stays.ts` | Sample accommodation and the booking-link builder (UTM parameters) |
| `campus.ts` | Colleges and student tips |
| `videos.ts` | YouTube IDs for "Kanpur in Motion" (**placeholders: replace `REPLACE_ME`**) |
| `playlist.ts` | Spotify playlist ID for the City Playlist page |
| `images.ts` | Home hero slides and section images |
| `og-pages.ts` | Titles used on per-page Open Graph images |

Anything uncertain (prices, event dates, hotel names, news, distances) is flagged with `sample: true` and/or `// VERIFY`. The UI also shows small "sample / indicative" notes on Accommodation, News, Events and Food.

---

## 3. Add images and the logo

- **Logo:** `public/brand/logo.png` (the circular badge, 512×512 PNG) is the only logo: navbar, footer, popup, admin login, favicon, apple-touch and PWA icons, and OG images. Replace the file to change it; a missing file prints a LOGO MISSING warning at build time.
- **Photos:** save them at `public/images/{kanpur|lucknow|agra|prayagraj|varanasi|ayodhya}/{slug}.jpg`. Each path is already referenced in the data files, and **`IMAGE_CREDITS.md`** lists all 117 of them, with what each should show and suggested free-licence sources.
- Missing photos render as a warm gradient tile with the place name (`ImageWithFallback`), so the site always looks finished.
- Every photo must actually show the place it is labelled as.

**Sizes and speed (automatic).** `npm run images:optimize` runs before every build. It:

1. Copies any new original into `images-original/`, keeping the same path. That folder is kept in git but never deployed (see `.vercelignore`).
2. Resizes each photo to the largest size its slot needs: 1600 px wide for heroes and blog covers, 1200 px for "about" images, 800 px for cards and 800 px on the longest side for team portraits. It never upscales.
3. Re-encodes it in its own format (JPEG mozjpeg q80, WebP q80, AVIF q60) and removes EXIF/GPS. It does not crop or edit colours.
4. Writes the new width and height into `src/data/photos.json`, or `src/data/images.ts` for team photos.

Re-running it is a no-op. To add a photo, such as a new stay photo:

1. Drop it into `public/images/`.
2. Add it to `photos.json`.
3. Build, or run `npm run images:optimize`.

Visitors never download these files directly. `next/image` serves AVIF/WebP at 640–1920 px with `srcset` and `sizes`, and lazy-loads everything below the fold. The first hero image is preloaded with `fetchpriority="high"`.

**Blog-editor uploads:** images are resized in the browser to 1600 px or less and saved as WebP q80 (JPEG q80 where a browser can't encode WebP). The re-encode strips EXIF/GPS. Author avatars go to 400 px. When a post is displayed, its body images are served through the same optimiser in several sizes.

To re-measure speed, run `node scripts/perf/lighthouse.mjs <label>` against a running build, then `node scripts/perf/report.mjs before <label>`. The current table is in `reports/perf/speed.md`.

---

## 3a. The chatbot: adding or changing questions

All of the bot's knowledge is in one file: **`src/data/chatbot-knowledge.json`**. No code changes are needed.

**`intents`:** one entry per question.
- `phrases`: ways people ask it. Add 5–10 in English, Hinglish, Hindi or Urdu.
- `answer`: the reply in `en`/`hi`/`bho`/`ur`.
- `link`: `{ label (4 languages), href }`. Use a real page or `#anchor`, never a made-up URL.
- `chips`: 2–3 follow-up intent ids.
- `keywords`: optional words that strongly signal this intent.
- `city`: set it when the question is about one city.

**`cityIntents`:** the same question for every city (stays, food, how to reach…). `@city` stands for any city name, and `{city}` fills it in the answer.

**`synonyms`:** extra spellings, e.g. `hotl → hotel`. **`offTopic`:** words that always get the polite "outside what I know" reply.

**`items`:** generated by `npm run chatbot:build` from the place, food and shop data. Re-run it after you add places.

**Facts:** never put a price, timing, distance or date in an answer unless the site shows it. Say "I don't have that" and link to where to check.

After editing:
1. Run `npm run test:chatbot`: the 100 questions plus paraphrases, typos, off-topic, the 4 languages, and that every chip leads to an answer.
2. Run `npm run test:chatbot:links` against a running site, to check every link and `#anchor` exists.
3. Add your new question to `CASES` in `tests/chatbot.test.ts` so it stays answered.

The results go to `reports/chatbot-test-results.md`, and facts or pages the bot is missing go to `reports/chatbot-missing-facts.md`.

The matcher is in `src/lib/chatbot.ts` (normalising, synonyms, typo fixing and scoring) and the widget is in `src/components/chat/ChatWidget.tsx`. You don't need to touch either to add questions.

---

## 4. Environment variables

Copy `.env.example` to `.env.local` (locally) or add these in your host's dashboard:

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For v2 features | Supabase project URL and public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | For v2 features | **Server-only** key used by the subscribe API and the news cron. Bypasses RLS: never expose it |
| `ADMIN_EMAIL` | For v2 features | The one account allowed into `/admin` (must also be in the `admins` table) |
| `CRON_SECRET` | For v2 features | Protects `/api/cron/refresh-news` (Vercel Cron sends it automatically) |
| `UNSUBSCRIBE_SECRET` | For v2 features | Signs newsletter unsubscribe links |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public URL. Used for canonical URLs, sitemap, robots, JSON-LD and share links. Defaults to `https://kanpurkikahaani.site` |
| `NEXT_PUBLIC_GA_ID` | Optional | GA4 Measurement ID. Defaults to the site's stream `G-9ETCEQM9X7` (`src/lib/analytics-config.ts`). GA loads **only on the live domain** — never on localhost, `next dev`, Vercel previews or admin pages |
| `NEXT_PUBLIC_GA_ENABLED` | Optional | `1` forces GA on (e.g. local testing), `0` turns it off everywhere |
| `NEXT_PUBLIC_META_PIXEL_ID` | Optional | Meta Pixel ID. The pixel loads **only** if this is set |

**Tracked events** (via `track()` in `src/lib/analytics.ts`; full list and parameters in SETUP.md → Google Analytics 4): `chatbot_open`, `chatbot_question`, `chatbot_link_click`, `booking_partner_click`, `newsletter_signup`, `contact_form_submit`, `review_submit`, `save_item`, `language_change`, `blog_audio_play`, `social_click`, `contact_link_click`, `outbound_click`, `blog_read` and more. Page views are sent manually (one per page, see SETUP.md).

---

## 5. Deploy to Vercel

1. Push this repository to GitHub.
2. In Vercel: **Add New → Project → Import** the repository. The framework preset is detected as Next.js; keep the default build command (`npm run build`).
3. Add the environment variables from section 4 (at least `NEXT_PUBLIC_SITE_URL` = your production URL).
4. Deploy. Later pushes to the main branch redeploy automatically.

Netlify also works: import the repo and its Next.js runtime is detected automatically.

---

## 6. What's where

```
src/app/                  Routes (App Router). Each folder = one page
  cities/[slug]/          One template for all five nearby cities (generateStaticParams)
  blog/[slug]/            Blog posts
  og/[slug]/              Per-page Open Graph images (next/og, static)
  icon.tsx, apple-icon.tsx, pwa-icon/[size]/   Favicons and PWA icons from the logo
  sitemap.ts, robots.ts, manifest.ts
src/components/layout/    Navbar (dropdowns + mobile menu), Footer, Logo, skip link, mobile "Plan your trip" button
src/components/sections/  PageHero, Breadcrumbs, HeroCarousel, InfoStrip, PlaceGrid, FilterableCards,
                          ItineraryPlanner, HubSpokeMap, EventList, WeatherWidget, LiteYouTube, ShareButtons…
src/components/ui/        Cards, chips, pills, tabs, buttons, ImageWithFallback, FadeUp
src/data/                 All editable content
src/lib/                  itinerary.ts (planner engine), weather.ts (Open-Meteo hook), seo.ts, analytics.ts, og.tsx
```

---

## How to upload a post (Blogs and Travel Experiences)

Team members add, edit and delete posts in the browser — no code, no GitHub. The same editor is used for normal stories (Blogs → Stories) and for **Travel Experiences** (Blogs → Travel Experiences).

**One-time: get a team login** (done once per person by whoever runs Supabase)
1. Supabase → **Authentication → Users → Add user**: enter the team member's email and a strong password (or send an invite). The email must be **verified**.
2. Supabase → **SQL Editor**: `insert into public.admins (email) values ('their-email@example.com');`
3. Nothing else: there are no passwords in the code or in `.env`. Sign-in is Supabase Auth; only verified emails listed in `admins` can write (enforced by Row Level Security, with rate-limited sign-in). To remove someone: `delete from public.admins where email = '…';`

**Add a Travel Experience**
1. Go to `/admin` and sign in (2-step verification if you've turned it on).
2. Any of these opens the editor with **Category** already set to *Travel Experiences*:
   - on the public page `/blogs/travel-experiences`, click **Team member? Sign in to add your travel experience →** (it asks you to sign in first);
   - in the dashboard's top bar, click **Travel Experiences**, then **+ New travel experience** (that view lists only Travel Experience posts, each with **Edit · Preview · View · Unpublish · Duplicate · Delete**);
   - or **Blogs → + New post** and pick *Travel Experiences* in **Category**.
3. Write the title, a one-line **excerpt** (shown on the card), and the story. Paste from Word/Google Docs or use **Import .docx**.
4. **Cover image** (settings panel): upload a JPG/PNG/WebP (ideally 1600 px wide or more), click the most important part of the photo (focal point) and write the **alt text** — a short description of what's in the photo. Use the toolbar's image button to add photos inside the story.
5. Pick the **Author** (or **Add author** if you're not listed yet), the **City**, and a few **tags**.
6. Click **Preview ↗**, then **Publish** (or set a future date to **Schedule** it). The card appears on Blogs → Travel Experiences within a minute, with the author, date, cover, excerpt and view count.

**Edit or delete**
- Open the post on the site while signed in and click **✎ Edit this post**, or go to `/admin` → **Travel Experiences** and click the title or **Edit**.
- **Delete** (you type the title to confirm) moves it to **Blogs → Trash**; **Restore** brings it back within 30 days (ADMIN_GUIDE.md §7).

**The three sample posts** (titles starting "[Sample]", badge "Sample post") are placeholders from migration `0016_travel_experiences.sql`. They're kept out of the RSS feed, the sitemap and search engines. Delete them in `/admin → Blogs` once your real posts are up.

Full walkthrough with screenshots: [ADMIN_GUIDE.md](ADMIN_GUIDE.md).

---

## 7. Defaults and decisions

These are the choices I made without asking.

- **Next.js 16 without Cache Components.** Public pages are static or ISR (blog: 5 min, news: 1 hour), plus instant `revalidatePath` on publish and after each news refresh. Admin pages always render per request.
- **Admin security** is enforced at three layers: `src/proxy.ts`, server-side `requireAdmin()` in every admin page/action/route, and Supabase Row Level Security (`is_admin()` requires a *verified* email listed in `admins`).
- **News fair use.** Only the headline, source, time, link and at most ~140 characters of the feed's own description are stored. Article text and photos are never copied, and source favicons are hot-linked from Google's favicon service, not stored.
- **Gold text on light backgrounds** uses a deeper gold (`--accent-ink: #94661A`) so small eyebrow labels pass WCAG AA. Pure `#C8902E` is kept for dark sections, icons and the active carousel dot. `--muted` is slightly deepened (`#6F5F57`) for the same reason.
- **Shareable filters.** Filters write to the URL (`?filter=`, `?month=`, `?tab=`, `?city=`, `?tier=`). The default view is also prerendered, so every card is in the static HTML for SEO.
- **Itinerary planner rules** (`src/lib/itinerary.ts`):
  - Kanpur always keeps at least one day.
  - Each Kanpur day is anchored on one area of the city (Bithoor / Nawabganj / Mall Road / Swaroop Nagar / Jajmau) to keep travel short.
  - Lucknow counts as a day trip; the other cities are overnight trips (two days each, shrinking to one long day when days are tight).
  - Cities that still don't fit are listed with an "add more days" note.
  - Route order: Lucknow → Ayodhya → Varanasi → Prayagraj → Agra.
- **Past events** are hidden in the browser using today's date in India time, so a static build never goes stale.
- **Weather** is fetched in the browser from Open-Meteo, with a skeleton while loading, a friendly error with a retry button, and a 30-minute cache (memory + sessionStorage).
- **Videos and playlist.** Until real IDs are set, the YouTube cards open a YouTube search and the Spotify card links to Spotify search, instead of showing a broken embed.
- **News items** with `url: "#"` show "Read story ↗ (link coming soon)" instead of a dead link. **Event "Details ↗"** opens a web search for the event until you add an official URL.
- **Booking links** go to a Booking.com search for the stay's area with UTM tags and `rel="sponsored noopener"`. Sample hotels emit no structured data.
- **Privacy page.** A short `/privacy` page was added for the footer link.
- **No Relocating Guide.** There is no route, nav or footer entry for one, per the brief.

## Update v18 — Kio, Travel Experiences, view counts, new photos

- **Site title** is now "Kanpur Tourism Guide - Places to Visit, Food & Itineraries" (also og:title / twitter:title; translated in `src/i18n/overrides/*.json`).
- **Chatbot is "Kio"**, with a Sarus crane mascot (`src/components/chat/KioMascot.tsx`, inline SVG, no image request) on the launcher, the chat header and Kio's messages. The "Usually replies instantly" line is gone.
- **Blogs → Travel Experiences** (`/blogs/travel-experiences`): posts with category `travel-experiences`. See "How to upload a post" above. The main Blogs list ("Stories") leaves them out.
- **View counts** (eye icon + "N views") on every blog card and post, from the real counter (`post_view_counts`, migration 0010) — no made-up numbers.
- **Removed**: the "Cite or link to this page" box; Live → Daily Updates (`/updates` → `/events`); Discover & Stay → Overview (`/discover-stay` → Accommodation). Old URLs redirect (308). Daily Updates can still be written in `/admin` and go out in the email digest only.
- **New photos** from the team: WebP, resized, listed in `scripts/images/apply-team-photos.ts` and `IMAGE_CREDITS.md` (with review notes).
- Speed: `reports/perf/speed-v18.md`.

## Update v19 — images ~79% smaller

- **Site photos are AVIF.** `npm run build` (prebuild → `scripts/images/optimize.ts`) resizes each photo to its largest display size (heroes and covers 1280 px, about/inline 1024 px, cards 640 px, team portraits 560 px) and saves AVIF, lowering quality step by step (33 → 24) until the file is at most 25% of the old one. No crops or edits; metadata is removed. Total: 68 files, 5.2 MB → 1.06 MB (−79%); 59 files are ≥ 75% smaller, the other 9 were already small and stop at the quality floor.
- **Originals are kept** in `images-original/` (not served). Add a new `.jpg`/`.png`/`.webp` photo as before; the next build converts it.
- **Keys stay the same.** `photos.json` / `images.ts` keys (e.g. `/images/kanpur/jk-temple.jpg`, `/images/team/x.jpg`) are unchanged; only `src` points at the `.avif`. Author avatars saved in the DB with an old `.jpg` path are resolved to the `.avif` automatically (`src/lib/posts.ts`).
- **next/image quality 50** (`next.config.ts`, was the default 75); the logo is a 256 px palette PNG (407 KB → 13 KB).
- **Speed:** image bytes per page −52% (home 146 → 67 KB desktop). Full numbers and why this doesn't cut seconds: `reports/perf/speed-v19.md`.
