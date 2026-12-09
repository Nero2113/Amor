-- Phase 7B, task 6: admins open a city once enough people are waiting. Opening is exactly once; it queues
-- one push for everyone waiting there (active or paused, and "Somewhere else" members whose typed city is
-- this one), sent by /api/jobs/cities and marked sent only after it went out.

create table public.city_launches (
  city_id text primary key references public.cities (id),
  opened_by uuid references auth.users (id) on delete set null,
  opened_at timestamptz not null default now()
);
create table public.city_open_pushes (
  city_id text not null references public.cities (id),
  user_id uuid not null references auth.users (id) on delete cascade,
  typed_only boolean not null default false,
  sent_at timestamptz,
  primary key (city_id, user_id)
);
create index city_open_pushes_due on public.city_open_pushes (city_id) where sent_at is null;
alter table public.city_launches enable row level security;
alter table public.city_open_pushes enable row level security;
revoke all on public.city_launches, public.city_open_pushes from anon, authenticated;

alter table public.push_log drop constraint push_log_kind_check;
alter table public.push_log add constraint push_log_kind_check
  check (kind in ('match', 'message', 'expiry', 'urgent_report', 'date', 'date_checkin', 'date_night', 'mixer_ticket',
                  'mixer_offer', 'mixer_offer_reminder', 'mixer_sit', 'mixer_sit_yes', 'mixer_changed', 'mixer_cancelled', 'mixer_day',
                  'plus_started', 'plus_renewed', 'plus_failed', 'plus_lapsed', 'plus_heads_up', 'plus_reminder',
                  'city_open', 'city_move'));

-- Admins: every Amor city, open or not, with who's waiting in the closed ones (never shown to members by gender).
create or replace function public.admin_city_overview()
returns table (city_id text, city_name text, open boolean, opened_at timestamptz, women int, men int,
               women_verified int, men_verified int, typed_no_area int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
  select c.id, c.name, c.active, l.opened_at,
    count(*) filter (where p.gender = 'woman')::int,
    count(*) filter (where p.gender = 'man')::int,
    count(*) filter (where p.gender = 'woman' and p.verification_status = 'verified')::int,
    count(*) filter (where p.gender = 'man' and p.verification_status = 'verified')::int,
    (select count(*)::int from public.city_waitlist w join public.profiles q on q.id = w.user_id
      where q.city_id = 'elsewhere' and q.status = 'active' and public.typed_city(w.city_name) = c.id)
  from public.cities c
  left join public.city_launches l on l.city_id = c.id
  left join public.profiles p on p.city_id = c.id and p.status = 'active'
  where c.id <> 'elsewhere'
  group by c.id, c.name, c.active, l.opened_at
  order by c.active desc, c.name;
end $$;

-- Admins: the other cities people typed under "Somewhere else" (demand for future cities), top 20.
create or replace function public.admin_typed_cities() returns table (city_name text, people int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
  select lower(btrim(w.city_name)), count(*)::int
    from public.city_waitlist w join public.profiles p on p.id = w.user_id
   where p.city_id = 'elsewhere' and p.status in ('active', 'paused') and public.typed_city(w.city_name) is null
   group by 1 order by 2 desc, 1 limit 20;
end $$;

-- Admins: open a closed Amor city. False (and nothing changes) for "elsewhere", an unknown city, or one
-- that is already open.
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
  insert into public.city_launches (city_id, opened_by, opened_at) values (p_city, me, public.app_now());
  insert into public.city_open_pushes (city_id, user_id, typed_only)
  select p_city, p.id, false from public.profiles p
   where p.city_id = p_city and p.status in ('active', 'paused')
  union all
  select p_city, p.id, true from public.city_waitlist w join public.profiles p on p.id = w.user_id
   where p.city_id = 'elsewhere' and p.status in ('active', 'paused') and public.typed_city(w.city_name) = p_city
  on conflict do nothing;
  return true;
end $$;

-- Server: opening pushes still to send.
create or replace function public.city_pushes_due(p_limit int default 200)
returns table (city_id text, city_name text, user_id uuid, typed_only boolean)
language sql stable security definer set search_path = public as $$
  select q.city_id, c.name, q.user_id, q.typed_only
    from public.city_open_pushes q join public.cities c on c.id = q.city_id
   where q.sent_at is null
   order by q.city_id, q.user_id
   limit greatest(1, least(coalesce(p_limit, 200), 1000))
$$;
create or replace function public.mark_city_push_sent(p_city text, p_user uuid) returns void
language sql security definer set search_path = public as $$
  update public.city_open_pushes set sent_at = public.app_now()
   where city_id = p_city and user_id = p_user and sent_at is null
$$;

revoke execute on function public.admin_city_overview(), public.admin_typed_cities(), public.admin_open_city(text),
  public.city_pushes_due(int), public.mark_city_push_sent(text, uuid) from public, anon;
grant execute on function public.admin_city_overview(), public.admin_typed_cities(), public.admin_open_city(text)
  to authenticated;
revoke execute on function public.city_pushes_due(int), public.mark_city_push_sent(text, uuid) from authenticated;
