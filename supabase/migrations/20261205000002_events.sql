-- Phase 6B, task 2: events, codes and check-ins. Approved organisers put Lagos events on Amor and get
-- a 6-character code (valid from an hour before to an hour after). Members check in with the code; no
-- location is ever collected. Nobody sees who checked in; organisers see a count after the event ends
-- and can't check in to their own events (owner decision). Two members who both checked in to an event
-- that ended in the last 14 days see "You were both at…".

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organiser uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  venue text not null check (char_length(btrim(venue)) between 1 and 80),
  area_id int not null references public.areas (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  link text not null check (link ~ '^https://' and char_length(link) <= 300),
  description text check (description is null or char_length(description) <= 300),
  code text not null check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  status text not null default 'live' check (status in ('live', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '18 hours')
);
create unique index events_live_code on public.events (code) where status = 'live';
create index events_upcoming on public.events (ends_at) where status = 'live';
create table public.checkins (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index checkins_user on public.checkins (user_id);
create table public.checkin_tries (
  user_id uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now()
);
create index checkin_tries_user on public.checkin_tries (user_id, at);
create table public.event_log (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events (id) on delete cascade,
  actor uuid references auth.users (id) on delete set null,
  action text not null check (action in ('new_code', 'cancel', 'remove_checkins')),
  reason text,
  at timestamptz not null default now()
);
alter table public.events enable row level security;      -- functions only
alter table public.checkins enable row level security;
alter table public.checkin_tries enable row level security;
alter table public.event_log enable row level security;

-- 6 characters without look-alikes (no 0/O, 1/I), unique among live events.
create or replace function public.new_event_code() returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := (select string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.events where code = c and status = 'live');
  end loop;
  return c;
end $$;

create or replace function public.require_organiser() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_organiser(auth.uid()) then raise exception 'approved organisers only' using errcode = '42501'; end if;
  return auth.uid();
end $$;

-- Create (p_event null) or edit one of your events.
create or replace function public.organiser_save_event(p_event uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_organiser();
  s timestamptz := (p ->> 'starts_at')::timestamptz;
  e timestamptz := (p ->> 'ends_at')::timestamptz;
  id_ uuid := p_event;
begin
  if coalesce(char_length(btrim(p ->> 'name')), 0) not between 1 and 80
     or coalesce(char_length(btrim(p ->> 'venue')), 0) not between 1 and 80
     or not exists (select 1 from public.areas a where a.id = (p ->> 'area_id')::int and a.city_id = 'lagos')
     or s is null or e is null or s <= public.app_now() or s > public.app_now() + interval '90 days'
     or e <= s or e > s + interval '18 hours'
     or coalesce(p ->> 'link', '') !~ '^https://' or char_length(p ->> 'link') > 300
     or char_length(coalesce(p ->> 'description', '')) > 300 then
    raise exception 'check the event details' using errcode = '23514';
  end if;
  if p_event is null then
    insert into public.events (organiser, name, venue, area_id, starts_at, ends_at, link, description, code, created_at, updated_at)
    values (me, btrim(p ->> 'name'), btrim(p ->> 'venue'), (p ->> 'area_id')::int, s, e, btrim(p ->> 'link'),
            nullif(btrim(p ->> 'description'), ''), public.new_event_code(), public.app_now(), public.app_now())
    returning id into id_;
  else
    update public.events set name = btrim(p ->> 'name'), venue = btrim(p ->> 'venue'), area_id = (p ->> 'area_id')::int,
      starts_at = s, ends_at = e, link = btrim(p ->> 'link'), description = nullif(btrim(p ->> 'description'), ''),
      updated_at = public.app_now()
     where id = p_event and organiser = me and status = 'live';
    if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  end if;
  return id_;
end $$;

create or replace function public.organiser_cancel_event(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_organiser();
begin
  update public.events set status = 'cancelled', updated_at = public.app_now()
   where id = p_event and organiser = me and status = 'live';
  if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  insert into public.event_log (event_id, actor, action, at) values (p_event, me, 'cancel', public.app_now());
end $$;

-- A new code (for example if the old one was posted online). The old one stops working at once.
create or replace function public.organiser_new_code(p_event uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_organiser();
  c text := public.new_event_code();
begin
  update public.events set code = c, updated_at = public.app_now()
   where id = p_event and organiser = me and status = 'live';
  if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  insert into public.event_log (event_id, actor, action, at) values (p_event, me, 'new_code', public.app_now());
  return c;
end $$;

-- Your events; the check-in count only once the event has ended.
create or replace function public.organiser_events()
returns table (id uuid, name text, venue text, area_id int, area_name text, starts_at timestamptz, ends_at timestamptz,
               link text, description text, code text, status text, checkins int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare me uuid := public.require_organiser();
begin
  return query
  select e.id, e.name, e.venue, e.area_id, a.name, e.starts_at, e.ends_at, e.link, e.description, e.code, e.status,
    case when e.ends_at <= public.app_now() then (select count(*)::int from public.checkins c where c.event_id = e.id) end
  from public.events e join public.areas a on a.id = e.area_id
  where e.organiser = me
  order by e.starts_at desc;
end $$;

-- What's on: live events in your city that haven't ended. Never who's going.
create or replace function public.whats_on()
returns table (id uuid, name text, venue text, area_name text, starts_at timestamptz, ends_at timestamptz, link text,
               description text, organiser text, can_check_in boolean)
language sql stable security definer set search_path = public as $$
  select e.id, e.name, e.venue, a.name, e.starts_at, e.ends_at, e.link, e.description, o.organisation,
    public.app_now() between e.starts_at - interval '1 hour' and e.ends_at + interval '1 hour'
  from public.events e
  join public.areas a on a.id = e.area_id
  join public.organisers o on o.user_id = e.organiser and o.status = 'approved'
  join public.profiles me on me.id = auth.uid()
  where public.can_see_people(auth.uid())
    and e.status = 'live' and e.ends_at > public.app_now() and a.city_id = me.city_id
  order by e.starts_at, e.id
$$;

-- Check in with a code. Always answers (so wrong tries are counted): 'ok', 'wrong' (unknown, or
-- outside the window: the same answer, so guessing learns nothing), 'own' (your own event), or
-- 'paused' (10 wrong tries in the last hour).
create or replace function public.check_in(p_code text)
returns table (result text, event_id uuid, name text)
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  ev public.events;
begin
  if me is null or not public.can_see_people(me) then raise exception 'not available' using errcode = 'P0002'; end if;
  if (select count(*) from public.checkin_tries t where t.user_id = me and t.at > public.app_now() - interval '1 hour') >= 10 then
    return query select 'paused'::text, null::uuid, null::text;
    return;
  end if;
  select * into ev from public.events e
   where e.code = c and e.status = 'live'
     and public.app_now() between e.starts_at - interval '1 hour' and e.ends_at + interval '1 hour';
  if ev.id is null then
    insert into public.checkin_tries (user_id, at) values (me, public.app_now());
    return query select 'wrong'::text, null::uuid, null::text;
    return;
  end if;
  if ev.organiser = me then
    return query select 'own'::text, ev.id, ev.name;
    return;
  end if;
  insert into public.checkins (event_id, user_id, at) values (ev.id, me, public.app_now())
  on conflict on constraint checkins_pkey do nothing;
  return query select 'ok'::text, ev.id, ev.name;
end $$;

-- "You were both at…": the most recent event you both checked in to, ended in the last 14 days, only
-- about someone whose profile you can see.
create or replace function public.both_at(p_other uuid) returns text
language sql stable security definer set search_path = public as $$
  select e.name
    from public.checkins mine
    join public.checkins theirs on theirs.event_id = mine.event_id and theirs.user_id = p_other
    join public.events e on e.id = mine.event_id
   where mine.user_id = auth.uid() and p_other <> auth.uid()
     and public.can_see_people(auth.uid()) and public.is_visible_profile(p_other)
     and e.ends_at <= public.app_now() and e.ends_at > public.app_now() - interval '14 days'
   order by e.ends_at desc
   limit 1
$$;

-- Admins: wipe an event's check-ins (for example a leaked code). Logged.
create or replace function public.admin_remove_checkins(p_event uuid, p_reason text) returns int
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_admin();
  n int;
begin
  if coalesce(btrim(p_reason), '') = '' then raise exception 'give a reason' using errcode = '23514'; end if;
  delete from public.checkins where event_id = p_event;
  get diagnostics n = row_count;
  insert into public.event_log (event_id, actor, action, reason, at) values (p_event, me, 'remove_checkins', btrim(p_reason), public.app_now());
  return n;
end $$;

-- Removing an organiser also cancels their upcoming events.
create or replace function public.admin_remove_organiser(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  if coalesce(btrim(p_reason), '') = '' then raise exception 'give a reason' using errcode = '23514'; end if;
  update public.organisers set status = 'removed', reason = btrim(p_reason), decided_by = me, decided_at = public.app_now()
   where user_id = p_user and status = 'approved';
  if not found then raise exception 'not an organiser' using errcode = 'P0002'; end if;
  insert into public.organiser_log (user_id, actor, action, reason, at) values (p_user, me, 'remove', btrim(p_reason), public.app_now());
  update public.events set status = 'cancelled', updated_at = public.app_now()
   where organiser = p_user and status = 'live' and ends_at > public.app_now();
end $$;

-- Admins: an organiser's events (for the approvals screen).
create or replace function public.admin_events(p_organiser uuid)
returns table (id uuid, name text, starts_at timestamptz, ends_at timestamptz, status text, checkins int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
  select e.id, e.name, e.starts_at, e.ends_at, e.status, (select count(*)::int from public.checkins c where c.event_id = e.id)
    from public.events e where e.organiser = p_organiser order by e.starts_at desc;
end $$;

revoke execute on function public.new_event_code(), public.require_organiser() from public, anon, authenticated;
revoke execute on function public.organiser_save_event(uuid, jsonb), public.organiser_cancel_event(uuid),
  public.organiser_new_code(uuid), public.organiser_events(), public.whats_on(), public.check_in(text),
  public.both_at(uuid), public.admin_remove_checkins(uuid, text), public.admin_events(uuid) from public, anon;
grant execute on function public.organiser_save_event(uuid, jsonb), public.organiser_cancel_event(uuid),
  public.organiser_new_code(uuid), public.organiser_events(), public.whats_on(), public.check_in(text),
  public.both_at(uuid), public.admin_remove_checkins(uuid, text), public.admin_events(uuid) to authenticated;
