-- Timed jobs from Supabase (owner chose Vercel's free plan for testing, 2026-12-22; its own scheduler
-- runs only once a day). pg_cron runs call_app_job() on Amor's usual schedules; pg_net calls the app's
-- POST /api/jobs/<name> with the job password. The app address and password live in Supabase Vault as
-- `amor_app_url` and `amor_cron_secret` (set by the owner in the SQL editor; never in this repository).
-- Until both are set, nothing is called. Where pg_cron / pg_net / Vault aren't installed (the local test
-- database) the schedules are skipped.

create or replace function public.amor_job_names() returns text[]
language sql immutable as $$
  select array['expire-matches','date-reminders','mixers','cities','plus','date-night','erase-accounts']
$$;

create or replace function public.call_app_job(p_name text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  base text;
  secret text;
begin
  if not (p_name = any (public.amor_job_names())) then
    raise exception 'unknown job' using errcode = '22023';
  end if;
  if to_regclass('vault.decrypted_secrets') is null or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then
    return false;
  end if;
  execute $q$select decrypted_secret from vault.decrypted_secrets where name = 'amor_app_url'$q$ into base;
  execute $q$select decrypted_secret from vault.decrypted_secrets where name = 'amor_cron_secret'$q$ into secret;
  if base is null or secret is null or char_length(secret) < 32 then
    return false;
  end if;
  execute $q$select net.http_post(url := $1, body := '{}'::jsonb,
            headers := jsonb_build_object('Authorization', 'Bearer ' || $2, 'Content-Type', 'application/json'),
            timeout_milliseconds := 55000)$q$
    using rtrim(base, '/') || '/api/jobs/' || p_name, secret;
  return true;
end $$;
revoke execute on function public.call_app_job(text) from public, anon, authenticated;

-- The same schedules Netlify used (UTC).
do $$
declare j record;
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    return;
  end if;
  create extension if not exists pg_cron;
  create extension if not exists pg_net with schema extensions;
  for j in select * from (values
      ('amor-expire-matches', '*/15 * * * *', 'expire-matches'),
      ('amor-date-reminders', '*/15 * * * *', 'date-reminders'),
      ('amor-mixers',         '*/5 * * * *',  'mixers'),
      ('amor-cities',         '*/5 * * * *',  'cities'),
      ('amor-plus',           '0 * * * *',    'plus'),
      ('amor-date-night',     '0 18 * * 5',   'date-night'),
      ('amor-erase-accounts', '15 2 * * *',   'erase-accounts')) as t(job, schedule, name)
  loop
    perform cron.schedule(j.job, j.schedule, format('select public.call_app_job(%L)', j.name));
  end loop;
end $$;
