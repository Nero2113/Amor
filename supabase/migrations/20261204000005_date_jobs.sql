-- Phase 6A, task 5: date reminders (09:00 Lagos on the day), "Home safe?" at the end time, lapsed
-- proposals, and the Dates notification switch. Each push is recorded so a re-run never repeats it.

alter table public.notification_prefs add column dates boolean not null default true;
alter table public.push_log drop constraint push_log_kind_check;
alter table public.push_log add constraint push_log_kind_check
  check (kind in ('match', 'message', 'expiry', 'urgent_report', 'date', 'date_checkin'));

create table public.date_pushes (
  plan_id uuid not null references public.date_plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('reminder', 'checkin', 'spot_changed')),
  sent_at timestamptz not null default now(),
  primary key (plan_id, user_id, kind)
);
create table public.date_checkins (
  plan_id uuid not null references public.date_plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  answer text not null check (answer in ('safe', 'help')),
  answered_at timestamptz not null default now(),
  primary key (plan_id, user_id)
);
alter table public.date_pushes enable row level security;
alter table public.date_checkins enable row level security;

-- Proposals whose times have all passed.
create or replace function public.lapse_date_plans() returns int
language sql security definer set search_path = public as $$
  with gone as (
    update public.date_plans d set status = 'lapsed', decided_at = public.app_now()
     where d.status = 'proposed'
       and not exists (select 1 from public.date_plan_times t where t.plan_id = d.id and t.starts_at > public.app_now())
    returning 1
  )
  select count(*)::int from gone
$$;

-- Who is due a reminder (09:00 Lagos on the day, before it starts) or "Home safe?" (at the end,
-- within a day), and hasn't had it yet. Only people who can still see the plan.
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
  where d.status = 'set'
    and case p_kind
      when 'reminder' then (t.starts_at at time zone 'Africa/Lagos')::date = public.lagos_today()
                           and (public.app_now() at time zone 'Africa/Lagos')::time >= time '09:00'
                           and t.starts_at > public.app_now()
      when 'checkin' then t.ends_at <= public.app_now() and t.ends_at > public.app_now() - interval '24 hours'
      else false end
    and public.plan_visible(d.id, u.id)
    and not exists (select 1 from public.date_pushes p where p.plan_id = d.id and p.user_id = u.id and p.kind = p_kind)
$$;

-- True only the first time (the job marks before it sends, so a crash never sends twice).
create or replace function public.mark_date_push(p_plan uuid, p_user uuid, p_kind text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into public.date_pushes (plan_id, user_id, kind, sent_at) values (p_plan, p_user, p_kind, public.app_now());
  return true;
exception when unique_violation then
  return false;
end $$;

-- The in-app "Home safe?" banner: your set dates that ended in the last day, unanswered.
create or replace function public.my_checkins()
returns table (plan_id uuid, other_name text, spot_name text, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.id, o.first_name, s.name, d.ends_at
  from public.date_plans d
  join public.spots s on s.id = d.spot_id
  join public.profiles o on o.id = public.match_other(d.match_id, auth.uid())
  where d.status = 'set' and d.ends_at <= public.app_now() and d.ends_at > public.app_now() - interval '24 hours'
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
  if auth.uid() is null or not exists (select 1 from public.date_plans d where d.id = p_plan and d.status = 'set'
                                         and d.ends_at <= public.app_now() and public.plan_visible(d.id, auth.uid())) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  insert into public.date_checkins (plan_id, user_id, answer, answered_at) values (p_plan, auth.uid(), p_answer, public.app_now())
  on conflict (plan_id, user_id) do update set answer = excluded.answer, answered_at = excluded.answered_at;
end $$;

revoke execute on function public.lapse_date_plans(), public.dates_due(text), public.mark_date_push(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.lapse_date_plans(), public.dates_due(text), public.mark_date_push(uuid, uuid, text)
  to service_role;
revoke execute on function public.my_checkins(), public.answer_checkin(uuid, text) from public, anon;
grant execute on function public.my_checkins(), public.answer_checkin(uuid, text) to authenticated;
