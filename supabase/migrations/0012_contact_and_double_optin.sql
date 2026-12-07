-- v14: Contact & Feedback form + newsletter double opt-in.

-- Messages from the Contact & Feedback form. Written only by the server (service role);
-- the team reads them in Supabase (Table editor) or the admin; visitors can't read anything.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  email text not null check (email = lower(email) and position('@' in email) > 1),
  phone text,
  kind text not null check (kind in ('feedback', 'query', 'appreciation', 'suggestion')),
  message text not null check (char_length(message) between 5 and 2000),
  page text,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
drop policy if exists "admin reads contact messages" on public.contact_messages;
create policy "admin reads contact messages" on public.contact_messages for select using (public.is_admin());
create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);

-- Subscribers: new sign-up places, and double opt-in (only confirmed addresses get newsletters).
alter table public.subscribers drop constraint if exists subscribers_source_check;
alter table public.subscribers add constraint subscribers_source_check
  check (source in ('home_popup', 'home_band', 'blog', 'contact', 'footer'));
alter table public.subscribers add column if not exists confirmed_at timestamptz;
alter table public.subscribers add column if not exists confirmation_sent_at timestamptz;
create index if not exists subscribers_confirmed_idx on public.subscribers (confirmed_at) where unsubscribed_at is null;
