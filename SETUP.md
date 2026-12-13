# SETUP — turning on v2 (newsletter, admin blog, daily news)

These steps need your accounts, so only you can do them. Do them **in order**. The site keeps working at every step: until Supabase is connected, the blog shows a "Coming soon" page and the news page shows the newspaper directory and a "fresh headlines are on their way" message.

> **Live site shows "Coming soon" on /blogs, or "Sign-in isn't set up yet" on /admin/login?** The Supabase keys or `ADMIN_EMAIL` are missing in Vercel (step 6), or the deployment hasn't been redone since you added them. Environment variables only take effect after a **Redeploy**.

You'll need about 30–45 minutes, a Google account, and access to Vercel.

---

## 1. Create the Supabase project

1. Go to <https://supabase.com> → **New project**.
   - Name: `kanpur-ki-kahaani`
   - Region: **Mumbai (ap-south-1)**, the closest to your readers.
   - Choose a strong database password and save it in your password manager.
2. Wait for the project to finish provisioning (about 2 minutes).
3. Open **Project Settings → API** and copy three values. You'll paste them into Vercel in step 6.
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY`. ⚠️ Keep this one secret: it bypasses all security rules. Never put it anywhere public.

## 2. Run the database migrations

Open **SQL Editor → New query** and run each file from `supabase/migrations/`, **one at a time, in this order**. Paste the whole file and click **Run**.

| Order | File | What it does |
|---|---|---|
| 1 | `0001_init.sql` | Tables (`admins`, `subscribers`, `posts`, `news_items`, `news_sources_health`, `news_runs`), the `is_admin()` check and all Row Level Security policies |
| 2 | `0002_storage.sql` | The `blog-images` storage bucket (public read, admin-only write, 5 MB, images only) |
| 3 | `0004_events.sql` | The `events` table, the `event-images` storage bucket (public read, admin-only write) and `cron_runs` |
| 4 | `0005_remove_seed_posts.sql` | Deletes the three pre-written stories if an earlier version inserted them. Safe to run either way |
| 5 | `0006_authors_and_post_fields.sql` | The `authors` table (public read, admin-only write), Rakshaa Mukesh's author profile, and the new article fields on `posts` (author, category, standfirst, pull quote, cover credit, key facts, plan-your-visit, glossary, further reading, link report) |
| 6 | `0007_publish_navaratri.sql` | Publishes **"Why Navaratri in Kanpur Is Something Everyone Must Experience!"** (14 Oct 2026, by Rakshaa Mukesh). Safe to run again: it updates the post in place |
| 7 | `0008_admin_v6.sql` | Admin editing: Trash (`deleted_at`), cover focal point, revision history, old-URL redirects, the audit log and the sign-in rate limit. Blog images limited to JPG/PNG/WebP, 5 MB. Safe to run again |
| 8 | `0009_team_authors.sql` | Team ↔ blog: adds a byline title to authors, gives Rakshaa Mukesh her team photo, bio and title ("Reddit & Medium Lead"), and adds Monisha MS (Blog Editor) as an author. Safe to run again |

> **New Supabase project?** Instead of the files one by one, paste `supabase/setup-all-in-one.sql` once — it is 0001–0009 joined in order.

> **Already ran the old `0003_seed_posts.sql`?** That file no longer exists. Just run `0004` and `0005`: `0005` removes those three posts. Blog posts now come only from the admin editor.

Each should finish with "Success. No rows returned".

> **Changing the Navaratri post's text or boxes later?** Edit it in `/admin/blogs` like any other post, or edit `content/blogs/navaratri-in-kanpur.*`, run `npm run build:navaratri` (regenerates `0007`) and paste `0007` again. Running `0007` again overwrites edits made in the admin editor.

## 3. Make yourself the admin

In the SQL Editor, run this with **your** email (the one you'll sign in with, in lower case):

```sql
insert into public.admins (email) values ('your-team-email@example.com');
```

Use exactly the same address for `ADMIN_EMAIL` in step 6. Both checks must match:
- the app checks `ADMIN_EMAIL`;
- the database checks the `admins` table.

## 4. Turn on sign-in (Google + email/password)

### 4a. Site URL and redirect URLs

A wrong value here is the most common cause of a login loop. In **Authentication → URL Configuration**:
- **Site URL:** `https://kanpurkikahaani.site`
- **Redirect URLs** (add all three):
  - `https://kanpurkikahaani.site/**`
  - `http://localhost:3000/**` (local testing)
  - `https://*-<your-vercel-team>.vercel.app/**` (preview deployments; replace `<your-vercel-team>` with the team slug in your preview URLs)

The site sends people back to `/admin/auth/callback` (and `/auth/callback` also works); both are covered by the patterns above.

### 4b. Google sign-in

1. Go to <https://console.cloud.google.com> → create (or pick) a project.
2. **APIs & Services → OAuth consent screen**:
   - User type: **External**.
   - App name: *Kanpur Ki Kahaani*; support email: your email.
   - Save. You can leave it in "Testing" and add your own email as a test user.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized redirect URI:** copy it from Supabase **Authentication → Providers → Google**. It looks like `https://<your-project>.supabase.co/auth/v1/callback`.
4. Copy the **Client ID** and **Client secret** into Supabase **Authentication → Providers → Google**, toggle it **on**, and save.

### 4c. Create the admin user, then close sign-ups

1. **Authentication → Users → Add user → Create new user**:
   - Email: the same address as `ADMIN_EMAIL` (your kanpurkikahaani Google account).
   - Password: a long, unique one (this is the backup to Google sign-in).
   - Tick **Auto Confirm User**. The admin check only accepts a *verified* email.
   - (Or use **Invite user** and set the password from the email link.)
2. **Authentication → Sign In / Providers → User Signups**: turn **off** "Allow new users to sign up". Strangers can then not even create an account. Google sign-in still works for your account: Supabase links the Google login to the existing user with the same verified email.
3. Keep **Providers → Email** on (password sign-in and "Forgot password?" use it), with **Confirm email** on.

Supabase's built-in email sender is rate-limited (a few emails per hour). If reset emails are slow, add your own SMTP under **Project Settings → Auth → SMTP**. This is optional.

### 4d. 2-step verification (recommended)

Authenticator-app codes (TOTP) are on by default in Supabase (**Authentication → Multi-Factor**). After your first sign-in, open `/admin/settings` → **Enable 2-step verification** and scan the QR code. From then on every sign-in also asks for the 6-digit code.

### 4e. What the site enforces

- Only `ADMIN_EMAIL` with a verified email gets in; any other account is signed out at once ("This account doesn't have team access.").
- 5 wrong passwords in 15 minutes (per IP + email) → a cool-down message.
- Sessions end after **7 days**, or after **12 hours** without opening the admin.
- Supabase's session cookies are httpOnly, SameSite=Lax and Secure.

## 5. Generate two secrets

Run this three times (Terminal on Mac/Linux, or any online "random hex" generator you trust) and keep all three outputs:

```bash
openssl rand -hex 32
```

- The first is `CRON_SECRET`. It protects the daily news refresh.
- The second is `UNSUBSCRIBE_SECRET`. It signs newsletter unsubscribe links.
- The third is `PREVIEW_SECRET`. It signs the 1-hour preview links the editor opens.

## 6. Add the environment variables in Vercel

Go to Vercel → your project → **Settings → Environment Variables**. Add each of these for **Production**, and also **Preview** if you use preview deployments:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://kanpurkikahaani.site` |
| `NEXT_PUBLIC_SUPABASE_URL` | from step 1 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from step 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | from step 1 (secret) |
| `ADMIN_EMAIL` | the email from step 3 |
| `CRON_SECRET` | from step 5 |
| `UNSUBSCRIBE_SECRET` | from step 5 |
| `PREVIEW_SECRET` | from step 5 |
| `NEXT_PUBLIC_GA_ID` | optional; defaults to `G-9ETCEQM9X7` |
| `NEXT_PUBLIC_META_PIXEL_ID` | optional, Meta Pixel ID |

## 7. Deploy and check the daily jobs

Pushing to `main` deploys to production. `vercel.json` registers two daily cron jobs:

| Time (IST) | Job | What it does |
|---|---|---|
| 5:45 AM | `/api/cron/refresh-events` | Archives finished events and re-checks each event's BookMyShow link. A **404** unpublishes the event and flags it in red on `/admin/events`; a blocked check (403) changes nothing. |
| 6:00 AM | `/api/cron/refresh-news` | Fetches the newspaper feeds. Afterwards it also runs the blog housekeeping (`/api/cron/publish-scheduled`): refreshes pages for scheduled posts that went live, and permanently deletes posts that have been in the Trash for 30 days. |

Check both under **Settings → Cron Jobs** after the deploy. Two daily crons is the maximum on Vercel's free (Hobby) plan.

**Weekly blog link check.** On Mondays, the 5:45 AM events job also checks every link in every published post (body + boxes). The result appears under each post on `/admin/blogs`: green "All N links OK", a red "N broken links" badge, or amber "to check by hand" when a site refuses automated checks (Instagram, Facebook and BookMyShow often do). Nothing is removed automatically. To run it now:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://kanpurkikahaani.site/api/cron/check-blog-links
```

For a full article-area report (all link groups, density and new-tab rules) run `npm run check:links -- https://kanpurkikahaani.site/blogs/navaratri-in-kanpur`. It writes `reports/navaratri-in-kanpur-links.json`.

## 8. The logo

The logo is `public/brand/logo.png`: the circular badge with transparent corners, 512×512. It appears in:
- the navbar, footer, popup and admin login;
- the favicon, the app icons, the share (Open Graph) images and Google's `Organization.logo`.

To change it, replace that file with a square PNG and redeploy. If the file is ever missing, the build log prints a red **LOGO MISSING** warning.

## 8b. Click-check the BookMyShow city links (2 minutes)

BookMyShow blocks automated checks, so please open each link once and confirm it shows that city's events. They're set in `bookMyShowCityUrls` in `src/data/site.ts`.

| City | Link |
|---|---|
| Kanpur | https://in.bookmyshow.com/explore/events-kanpur |
| Lucknow | https://in.bookmyshow.com/explore/events-lucknow |
| Agra | https://in.bookmyshow.com/explore/events-agra |
| Prayagraj | https://in.bookmyshow.com/explore/events-allahabad (BookMyShow uses the old name) |
| Varanasi | https://in.bookmyshow.com/explore/events-varanasi |
| Ayodhya | https://in.bookmyshow.com/explore/home/ayodhya (city home; Ayodhya may have no events page) |

If one lands on a "city not found" page, open BookMyShow, pick the city manually, and paste the address from your browser into `site.ts`.

## 9. News sources (nothing to do)

`/news` uses only top newspapers: TOI, The Hindu, Hindustan Times, Indian Express, NDTV and India Today, plus Dainik Jagran, Amar Ujala, Hindustan, Dainik Bhaskar, Navbharat Times and their city desks. The list lives in `src/data/newsSources.ts`.

Every feed is checked live each time it's fetched; a feed that fails is skipped and shown in red on `/admin/news`. Newspaper links in the directory only appear while they return HTTP 200.

Before Supabase is set up, the site reads the feeds directly (cached for an hour). Once the daily cron has run, it reads from the database.

## 10. First news refresh and smoke test

1. Visit `https://kanpurkikahaani.site/admin/login` and sign in with Google (or a magic link). You should land on the dashboard.
2. Open **News sources → Refresh now**. After a minute it reports how many headlines were stored. `/news` then shows them, with "Last updated" in IST.
3. Open **Blogs**. It starts empty, and `/blogs` shows "Our first stories are on their way". Write a test draft, upload an image, click **Save & preview**, then delete it.
4. Open **Events → New event**. Add a real upcoming event, paste its BookMyShow page into "BookMyShow event link", upload your own photo, and click **Publish**. It appears on `/events` with a **Book on BookMyShow** button.
5. Subscribe on the home page with a test email. It should appear under **Subscribers**, and **Export CSV** should download it.
6. Sign out, then try `/admin` in a private window: you should be sent back to the login page.

---

## Day-to-day

- **Write a post:** `/admin/blogs` → **New post**.
  - Drafts autosave every 30 seconds.
  - **Publish** puts the post live on `/blogs`, the home page, the sitemap and RSS within seconds.
- **Newsletter list:** `/admin/subscribers` → **Export CSV** to import into your email tool.
  - Every email you send must include that subscriber's unsubscribe link. The code exposes `unsubscribeUrl(email)` in `src/lib/newsletter/unsubscribe.ts` for this.
- **Events:** `/admin/events` → **New event**.
  - Only paste links that start with `https://in.bookmyshow.com/`.
  - Use your own photos. Never download or copy BookMyShow's images.
  - Finished events archive themselves each morning.
- **News:** fully automatic every morning. If a feed dies, it shows in red on `/admin/news`; remove or replace it via step 9.
- **Security model**, enforced at three layers:
  1. `src/proxy.ts` blocks `/admin/*`.
  2. Every admin page, server action and route re-checks the admin on the server.
  3. Supabase Row Level Security, where only verified emails in the `admins` table can see drafts, change posts or events, read subscribers or upload images.

  `npm run test:rls` replays the attack tests against a local Postgres.

## Admin area (v6)

- Sign in at **`/admin/login`** (small "Team login" link in the footer). How to use it, with screenshots: [`ADMIN_GUIDE.md`](ADMIN_GUIDE.md).
- **Scheduled posts** need no cron: set a future publish time and the post becomes visible on its own at that moment (the database hides it until then). `/blogs` updates instantly; the home page and the post page within 5 minutes.
- **Tests:** `npm run test:rls` (226 database security checks) and `npm run test:e2e` (19 browser tests of the whole admin flow). Both need a local Postgres 16 — see `tests/README.md`.

## Photos (update v5)

Every image slot reads from one photo manifest (`src/data/photos.json`, typed in `src/data/images.ts`). A slot without an approved photo shows the illustrated gradient tile. **A wrong photo is worse than none.**

**Status:** the tooling is built. 0 of 143 slots have photos yet, because sourcing needs network access to Wikimedia Commons / Unsplash / Pexels, which the build environment didn't have.

**To fill the photos (needs network):**
1. Allow these hosts, or turn on Full network access, in the cloud environment settings, then start a new session:
   - `commons.wikimedia.org`, `upload.wikimedia.org`
   - `api.unsplash.com`, `images.unsplash.com`
   - `api.pexels.com`, `images.pexels.com`
   - Optional: set `UNSPLASH_ACCESS_KEY` / `PEXELS_API_KEY` (Commons needs no key).
2. `npm run images:source`: searches each slot, rejects wrong licences, too-small, portrait, AI-tagged and watermarked files and near-duplicates, then saves up to 8 candidates per slot in `review/`.
3. **A person looks at every candidate** and records the choice, scores (relevance ≥ 4 required), alt text, focal point and AI-check note in `reports/image-selections.json`.
4. `npm run images:process`: downloads and resizes the chosen photos (`sharp`; no AI, no cropping, metadata stripped) and writes them into the manifest.
5. `npm run images:verify && npm run images:report`:
   - `images:verify` checks licence, credit, resolution, alt text, duplicates and AI flags, and also runs before every build;
   - `images:report` regenerates `reports/image-review.html`, `reports/missing-images.md` and `IMAGE_CREDITS.md`. `/credits` updates itself.

Other commands:
- `npm run images:inventory`: lists every slot in `reports/image-inventory.json`.
- `npm run test:images`: tests the candidate filters offline.

`reports/missing-images.md` doubles as a shot list if the team would rather photograph places themselves.

## Weather page: maps, radar and location (update v8)

Nothing to set up — no keys. The visitor's browser calls these free services directly; our servers never see the requests.

| Service | Used for | Terms to respect |
|---|---|---|
| [Open-Meteo](https://open-meteo.com/) | Forecasts (current, hourly, 7-day) | Free for non-commercial use with attribution ("Data: Open-Meteo" under the forecast). |
| [RainViewer](https://www.rainviewer.com/) public API (`api.rainviewer.com/public/weather-maps.json`) | Rain radar frames, past ~2 hours | Free public API; attribution "Radar © RainViewer" is shown on the map; radar zoom is capped (we use level 7). **VERIFY** the current terms at rainviewer.com/api.html — this build session couldn't open them. |
| OpenStreetMap tiles (`tile.openstreetmap.org`) | Radar base map | OSM Tile Usage Policy: visible "© OpenStreetMap contributors" attribution (shown), light use only, no bulk downloading, valid Referer (browsers send one). If traffic grows, switch to a commercial tile provider. **VERIFY** at operations.osmfoundation.org/policies/tiles. |
| BigDataCloud client-side reverse geocoding (`api.bigdatacloud.net/data/reverse-geocode-client`) | The place name after "Use my location" | Free, no key, only for calls made from the visitor's browser. Falls back to "Your location". **VERIFY** terms at bigdatacloud.com. (Open-Meteo's geocoding API searches by name only, so it can't do this.) |
| [IMD](https://mausam.imd.gov.in) | Link only, for official warnings and radar | — |

**Privacy:** "Use my location" asks the browser for a position only after a click. Coordinates are rounded to ~1 km, kept in memory only and sent only to Open-Meteo and BigDataCloud. Only the *choice* is remembered (`localStorage` key `kkk-weather-use-location`). Weather caches for a chosen location are never written to browser storage.

## FAQs (update v8)

- All FAQ text lives in `src/data/faqs.ts` (city pages use the `cityFaqs()` template). Answers use `[words](/link)` for links.
- `npm run seo:faq` writes `reports/faq-keyword-coverage.md` and runs before every build as a warning. It checks keyword coverage, ≤3 uses per page, answer length (40–100 words) and an internal link per answer, and that the misspellings people search for are never written anywhere.
- Items marked `// VERIFY` in `faqs.ts` are time-sensitive (distances, festival dates, metro route) — recheck them once a year.

## Update v10 — blog editor, views, syndication, analytics

### 1. Run the database migration (once)
Supabase → **SQL Editor** → paste the whole of `supabase/migrations/0010_views_and_syndication.sql` → **Run**. It adds the view counter, the syndication tracker and an audit-log action. It is safe to run again.

Optional check (in the SQL editor): `select public.record_post_view('navaratri-in-kanpur', repeat('a', 64));` twice returns the same number (a visitor is counted once per 24 hours). Delete the test row afterwards with `delete from public.post_view_seen where visitor = repeat('a', 64);` and fix the count with `update public.post_view_counts set views = views - 1 where post_id = (select id from public.posts where slug = 'navaratri-in-kanpur');`.

The view counter needs the server key that's already in Vercel (`SUPABASE_SECRET_KEY` from the Supabase integration, or `SUPABASE_SERVICE_ROLE_KEY`). Nothing new to add for it.

### 2. Environment variables (Vercel → Project → Settings → Environment Variables)
All optional — each feature switches on when its variables are present. Keys stay on the server; none is sent to browsers or stored in the repo. Redeploy after adding.

| Variable | For | Where to get it |
|---|---|---|
| `NEXT_PUBLIC_GA_ID` | Google Analytics 4 | GA4 → Admin → Data streams → Web → *Measurement ID* (`G-…`) |
| `GOOGLE_SITE_VERIFICATION` | Search Console | the `content="…"` value of Google's HTML-tag verification |
| `DEVTO_API_KEY` | DEV (dev.to) | dev.to → Settings → Extensions → *DEV Community API Keys* → generate |
| `HASHNODE_TOKEN`, `HASHNODE_PUBLICATION_ID` | Hashnode | Hashnode → Account settings → Developer → *Generate new token*; publication ID from your blog's dashboard URL (or the GraphQL playground: `me { publications { edges { node { id } } } }`) |
| `BLOGGER_BLOG_ID`, `BLOGGER_CLIENT_ID`, `BLOGGER_CLIENT_SECRET`, `BLOGGER_REFRESH_TOKEN` | Blogger | see “Blogger” below |
| `WPCOM_SITE`, `WPCOM_ACCESS_TOKEN` | WordPress.com | see “WordPress.com” below |
| `TUMBLR_BLOG`, `TUMBLR_CONSUMER_KEY`, `TUMBLR_CONSUMER_SECRET`, `TUMBLR_TOKEN`, `TUMBLR_TOKEN_SECRET` | Tumblr | see “Tumblr” below |
| `MEDIUM_TOKEN` | Medium | only an *existing* integration token (Medium → Settings → Security and apps → Integration tokens). Medium stopped issuing new ones. |

### 3. Getting each platform's key (≈5 minutes each)
These follow each platform's developer pages as of Nov 2026. This build session couldn't open those pages directly, so if a screen looks different, follow the platform's current instructions — the variable names above stay the same. **VERIFY** each one with a draft cross-post first (tick “Save as a draft there”).

- **DEV (dev.to)** — free. Settings → Extensions → generate an API key → `DEVTO_API_KEY`. Copies set the canonical URL to our post.
- **Hashnode** — create a blog on Hashnode, then Account settings → Developer → generate a Personal Access Token → `HASHNODE_TOKEN`; add the blog's publication ID as `HASHNODE_PUBLICATION_ID`. Copies set `originalArticleURL` (canonical). Some guides say Hashnode now requires a paid plan for publishing by API — if the first cross-post fails with a plan message, that's why; post by hand and add the link instead. **This would be a paid service: decide before upgrading.**
- **Blogger** — free, but needs a Google Cloud OAuth client (one-time):
  1. console.cloud.google.com → new project → *APIs & Services* → enable **Blogger API v3**.
  2. *OAuth consent screen*: External, add yourself as a test user. *Credentials* → **OAuth client ID** → type *Web application*, authorised redirect URI `https://developers.google.com/oauthplayground` → note the client ID and secret.
  3. developers.google.com/oauthplayground → ⚙ → *Use your own OAuth credentials* (paste them) → scope `https://www.googleapis.com/auth/blogger` → Authorize → *Exchange authorization code for tokens* → copy the **refresh token**.
  4. Blog ID: in Blogger, the number in the dashboard URL (`blogID=…`).
  5. Publish the consent screen to “In production” so the refresh token doesn't expire after 7 days (testing-mode tokens do).
  Blogger can't set a canonical link; the copy opens with the link back.
- **WordPress.com** — free. developer.wordpress.com/apps → create an app (redirect URL e.g. `https://kanpurkikahaani.site`) → authorise it for your blog via `https://public-api.wordpress.com/oauth2/authorize?client_id=…&redirect_uri=…&response_type=code&blog=YOURBLOG.wordpress.com`, then exchange the code at `https://public-api.wordpress.com/oauth2/token` for an access token → `WPCOM_ACCESS_TOKEN`; `WPCOM_SITE` = `yourblog.wordpress.com`. The API can't set a canonical on WordPress.com plans; the copy opens with the link back.
- **Tumblr** — free. tumblr.com/oauth/apps → register an app (consumer key/secret) → open the **API console** (api.tumblr.com/console) with them and allow access → it shows the OAuth **token** and **token secret**. `TUMBLR_BLOG` = `yourblog.tumblr.com`. No canonical field; the post opens with the link back and ends with a link card.
- **Medium** — no new API keys since Medium closed its integration tokens. Use **Import a story** on medium.com with our post's URL (it sets the canonical link automatically), then add the Medium link in the tracker. If you still have an old integration token, set `MEDIUM_TOKEN` and the automatic option works (with canonical).
- **LinkedIn** — its API can't publish long-form articles for normal accounts (only short posts and link shares, and only for approved developer apps). Publish the article on LinkedIn by hand, ideally starting with “Originally published on Kanpur Ki Kahaani: <link>”, then add the link in the tracker.

Every automatic copy starts with *“Originally published on Kanpur Ki Kahaani”* linking to the post, and every attempt (including failures, with the reason, never the key) is saved in the tracker at **/admin/syndication**.

### 4. Google Analytics 4
The tag is built in: Measurement ID `G-9ETCEQM9X7` (in `src/lib/analytics-config.ts`; `NEXT_PUBLIC_GA_ID` overrides it). Code: `src/components/seo/GoogleAnalytics.tsx`.

- **Where it loads:** only on `kanpurkikahaani.site` / `www.kanpurkikahaani.site`. Not on localhost, `next dev`, Vercel preview URLs, `/admin`, `/auth` or draft previews. `NEXT_PUBLIC_GA_ENABLED=1` forces it on for a local test, `=0` turns it off.
- **Page views — sent by the site, one per page** (`send_page_view: false` + a `page_view` on every route change, first load included). `page_location` keeps `?lang=`, `?city=`, `utm_*` etc.; one-time tokens (`token`, `code`, `preview`) are removed. Switching language is not a page view.
- **⚠ In GA4 turn OFF:** Admin → Data streams → (your web stream) → Enhanced measurement ⚙ → **Page changes based on browser history events**. Leave the rest of Enhanced measurement on. If it stays on, in-site navigation is counted twice.
- **Debug:** open any page with `?ga_debug=1` → Admin → **DebugView** shows that browser live (it stays on for the tab; `?ga_debug=0` turns it off).

**Events**

| Event | When | Parameters |
|---|---|---|
| `chatbot_open` | Kio chat opened | `auto` (true = opened by itself) |
| `chatbot_question` | a question sent to Kio | `match` (answer topic), `city`, `question_length` — never the text |
| `chatbot_link_click` | a link in Kio's answer | `link_url` |
| `booking_partner_click` | Book on Booking.com / MakeMyTrip / Airbnb, or a partner offer | `partner` (`booking.com`, `makemytrip`, `airbnb`), `city`, `stay` or `offer` |
| `newsletter_signup` | newsletter form sent | `source`, `result` |
| `contact_form_submit` | contact form sent | `kind` |
| `review_submit` | review sent for moderation | `item_type`, `item_id`, `rating` |
| `save_item` | ♡ Save (adding only) | `item_type`, `city`, `item_id` |
| `language_change` | language picked | `language` (`en`/`hi`/`bho`/`ur`), `from` |
| `blog_audio_play` | Listen on a story | `language`, `mp3` |
| `social_click` | social icon (Instagram, Substack, …) | `platform`, `location` |
| `contact_link_click` | WhatsApp, phone or email link | `method` (`whatsapp`/`phone`/`email`) — never the number or address |
| `outbound_click` | any link to another website | `link_url`, `link_domain`, `link_text` |
| `blog_read` | reader reached the end of a story | `post_slug`, `post_title` |

Also: `hero_cta_click`, `city_card_click`, `share_click`, `stay_search`, `video_play`, `itinerary_generated`, `metro_map_download`, `bms_city_click`, `bms_event_click`, `district_event_click`, `google_maps_click`, `google_images_click`.

To use a parameter in reports, register it once: Admin → Custom definitions → *Create custom dimension* (event scope), e.g. `partner`, `city`, `language`, `method`, `platform`, `item_type`, `match`. To count actions as conversions: Admin → Events → mark e.g. `booking_partner_click`, `newsletter_signup`, `contact_form_submit` as **key events**.

**Check it works:** Reports → **Realtime** while you browse the live site (within ~30 s); Admin → **DebugView** with `?ga_debug=1`; or Google **Tag Assistant** (tagassistant.google.com or the Chrome extension) → connect `https://www.kanpurkikahaani.site` → it shows the `G-9ETCEQM9X7` tag firing and each `page_view`/event.

### 5. Google Search Console
1. search.google.com/search-console → *Add property* → **URL prefix** `https://kanpurkikahaani.site/`.
2. Choose **HTML tag** verification; copy only the `content` value (e.g. `abc123…`) into `GOOGLE_SITE_VERIFICATION`, redeploy, then click **Verify**. (If you use a Domain property instead, verify with the DNS TXT record at your domain registrar.)
3. *Sitemaps* → enter `sitemap.xml` → Submit. It lists every page and published story and refreshes hourly; `robots.txt` already points to it.
4. Optional: *URL inspection* → paste a story URL → *Request indexing* after publishing an important story.

### 6. RSS
The feed is at `/rss.xml` (also `/feed` and the old `/blogs/rss.xml`), linked from every page's `<head>`: title, excerpt, cover image, author, date, link and the full story with the “Originally published on” line. Feed readers, and importers like Medium's, can use it.

## Update v9 — Google "Map" + "Photos" links

- **Database:** run `supabase/migrations/0011_event_google_links.sql` once in the Supabase SQL editor (adds two optional columns to `events`). Until then, events still show Map/Photos links built from their venue and city; only the admin form's override fields can't be saved.
- **Checks:** `npm run google:coverage` runs before every build and fails if any item is missing a link or a query is missing its city. `npm run google:export` writes `reports/google-links.csv` and `reports/google-links.html` (every link, clickable, filterable).
- **Optional — exact place IDs:** `npm run google:place-ids` with `GOOGLE_MAPS_API_KEY` in `.env.local` looks up each place once with Google's Places API and saves `src/data/placeIds.json`, so Map links open the exact listing. This needs a Google Cloud project **with billing enabled** (Places API Text Search is billed beyond Google's monthly free usage; ~250 requests per run — VERIFY current pricing). Without a key nothing changes and the search links keep working. Matches in the wrong city or with a different name are saved as `flagged` and not used until you review them.

## Update v12 — Live Events, four languages, Discover & Stay + Metro Lines

Nothing to set up: no new accounts, keys or migrations. Day-to-day edits are below.

### Events (`src/data/events.json`)
- Every event on the Live Events tab comes from this one file (plus any event the team adds in **admin → Events**, which is merged in automatically).
- **Add an event:** copy an existing block inside `"events"`, give it a new unique `id`, and fill in the fields. Dates are India time: `date`/`endDate` as `YYYY-MM-DD`, `time` as 24-hour `HH:MM`. `priceFrom` is the lowest ticket price in rupees (`0` = free).
- **Booking links:** paste the exact event page from BookMyShow and District. If the event isn't on one platform, use that platform's city page instead (`https://in.bookmyshow.com/explore/events-<city>` or `https://www.district.in/events/`); the button then reads "Browse on …" by itself.
- **Offers:** `"offers": []` shows nothing. To add one: `{ "platform": "BookMyShow" | "District" | "Both", "text": "…", "code": "OPTIONAL", "validTill": "YYYY-MM-DD" }`.
- **Genres:** must be one of the values in `"genres"` at the top of the file. To add a genre, add it there and add its name to the four translation files (`events.genres.<value>`).
- Past events hide themselves. Set `"lastVerified"` to the day you checked the listing.
- `npm run events:check` checks the file (it also runs before every build, so a typo can't break the live site). `npm run events:check -- --live` opens every link; BookMyShow blocks automated visits, so click its links by hand.

### Languages (`src/i18n/en.json`, `hi.json`, `bho.json`, `ur.json`)
- English is the source. To change a sentence, edit the same key in all four files. To add a new one, add the key to `en.json` first, then to the other three.
- Keep `{placeholders}` exactly as they are; proper names (events, venues, stations, places) stay in their original form.
- `npm run i18n:check` fails if a key or placeholder is missing in any language (it runs before every build).
- `bho.json` and `ur.json` are marked **Pending native-speaker review**: please have a Bhojpuri speaker and an Urdu speaker read them.
- The chosen language is stored only in the visitor's browser (`localStorage`). Long-form content (place descriptions, blog posts, FAQs) stays in English for now; menus, headings, buttons, filters, event cards, footer, popups and the whole Metro guide are translated.

### Discover & Stay and Metro Lines (`src/data/metro.json`)
- "Stay & Live" is now **Discover & Stay** at `/discover-stay`. Old links redirect permanently: `/accommodation` → `/discover-stay/accommodation`, `/campus` → `/discover-stay/campus`.
- **When a metro section opens:** change those stations' `"status"` from `"coming-soon"` to `"operational"`, update `"lastChecked"`, and update the `metro.lineNote` / `metro.facts.status` sentences in the four language files. The map, downloads, guide and chips all update from this one file.
- **Blue Line:** only six station names could be verified. Add the other two (in order) once UPMRC publishes them, and remove the "+2 more stations" line (`metro.map.moreStations`).
- **Nearby places:** `nearby[].ref` points at a card that already exists on the site (`places:`, `landmarks:`, `shopping:`, `food:`, `outdoor:`, `campus:`, `stays:` + its slug). The build fails if a ref doesn't match a card. Distances are approximate road distances.

## Update v13 — sticky header, Substack, editor toolbar, stay search

### Stays and offers (`src/data/stays.json`)
- **One file** holds every stay, the "Current offers" strip, the list of stay types and the amenity names.
- **Add a stay:** copy a block in `"stays"`, give it a new unique `id`, and fill in the fields:
  - `pricePerNight` in ₹; `starRating` 1–5; `guestRating` out of 10.
  - `type` must be one of `"types"`; `amenities` must be keys from `"amenities"`.
  - `photos` are image keys from `src/data/photos.json`. They show the **area**, not the property, and say so.
  - `metro` is `null` where the city has no metro or none is close. `airport`, `railwayStation` and `distanceFromCentreKm` are approximate road distances.
- **Availability:** `unavailableDates` lists booked **nights**, inclusive, e.g. `{ "from": "2026-12-06", "to": "2026-12-08" }`. A stay only appears when every night of the search is free.
- **Per-stay offer:** `"offer": { "text": "…", "validTill": "YYYY-MM-DD" }` shows the green Offer tag until that date. Use `null` for none.
- **Booking buttons:** by default they search each partner site for the stay's **area** and the chosen dates. To link one stay's own listing, add `"bookingLinks": { "booking": "…", "makemytrip": "…", "airbnb": "…" }`.
- **Current offers strip:** edit `"currentOffers"`. Each one hides itself after `validTill`. They're curated pointers, not live prices; the page says so.
- All stays are **sample listings** and are labelled that way on the page.

### Blog editor
- Select text to get the floating toolbar: Bold, Italic, Underline, Link, Remove link, H2, H3, Quote, Bullet list.
- **Shortcuts:** Ctrl/⌘+B, I, U, and K (K adds a link to the selection, or opens the link panel when nothing is selected). Esc hides the toolbar.
- The main toolbar now stays visible while you scroll a long post.

### Header
- The social bar and the navbar are both sticky (36 px + 72 px).
- Anything else that sticks under them uses `top-[108px]`; anchors use `scroll-mt-32`.

## Update v14 — chatbot, contact, newsletters, full translation, audiobook

### 1. Run the new database migrations
In Supabase → SQL Editor, run these in order (each is safe to run once):
`supabase/migrations/0012_contact_and_double_optin.sql`, `0013_updates_and_newsletters.sql`, `0014_translations_and_audio.sql`.

### 2. Brevo (email) — free plan: 300 emails/day
1. Sign up at brevo.com with **kanpurkikahaani@gmail.com**.
2. **Senders, Domains & Dedicated IPs → Domains → Add a domain** → `kanpurkikahaani.site`. Add the DNS records Brevo shows (DKIM, DMARC, Brevo code) at your domain registrar, then press **Verify**. Without this, emails land in spam.
3. **Senders → Add a sender**: `news@kanpurkikahaani.site` (name: Kanpur Ki Kahaani).
4. **SMTP & API → API keys → Generate a new API key** (name: website). Copy it once.
5. In **Vercel → Project → Settings → Environment Variables** (Production + Preview) add:
   - `BREVO_API_KEY` = the key (secret — never in code, never `NEXT_PUBLIC_`)
   - `EMAIL_FROM` = `Kanpur Ki Kahaani <news@kanpurkikahaani.site>`
   - `CONTACT_TO` = `kanpurkikahaani@gmail.com`
   - `NEWSLETTER_TEST_EMAILS` = your own address(es), comma-separated
6. Redeploy. **Admin → Newsletter** should show Email status "Connected".
7. Press **Send test: latest blog email** and **Send test: today's digest** — they go only to the test list. Check them on phone and desktop before any real send.

How it works:
- Contact-form and newsletter sign-ups get a confirmation email (double opt-in). Only confirmed addresses get newsletters. The same email never appears twice.
- Publishing a blog (or a scheduled one going live) emails it once to the list.
- At 8:00 AM IST (`vercel.json` cron `30 2 * * *` UTC) the daily digest goes out — only if there are new Daily Updates since the last one.
- Brevo dashboard → **Transactional → Logs / Statistics** shows deliveries, opens and clicks; Google Analytics shows visits tagged `utm_source=newsletter&utm_medium=email`.

### 3. Google Cloud Translation (full-site translation)
Free tier: 500,000 characters/month. Translating the whole site once is ≈ 730,000 characters (≈ 244k × 3 languages), so the first run costs about **US$5 once**; after that only new or changed text is translated (usually free).
1. console.cloud.google.com → create project "kanpur-ki-kahaani" → add a billing account (required even for the free tier). Optional: **Billing → Budgets & alerts** at ₹500.
2. **APIs & Services → Library → Cloud Translation API → Enable**.
3. **APIs & Services → Credentials → Create credentials → API key**. Edit it: **API restrictions → Restrict key → Cloud Translation API**. Save.
4. Vercel env var `GOOGLE_TRANSLATE_API_KEY` = the key. Redeploy.
5. **Admin → Translations → Translate everything**. Leave the tab open until "All done". New blogs are translated automatically when published.
6. To fix a translation: **Admin → Translations** (search any text) or, for a blog, the **Translations** section in the blog editor. Hand corrections are never overwritten.

### 4. Where to edit things
| What | Where |
| --- | --- |
| Chatbot answers, keywords, links | `src/data/chatbot-knowledge.json` (`topics`: question words → answer + links). Test with `npm run test:chatbot`. |
| Menu/button wording in 4 languages | `src/i18n/en.json`, `hi.json`, `bho.json`, `ur.json` (`npm run i18n:check`) |
| Site text translations | Admin → Translations (stored in Supabase). Fixed overrides: `src/i18n/overrides/*.json` |
| New page text to translate | `npm run i18n:scan` lists hard-coded English; `npm run i18n:collect -- --url https://kanpurkikahaani.site` refreshes `src/i18n/source/strings.json`, then Admin → Translations |
| Daily Updates (page, RSS, digest) | Admin → Newsletter → "Add update". Page: `/updates`, feed: `/updates/rss.xml` |
| Email design / wording | `src/lib/email/templates.ts` (layout, button, footer) and `src/lib/newsletter/campaigns.ts` (blog + digest emails) |
| Contact details (phone, WhatsApp, email) | `src/data/site.ts` → `contact` |
| Blog MP3 narration | Blog editor → **Audio** → https link to an .mp3. Otherwise the browser voice reads the post. |

## Update v16 — chatbot v2, faster images, ♡ Save and reviews

### 1. Run the new database migration
In Supabase → SQL Editor, run `supabase/migrations/0015_reviews.sql`. It is safe to run more than once. It creates:
- `reviews`, readable only by admins, with Row Level Security;
- the public, approved-only views `public_reviews` and `review_stats` (no email column);
- the `vote_review_helpful` function and its vote table;
- `review` as a newsletter sign-up source.

Until it is run:
- the site shows "Write a review" with no stars;
- the review form answers "Reviews aren't open yet";
- Admin → Reviews says the migration is missing.

### 2. Nothing else to set up
- **No new services or accounts.** Reviews use the existing Supabase project, and their Translate button uses the existing `GOOGLE_TRANSLATE_API_KEY`.
- **♡ Save / My Saved** works entirely in the visitor's browser (localStorage), with no account. Nothing about saved items is sent to the server.
- **Images:** `npm run images:optimize` runs automatically before each build. The untouched originals are in `images-original/`, which `.vercelignore` keeps out of deployments.

### 3. Approving reviews
See **ADMIN_GUIDE.md → 8a. Approving visitor reviews**.

## Update v18 — Travel Experiences, Kio, removed pages

1. **Supabase → SQL Editor:** run `supabase/migrations/0016_travel_experiences.sql`. It adds three published **sample** Travel Experience posts (no schema change). Safe to re-run.
2. Nothing else to configure: no new environment variables or services. Team access to add Travel Experiences is the existing `/admin` login (see README → "How to upload a post").
3. Old links keep working: `/updates` → `/events`, `/discover-stay` and `/discover-stay/overview` → `/discover-stay/accommodation` (308 redirects in `next.config.ts`).

