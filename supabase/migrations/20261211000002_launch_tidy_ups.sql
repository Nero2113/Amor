-- Launch prep: tidy-ups left from Phases 7A and 7B.
-- 1. Joining a city from "Somewhere else" (once): only the city you typed, or a city that's already open.
-- 2. Approving a move re-checks the member: still active or paused, and still in the city they asked to leave.
-- 3. Plan a Date refuses a spot outside the city both people live in, even through a crafted request.
-- 4. Reopening a city after a manual close works (and returns true) instead of failing on the launch row.
-- 5. Plus: one "card didn't go through" push per period, however many retries fail.

-- Whether a "Somewhere else" member may join this city: the one they typed, or an open one.
create or replace function public.can_join_city(p_user uuid, p_city text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.cities c where c.id = p_city and c.active)
      or exists (select 1 from public.city_waitlist w where w.user_id = p_user and public.typed_city(w.city_name) = p_city)
$$;
revoke execute on function public.can_join_city(uuid, text) from public, anon;
grant execute on function public.can_join_city(uuid, text) to authenticated;

create or replace function public.protect_profile_city() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') and old.status <> 'onboarding'
     and (new.city_id is distinct from old.city_id or new.area_id is distinct from old.area_id)
     and not (old.city_id = 'elsewhere' and new.city_id <> 'elsewhere' and new.area_id is not null
              and public.can_join_city(new.id, new.city_id)) then
    raise exception 'ask us to move your city' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.admin_decide_move(p_id uuid, p_approve boolean, p_reason text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_staff();
  m public.city_moves;
begin
  if not p_approve and (p_reason is null or p_reason not in ('not_confirmed', 'too_soon', 'other')) then
    raise exception 'choose a reason' using errcode = '23514';
  end if;
  select * into m from public.city_moves where id = p_id for update;
  if m.id is null or m.status <> 'pending' then return false; end if;
  -- The member must still be able to move: not banned or deleting, and still where they asked to move from.
  if p_approve and not exists (select 1 from public.profiles p where p.id = m.user_id
                                and p.status in ('active', 'paused') and p.city_id = m.from_city) then
    update public.city_moves set status = 'cancelled', decided_by = me, decided_at = public.app_now() where id = p_id;
    return false;
  end if;
  if p_approve then
    -- As the database owner, so the members-can't-move rule doesn't apply.
    update public.profiles set city_id = m.to_city, area_id = m.to_area where id = m.user_id;
  end if;
  update public.city_moves
     set status = case when p_approve then 'approved' else 'declined' end,
         reason = case when p_approve then null else p_reason end,
         decided_by = me, decided_at = public.app_now()
   where id = p_id;
  return true;
end $$;

create or replace function public.propose_date(p_match uuid, p_spot uuid, p_times jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  plan uuid;
  n int;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  perform public.lock_match(p_match);
  if not public.can_plan(p_match, me)
     or not exists (select 1 from public.spots s join public.areas sa on sa.id = s.area_id
                     join public.matches m on m.id = p_match
                     join public.profiles pa on pa.id = m.user_a join public.profiles pb on pb.id = m.user_b
                    where s.id = p_spot and s.active and sa.city_id = pa.city_id and sa.city_id = pb.city_id) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  n := case when jsonb_typeof(p_times) = 'array' then jsonb_array_length(p_times) else 0 end;
  if n not between 1 and 3
     or exists (select 1 from jsonb_array_elements(p_times) x
                 where not coalesce(public.date_time_ok((x ->> 'starts_at')::timestamptz, (x ->> 'ends_at')::timestamptz), false))
     or (select count(distinct (x ->> 'starts_at')::timestamptz) from jsonb_array_elements(p_times) x) <> n then
    raise exception 'pick 1 to 3 times in the next 14 days' using errcode = '23514';
  end if;
  -- A date that has happened is done; only an upcoming one blocks a new plan.
  update public.date_plans set status = 'done'
   where match_id = p_match and status = 'set' and ends_at <= public.app_now();
  if exists (select 1 from public.date_plans d where d.match_id = p_match and d.status = 'set') then
    raise exception 'a date is already set' using errcode = 'P0001';
  end if;
  update public.date_plans set status = 'replaced', decided_at = public.app_now()
   where match_id = p_match and status = 'proposed';
  insert into public.date_plans (match_id, proposer, spot_id, status, created_at)
  values (p_match, me, p_spot, 'proposed', public.app_now()) returning id into plan;
  insert into public.date_plan_times (plan_id, position, starts_at, ends_at)
  select plan, row_number() over (order by (x ->> 'starts_at')::timestamptz),
         (x ->> 'starts_at')::timestamptz, (x ->> 'ends_at')::timestamptz
    from jsonb_array_elements(p_times) x;
  return plan;
end $$;

create or replace function public.admin_open_city(p_city text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  perform pg_advisory_xact_lock(hashtext('open_city:' || coalesce(p_city, '')));
  if p_city is null or p_city = 'elsewhere'
     or not exists (select 1 from public.cities where id = p_city and not active) then
    return false;
  end if;
  update public.cities set active = true where id = p_city;
  insert into public.city_launches (city_id, opened_by, opened_at) values (p_city, me, public.app_now())
  on conflict (city_id) do update set opened_by = excluded.opened_by, opened_at = excluded.opened_at;
  insert into public.city_open_pushes (city_id, user_id, typed_only)
  select p_city, p.id, false from public.profiles p
   where p.city_id = p_city and p.status in ('active', 'paused')
  union all
  select p_city, p.id, true from public.city_waitlist w join public.profiles p on p.id = w.user_id
   where p.city_id = 'elsewhere' and p.status in ('active', 'paused') and public.typed_city(w.city_name) = p_city
  on conflict do nothing;
  return true;
end $$;

create or replace function public.plus_tick() returns table (user_id uuid, kind text, ref text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  return query
  with lapsed as (
    update public.plus_memberships m set auto_renew = false, authorization_code = null, card_label = null, updated_at = public.app_now()
     where m.grace_until is not null and m.grace_until <= public.app_now() and m.ends_at <= public.app_now()
       and (m.auto_renew or m.authorization_code is not null)
    returning m.user_id, m.ends_at
  ), due as (
    select l.user_id, 'lapsed'::text as kind, 'plus:' || l.ends_at::text as ref from lapsed l
    union all
    select m.user_id, 'heads_up', 'plus:' || m.ends_at::text from public.plus_memberships m
     where m.auto_renew and m.authorization_code is not null
       and m.ends_at > public.app_now() and m.ends_at <= public.app_now() + interval '3 days'
    union all
    select m.user_id, 'reminder_3d', 'plus:' || m.ends_at::text from public.plus_memberships m
     where not m.auto_renew and m.ends_at > public.app_now() + interval '1 day' and m.ends_at <= public.app_now() + interval '3 days'
    union all
    select m.user_id, 'reminder_1d', 'plus:' || m.ends_at::text from public.plus_memberships m
     where not m.auto_renew and m.ends_at > public.app_now() and m.ends_at <= public.app_now() + interval '1 day'
    union all
    select distinct x.user_id, 'renewal_failed', 'plus:' || m.ends_at::text from public.payments x
      join public.plus_memberships m on m.user_id = x.user_id
     where x.kind = 'plus_renewal' and x.status = 'failed' and x.user_id is not null
  ), sent as (
    insert into public.mixer_pushes (user_id, kind, ref, at)
    select d.user_id, 'plus_' || d.kind, d.ref, now() from due d
    on conflict do nothing
    returning mixer_pushes.user_id, mixer_pushes.kind, mixer_pushes.ref
  )
  select s.user_id, substr(s.kind, 6), s.ref from sent s;
end $$;

-- 6. The staff area shows admin-only pages (organisers, mixers, cities) only to admins.
create or replace function public.i_am_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'admin')
$$;
revoke execute on function public.i_am_admin() from public, anon;
grant execute on function public.i_am_admin() to authenticated;
