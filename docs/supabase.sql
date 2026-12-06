-- Mistake reports, "Me too" votes and comments, for every city on one site (each row carries the city id).
-- Run this once in your Supabase project: Dashboard > SQL Editor > New query > paste > Run.
-- Visitors (the public "anon" key) can only add reports and read counts and comments.
-- They cannot read the table itself, so emails stay private, and they cannot edit or delete.

create table if not exists public.reports (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  city       text not null check (city ~ '^[a-z0-9_-]{1,60}$'), -- the city id (cities/<id>/)
  item       text not null check (char_length(item) between 1 and 200),
  kind       text not null check (kind in ('Wrong or outdated', 'Something is missing', 'In the wrong place', 'Something else', 'Me too')),
  layer      text check (char_length(layer) <= 200),
  shown      text check (char_length(shown) <= 400),
  details    text check (char_length(details) <= 1000),
  lat        double precision check (lat between -90 and 90),
  lon        double precision check (lon between -180 and 180),
  link       text check (char_length(link) <= 300),
  contact    text check (char_length(contact) <= 200),
  ip_hash    text,                          -- for rate limiting only, wiped after a day; the address itself is not stored
  hidden     boolean not null default false -- tick this in the table editor to hide spam or abuse
);
create index if not exists reports_item on public.reports (city, item);
create index if not exists reports_ip_time on public.reports (ip_hash, created_at);

alter table public.reports enable row level security;
-- Newer Supabase projects give the public role no table rights by default: allow adding rows only.
grant insert on public.reports to anon;
drop policy if exists "visitors can add reports" on public.reports;
create policy "visitors can add reports" on public.reports
  for insert to anon with check (hidden = false);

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

-- Gentle rate limit: at most 30 reports per address per 10 minutes, so a shared campus or
-- office network still fits. One "Me too" per item is enforced per browser by the map itself;
-- doing it per address would block everyone behind the same network.
create or replace function public.reports_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.ip_hash := public.rate_key('reports');
  new.hidden := false;
  if (select count(*) from public.reports where ip_hash = new.ip_hash and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Too many reports from this address. Please try again later.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists reports_guard on public.reports;
create trigger reports_guard before insert on public.reports for each row execute function public.reports_guard();

-- What the map reads, per city. These views run as their owner, so visitors see only these columns.
create or replace view public.report_counts as
  select city, item, count(*)::int as reports, count(*) filter (where coalesce(details, '') <> '')::int as comments
  from public.reports where not hidden group by city, item;

create or replace view public.report_comments as
  select city, item, created_at, kind, details
  from public.reports where not hidden and coalesce(details, '') <> '';

grant select on public.report_counts, public.report_comments to anon;
