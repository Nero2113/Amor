-- Phase 6A final review fixes.
-- 1. A date that has happened is "done": it leaves the chat, can't be cancelled, and the couple can
--    plan another. "Home safe?" still asks about it for a day.
-- 2. Only the person who ended the chat first (block or report) keeps the card; a report back from
--    the other person doesn't give theirs back.
-- 3. Moderators see the date plan through mod_report (no direct table reads).
-- 4. Hiding a spot tells only people who can still see their date, and names the spot.
-- 5. Members can't ask whether someone else is staff; urgent reports go to moderators and admins.

alter table public.date_plans drop constraint date_plans_status_check;
alter table public.date_plans add constraint date_plans_status_check
  check (status in ('proposed', 'set', 'done', 'cancelled', 'lapsed', 'replaced'));

-- Did `viewer` end this chat first (block or report), before the other person did the same?
create or replace function public.ended_chat_first(viewer uuid, other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  with mine as (
    select least((select min(b.created_at) from public.blocks b where b.blocker = viewer and b.blocked = other),
                 (select min(r.created_at) from public.reports r where r.reporter = viewer and r.reported = other)) as at
  ),
  theirs as (
    select least((select min(b.created_at) from public.blocks b where b.blocker = other and b.blocked = viewer),
                 (select min(r.created_at) from public.reports r where r.reporter = other and r.reported = viewer)) as at
  )
  select mine.at is not null and (theirs.at is null or mine.at < theirs.at) from mine, theirs
$$;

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
            or (d.status in ('set', 'done') and public.ended_chat_first(viewer, public.match_other(d.match_id, viewer))))
  )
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
  if me is null or d.status not in ('proposed', 'set') or not public.can_plan(d.match_id, me)
     or (d.status = 'set' and d.ends_at <= public.app_now()) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  update public.date_plans set status = 'cancelled', decided_at = public.app_now() where id = p_plan;
end $$;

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
  where d.match_id = p_match
    and (d.status = 'proposed' or (d.status = 'set' and d.ends_at > public.app_now()))
    and public.plan_visible(d.id, auth.uid())
  order by d.created_at desc
  limit 1
$$;

create or replace function public.my_kept_dates() returns table (match_id uuid)
language sql stable security definer set search_path = public as $$
  select d.match_id from public.date_plans d
   where d.status = 'set' and d.ends_at > public.app_now()
     and public.plan_visible(d.id, auth.uid())
     and not public.chat_visible(d.match_id, auth.uid())
   order by d.ends_at
$$;

-- "Home safe?" covers dates that are set or done (ended within the last day).
create or replace function public.dates_due(p_kind text)
returns table (plan_id uuid, user_id uuid, other_name text, spot_name text, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.id, u.id, o.first_name, s.name, t.starts_at, t.ends_at
  from public.date_plans d
  join public.date_plan_times t on t.plan_id = d.id and t.position = d.chosen
  join public.matches m on m.id = d.match_id
  join public.spots s on s.id = d.spot_id
  cross join lateral (values (m.user_a), (m.user_b)) u(id)
  join public.profiles o on o.id = case when u.id = m.user_a then m.user_b else m.user_a end
  where case p_kind
      when 'reminder' then d.status = 'set'
                           and (t.starts_at at time zone 'Africa/Lagos')::date = public.lagos_today()
                           and (public.app_now() at time zone 'Africa/Lagos')::time >= time '09:00'
                           and t.starts_at > public.app_now()
      when 'checkin' then d.status in ('set', 'done')
                          and t.ends_at <= public.app_now() and t.ends_at > public.app_now() - interval '24 hours'
      else false end
    and public.plan_visible(d.id, u.id)
    and not exists (select 1 from public.date_pushes p where p.plan_id = d.id and p.user_id = u.id and p.kind = p_kind)
$$;

create or replace function public.my_checkins()
returns table (plan_id uuid, other_name text, spot_name text, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.id, o.first_name, s.name, d.ends_at
  from public.date_plans d
  join public.spots s on s.id = d.spot_id
  join public.profiles o on o.id = public.match_other(d.match_id, auth.uid())
  where d.status in ('set', 'done') and d.ends_at <= public.app_now() and d.ends_at > public.app_now() - interval '24 hours'
    and public.plan_visible(d.id, auth.uid())
    and not exists (select 1 from public.date_checkins c where c.plan_id = d.id and c.user_id = auth.uid())
  order by d.ends_at desc
$$;

create or replace function public.answer_checkin(p_plan uuid, p_answer text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_answer is null or p_answer not in ('safe', 'help') then
    raise exception 'safe or help' using errcode = '23514';
  end if;
  if auth.uid() is null or not exists (select 1 from public.date_plans d where d.id = p_plan and d.status in ('set', 'done')
                                         and d.ends_at <= public.app_now() and public.plan_visible(d.id, auth.uid())) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  insert into public.date_checkins (plan_id, user_id, answer, answered_at) values (p_plan, auth.uid(), p_answer, public.app_now())
  on conflict (plan_id, user_id) do update set answer = excluded.answer, answered_at = excluded.answered_at;
end $$;

create or replace function public.cleanup_date_plans() returns int
language sql security definer set search_path = public as $$
  with gone as (
    delete from public.date_plans d
     where coalesce(case when d.status in ('set', 'done') then d.ends_at end, d.decided_at, d.created_at)
           < public.app_now() - interval '30 days'
       and d.status <> 'proposed'
       and not exists (select 1 from public.reports r where r.match_id = d.match_id and r.status = 'open')
    returning 1
  )
  select count(*)::int from gone
$$;

-- Reports: staff read the copied plan only through mod_report (which applies the independence rule).
drop policy "staff read" on public.report_date_context;
create or replace function public.mod_report(p_report uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := public.require_staff();
  r public.reports := public.require_independent(me, p_report);
begin
  return jsonb_build_object(
    'report', to_jsonb(r) - 'reporter',
    'reported', (select jsonb_build_object('id', p.id, 'name', p.first_name, 'status', p.status,
                        'suspended_until', p.suspended_until)
                   from public.profiles p where p.id = r.reported),
    'context', coalesce((select jsonb_agg(to_jsonb(c) order by c.position) from public.report_context c
                          where c.report_id = r.id), '[]'),
    'date', (select to_jsonb(c) - 'report_id' from public.report_date_context c where c.report_id = r.id limit 1),
    'history', coalesce((select jsonb_agg(jsonb_build_object('action', a.action, 'days', a.days,
                          'reason', a.reason, 'at', a.created_at) order by a.created_at desc)
                          from public.moderation_actions a where a.target = r.reported), '[]'),
    'earlier_reports', (select count(*) from public.reports o where o.reported = r.reported and o.id <> r.id)
  );
end $$;

-- Hiding a spot: tell only people who can still see their date, and name the spot.
drop function public.admin_set_spot_active(uuid, boolean, text);
create function public.admin_set_spot_active(p_spot uuid, p_active boolean, p_reason text)
returns table (plan_id uuid, user_id uuid, change text, spot_name text)
language plpgsql security definer set search_path = public as $$
declare
  old jsonb;
  spot text;
begin
  perform public.require_spot_admin();
  select to_jsonb(s), s.name into old, spot from public.spots s where s.id = p_spot;
  if old is null then raise exception 'no such spot' using errcode = 'P0002'; end if;
  update public.spots set active = p_active, updated_at = public.app_now() where id = p_spot;
  insert into public.spot_changes (spot_id, actor, action, before, after, reason, at)
  select p_spot, auth.uid(), case when p_active then 'show' else 'hide' end, old, to_jsonb(s),
         nullif(btrim(p_reason), ''), public.app_now()
    from public.spots s where s.id = p_spot;
  if p_active then return; end if;
  return query
  with lapsed as (
    update public.date_plans d set status = 'lapsed', decided_at = public.app_now()
     where d.spot_id = p_spot and d.status = 'proposed'
    returning d.id, d.proposer
  ),
  changed as (
    update public.date_plans d set spot_changed = true
     where d.spot_id = p_spot and d.status = 'set' and d.ends_at > public.app_now() and not d.spot_changed
    returning d.id, d.match_id
  )
  select l.id, l.proposer, 'lapsed'::text, spot from lapsed l
   where public.can_plan((select dp.match_id from public.date_plans dp where dp.id = l.id), l.proposer)
  union all
  select c.id, u.id, 'changed'::text, spot from changed c
    join public.matches m on m.id = c.match_id
    cross join lateral (values (m.user_a), (m.user_b)) u(id)
   where public.plan_visible(c.id, u.id);
end $$;
revoke execute on function public.admin_set_spot_active(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_spot_active(uuid, boolean, text) to authenticated;

-- Members ask only about themselves.
create or replace function public.i_manage_spots() returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_manage_spots(auth.uid())
$$;
revoke execute on function public.can_manage_spots(uuid) from authenticated;
revoke execute on function public.i_manage_spots() from public, anon;
grant execute on function public.i_manage_spots() to authenticated;

-- Who gets urgent-report pushes: moderators and admins (not venue admins).
create or replace function public.staff_to_alert() returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select s.user_id from public.staff s where s.role in ('moderator', 'admin') order by s.user_id
$$;
revoke execute on function public.staff_to_alert() from public, anon, authenticated;
grant execute on function public.staff_to_alert() to service_role;

revoke execute on function public.ended_chat_first(uuid, uuid) from public, anon, authenticated;
