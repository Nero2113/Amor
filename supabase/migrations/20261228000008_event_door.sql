-- Organiser features, task 6: the door. The organiser, their co-hosts and door team (can_run_event 'scan') scan a
-- ticket holder's personal QR from an hour before the start to an hour after the end, the same window as check-in
-- codes. A first scan is a check-in, so "You were both at" works. A ticket scans once. A banned or suspended holder is
-- turned away. Under the QR the ticket prints the first 8 characters of its token, for typing when the camera can't
-- read it. Ten wrong codes in an hour pause that scanner (nobody else).

create table public.door_tries (
  user_id uuid not null references auth.users (id) on delete cascade,   -- door staff needn't have a profile
  at timestamptz not null default now()
);
create index door_tries_user on public.door_tries (user_id, at);
alter table public.door_tries enable row level security;   -- functions only
revoke all on public.door_tries from anon, authenticated;

-- The door page's event, for anyone who may scan it; no row for anyone else.
create or replace function public.event_door(p_event uuid)
returns table (name text, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.name, e.starts_at, e.ends_at from public.events e
   where e.id = p_event and public.can_run_event(e.id, auth.uid(), 'scan')
$$;

-- Scan a ticket's QR (the whole token) or type its printed code (the first 8 characters, matched only within this
-- event's paid and held tickets; capitals and spaces don't matter). 42501 if you may not scan this event; otherwise always one row:
--   'ok'          a paid ticket, first time: marked scanned and checked in; first name and ticket type
--   'already'     scanned before; first name and ticket type
--   'refused'     a paid ticket whose holder is banned or suspended: no name, not marked scanned, no check-in
--   'wrong_event' a paid ticket for some other event (says nothing about whose)
--   'unknown'     anything else, including held, refunded and removed tickets, and a printed code that matches no
--                 ticket or more than one (counted as a wrong try)
--   'not_open'    outside the window, or the event is cancelled (nothing is looked up)
--   'paused'      10 wrong tries by you in the last hour (nothing is looked up)
create or replace function public.scan_event_ticket(p_event uuid, p_token text)
returns table (result text, first_name text, ticket_name text)
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  tok text := lower(regexp_replace(coalesce(p_token, ''), '\s', '', 'g'));
  t public.event_tickets;
  hits uuid[];
  fresh boolean;
begin
  if not public.can_run_event(p_event, me, 'scan') then raise exception 'not your door' using errcode = '42501'; end if;
  if not exists (select 1 from public.events e where e.id = p_event and e.status = 'live'
                   and public.app_now() between e.starts_at - interval '1 hour' and e.ends_at + interval '1 hour') then
    return query select 'not_open'::text, null::text, null::text;
    return;
  end if;
  if (select count(*) from public.door_tries d where d.user_id = me and d.at > public.app_now() - interval '1 hour') >= 10 then
    return query select 'paused'::text, null::text, null::text;
    return;
  end if;
  if tok ~ '^[0-9a-f]{8}$' then
    select array_agg(x.id) into hits from public.event_tickets x
     where x.event_id = p_event and x.status in ('paid', 'held') and left(x.qr_token, 8) = tok;
    select * into t from public.event_tickets x where cardinality(hits) = 1 and x.id = hits[1] and x.status = 'paid';
  else
    select * into t from public.event_tickets x where x.qr_token = tok and x.status = 'paid';
  end if;
  if t.id is null then
    delete from public.door_tries d where d.at < public.app_now() - interval '1 day';
    insert into public.door_tries (user_id, at) values (me, public.app_now());
    return query select 'unknown'::text, null::text, null::text;
    return;
  end if;
  if t.event_id <> p_event then
    return query select 'wrong_event'::text, null::text, null::text;
    return;
  end if;
  if not public.can_attend(t.user_id) then
    return query select 'refused'::text, null::text, null::text;
    return;
  end if;
  -- One statement, so two phones scanning the same ticket can't both let it in.
  update public.event_tickets x set scanned_at = public.app_now(), scanned_by = me
   where x.id = t.id and x.scanned_at is null and x.status = 'paid';
  fresh := found;
  if fresh then
    insert into public.checkins (event_id, user_id, at) values (p_event, t.user_id, public.app_now())
    on conflict on constraint checkins_pkey do nothing;   -- they may have used the code already
  end if;
  return query
  select case when fresh then 'ok' else 'already' end, p.first_name, k.name
    from public.profiles p, public.event_ticket_types k
   where p.id = t.user_id and k.id = t.type_id;
end $$;

revoke execute on function public.event_door(uuid), public.scan_event_ticket(uuid, text) from public, anon;
grant execute on function public.event_door(uuid), public.scan_event_ticket(uuid, text) to authenticated;

-- As in 20261228000007_door_team.sql, but an event stays listed until its door closes (an hour after the end), so
-- the team's "Open door scanner" link is still there for late arrivals.
create or replace function public.my_teams()
returns table (organiser uuid, organisation text, role text, events jsonb)
language sql stable security definer set search_path = public as $$
  select t.organiser, o.organisation, t.role,
    coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'venue', e.venue, 'area', a.name,
                'area_id', e.area_id, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'link', e.link,
                'description', e.description, 'category', e.category, 'price_naira', e.price_naira,
                'dress_code', e.dress_code, 'age_min', e.age_min, 'age_max', e.age_max, 'capacity', e.capacity) order by e.starts_at, e.id)
       from public.events e join public.areas a on a.id = e.area_id
      where e.organiser = t.organiser and e.status = 'live'
        and e.ends_at + interval '1 hour' >= public.app_now()), '[]'::jsonb)
  from public.organiser_team t
  join public.organisers o on o.user_id = t.organiser and o.status = 'approved'
  where t.member = auth.uid() and not public.helper_blocked(t.member)
  order by o.organisation, t.organiser
$$;

-- As in 20261207000005_review_fixes.sql, but the mixer door also takes the 8-character code printed under the QR
-- (the same Ticket), matched only within this mixer's paid and held tickets; none or several is 'wrong'.
create or replace function public.admin_scan(p_mixer uuid, p_token text)
returns table (result text, first_name text, class_name text, mixer_name text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  t public.tickets;
  tok text := lower(regexp_replace(coalesce(p_token, ''), '\s', '', 'g'));
  hits uuid[];
begin
  perform public.require_admin();
  if tok ~ '^[0-9a-f]{8}$' then
    select array_agg(x.id) into hits from public.tickets x
     where x.mixer_id = p_mixer and x.status in ('paid', 'held') and left(x.qr_token, 8) = tok;
    select * into t from public.tickets x where cardinality(hits) = 1 and x.id = hits[1] and x.status = 'paid' for update;
  else
    select * into t from public.tickets x where x.qr_token = btrim(p_token) and x.status = 'paid' for update;
  end if;
  if t.id is null then return query select 'wrong'::text, null::text, null::text, null::text; return; end if;
  if t.mixer_id <> p_mixer then
    return query select 'other_mixer'::text, null::text, null::text, m.name from public.mixers m where m.id = t.mixer_id;
    return;
  end if;
  if not public.can_attend(t.user_id) then
    return query select 'refused'::text, null::text, null::text, null::text;
    return;
  end if;
  if t.scanned_at is null then update public.tickets set scanned_at = public.app_now() where id = t.id; end if;
  return query select case when t.scanned_at is null then 'ok' else 'used' end, p.first_name, c.name, null::text
    from public.profiles p, public.mixer_classes c where p.id = t.user_id and c.id = t.class_id;
end $$;
