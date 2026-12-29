-- Explicit consent for sensitive data (NDPA 2023 s.30; owner 2026-12-22): a member's faith answer and
-- who they're interested in are used to find matches only with their clear OK, recorded with the time.
-- New members give it at sign-up; members who joined before are asked once.

alter table public.consents add column sensitive_at timestamptz;

create or replace function public.needs_sensitive_consent() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.consents c where c.user_id = auth.uid() and c.sensitive_at is null)
$$;

create or replace function public.give_sensitive_consent(p_privacy_version text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_privacy_version is null or char_length(p_privacy_version) not between 1 and 40 then
    raise exception 'bad version' using errcode = '23514';
  end if;
  update public.consents set sensitive_at = public.app_now(), privacy_version = p_privacy_version
   where user_id = auth.uid();
end $$;
revoke execute on function public.needs_sensitive_consent(), public.give_sensitive_consent(text) from public, anon;
grant execute on function public.needs_sensitive_consent(), public.give_sensitive_consent(text) to authenticated;
