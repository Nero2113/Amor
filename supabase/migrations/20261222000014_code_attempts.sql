-- Guessing the sign-in code (owner's video, 2026-12-22): after 5 wrong codes for an email within
-- 15 minutes, Amor's sign-in stops checking codes for it (the member asks for a new code). Only the
-- server (service role) reads or writes this; emails are kept only as a SHA-256 hash.

create table public.code_attempts (
  email_hash text primary key,
  window_start timestamptz not null,
  failures int not null default 0
);
alter table public.code_attempts enable row level security; -- no member policies

create or replace function public.email_hash(p_email text) returns text
language sql immutable as $$ select encode(sha256(convert_to(lower(btrim(p_email)), 'UTF8')), 'hex') $$;

create or replace function public.code_tries_left(p_email text) returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, 5 - coalesce((
    select a.failures from public.code_attempts a
     where a.email_hash = public.email_hash(p_email)
       and a.window_start > public.app_now() - interval '15 minutes'), 0))::int
$$;

create or replace function public.note_code_result(p_email text, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
declare h text := public.email_hash(p_email);
begin
  if p_ok then
    delete from public.code_attempts where email_hash = h;
    return;
  end if;
  insert into public.code_attempts (email_hash, window_start, failures) values (h, public.app_now(), 1)
  on conflict (email_hash) do update set
    failures = case when code_attempts.window_start > public.app_now() - interval '15 minutes'
                    then code_attempts.failures + 1 else 1 end,
    window_start = case when code_attempts.window_start > public.app_now() - interval '15 minutes'
                        then code_attempts.window_start else public.app_now() end;
end $$;

revoke execute on function public.code_tries_left(text), public.note_code_result(text, boolean)
  from public, anon, authenticated;
grant execute on function public.code_tries_left(text), public.note_code_result(text, boolean) to service_role;
