-- Migration: reports per city. Run this ONCE in a project made with an older docs/supabase.sql
-- (before reports had a `city` column), BEFORE deploying a site whose js/report.js sends `city`.
-- Dashboard > SQL Editor > New query > paste > Run. Safe to run twice.
--
-- 1. Every report gets the id of the city it is about. Rows already there came from the site's
--    only city until now: set that id below if your first city is not 'leuven'.
-- 2. The coordinate checks no longer assume one city's box.
-- 3. The counts and comments the map reads are per city.

alter table public.reports add column if not exists city text;
update public.reports set city = 'leuven' where city is null; -- ✏️ your first city's id
alter table public.reports alter column city set not null;
alter table public.reports drop constraint if exists reports_city_check;
alter table public.reports add constraint reports_city_check check (city ~ '^[a-z0-9_-]{1,60}$');

alter table public.reports drop constraint if exists reports_lat_check;
alter table public.reports drop constraint if exists reports_lon_check;
alter table public.reports add constraint reports_lat_check check (lat between -90 and 90);
alter table public.reports add constraint reports_lon_check check (lon between -180 and 180);

drop index if exists public.reports_item;
create index if not exists reports_item on public.reports (city, item);

-- The views gain a first column, which "create or replace" cannot do: drop and make them again.
drop view if exists public.report_counts;
drop view if exists public.report_comments;
create view public.report_counts as
  select city, item, count(*)::int as reports, count(*) filter (where coalesce(details, '') <> '')::int as comments
  from public.reports where not hidden group by city, item;
create view public.report_comments as
  select city, item, created_at, kind, details
  from public.reports where not hidden and coalesce(details, '') <> '';
grant select on public.report_counts, public.report_comments to anon;
