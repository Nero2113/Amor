-- Phase 6C final review fixes.
-- 1. A cancel and a payment can't pass each other (apply_payment shares the mixer's row lock); a payment that
--    only completes after the mixer has ended is refunded, not turned into a ticket.
-- 2. A class an admin removes is archived when anyone ever started paying for it, and goes off sale.
-- 3. A date-change refund is only for holders who haven't been let in, before the start.
-- 4. The door only accepts tickets for its own mixer; banned or suspended members are refused and left off
--    the door list. 5. Nobody is seated next to someone they blocked.
-- 6. Waiting payments are re-checked with backing off (at most 50 a run). 7. Staff see payments that need a
--    person (a mismatch, a failed or stuck refund) and can retry a failed refund.

alter table public.mixer_classes add column archived boolean not null default false;
alter table public.payments add column checked_at timestamptz;

-- Either has blocked the other.
create or replace function public.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a))
$$;

-- Not banned and not suspended right now (paused members still go to mixers they paid for).
create or replace function public.can_attend(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.status <> 'banned'
                  and (p.suspended_until is null or p.suspended_until <= public.app_now()))
$$;

create or replace function public.apply_payment(p_reference text, p_amount int, p_currency text, p_paystack_id bigint,
                                                p_event_key text) returns text
language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  t public.tickets;
  m public.mixers;
begin
  insert into public.paystack_events (event_key, at) values (p_event_key, now()) on conflict do nothing;
  if not found then return 'duplicate'; end if;
  select * into p from public.payments where reference = p_reference for update;
  if not found then return 'unknown'; end if;
  if p.status <> 'initiated' then return 'duplicate'; end if;
  if p_amount is distinct from p.amount_kobo or p_currency is distinct from 'NGN' then
    update public.payments set status = 'mismatch', paystack_id = p_paystack_id where id = p.id;
    return 'mismatch';
  end if;
  select * into t from public.tickets where id = p.ticket_id;
  if found then
    perform pg_advisory_xact_lock(hashtext('mixer_class:' || t.class_id::text));
    select * into t from public.tickets where id = p.ticket_id;
    -- Shares the row lock that cancelling takes, so a cancel and a payment can't pass each other.
    select * into m from public.mixers where id = t.mixer_id for share;
  end if;
  if t.id is not null and m.status = 'live' and m.ends_at > public.app_now() and t.status in ('held', 'expired')
     and ((t.status = 'held' and t.held_until > public.app_now())
          or (not exists (select 1 from public.tickets x where x.mixer_id = t.mixer_id and x.user_id = t.user_id
                            and x.id <> t.id and x.status in ('held', 'paid'))
              and public.class_free(t.class_id, public.my_side(t.class_id, t.user_id))
                  + case when t.status = 'held' and t.held_until > public.app_now() then 1 else 0 end > 0)) then
    update public.tickets set status = 'paid', paid_at = public.app_now(), held_until = null where id = t.id;
    update public.payments set status = 'paid', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
    update public.waitlist set status = 'done' where class_id = t.class_id and user_id = t.user_id and status in ('waiting', 'offered');
    return 'issued';
  end if;
  if t.id is not null and t.status = 'held' then update public.tickets set status = 'expired' where id = t.id; end if;
  update public.payments set status = 'refund_pending', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
  return 'late_refund';
end $$;

create or replace function public.start_checkout(p_class uuid)
returns table (reference text, ticket_id uuid, price_kobo int, fee_kobo int, amount_kobo int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  c public.mixer_classes;
  m public.mixers;
  s text;
  offer_until timestamptz;
  t uuid;
  ref text := 'amor_' || replace(gen_random_uuid()::text, '-', '');
  amt int;
begin
  if me is null or not public.can_see_people(me) then raise exception 'can''t buy tickets' using errcode = '42501'; end if;
  select * into c from public.mixer_classes x where x.id = p_class and not x.archived;
  if not found then raise exception 'no such ticket' using errcode = 'P0002'; end if;
  select * into m from public.mixers x where x.id = c.mixer_id;
  if m.status <> 'live' or m.starts_at <= public.app_now() then raise exception 'not on sale' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtext('mixer_class:' || p_class::text));
  update public.tickets x set status = 'expired'
   where x.mixer_id = m.id and x.user_id = me and x.status = 'held' and x.held_until <= public.app_now();
  if exists (select 1 from public.tickets x where x.mixer_id = m.id and x.user_id = me and x.status in ('held', 'paid')) then
    raise exception 'you already have a ticket' using errcode = 'P0001';
  end if;
  s := public.my_side(p_class, me);
  select w.offered_until into offer_until from public.waitlist w
   where w.class_id = p_class and w.user_id = me and w.status = 'offered' and w.offered_until > public.app_now();
  if offer_until is null and (public.class_free(p_class, s) <= 0 or public.class_has_queue(p_class, s)) then
    raise exception 'full' using errcode = 'P0002';
  end if;
  insert into public.tickets (mixer_id, class_id, user_id, side, status, held_until, created_at)
  values (m.id, p_class, me, (select gender from public.profiles where id = me), 'held',
          coalesce(offer_until, public.app_now() + interval '15 minutes'), public.app_now())
  returning id into t;
  amt := public.checkout_amount(c.price_kobo);
  insert into public.payments (reference, user_id, ticket_id, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status, created_at)
  values (ref, me, t, m.name, c.name, c.price_kobo, amt - c.price_kobo, amt, 'initiated', public.app_now());
  return query select ref, t, c.price_kobo, amt - c.price_kobo, amt;
end $$;

create or replace function public.join_waitlist(p_class uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c public.mixer_classes; s text;
begin
  if me is null or not public.can_see_people(me) then raise exception 'can''t buy tickets' using errcode = '42501'; end if;
  select * into c from public.mixer_classes where id = p_class and not archived;
  if not found or not exists (select 1 from public.mixers m where m.id = c.mixer_id and m.status = 'live' and m.starts_at > public.app_now()) then
    raise exception 'not on sale' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.tickets t where t.mixer_id = c.mixer_id and t.user_id = me and t.status = 'paid') then
    raise exception 'you already have a ticket' using errcode = 'P0001';
  end if;
  s := public.my_side(p_class, me);
  if public.class_free(p_class, s) > 0 and not public.class_has_queue(p_class, s) then
    raise exception 'places are left: buy one' using errcode = 'P0001';
  end if;
  insert into public.waitlist (mixer_id, class_id, user_id, side, joined_at)
  values (c.mixer_id, p_class, me, (select gender from public.profiles where id = me), public.app_now())
  on conflict (class_id, user_id) do update set status = 'waiting', joined_at = excluded.joined_at, offered_until = null
   where public.waitlist.status in ('lapsed', 'done');
end $$;

create or replace function public.admin_save_mixer(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_admin();
  s timestamptz := (p ->> 'starts_at')::timestamptz;
  e timestamptz := (p ->> 'ends_at')::timestamptz;
  id_ uuid := p_id;
  old public.mixers;
  c jsonb;
  keep uuid[] := '{}';
  i int := 0;
  x record;
begin
  if coalesce(char_length(btrim(p ->> 'name')), 0) not between 1 and 80
     or coalesce(char_length(btrim(p ->> 'venue')), 0) not between 1 and 80
     or not exists (select 1 from public.areas a where a.id = (p ->> 'area_id')::int and a.city_id = 'lagos')
     or s is null or e is null or s <= public.app_now() or s > public.app_now() + interval '90 days'
     or e <= s or e > s + interval '18 hours'
     or char_length(coalesce(p ->> 'description', '')) > 500
     or jsonb_typeof(p -> 'classes') <> 'array' or jsonb_array_length(p -> 'classes') not between 1 and 5 then
    raise exception 'check the mixer details' using errcode = '23514';
  end if;
  if p_id is null then
    insert into public.mixers (name, venue, area_id, starts_at, ends_at, description, created_by, created_at, updated_at)
    values (btrim(p ->> 'name'), btrim(p ->> 'venue'), (p ->> 'area_id')::int, s, e,
            nullif(btrim(p ->> 'description'), ''), me, public.app_now(), public.app_now())
    returning id into id_;
    insert into public.mixer_log (mixer_id, actor, action, at) values (id_, me, 'created', public.app_now());
  else
    select * into old from public.mixers where id = p_id and status = 'live' for update;
    if not found then raise exception 'no such mixer' using errcode = 'P0002'; end if;
    update public.mixers set name = btrim(p ->> 'name'), venue = btrim(p ->> 'venue'), area_id = (p ->> 'area_id')::int,
      starts_at = s, ends_at = e, description = nullif(btrim(p ->> 'description'), ''), updated_at = public.app_now()
     where id = p_id;
    insert into public.mixer_log (mixer_id, actor, action, at) values (id_, me, 'edited', public.app_now());
    if (old.starts_at, old.ends_at, old.venue, old.area_id) is distinct from (s, e, btrim(p ->> 'venue'), (p ->> 'area_id')::int)
       and exists (select 1 from public.tickets t where t.mixer_id = p_id and t.status = 'paid') then
      update public.mixers set changed_at = public.app_now() where id = p_id;
      update public.tickets set change_refund_until = public.app_now() + interval '48 hours' where mixer_id = p_id and status = 'paid';
      insert into public.mixer_log (mixer_id, actor, action, at) values (id_, me, 'date or venue changed', public.app_now());
    end if;
  end if;
  for c in select * from jsonb_array_elements(p -> 'classes') loop
    i := i + 1;
    begin
      if c ? 'id' and (c ->> 'id') is not null then
        if exists (select 1 from public.mixer_classes k where k.id = (c ->> 'id')::uuid and k.price_kobo <> (c ->> 'price_kobo')::int)
           and exists (select 1 from public.tickets t where t.class_id = (c ->> 'id')::uuid and t.status in ('paid', 'refunded', 'removed')) then
          raise exception 'a sold class''s price can''t change' using errcode = 'P0001';
        end if;
        update public.mixer_classes set name = btrim(c ->> 'name'), price_kobo = (c ->> 'price_kobo')::int,
          places = (c ->> 'places')::int, places_men = (c ->> 'places_men')::int, places_women = (c ->> 'places_women')::int,
          perks = coalesce(array(select btrim(v) from jsonb_array_elements_text(c -> 'perks') v), '{}'),
          vip_see = coalesce((c ->> 'vip_see')::boolean, false), vip_sit = coalesce((c ->> 'vip_sit')::boolean, false),
          position = i
         where id = (c ->> 'id')::uuid and mixer_id = id_ and not archived;
        if not found then raise exception 'no such class' using errcode = 'P0002'; end if;
        keep := keep || (c ->> 'id')::uuid;
      else
        insert into public.mixer_classes (mixer_id, name, price_kobo, places, places_men, places_women, perks, vip_see, vip_sit, position)
        values (id_, btrim(c ->> 'name'), (c ->> 'price_kobo')::int, (c ->> 'places')::int, (c ->> 'places_men')::int,
                (c ->> 'places_women')::int,
                coalesce(array(select btrim(v) from jsonb_array_elements_text(c -> 'perks') v), '{}'),
                coalesce((c ->> 'vip_see')::boolean, false), coalesce((c ->> 'vip_sit')::boolean, false), i)
        returning array_append(keep, id) into keep;
      end if;
    exception when check_violation or not_null_violation or invalid_text_representation then
      raise exception 'check the ticket classes' using errcode = '23514';
    end;
  end loop;
  if exists (select 1 from public.mixer_classes k, unnest(k.perks) perk where k.mixer_id = id_ and char_length(perk) not between 1 and 80) then
    raise exception 'check the ticket classes' using errcode = '23514';
  end if;
  if exists (select 1 from public.tickets t where t.mixer_id = id_ and not (t.class_id = any (keep))
              and (t.status = 'paid' or (t.status = 'held' and t.held_until > public.app_now()))) then
    raise exception 'a class with tickets can''t be removed' using errcode = 'P0001';
  end if;
  update public.waitlist set status = 'done' where mixer_id = id_ and not (class_id = any (keep)) and status in ('waiting', 'offered');
  -- A class anyone ever started paying for is archived (kept for its tickets and receipts), not deleted.
  update public.mixer_classes k set archived = true where k.mixer_id = id_ and not (k.id = any (keep))
    and exists (select 1 from public.tickets t where t.class_id = k.id);
  delete from public.mixer_classes k where k.mixer_id = id_ and not (k.id = any (keep))
    and not exists (select 1 from public.tickets t where t.class_id = k.id);
  for x in select k.id, k.places from public.mixer_classes k where k.mixer_id = id_ and not k.archived loop
    if public.class_free(x.id, case when x.places is null then 'man' end) < 0
       or (x.places is null and public.class_free(x.id, 'woman') < 0) then
      raise exception 'places can''t be fewer than tickets sold or held' using errcode = 'P0001';
    end if;
  end loop;
  return id_;
end $$;

create or replace function public.admin_mixers()
returns table (id uuid, name text, venue text, starts_at timestamptz, ends_at timestamptz, status text, sold int, places int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
  select m.id, m.name, m.venue, m.starts_at, m.ends_at, m.status,
         (select count(*)::int from public.tickets t where t.mixer_id = m.id and t.status = 'paid'),
         (select coalesce(sum(coalesce(c.places, c.places_men + c.places_women)), 0)::int from public.mixer_classes c where c.mixer_id = m.id and not c.archived)
    from public.mixers m order by m.starts_at desc;
end $$;

create or replace function public.mixer_detail(p_id uuid)
returns table (class_id uuid, class_name text, price_kobo int, amount_kobo int, perks text[], vip_see boolean,
               vip_sit boolean, state text, offer_until timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.price_kobo, public.checkout_amount(c.price_kobo), c.perks, c.vip_see, c.vip_sit,
    case
      when exists (select 1 from public.tickets t where t.class_id = c.id and t.user_id = auth.uid()
                    and (t.status = 'paid' or (t.status = 'held' and t.held_until > public.app_now()))) then 'mine'
      when w.status = 'offered' and w.offered_until > public.app_now() then 'offered'
      when w.status = 'waiting' then 'waiting'
      when public.class_free(c.id, public.my_side(c.id, auth.uid())) > 0
           and not public.class_has_queue(c.id, public.my_side(c.id, auth.uid())) then 'available'
      else 'full'
    end,
    case when w.status = 'offered' then w.offered_until end
  from public.mixer_classes c
  join public.mixers m on m.id = c.mixer_id
  left join public.waitlist w on w.class_id = c.id and w.user_id = auth.uid()
  where c.mixer_id = p_id and not c.archived and m.status = 'live' and public.can_see_people(auth.uid())
  order by c.position
$$;

create or replace function public.admin_mixer(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return (
    select jsonb_build_object('id', m.id, 'name', m.name, 'venue', m.venue, 'area_id', m.area_id,
      'starts_at', m.starts_at, 'ends_at', m.ends_at, 'description', m.description, 'status', m.status,
      'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'price_kobo', c.price_kobo,
          'places', c.places, 'places_men', c.places_men, 'places_women', c.places_women, 'perks', to_jsonb(c.perks),
          'vip_see', c.vip_see, 'vip_sit', c.vip_sit,
          'sold', (select count(*) from public.tickets t where t.class_id = c.id and t.status in ('paid', 'refunded', 'removed')))
        order by c.position) from public.mixer_classes c where c.mixer_id = m.id and not c.archived), '[]'::jsonb))
    from public.mixers m where m.id = p_id
  );
end $$;

create or replace function public.request_change_refund(p_ticket uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.tickets set status = 'refunded'
   where id = p_ticket and user_id = auth.uid() and status = 'paid' and change_refund_until > public.app_now()
     and scanned_at is null
     and exists (select 1 from public.mixers m where m.id = mixer_id and m.status = 'live' and m.starts_at > public.app_now());
  if not found then raise exception 'no refund for this ticket' using errcode = 'P0001'; end if;
  update public.payments set status = 'refund_pending' where ticket_id = p_ticket and status = 'paid';
end $$;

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
            where m.status = 'live' and m.starts_at > public.app_now() and not k.archived loop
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
    select r.to_user, 'sit', r.id::text, r.mixer_id from public.sit_requests r
     where r.status = 'pending' and not public.blocked_between(r.from_user, r.to_user)
    union all
    select r.from_user, 'sit_yes', r.id::text, r.mixer_id from public.sit_requests r
     where r.status = 'yes' and not public.blocked_between(r.from_user, r.to_user)
  ), sent as (
    insert into public.mixer_pushes (user_id, kind, ref, at)
    select d.user_id, d.kind, d.ref, now() from due d
    on conflict do nothing
    returning mixer_pushes.user_id, mixer_pushes.kind, mixer_pushes.ref
  )
  select sent.user_id, sent.kind, sent.ref, due.mixer_id from sent join due using (user_id, kind, ref);
end $$;

create or replace function public.answer_sit(p_request uuid, p_yes boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.sit_requests set status = case when p_yes then 'yes' else 'no' end, answered_at = public.app_now()
   where id = p_request and to_user = auth.uid() and status = 'pending' and not public.blocked_between(from_user, to_user);
  if not found then raise exception 'no such request' using errcode = 'P0002'; end if;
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
           where r.mixer_id = p_mixer and r.status = 'yes' and t.user_id in (r.from_user, r.to_user)
             and not public.blocked_between(r.from_user, r.to_user)
             and exists (select 1 from public.tickets x where x.mixer_id = p_mixer and x.status = 'paid'
                          and x.user_id = case when r.from_user = t.user_id then r.to_user else r.from_user end
                          and public.can_attend(x.user_id)))
  from public.tickets t
  join public.profiles p on p.id = t.user_id
  join public.mixer_classes c on c.id = t.class_id
  where t.mixer_id = p_mixer and t.status = 'paid' and public.can_attend(t.user_id)
  order by p.first_name, t.id;
end $$;

drop function public.admin_scan(text);
create function public.admin_scan(p_mixer uuid, p_token text)
returns table (result text, first_name text, class_name text, mixer_name text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare t public.tickets;
begin
  perform public.require_admin();
  select * into t from public.tickets x where x.qr_token = btrim(p_token) and x.status = 'paid' for update;
  if not found then return query select 'wrong'::text, null::text, null::text, null::text; return; end if;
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

-- Service role: payments still waiting, re-checked with backing off (again once at least half their age has
-- passed since the last check), at most 50 a run; each one returned is stamped as checked.
drop function public.payments_to_reconcile();
create function public.payments_to_reconcile() returns table (reference text)
language sql security definer set search_path = public as $$
  update public.payments p set checked_at = public.app_now()
   where p.id in (
     select x.id from public.payments x
      where x.status = 'initiated' and x.created_at <= public.app_now() - interval '10 minutes'
        and x.created_at > public.app_now() - interval '24 hours'
        and (x.checked_at is null or public.app_now() - x.checked_at >= (public.app_now() - x.created_at) / 2)
      order by x.checked_at nulls first, x.created_at
      limit 50)
  returning p.reference
$$;

-- Admins: money that needs a person: an amount that didn't match, a refund Paystack refused, or one not done
-- after a day.
create or replace function public.admin_payments_attention()
returns table (reference text, mixer_name text, class_name text, amount_kobo int, status text, created_at timestamptz,
               first_name text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
  select p.reference, p.mixer_name, p.class_name, p.amount_kobo, p.status, p.created_at,
         (select pr.first_name from public.profiles pr where pr.id = p.user_id)
    from public.payments p
   where p.status in ('mismatch', 'refund_failed')
      or (p.status in ('refund_pending', 'refund_sent') and p.paid_at < public.app_now() - interval '1 day')
   order by p.created_at;
end $$;

create or replace function public.admin_retry_refund(p_reference text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  update public.payments set status = 'refund_pending' where reference = p_reference and status = 'refund_failed';
  if not found then raise exception 'no failed refund' using errcode = 'P0002'; end if;
end $$;

revoke execute on function public.blocked_between(uuid, uuid), public.can_attend(uuid) from public, anon, authenticated;
revoke execute on function public.payments_to_reconcile() from public, anon, authenticated;
grant execute on function public.payments_to_reconcile() to service_role;
revoke execute on function public.admin_scan(uuid, text), public.admin_payments_attention(), public.admin_retry_refund(text)
  from public, anon;
grant execute on function public.admin_scan(uuid, text), public.admin_payments_attention(), public.admin_retry_refund(text)
  to authenticated;
