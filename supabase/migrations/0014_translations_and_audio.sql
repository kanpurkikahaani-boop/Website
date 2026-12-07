-- v14: machine translations (Google Cloud Translation) for site text and blogs, + blog audio files.

-- Every English sentence on the site → its Hindi / Bhojpuri / Urdu translation.
-- `key` = textKey(english) (src/i18n/hash.ts). edited = corrected by hand (never overwritten).
create table if not exists public.content_translations (
  lang text not null check (lang in ('hi', 'bho', 'ur')),
  key text not null,
  source text not null,
  text text not null,
  edited boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (lang, key)
);
alter table public.content_translations enable row level security;
drop policy if exists "public reads content translations" on public.content_translations;
create policy "public reads content translations" on public.content_translations for select using (true);
drop policy if exists "admin writes content translations" on public.content_translations;
create policy "admin writes content translations" on public.content_translations for all using (public.is_admin()) with check (public.is_admin());

-- One translated version of each blog per language: the body HTML (formatting kept) plus a
-- dictionary for every other text on the post page (title, standfirst, boxes, glossary…).
create table if not exists public.post_translations (
  post_id uuid not null references public.posts (id) on delete cascade,
  lang text not null check (lang in ('hi', 'bho', 'ur')),
  title text not null,
  standfirst text,
  excerpt text,
  html text not null,
  dict jsonb not null default '{}'::jsonb,
  source_hash text not null,
  edited boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (post_id, lang)
);
alter table public.post_translations enable row level security;
drop policy if exists "public reads translations of published posts" on public.post_translations;
create policy "public reads translations of published posts" on public.post_translations for select
  using (exists (select 1 from public.posts p where p.id = post_id and p.status = 'published' and p.published_at <= now()) or public.is_admin());
drop policy if exists "admin writes post translations" on public.post_translations;
create policy "admin writes post translations" on public.post_translations for all using (public.is_admin()) with check (public.is_admin());

-- Optional recorded / generated audio for a blog (the audiobook player plays it instead of the browser voice).
alter table public.posts add column if not exists audio_url text;
