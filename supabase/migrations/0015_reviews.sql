-- v16: visitor reviews & ratings for places, food spots and stays. Safe to run more than once.
--
-- Who can do what (Row Level Security):
--   visitors (anon)  read only APPROVED reviews, through the public_reviews view (no email column)
--                    and the review_stats view. They never write directly: the website's server
--                    validates every submission (spam/bad-word checks, honeypot, rate limit) and
--                    inserts it with the service-role key, always as 'pending'.
--   admins           read everything and approve / reject / delete (Admin → Reviews).

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('place', 'food', 'stay')),
  item_id text not null check (item_id ~ '^[a-z0-9-]{1,80}$'),
  name text not null check (char_length(name) between 2 and 60),
  email text not null check (email = lower(email) and position('@' in email) > 1),
  rating smallint not null check (rating between 1 and 5),
  title text check (title is null or char_length(title) <= 100),
  body text not null check (char_length(body) between 20 and 1000),
  visited_month text check (visited_month is null or visited_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  -- the language the visitor wrote in (the site language they were using): shown as written
  lang text not null default 'en' check (lang in ('en', 'hi', 'bho', 'ur')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  helpful integer not null default 0 check (helpful >= 0),
  created_at timestamptz not null default now(),
  moderated_at timestamptz,
  -- one review per email per item
  unique (item_type, item_id, email)
);
create index if not exists reviews_item_idx on public.reviews (item_type, item_id, status);
create index if not exists reviews_status_idx on public.reviews (status, created_at desc);

alter table public.reviews enable row level security;
drop policy if exists "admin reads reviews" on public.reviews;
create policy "admin reads reviews" on public.reviews for select to authenticated using (public.is_admin());
drop policy if exists "admin moderates reviews" on public.reviews;
create policy "admin moderates reviews" on public.reviews for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin deletes reviews" on public.reviews;
create policy "admin deletes reviews" on public.reviews for delete to authenticated using (public.is_admin());

-- Public, approved-only views. They run with the owner's rights (so anon needs no policy on the
-- table) and never expose the email address.
create or replace view public.public_reviews with (security_barrier) as
  select id, item_type, item_id, name, rating, title, body, visited_month, lang, helpful, created_at
  from public.reviews where status = 'approved';
create or replace view public.review_stats with (security_barrier) as
  select item_type, item_id,
         count(*)::int as count,
         round(avg(rating)::numeric, 2)::float8 as average,
         count(*) filter (where rating = 5)::int as r5,
         count(*) filter (where rating = 4)::int as r4,
         count(*) filter (where rating = 3)::int as r3,
         count(*) filter (where rating = 2)::int as r2,
         count(*) filter (where rating = 1)::int as r1
  from public.reviews where status = 'approved'
  group by item_type, item_id;
-- Read-only: these simple views would otherwise be auto-updatable with the owner's rights.
revoke all on public.public_reviews, public.review_stats from public, anon, authenticated;
grant select on public.public_reviews, public.review_stats to anon, authenticated;

-- "Helpful 👍": one vote per visitor per review. `visitor` is a SHA-256 hash of a random
-- first-party cookie id (no IP, no account). No policies: only the function below writes it.
create table if not exists public.review_helpful_votes (
  review_id uuid not null references public.reviews (id) on delete cascade,
  visitor text not null check (char_length(visitor) = 64),
  created_at timestamptz not null default now(),
  primary key (review_id, visitor)
);
alter table public.review_helpful_votes enable row level security;

-- Returns the new count, or null when the review isn't approved. Called by the server (service role).
create or replace function public.vote_review_helpful(p_review uuid, p_visitor text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new int;
  v_count int;
begin
  if p_visitor is null or char_length(p_visitor) <> 64 then
    raise exception 'invalid visitor';
  end if;
  if not exists (select 1 from reviews where id = p_review and status = 'approved') then
    return null;
  end if;
  insert into review_helpful_votes (review_id, visitor) values (p_review, p_visitor) on conflict do nothing;
  get diagnostics v_new = row_count;
  if v_new > 0 then
    update reviews set helpful = helpful + 1 where id = p_review returning helpful into v_count;
  else
    select helpful into v_count from reviews where id = p_review;
  end if;
  return v_count;
end;
$$;
revoke all on function public.vote_review_helpful(uuid, text) from public, anon, authenticated;
grant execute on function public.vote_review_helpful(uuid, text) to service_role;

-- The optional "send me the newsletter" tickbox on the review form joins the same list.
alter table public.subscribers drop constraint if exists subscribers_source_check;
alter table public.subscribers add constraint subscribers_source_check
  check (source in ('home_popup', 'home_band', 'blog', 'contact', 'footer', 'review'));
