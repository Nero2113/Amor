-- Organiser features, task 5: the door team. An approved organiser adds existing Amor accounts, by email, as
-- "door" (scan tickets) or "cohost" (scan, edit the organiser's events, see stats; not cancel): up to 10 people, removable any
-- time, and people can leave. Permissions are read at the time of each call, so removal takes effect at once, and a
-- team does nothing while its organiser isn't approved. Posters and trailers stay with the organiser.

create table public.organiser_team (
  organiser uuid not null references auth.users (id) on delete cascade,
  member uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('door', 'cohost')),
  added_at timestamptz not null default now(),
  primary key (organiser, member),
  check (organiser <> member)
);
create index organiser_team_member on public.organiser_team (member);
alter table public.organiser_team enable row level security;   -- functions only
revoke all on public.organiser_team from anon, authenticated;

-- A banned or suspended helper gets nothing until that ends.
create or replace function public.helper_blocked(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = p_user
                  and (p.status = 'banned' or p.suspended_until > public.app_now()))
$$;

-- May p_user do p_need ('scan' | 'edit' | 'stats') for this event? Its approved organiser and their co-hosts: all
-- three. Their door team: 'scan'. Nobody else, and no banned or suspended helper.
create or replace function public.can_run_event(p_event uuid, p_user uuid, p_need text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_need in ('scan', 'edit', 'stats'), false) and exists (
    select 1 from public.events e
     where e.id = p_event and public.is_organiser(e.organiser)
       and (e.organiser = p_user
            or (not public.helper_blocked(p_user)
                and exists (select 1 from public.organiser_team t where t.organiser = e.organiser and t.member = p_user
                              and (t.role = 'cohost' or p_need = 'scan')))))
$$;

-- Every ticket and promo code function asks this one: co-hosts are now in.
create or replace function public.event_owner_ok(p_event uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_run_event(p_event, p_user, 'edit')
$$;

-- Organiser: add an account to your team (or change its role). Says nothing either way about whether the email has
-- an account: an unknown one (or your own) just adds nothing. 42501 not an organiser; 23514 check the email or role;
-- P0001 your team is full (10), which an unknown email hears too.
create or replace function public.add_team_member(p_email text, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_organiser();
  mail text := lower(btrim(coalesce(p_email, '')));
  who uuid;
begin
  if char_length(mail) > 254 or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or coalesce(p_role, '') not in ('door', 'cohost') then
    raise exception 'check the email and role' using errcode = '23514';
  end if;
  perform pg_advisory_xact_lock(hashtext('team:' || me::text));
  select u.id into who from auth.users u where lower(u.email) = mail and u.id <> me limit 1;
  if not exists (select 1 from public.organiser_team t where t.organiser = me and t.member = who)
     and (select count(*) from public.organiser_team t where t.organiser = me) >= 10 then
    raise exception 'your team is full' using errcode = 'P0001';
  end if;
  if who is null then return; end if;
  insert into public.organiser_team (organiser, member, role, added_at) values (me, who, p_role, public.app_now())
  on conflict (organiser, member) do update set role = excluded.role;
end $$;

-- Organiser: your team.
create or replace function public.organiser_team_list()
returns table (member uuid, email text, role text, added_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare me uuid := public.require_organiser();
begin
  return query
  select t.member, u.email::text, t.role, t.added_at
    from public.organiser_team t join auth.users u on u.id = t.member
   where t.organiser = me
   order by t.added_at, u.email;
end $$;

-- Organiser: take someone off your team. P0002 not on it.
create or replace function public.remove_team_member(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.organiser_team where organiser = auth.uid() and member = p_member;
  if not found then raise exception 'not on your team' using errcode = 'P0002'; end if;
end $$;

-- Team member: leave an organiser's team. P0002 not on it.
create or replace function public.leave_team(p_organiser uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.organiser_team where organiser = p_organiser and member = auth.uid();
  if not found then raise exception 'not on that team' using errcode = 'P0002'; end if;
end $$;

-- The teams you're on, each with its organiser's live events that haven't ended: what the co-hosts' event editor
-- needs (never the check-in code). None while you're banned or suspended.
create or replace function public.my_teams()
returns table (organiser uuid, organisation text, role text, events jsonb)
language sql stable security definer set search_path = public as $$
  select t.organiser, o.organisation, t.role,
    coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'venue', e.venue, 'area', a.name,
                'area_id', e.area_id, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'link', e.link,
                'description', e.description, 'category', e.category, 'price_naira', e.price_naira,
                'dress_code', e.dress_code, 'age_min', e.age_min, 'age_max', e.age_max, 'capacity', e.capacity) order by e.starts_at, e.id)
       from public.events e join public.areas a on a.id = e.area_id
      where e.organiser = t.organiser and e.status = 'live' and e.ends_at > public.app_now()), '[]'::jsonb)
  from public.organiser_team t
  join public.organisers o on o.user_id = t.organiser and o.status = 'approved'
  where t.member = auth.uid() and not public.helper_blocked(t.member)
  order by o.organisation, t.organiser
$$;

revoke execute on function public.can_run_event(uuid, uuid, text), public.helper_blocked(uuid) from public, anon, authenticated;
revoke execute on function public.add_team_member(text, text), public.organiser_team_list(), public.remove_team_member(uuid),
  public.leave_team(uuid), public.my_teams() from public, anon;
grant execute on function public.add_team_member(text, text), public.organiser_team_list(), public.remove_team_member(uuid),
  public.leave_team(uuid), public.my_teams() to authenticated;

-- Co-hosts edit and re-code events. The two functions are as before, with "your event" now meaning
-- can_run_event(..., 'edit'); only approved organisers still create events. Cancelling (which refunds everyone)
-- stays the organiser's alone: organiser_cancel_event is unchanged.
create or replace function public.organiser_save_event(p_event uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  s timestamptz := (p ->> 'starts_at')::timestamptz;
  e timestamptz := (p ->> 'ends_at')::timestamptz;
  cat text := coalesce(nullif(p ->> 'category', ''), 'other');
  price int := (p ->> 'price_naira')::int;
  dress text := nullif(btrim(coalesce(p ->> 'dress_code', '')), '');
  amin int := (p ->> 'age_min')::int;
  amax int := (p ->> 'age_max')::int;
  cap int := (p ->> 'capacity')::int;
  id_ uuid := p_event;
begin
  -- Creating is for approved organisers; editing also for their co-hosts.
  if p_event is null or not public.can_run_event(p_event, me, 'edit') then perform public.require_organiser(); end if;
  if coalesce(char_length(btrim(p ->> 'name')), 0) not between 1 and 80
     or coalesce(char_length(btrim(p ->> 'venue')), 0) not between 1 and 80
     or not exists (select 1 from public.areas a where a.id = (p ->> 'area_id')::int and a.city_id <> 'elsewhere')
     or s is null or e is null or s <= public.app_now() or s > public.app_now() + interval '90 days'
     or e <= s or e > s + interval '18 hours'
     or coalesce(p ->> 'link', '') !~ '^https://' or char_length(p ->> 'link') > 300
     or char_length(coalesce(p ->> 'description', '')) > 1000
     or cat not in ('party', 'games', 'brunch', 'talk', 'speed_dating', 'outdoors', 'other')
     or price not between 0 and 1000000
     or char_length(dress) > 60
     or amin not between 18 and 99 or amax not between 18 and 99 or amin > amax
     or cap not between 1 and 10000 then
    raise exception 'check the event details' using errcode = '23514';
  end if;
  if p_event is null then
    insert into public.events (organiser, name, venue, area_id, starts_at, ends_at, link, description, code,
                               category, price_naira, dress_code, age_min, age_max, capacity, created_at, updated_at)
    values (me, btrim(p ->> 'name'), btrim(p ->> 'venue'), (p ->> 'area_id')::int, s, e, btrim(p ->> 'link'),
            nullif(btrim(p ->> 'description'), ''), public.new_event_code(),
            cat, price, dress, amin, amax, cap, public.app_now(), public.app_now())
    returning id into id_;
  else
    update public.events set name = btrim(p ->> 'name'), venue = btrim(p ->> 'venue'), area_id = (p ->> 'area_id')::int,
      starts_at = s, ends_at = e, link = btrim(p ->> 'link'), description = nullif(btrim(p ->> 'description'), ''),
      category = cat, price_naira = price, dress_code = dress, age_min = amin, age_max = amax, capacity = cap,
      updated_at = public.app_now()
     where id = p_event and public.can_run_event(id, me, 'edit') and status = 'live'
       and starts_at - interval '1 hour' > public.app_now();
    if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  end if;
  return id_;
end $$;

create or replace function public.organiser_new_code(p_event uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c text := public.new_event_code();
begin
  if not public.can_run_event(p_event, me, 'edit') then perform public.require_organiser(); end if;
  update public.events set code = c, updated_at = public.app_now()
   where id = p_event and public.can_run_event(id, me, 'edit') and status = 'live';
  if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  insert into public.event_log (event_id, actor, action, at) values (p_event, me, 'new_code', public.app_now());
  return c;
end $$;

-- Pay for me: refused to anyone who helps run the event. Both as in 20261228000006_pay_for_me.sql but for that check.
create or replace function public.create_pay_request(p_kind text, p_type_or_class uuid, p_promo text default null,
                                                     p_match uuid default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  target uuid;
  h record;
  p public.payments;
  until timestamptz;
  tok text;
begin
  if me is null or not public.can_see_people(me) then raise exception 'can''t buy tickets' using errcode = '42501'; end if;
  if p_kind = 'event' then
    select k.event_id into target from public.event_ticket_types k where k.id = p_type_or_class and not k.archived;
  elsif p_kind = 'mixer' then
    select c.mixer_id into target from public.mixer_classes c where c.id = p_type_or_class and not c.archived;
  else
    raise exception 'unknown kind' using errcode = '23514';
  end if;
  if target is null then raise exception 'no such ticket' using errcode = 'P0002'; end if;
  -- Any role on the event's team, the door included.
  if p_kind = 'event' and public.can_run_event(target, me, 'scan') then
    raise exception 'your own event' using errcode = 'P0001';
  end if;
  -- One member's requests one at a time: the one-open rule and the 3-a-week count can't be raced.
  perform pg_advisory_xact_lock(hashtext('pay_req:' || me::text));
  if p_match is not null then perform public.pay_request_match_ok(me, p_match); end if;
  update public.pay_requests x set status = 'expired'
   where x.requester = me and x.target_id = target and x.status = 'open' and public.pay_request_status(x) = 'expired';
  if exists (select 1 from public.pay_requests x where x.requester = me and x.target_id = target and x.status = 'open') then
    raise exception 'you already have a ticket' using errcode = 'P0001';
  end if;
  if p_kind = 'event' then
    select * into h from public.event_checkout_hold(p_type_or_class, me, p_promo, interval '24 hours');
    select held_until into until from public.event_tickets where id = h.ticket_id;
  else
    select * into h from public.mixer_checkout_hold(p_type_or_class, me, interval '24 hours');
    select held_until into until from public.tickets where id = h.ticket_id;
  end if;
  -- The hold's own payment is never sent to Paystack: each start on the link page records its own.
  delete from public.payments x where x.reference = h.reference returning * into p;
  insert into public.pay_requests (requester, kind, target_id, type_id, ticket_id, match_id, match_asked_at, expires_at,
                                   item_name, ticket_name, price_kobo, fee_kobo, amount_kobo, organiser_kobo, amor_kobo,
                                   subaccount, created_at)
  values (me, p_kind, target, p_type_or_class, h.ticket_id, p_match, case when p_match is not null then public.app_now() end,
          until, p.mixer_name, p.class_name, p.price_kobo, p.fee_kobo, p.amount_kobo, p.organiser_kobo, p.amor_kobo,
          p.subaccount, public.app_now())
  returning token into tok;
  return tok;
end $$;

create or replace function public.send_pay_request(p_id uuid, p_match uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r public.pay_requests;
  other uuid;
begin
  perform pg_advisory_xact_lock(hashtext('pay_req:' || me::text));
  select * into r from public.pay_requests where id = p_id and requester = me for update;
  if not found or public.pay_request_status(r) <> 'open' or r.match_id is not null then
    raise exception 'no such request' using errcode = 'P0002';
  end if;
  other := public.pay_request_match_ok(me, p_match);
  if r.kind = 'event' and public.can_run_event(r.target_id, me, 'scan') then
    raise exception 'your own event' using errcode = 'P0001';
  end if;
  update public.pay_requests set match_id = p_match, match_asked_at = public.app_now() where id = p_id;
  return other;
end $$;
