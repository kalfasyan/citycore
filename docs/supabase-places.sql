-- "Add a missing place" and "Suggest an edit": suggestions from visitors, and the keeper's review of them.
-- Run this once in the same Supabase project as docs/supabase.sql:
-- Dashboard > SQL Editor > New query > paste > Run. Running it again is safe.
--
-- Who can do what:
-- - Visitors (the public "anon" key) can only ADD a suggestion. It always starts as 'pending'.
--   They can read approved places through the `visitor_places` view, never the table itself,
--   so emails and pending or rejected suggestions stay private.
-- - Reviewers (people signed in whose email is in `place_reviewers`) can read, approve, reject,
--   edit and delete suggestions, on review.html or in the table editor.
-- - Nothing here writes to OpenStreetMap.
-- Works for every city on one site: each row carries the city id.
-- A row is a new place (kind 'new') or an edit to a place the map already shows (kind 'edit'):
-- `target` names that place (osm:node/123, visitor:45, overture:<id>), `was` keeps what the map
-- showed, so the reviewer sees what changed.

create table if not exists public.place_suggestions (
  id             bigint generated always as identity primary key,
  created_at     timestamptz not null default now(),
  city           text not null check (city ~ '^[a-z0-9_-]{1,60}$'),
  name           text not null check (char_length(name) between 2 and 120),
  category       text not null check (category ~ '^[a-z0-9_]{1,60}$'),
  category_label text check (char_length(category_label) <= 160),
  details        text check (char_length(details) <= 1000),
  opening_hours  text check (char_length(opening_hours) <= 200),
  website        text check (char_length(website) <= 300 and website ~* '^https?://'),
  lat            double precision not null check (lat between -90 and 90),
  lon            double precision not null check (lon between -180 and 180),
  link           text check (char_length(link) <= 300),
  contact        text check (char_length(contact) <= 200), -- private: only reviewers see it; wiped 90 days after review
  ip_hash        text,                                      -- for rate limiting only, wiped after a day
  status         text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_at    timestamptz,
  review_note    text check (char_length(review_note) <= 500),
  in_osm         boolean not null default false             -- tick once it is on OpenStreetMap: the map then stops showing our copy
);
-- Edits to places the map already shows (added later: these lines upgrade an older table).
alter table public.place_suggestions add column if not exists kind text not null default 'new';
alter table public.place_suggestions add column if not exists target text;
alter table public.place_suggestions add column if not exists was jsonb;
alter table public.place_suggestions add column if not exists closed boolean not null default false;
alter table public.place_suggestions drop constraint if exists place_suggestions_kind_check;
alter table public.place_suggestions add constraint place_suggestions_kind_check check (
  kind in ('new', 'edit')
  and (kind = 'new' or (target ~ '^[a-z0-9_]+[:@][^[:space:]]{1,190}$' and char_length(target) <= 200))
  and (was is null or (jsonb_typeof(was) = 'object' and pg_column_size(was) <= 2000)));
create index if not exists place_suggestions_target on public.place_suggestions (city, target) where kind = 'edit';
create index if not exists place_suggestions_status on public.place_suggestions (status, created_at desc);
create index if not exists place_suggestions_city on public.place_suggestions (city, status);
create index if not exists place_suggestions_ip_time on public.place_suggestions (ip_hash, created_at);

-- Who may review. Add yourself once (the email you sign in with on review.html):
--   insert into public.place_reviewers (email) values ('you@example.com');
create table if not exists public.place_reviewers (email text primary key);
alter table public.place_reviewers enable row level security; -- no policies: not readable through the API

create or replace function public.is_place_reviewer() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.place_reviewers where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
grant execute on function public.is_place_reviewer() to anon, authenticated;

alter table public.place_suggestions enable row level security;

-- Visitors: add only, and only the columns a visitor fills in.
revoke all on public.place_suggestions from anon;
grant insert (city, name, category, category_label, details, opening_hours, website, lat, lon, link, contact, kind, target, was, closed)
  on public.place_suggestions to anon;
drop policy if exists "visitors can suggest places" on public.place_suggestions;
create policy "visitors can suggest places" on public.place_suggestions
  for insert to anon with check (status = 'pending');

-- Reviewers: everything else.
grant select, update, delete on public.place_suggestions to authenticated;
drop policy if exists "reviewers can read suggestions" on public.place_suggestions;
create policy "reviewers can read suggestions" on public.place_suggestions
  for select to authenticated using (public.is_place_reviewer());
drop policy if exists "reviewers can review suggestions" on public.place_suggestions;
create policy "reviewers can review suggestions" on public.place_suggestions
  for update to authenticated using (public.is_place_reviewer()) with check (public.is_place_reviewer());
drop policy if exists "reviewers can delete suggestions" on public.place_suggestions;
create policy "reviewers can delete suggestions" on public.place_suggestions
  for delete to authenticated using (public.is_place_reviewer());

-- Rate limiting keys: a salted SHA-256 of the visitor's network address. The salt is random,
-- made once in the database and never readable through the API, so the key cannot be turned back
-- into an address by trying every IPv4 address. The keys are wiped after a day (docs/supabase-privacy.sql).
create table if not exists public.rate_salt (id int primary key default 1 check (id = 1), salt text not null default gen_random_uuid()::text);
insert into public.rate_salt (id) values (1) on conflict (id) do nothing;
alter table public.rate_salt enable row level security; -- no policies: not readable through the API
revoke all on public.rate_salt from anon, authenticated;
create or replace function public.rate_key(scope text) returns text
language sql stable security definer set search_path = public as $$
  select encode(sha256(convert_to(
    split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)
    || ':' || scope || ':' || (select salt from public.rate_salt where id = 1), 'UTF8')), 'hex');
$$;
revoke execute on function public.rate_key(text) from public, anon, authenticated;

-- New suggestions: always pending, and at most 20 per address per hour (enough for a keen
-- neighbour, not for a script).
create or replace function public.place_suggestions_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.ip_hash := public.rate_key('places');
  new.status := 'pending';
  new.reviewed_at := null;
  new.review_note := null;
  new.in_osm := false;
  if new.kind is distinct from 'edit' then
    new.kind := 'new'; new.target := null; new.was := null; new.closed := false;
  end if;
  -- An email is required, so the keeper can ask about the place; throwaway inboxes are refused.
  -- The same list as js/temp-email.js (test/suggest.test.js checks they match).
  new.contact := nullif(btrim(new.contact), '');
  if new.contact is null or new.contact !~* '^[^[:space:]@]+@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$' then
    raise exception 'A working email address is needed.' using errcode = 'P0001';
  end if;
  if exists (select 1 from unnest(array[
    '10minutemail.com', '10minutemail.net', '1secmail.com', '1secmail.net', '1secmail.org', '20minutemail.com',
    'burnermail.io', 'discard.email', 'dispostable.com', 'dropmail.me', 'emailondeck.com', 'emailfake.com',
    'fakeinbox.com', 'getairmail.com', 'getnada.com', 'grr.la', 'guerrillamail.biz', 'guerrillamail.com',
    'guerrillamail.de', 'guerrillamail.info', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamailblock.com', 'harakirimail.com',
    'inboxkitten.com', 'jetable.org', 'mail-temp.com', 'mailcatch.com', 'maildrop.cc', 'mailinator.com',
    'mailinator.net', 'mailinator.org', 'mailnesia.com', 'mintemail.com', 'minuteinbox.com', 'moakt.com',
    'mohmal.com', 'mytemp.email', 'nada.email', 'pokemail.net', 'sharklasers.com', 'spam4.me',
    'spambog.com', 'spamgourmet.com', 'temp-mail.io', 'temp-mail.org', 'tempail.com', 'tempmail.com',
    'tempmail.net', 'tempmailo.com', 'tempr.email', 'throwawaymail.com', 'tmail.ws', 'tmpmail.net',
    'tmpmail.org', 'trash-mail.com', 'trashmail.com', 'trashmail.de', 'trashmail.net', 'wegwerfmail.de',
    'yopmail.com', 'yopmail.fr', 'yopmail.net'
  ]) d where lower(split_part(new.contact, '@', 2)) = d or lower(split_part(new.contact, '@', 2)) like '%.' || d) then
    raise exception 'Please use an email address you keep, not a temporary one.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.place_suggestions where ip_hash = new.ip_hash and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many suggestions from this address. Please try again later.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists place_suggestions_guard on public.place_suggestions;
create trigger place_suggestions_guard before insert on public.place_suggestions
  for each row execute function public.place_suggestions_guard();

-- Note when a suggestion was reviewed.
create or replace function public.place_suggestions_reviewed() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status then
    new.reviewed_at := case when new.status = 'pending' then null else now() end;
  end if;
  return new;
end $$;
drop trigger if exists place_suggestions_reviewed on public.place_suggestions;
create trigger place_suggestions_reviewed before update on public.place_suggestions
  for each row execute function public.place_suggestions_reviewed();

-- What the map shows: approved places that are not on OpenStreetMap yet, without private columns.
-- The view runs as its owner, so visitors see these columns and these rows only.
create or replace view public.visitor_places as
  select id, city, created_at, reviewed_at, name, category, category_label, details, opening_hours, website, lat, lon
  from public.place_suggestions
  where status = 'approved' and not in_osm and kind = 'new';
grant select on public.visitor_places to anon, authenticated;

-- Approved edits that are not fixed at the source yet (on OpenStreetMap, or in the visitor's place):
-- the map shows them in the place's popup until the keeper ticks "Fixed on OSM now".
create or replace view public.visitor_edits as
  select id, city, target, reviewed_at, name, category, category_label, opening_hours, website, closed, was,
         lat, lon -- where the place was: finds an Overture place again if Overture gives it a new id
  from public.place_suggestions
  where status = 'approved' and not in_osm and kind = 'edit';
grant select on public.visitor_edits to anon, authenticated;
