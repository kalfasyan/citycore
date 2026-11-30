-- Privacy housekeeping: keep visitors' emails and rate-limit keys only as long as they are needed.
-- Run this once AFTER docs/supabase.sql and/or docs/supabase-places.sql, in the same Supabase project:
-- Dashboard > SQL Editor > New query > paste > Run. Running it again is safe.
--
-- What it removes, every night (the promises made in privacy.html; change both together):
-- - rate-limit keys (ip_hash) older than 1 day: the limits only look back 1 hour;
-- - emails on reports ("Report a mistake") older than 6 months;
-- - emails on place suggestions 90 days after they were approved or rejected
--   (pending ones keep theirs until someone reviews them);
-- - rejected place suggestions, whole, 90 days after they were rejected.
-- Approved places and edits stay: they are what the map shows, and they no longer carry an email.
--
-- The nightly run needs the pg_cron extension: Dashboard > Database > Extensions > pg_cron > Enable,
-- then run this file again. Without it, run `select public.privacy_cleanup();` by hand now and then.

create or replace function public.privacy_cleanup() returns void
language plpgsql security definer set search_path = public as $$
begin
  if to_regclass('public.reports') is not null then
    update public.reports set ip_hash = null where ip_hash is not null and created_at < now() - interval '1 day';
    update public.reports set contact = null where contact is not null and created_at < now() - interval '6 months';
  end if;
  if to_regclass('public.place_suggestions') is not null then
    update public.place_suggestions set ip_hash = null where ip_hash is not null and created_at < now() - interval '1 day';
    update public.place_suggestions set contact = null
      where contact is not null and status <> 'pending' and reviewed_at < now() - interval '90 days';
    delete from public.place_suggestions where status = 'rejected' and reviewed_at < now() - interval '90 days';
  end if;
end $$;
revoke execute on function public.privacy_cleanup() from public, anon, authenticated;

-- Someone asks to have their data removed ("right to erasure"): run, with their address,
--   select public.forget_email('them@example.com');
-- It wipes that email from every report and suggestion and returns how many rows it touched.
-- What they wrote about a place stays, now without anything that points to them.
create or replace function public.forget_email(addr text) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; m int;
begin
  if to_regclass('public.reports') is not null then
    update public.reports set contact = null where lower(btrim(contact)) = lower(btrim(addr));
    get diagnostics m = row_count; n := n + m;
  end if;
  if to_regclass('public.place_suggestions') is not null then
    update public.place_suggestions set contact = null where lower(btrim(contact)) = lower(btrim(addr));
    get diagnostics m = row_count; n := n + m;
  end if;
  return n;
end $$;
revoke execute on function public.forget_email(text) from public, anon, authenticated;

-- Nightly at 03:17 UTC, when pg_cron is enabled.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'citycore-privacy-cleanup';
    perform cron.schedule('citycore-privacy-cleanup', '17 3 * * *', 'select public.privacy_cleanup()');
    raise notice 'Scheduled citycore-privacy-cleanup every night at 03:17 UTC.';
  else
    raise notice 'pg_cron is not enabled: enable it (Database > Extensions) and run this file again, or run select public.privacy_cleanup(); by hand.';
  end if;
end $$;

-- Clean up once right away.
select public.privacy_cleanup();
