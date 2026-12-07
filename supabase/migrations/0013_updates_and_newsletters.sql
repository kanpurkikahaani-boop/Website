-- v14: Daily Updates (news, events, festivals, travel alerts) + newsletter send log.

create table if not exists public.updates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 140),
  summary text not null check (char_length(summary) between 3 and 600),
  category text not null default 'news' check (category in ('news', 'event', 'festival', 'travel-alert')),
  city text check (city in ('kanpur', 'lucknow', 'agra', 'prayagraj', 'varanasi', 'ayodhya')),
  -- where the email/feed links to: a page on our site (/events?city=lucknow) or https://…
  link text,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.updates enable row level security;
drop policy if exists "public reads published updates" on public.updates;
create policy "public reads published updates" on public.updates for select using (published_at <= now() or public.is_admin());
drop policy if exists "admin writes updates" on public.updates;
create policy "admin writes updates" on public.updates for all using (public.is_admin()) with check (public.is_admin());
create index if not exists updates_published_idx on public.updates (published_at desc);

-- One row per newsletter sent (blog email or daily digest); `ref` makes each send happen once.
create table if not exists public.newsletter_sends (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('blog', 'digest')),
  ref text not null,
  subject text not null,
  recipients integer not null default 0,
  failed integer not null default 0,
  created_at timestamptz not null default now(),
  unique (kind, ref)
);
alter table public.newsletter_sends enable row level security;
drop policy if exists "admin reads newsletter sends" on public.newsletter_sends;
create policy "admin reads newsletter sends" on public.newsletter_sends for select using (public.is_admin());

-- Blog posts: when the "new blog" email went out. Existing posts count as already sent,
-- so turning email on never blasts old posts.
alter table public.posts add column if not exists emailed_at timestamptz;
update public.posts set emailed_at = coalesce(published_at, now()) where status = 'published' and emailed_at is null;
