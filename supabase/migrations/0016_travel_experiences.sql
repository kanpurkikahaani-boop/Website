-- v18: Blogs → Travel Experiences subtab.
-- Travel Experience posts are ordinary rows in public.posts with category = 'travel-experiences'
-- (no schema change: category is free text). The team adds, edits and deletes them in /admin like
-- any other post — pick "Travel Experiences" in the Category box.
--
-- This file adds three clearly marked PLACEHOLDER posts so the new page isn't empty. They carry the
-- tag 'sample', which keeps them out of the RSS feed, the sitemap and search engines (noindex), and
-- shows a "Sample post" badge. Delete them in /admin → Blogs once real posts are up.
-- Safe to re-run (existing slugs are left untouched).

insert into public.posts (
  slug, title, excerpt, standfirst, content_html, cover_url, cover_alt, cover_caption,
  city, category, tags, status, published_at, reading_minutes, author
) values
(
  $kkk$sample-a-morning-at-bithoor-ghats$kkk$,
  $kkk$[Sample] A Morning at the Bithoor Ghats$kkk$,
  $kkk$Placeholder post: this is where a team member's first-hand account of a day trip will appear.$kkk$,
  $kkk$This is a sample post. It shows how a Travel Experience looks on the site and will be replaced by a real one.$kkk$,
  $kkk$<p><strong>This is a sample post.</strong> It is a placeholder that shows the layout of a Travel Experience: a cover photo, the author, the date, a short introduction and the story itself.</p><h2>What goes here</h2><p>A real Travel Experience tells the reader what the trip was like in the writer's own words: how they got there, what they saw, what they ate, what surprised them and what they would tell a friend before going.</p><h2>How to replace this post</h2><p>Sign in at /admin, open Blogs, create a new post and choose <em>Travel Experiences</em> as the category. When your post is live, delete this sample.</p>$kkk$,
  $kkk$/images/kanpur/bithoor-ghats.jpg$kkk$,
  $kkk$Steps leading down to the Ganga at the Bithoor ghats$kkk$,
  $kkk$Sample post — placeholder image from the site's photo library$kkk$,
  $kkk$kanpur$kkk$, $kkk$travel-experiences$kkk$, array['sample', 'day-trip']::text[],
  'published', '2026-12-01T09:00:00+05:30', 2, $kkk$Kanpur Ki Kahaani team$kkk$
),
(
  $kkk$sample-a-weekend-in-lucknow$kkk$,
  $kkk$[Sample] A Weekend in Lucknow$kkk$,
  $kkk$Placeholder post: a team member's weekend trip from Kanpur to Lucknow will be written up here.$kkk$,
  $kkk$This is a sample post. It shows how a Travel Experience looks on the site and will be replaced by a real one.$kkk$,
  $kkk$<p><strong>This is a sample post.</strong> It is a placeholder that shows how a weekend-trip story appears in the Travel Experiences section.</p><h2>What goes here</h2><p>The writer's own route, timings, costs and favourite moments from the trip, with their own photos where possible.</p><h2>How to replace this post</h2><p>Sign in at /admin, open Blogs, create a new post and choose <em>Travel Experiences</em> as the category. When your post is live, delete this sample.</p>$kkk$,
  $kkk$/images/lucknow/hero.jpg$kkk$,
  $kkk$A view of Lucknow's historic architecture$kkk$,
  $kkk$Sample post — placeholder image from the site's photo library$kkk$,
  $kkk$lucknow$kkk$, $kkk$travel-experiences$kkk$, array['sample', 'weekend-trip']::text[],
  'published', '2026-11-24T09:00:00+05:30', 2, $kkk$Kanpur Ki Kahaani team$kkk$
),
(
  $kkk$sample-an-evening-at-ganga-barrage$kkk$,
  $kkk$[Sample] An Evening at Ganga Barrage$kkk$,
  $kkk$Placeholder post: a short in-city outing will be described here by a member of the team.$kkk$,
  $kkk$This is a sample post. It shows how a Travel Experience looks on the site and will be replaced by a real one.$kkk$,
  $kkk$<p><strong>This is a sample post.</strong> It is a placeholder that shows how a short outing within Kanpur appears in the Travel Experiences section.</p><h2>What goes here</h2><p>A personal account of a few hours out in the city: when to go, how to get there and what made it worth it.</p><h2>How to replace this post</h2><p>Sign in at /admin, open Blogs, create a new post and choose <em>Travel Experiences</em> as the category. When your post is live, delete this sample.</p>$kkk$,
  $kkk$/images/kanpur/ganga-barrage.jpg$kkk$,
  $kkk$The Ganga Barrage in Kanpur$kkk$,
  $kkk$Sample post — placeholder image from the site's photo library$kkk$,
  $kkk$kanpur$kkk$, $kkk$travel-experiences$kkk$, array['sample', 'in-the-city']::text[],
  'published', '2026-11-17T09:00:00+05:30', 2, $kkk$Kanpur Ki Kahaani team$kkk$
)
on conflict (slug) do nothing;
