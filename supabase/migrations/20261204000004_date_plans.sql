-- Phase 6A, task 4: date plans. In a live chat, one person proposes a spot and up to 3 times; the
-- other picks one and the date is set. Either can cancel. One active plan per chat. Rules live here;
-- members never write these tables directly.
-- Owner decisions (2026-12-02): if the chat ends by block or report after a date is set, the person
-- who blocked or reported keeps their own (read-only) card and still gets "Home safe?"; a banned or
-- suspended person gets nothing. Reports keep a copy of the plan. Plans are deleted 30 days after.

create table public.date_plans (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  proposer uuid not null references public.profiles (id) on delete cascade,
  spot_id uuid not null references public.spots (id),
  status text not null check (status in ('proposed', 'set', 'cancelled', 'lapsed', 'replaced')),
  chosen int check (chosen between 1 and 3),
  spot_changed boolean not null default false,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  ends_at timestamptz
);
create unique index date_plans_one_active on public.date_plans (match_id) where status in ('proposed', 'set');
create table public.date_plan_times (
  plan_id uuid not null references public.date_plans (id) on delete cascade,
  position int not null check (position between 1 and 3),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  primary key (plan_id, position)
);
alter table public.date_plans enable row level security;       -- no member policies: functions only
alter table public.date_plan_times enable row level security;

-- A start within the next 14 days (Lagos), on the half hour, between 07:00 and 22:00; 1 to 6 hours.
create or replace function public.date_time_ok(starts_at timestamptz, ends_at timestamptz) returns boolean
language sql stable set search_path = public as $$
  select starts_at > public.app_now()
     and starts_at <= public.app_now() + interval '14 days'
     and extract(second from starts_at) = 0
     and extract(minute from starts_at at time zone 'Africa/Lagos') in (0, 30)
     and (extract(hour from starts_at at time zone 'Africa/Lagos') * 60
          + extract(minute from starts_at at time zone 'Africa/Lagos')) between 7 * 60 and 22 * 60
     and ends_at - starts_at between interval '60 minutes' and interval '360 minutes'
$$;

-- The other person in a match, or null if `me` isn't in it (or the other person was erased).
create or replace function public.match_other(p_match uuid, me uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select o.id from public.matches m
    join public.profiles o on o.id = case when m.user_a = me then m.user_b else m.user_a end
   where m.id = p_match and me in (m.user_a, m.user_b)
$$;

-- Can `viewer` see this plan? In a live chat; or, for a set date, after the viewer blocked or
-- reported the other person. Never while the viewer is banned or suspended.
create or replace function public.plan_visible(p_plan uuid, viewer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.date_plans d
      join public.profiles v on v.id = viewer
     where d.id = p_plan
       and v.status <> 'banned'
       and (v.suspended_until is null or v.suspended_until <= public.app_now())
       and public.match_other(d.match_id, viewer) is not null
       and (public.chat_visible(d.match_id, viewer)
            or (d.status = 'set' and (
                  exists (select 1 from public.blocks b
                           where b.blocker = viewer and b.blocked = public.match_other(d.match_id, viewer))
                  or exists (select 1 from public.reports r
                              where r.reporter = viewer and r.reported = public.match_other(d.match_id, viewer)))))
  )
$$;

-- Can `me` act on plans in this match right now (live chat, other person still here)?
create or replace function public.can_plan(p_match uuid, me uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select me is not null and public.match_other(p_match, me) is not null and public.chat_visible(p_match, me)
$$;

create or replace function public.lock_match(p_match uuid) returns void
language sql set search_path = public as $$
  select pg_advisory_xact_lock(hashtextextended(least(m.user_a, m.user_b)::text || greatest(m.user_a, m.user_b)::text, 0))
    from public.matches m where m.id = p_match
$$;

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
     or not exists (select 1 from public.spots s where s.id = p_spot and s.active) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  n := case when jsonb_typeof(p_times) = 'array' then jsonb_array_length(p_times) else 0 end;
  if n not between 1 and 3
     or exists (select 1 from jsonb_array_elements(p_times) x
                 where not public.date_time_ok((x ->> 'starts_at')::timestamptz, (x ->> 'ends_at')::timestamptz))
     or (select count(distinct (x ->> 'starts_at')::timestamptz) from jsonb_array_elements(p_times) x) <> n then
    raise exception 'pick 1 to 3 times in the next 14 days' using errcode = '23514';
  end if;
  if exists (select 1 from public.date_plans d where d.match_id = p_match and d.status = 'set') then
    raise exception 'a date is already set' using errcode = 'P0001';
  end if;
  -- Suggest changes: a new proposal replaces the current one.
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

create or replace function public.pick_date_time(p_plan uuid, p_position int) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  d public.date_plans;
  t public.date_plan_times;
begin
  select * into d from public.date_plans where id = p_plan;
  if d.id is null then raise exception 'not available' using errcode = 'P0002'; end if;
  perform public.lock_match(d.match_id);
  select * into d from public.date_plans where id = p_plan;  -- re-read under the lock
  select * into t from public.date_plan_times where plan_id = p_plan and position = p_position;
  if me is null or d.status <> 'proposed' or d.proposer = me or not public.can_plan(d.match_id, me)
     or t.plan_id is null or t.starts_at <= public.app_now() then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  update public.date_plans set status = 'set', chosen = p_position, ends_at = t.ends_at, decided_at = public.app_now()
   where id = p_plan;
  -- A set date keeps the match alive, like a first message (the 72-hour rule can't end it).
  update public.matches set first_message_at = coalesce(first_message_at, public.app_now()) where id = d.match_id;
end $$;

create or replace function public.cancel_date(p_plan uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  d public.date_plans;
begin
  select * into d from public.date_plans where id = p_plan;
  if d.id is null then raise exception 'not available' using errcode = 'P0002'; end if;
  perform public.lock_match(d.match_id);
  select * into d from public.date_plans where id = p_plan;
  if me is null or d.status not in ('proposed', 'set') or not public.can_plan(d.match_id, me) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  update public.date_plans set status = 'cancelled', decided_at = public.app_now() where id = p_plan;
end $$;

-- The plan to show in a chat (the active one, or the blocker's kept set date).
create or replace function public.my_date_plan(p_match uuid)
returns table (id uuid, status text, proposer_is_me boolean, spot_id uuid, spot_name text, spot_kind text,
               spot_address text, spot_lat numeric, spot_lng numeric, area_name text, my_minutes int,
               their_minutes int, other_name text, times jsonb, chosen int, spot_changed boolean, can_act boolean)
language sql stable security definer set search_path = public as $$
  select d.id, d.status, d.proposer = auth.uid(), s.id, s.name, s.kind, s.address, s.lat, s.lng, a.name,
    public.trip_minutes(me.area_id, s.area_id), public.trip_minutes(o.area_id, s.area_id), o.first_name,
    (select jsonb_agg(jsonb_build_object('position', t.position, 'starts_at', t.starts_at, 'ends_at', t.ends_at)
                      order by t.position) from public.date_plan_times t where t.plan_id = d.id),
    d.chosen, d.spot_changed, public.can_plan(d.match_id, auth.uid())
  from public.date_plans d
  join public.spots s on s.id = d.spot_id
  join public.areas a on a.id = s.area_id
  join public.profiles me on me.id = auth.uid()
  join public.profiles o on o.id = public.match_other(d.match_id, auth.uid())
  where d.match_id = p_match and d.status in ('proposed', 'set') and public.plan_visible(d.id, auth.uid())
  order by d.created_at desc
  limit 1
$$;

-- Reports keep a copy of the latest date plan with the reported person (owner decision).
create table public.report_date_context (
  report_id uuid not null references public.reports (id) on delete cascade,
  spot_name text not null,
  spot_address text,
  status text not null,
  starts_at timestamptz,
  ends_at timestamptz
);
alter table public.report_date_context enable row level security;
create policy "staff read" on public.report_date_context for select to authenticated using (public.is_staff(auth.uid()));

create or replace function public.copy_date_to_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.match_id is not null then
    insert into public.report_date_context (report_id, spot_name, spot_address, status, starts_at, ends_at)
    select new.id, s.name, s.address, d.status, t.starts_at, t.ends_at
      from public.date_plans d
      join public.spots s on s.id = d.spot_id
      left join public.date_plan_times t on t.plan_id = d.id and t.position = coalesce(d.chosen, 1)
     where d.match_id = new.match_id
     order by d.created_at desc
     limit 1;
  end if;
  return new;
end $$;
create trigger reports_copy_date after insert on public.reports
  for each row execute function public.copy_date_to_report();

-- 30 days after the date (or after a cancel, lapse or replace), unless an open report needs it.
create or replace function public.cleanup_date_plans() returns int
language sql security definer set search_path = public as $$
  with gone as (
    delete from public.date_plans d
     where coalesce(case when d.status = 'set' then d.ends_at end, d.decided_at, d.created_at)
           < public.app_now() - interval '30 days'
       and d.status <> 'proposed'
       and not exists (select 1 from public.reports r where r.match_id = d.match_id and r.status = 'open')
    returning 1
  )
  select count(*)::int from gone
$$;

revoke execute on function public.date_time_ok(timestamptz, timestamptz), public.match_other(uuid, uuid),
  public.plan_visible(uuid, uuid), public.can_plan(uuid, uuid), public.lock_match(uuid),
  public.cleanup_date_plans(), public.copy_date_to_report() from public, anon, authenticated;
revoke execute on function public.propose_date(uuid, uuid, jsonb), public.pick_date_time(uuid, int),
  public.cancel_date(uuid), public.my_date_plan(uuid) from public, anon;
grant execute on function public.propose_date(uuid, uuid, jsonb), public.pick_date_time(uuid, int),
  public.cancel_date(uuid), public.my_date_plan(uuid) to authenticated;
grant execute on function public.cleanup_date_plans() to service_role;
