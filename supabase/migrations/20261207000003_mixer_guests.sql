-- Phase 6C, task 4: VIP guests. Ticket holders choose to be shown to VIP guests (off by default). VIPs see
-- who's coming among them (never anyone blocked either way) and can ask to sit with up to 3; it only
-- happens if that person says yes, and a no looks exactly like no answer. Staff scan tickets at the door
-- and see the agreed pairs. People scanned in at the same mixer get "You were both at…" for 14 days.

create table public.sit_requests (
  id uuid primary key default gen_random_uuid(),
  mixer_id uuid not null references public.mixers (id) on delete cascade,
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'yes', 'no')),
  at timestamptz not null default now(),
  answered_at timestamptz,
  unique (mixer_id, from_user, to_user)
);
alter table public.sit_requests enable row level security;
revoke all on public.sit_requests from anon, authenticated;

-- Does this member hold a paid ticket for the mixer in a class with this VIP perk?
create or replace function public.has_vip(p_user uuid, p_mixer uuid, p_perk text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tickets t join public.mixer_classes c on c.id = t.class_id
                  where t.user_id = p_user and t.mixer_id = p_mixer and t.status = 'paid'
                    and case p_perk when 'see' then c.vip_see when 'sit' then c.vip_sit else false end)
$$;

-- Guests a VIP may see: paid, switched on, visible, not the VIP, no block either way.
create or replace function public.vip_guests(p_viewer uuid, p_mixer uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select t.user_id from public.tickets t
   where t.mixer_id = p_mixer and t.status = 'paid' and t.show_to_vip and t.user_id <> p_viewer
     and public.is_visible_profile(t.user_id)
     and not exists (select 1 from public.blocks b where (b.blocker = p_viewer and b.blocked = t.user_id)
                                                     or (b.blocker = t.user_id and b.blocked = p_viewer))
$$;

create or replace function public.set_show_to_vip(p_ticket uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.tickets set show_to_vip = p_on where id = p_ticket and user_id = auth.uid() and status = 'paid';
  if not found then raise exception 'no such ticket' using errcode = 'P0002'; end if;
end $$;

create or replace function public.whos_coming(p_mixer uuid)
returns table (user_id uuid, first_name text, age int, photo_path text, request_status text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare me uuid := auth.uid();
begin
  if me is null or not public.can_see_people(me) or not public.has_vip(me, p_mixer, 'see') then
    raise exception 'VIP guests only' using errcode = '42501';
  end if;
  return query
  select p.id, p.first_name, extract(year from age(public.lagos_today(), p.dob))::int,
         (select ph.storage_path from public.photos ph where ph.user_id = p.id order by ph.position limit 1),
         coalesce((select case r.status when 'yes' then 'yes' else 'pending' end from public.sit_requests r
                    where r.mixer_id = p_mixer and r.from_user = me and r.to_user = p.id), 'none')
  from public.vip_guests(me, p_mixer) g(id)
  join public.profiles p on p.id = g.id
  order by p.first_name, p.id;
end $$;

create or replace function public.ask_to_sit(p_mixer uuid, p_to uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.can_see_people(me) or not public.has_vip(me, p_mixer, 'sit') then
    raise exception 'VIP guests only' using errcode = '42501';
  end if;
  if not exists (select 1 from public.mixers m where m.id = p_mixer and m.status = 'live'
                  and m.starts_at - interval '2 hours' > public.app_now()) then
    raise exception 'requests are closed' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.vip_guests(me, p_mixer) g(id) where g.id = p_to) then
    raise exception 'not on the guest list' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtext('sit:' || me::text || p_mixer::text));
  if exists (select 1 from public.sit_requests where mixer_id = p_mixer and from_user = me and to_user = p_to) then return; end if;
  if (select count(*) from public.sit_requests where mixer_id = p_mixer and from_user = me) >= 3 then
    raise exception 'at most 3 requests' using errcode = 'P0001';
  end if;
  insert into public.sit_requests (mixer_id, from_user, to_user, at) values (p_mixer, me, p_to, public.app_now());
end $$;

create or replace function public.sit_requests_for_me(p_mixer uuid)
returns table (request_id uuid, from_user uuid, from_first_name text, from_age int, from_photo_path text, status text)
language sql stable security definer set search_path = public as $$
  select r.id, p.id, p.first_name, extract(year from age(public.lagos_today(), p.dob))::int,
         (select ph.storage_path from public.photos ph where ph.user_id = p.id order by ph.position limit 1), r.status
  from public.sit_requests r
  join public.profiles p on p.id = r.from_user
  where r.mixer_id = p_mixer and r.to_user = auth.uid() and public.is_visible_profile(p.id)
    and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = p.id)
                                                    or (b.blocker = p.id and b.blocked = auth.uid()))
  order by r.at
$$;

create or replace function public.answer_sit(p_request uuid, p_yes boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.sit_requests set status = case when p_yes then 'yes' else 'no' end, answered_at = public.app_now()
   where id = p_request and to_user = auth.uid() and status = 'pending';
  if not found then raise exception 'no such request' using errcode = 'P0002'; end if;
end $$;

-- Admins at the door.
create or replace function public.admin_scan(p_token text)
returns table (result text, first_name text, class_name text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare t public.tickets;
begin
  perform public.require_admin();
  select * into t from public.tickets x where x.qr_token = btrim(p_token) and x.status = 'paid' for update;
  if not found then return query select 'wrong'::text, null::text, null::text; return; end if;
  if t.scanned_at is not null then
    return query select 'used'::text, p.first_name, c.name from public.profiles p, public.mixer_classes c
                  where p.id = t.user_id and c.id = t.class_id;
    return;
  end if;
  update public.tickets set scanned_at = public.app_now() where id = t.id;
  return query select 'ok'::text, p.first_name, c.name from public.profiles p, public.mixer_classes c
                where p.id = t.user_id and c.id = t.class_id;
end $$;

create or replace function public.admin_door_list(p_mixer uuid)
returns table (ticket_id uuid, first_name text, class_name text, scanned_at timestamptz, seat_with text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
  select t.id, p.first_name, c.name, t.scanned_at,
         (select string_agg(o.first_name, ', ' order by o.first_name) from public.sit_requests r
            join public.profiles o on o.id = case when r.from_user = t.user_id then r.to_user else r.from_user end
           where r.mixer_id = p_mixer and r.status = 'yes' and t.user_id in (r.from_user, r.to_user))
  from public.tickets t
  join public.profiles p on p.id = t.user_id
  join public.mixer_classes c on c.id = t.class_id
  where t.mixer_id = p_mixer and t.status = 'paid'
  order by p.first_name, t.id;
end $$;

-- "You were both at…": the most recent event both checked in to, or mixer both were scanned into, that
-- ended in the last 14 days (6B's rule, now with mixers).
create or replace function public.both_at(p_other uuid) returns text
language sql stable security definer set search_path = public as $$
  select x.name from (
    select e.name, e.ends_at
      from public.checkins mine
      join public.checkins theirs on theirs.event_id = mine.event_id and theirs.user_id = p_other
      join public.events e on e.id = mine.event_id
     where mine.user_id = auth.uid()
    union all
    select m.name, m.ends_at
      from public.tickets mine
      join public.tickets theirs on theirs.mixer_id = mine.mixer_id and theirs.user_id = p_other
      join public.mixers m on m.id = mine.mixer_id
     where mine.user_id = auth.uid() and mine.scanned_at is not null and theirs.scanned_at is not null
  ) x
  where p_other <> auth.uid() and public.can_see_people(auth.uid()) and public.is_visible_profile(p_other)
    and x.ends_at <= public.app_now() and x.ends_at > public.app_now() - interval '14 days'
  order by x.ends_at desc
  limit 1
$$;

-- task 3's job, now also with sit-with pushes (sit, sit_yes).
create or replace function public.mixer_tick()
returns table (user_id uuid, kind text, ref text, mixer_id uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  c record;
  s text;
  w uuid;
begin
  update public.tickets set status = 'expired' where status = 'held' and held_until <= public.app_now();
  update public.waitlist set status = 'lapsed' where status = 'offered' and offered_until <= public.app_now();
  for c in select k.id, k.places from public.mixer_classes k join public.mixers m on m.id = k.mixer_id
            where m.status = 'live' and m.starts_at > public.app_now() loop
    foreach s in array case when c.places is null then array['man', 'woman'] else array[null::text] end loop
      loop
        exit when public.class_free(c.id, s) <= 0;
        select x.id into w from public.waitlist x
         where x.class_id = c.id and x.status = 'waiting' and (s is null or x.side = s)
         order by x.joined_at, x.id limit 1;
        exit when w is null;
        update public.waitlist set status = 'offered', offered_until = public.app_now() + interval '24 hours' where id = w;
        w := null;
      end loop;
    end loop;
  end loop;
  return query
  with due as (
    select x.user_id, 'offer'::text as kind, x.id::text as ref, x.mixer_id from public.waitlist x
     where x.status = 'offered' and x.offered_until > public.app_now()
    union all
    select x.user_id, 'offer_reminder', x.id::text, x.mixer_id from public.waitlist x
     where x.status = 'offered' and x.offered_until > public.app_now() and x.offered_until <= public.app_now() + interval '2 hours'
    union all
    select t.user_id, 'day', t.id::text, t.mixer_id from public.tickets t join public.mixers m on m.id = t.mixer_id
     where t.status = 'paid' and m.status = 'live' and m.starts_at > public.app_now()
       and (m.starts_at at time zone 'Africa/Lagos')::date = public.lagos_today()
       and (public.app_now() at time zone 'Africa/Lagos')::time >= time '09:00'
    union all
    select t.user_id, 'changed', t.id::text || ':' || m.changed_at::text, t.mixer_id from public.tickets t join public.mixers m on m.id = t.mixer_id
     where t.status = 'paid' and t.change_refund_until > public.app_now() and m.changed_at is not null
    union all
    select t.user_id, 'cancelled', t.id::text, t.mixer_id from public.tickets t join public.mixers m on m.id = t.mixer_id
     where t.status = 'refunded' and m.status = 'cancelled'
    union all
    select r.to_user, 'sit', r.id::text, r.mixer_id from public.sit_requests r where r.status = 'pending'
    union all
    select r.from_user, 'sit_yes', r.id::text, r.mixer_id from public.sit_requests r where r.status = 'yes'
  ), sent as (
    insert into public.mixer_pushes (user_id, kind, ref, at)
    select d.user_id, d.kind, d.ref, now() from due d
    on conflict do nothing
    returning mixer_pushes.user_id, mixer_pushes.kind, mixer_pushes.ref
  )
  select sent.user_id, sent.kind, sent.ref, due.mixer_id from sent join due using (user_id, kind, ref);
end $$;

revoke execute on function public.has_vip(uuid, uuid, text), public.vip_guests(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.set_show_to_vip(uuid, boolean), public.whos_coming(uuid), public.ask_to_sit(uuid, uuid),
  public.sit_requests_for_me(uuid), public.answer_sit(uuid, boolean), public.admin_scan(text), public.admin_door_list(uuid)
  from public, anon;
grant execute on function public.set_show_to_vip(uuid, boolean), public.whos_coming(uuid), public.ask_to_sit(uuid, uuid),
  public.sit_requests_for_me(uuid), public.answer_sit(uuid, boolean), public.admin_scan(text), public.admin_door_list(uuid)
  to authenticated;
