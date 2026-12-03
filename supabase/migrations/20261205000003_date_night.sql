-- Phase 6B, task 3: Friday date night, 7–11pm Lagos. A live counter (members in your city who swiped in
-- the last 10 minutes, rounded down to 10, shown from 20 so nobody can be singled out) and a 7pm nudge
-- to members who use Amor and have the "Friday date night" switch on, once per Friday.

create or replace function public.is_date_night(t timestamptz default public.app_now()) returns boolean
language sql stable set search_path = public as $$
  select extract(isodow from t at time zone 'Africa/Lagos') = 5
     and (t at time zone 'Africa/Lagos')::time >= time '19:00'
     and (t at time zone 'Africa/Lagos')::time < time '23:00'
$$;

create or replace function public.swiping_now() returns int
language sql stable security definer set search_path = public as $$
  select case when n >= 20 then (n / 10) * 10 end
  from (
    select count(distinct s.from_id)::int as n
      from public.swipes s
      join public.profiles p on p.id = s.from_id
      join public.profiles me on me.id = auth.uid() and me.city_id = p.city_id
     where s.created_at > public.app_now() - interval '10 minutes' and s.created_at <= public.app_now()
  ) c
  where public.is_date_night() and public.can_see_people(auth.uid())
$$;

create table public.date_night_pushes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
alter table public.date_night_pushes enable row level security;

-- Who gets "Date night is on" now: Friday 7–11pm, the switch on, active (swiped, wrote or signed in)
-- in the last 30 days, not told yet tonight.
create or replace function public.date_night_due() returns table (user_id uuid)
language sql stable security definer set search_path = public as $$
  select p.id from public.profiles p
  join public.cities c on c.id = p.city_id and c.active
  left join public.notification_prefs np on np.user_id = p.id
  where public.is_date_night()
    and p.status = 'active' and (p.suspended_until is null or p.suspended_until <= public.app_now())
    and coalesce(np.date_night, true)
    and (exists (select 1 from public.swipes s where s.from_id = p.id and s.created_at > public.app_now() - interval '30 days')
         or exists (select 1 from public.messages m where m.sender = p.id and m.created_at > public.app_now() - interval '30 days')
         or exists (select 1 from auth.users u where u.id = p.id and u.last_sign_in_at > public.app_now() - interval '30 days'))
    and not exists (select 1 from public.date_night_pushes d where d.user_id = p.id and d.day = public.lagos_today())
$$;

create or replace function public.mark_date_night(p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into public.date_night_pushes (user_id, day) values (p_user, public.lagos_today());
  return true;
exception when unique_violation then
  return false;
end $$;

alter table public.push_log drop constraint push_log_kind_check;
alter table public.push_log add constraint push_log_kind_check
  check (kind in ('match', 'message', 'expiry', 'urgent_report', 'date', 'date_checkin', 'date_night'));

revoke execute on function public.date_night_due(), public.mark_date_night(uuid) from public, anon, authenticated;
grant execute on function public.date_night_due(), public.mark_date_night(uuid) to service_role;
revoke execute on function public.swiping_now() from public, anon;
grant execute on function public.swiping_now(), public.is_date_night(timestamptz) to authenticated;
