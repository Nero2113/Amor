-- Phase 2 security review fixes.
--
-- 1. Members may only make the status changes the app offers. Before this, "onboarding ->
--    paused -> active" skipped the onboarding rules (consent, 3 prompts, 2 photos), and the
--    login token was marked onboarded on the way.
create or replace function public.check_profile_settings() returns trigger
language plpgsql as $$
begin
  if current_user not in ('authenticated', 'anon') or tg_op <> 'UPDATE' then
    return new;
  end if;
  if new.status is distinct from old.status and not (
       (old.status = 'onboarding' and new.status = 'active')          -- finish (rules in check_profile_onboarding)
    or (old.status = 'active' and new.status = 'paused')              -- pause
    or (old.status = 'paused' and new.status = 'active')              -- resume
    or (old.status in ('active', 'paused') and new.status = 'pending_deletion')  -- delete
    or (old.status = 'pending_deletion' and new.status = old.status_before_deletion)  -- undo
  ) then
    raise exception 'that status change isn''t allowed' using errcode = '23514';
  end if;
  if new.status = 'pending_deletion' and old.status <> 'pending_deletion' then
    new.deletion_requested_at := public.app_now();
    new.status_before_deletion := old.status;
  elsif old.status = 'pending_deletion' and new.status <> 'pending_deletion' then
    new.deletion_requested_at := null;
    new.status_before_deletion := null;
  elsif new.deletion_requested_at is distinct from old.deletion_requested_at
     or new.status_before_deletion is distinct from old.status_before_deletion then
    raise exception 'the deletion date is set by asking to delete' using errcode = '23514';
  end if;
  return new;
end $$;

-- 2. Other members see only what the app shows: no exact birthday, no bookkeeping.
--    Row security still decides WHICH rows; these grants decide WHICH COLUMNS.
revoke select on public.profiles from anon, authenticated;
grant select (id, first_name, gender, interested_in, city_id, area_id, status, verification_status)
  on public.profiles to authenticated;

-- A member's own full row (birthday, onboarding step, deletion details).
create or replace function public.my_profile() returns setof public.profiles
language sql stable security definer set search_path = public as $$
  select * from public.profiles where id = auth.uid()
$$;

-- Someone's age in whole years (Lagos time), only for yourself or people you may see.
create or replace function public.person_age(pid uuid) returns integer
language sql stable security definer set search_path = public as $$
  select extract(year from age((public.app_now() at time zone 'Africa/Lagos')::date, p.dob))::integer
    from public.profiles p
   where p.id = pid
     and (pid = auth.uid() or (public.can_see_people(auth.uid()) and public.is_visible_profile(pid)))
$$;

revoke execute on function public.my_profile(), public.person_age(uuid) from public, anon;
grant execute on function public.my_profile(), public.person_age(uuid) to authenticated;
