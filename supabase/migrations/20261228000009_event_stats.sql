-- Organiser features, task 7: how each event did. The organiser and their co-hosts (can_run_event 'stats') see page
-- views, tickets sold by type, the organiser's earnings, check-ins and matches made. Counts only: never who.

create table public.event_views (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,   -- the Lagos day
  primary key (event_id, user_id, day)
);
create index event_views_user on public.event_views (user_id);
alter table public.event_views enable row level security;   -- functions only
revoke all on public.event_views from anon, authenticated;

-- Each event ticket payment keeps its event and type: erasing the buyer's account deletes their ticket, and the
-- organiser's sales and earnings mustn't go with it. Deferred as event_ticket_id is: erasing an organiser updates these
-- payments (refunds) and deletes the event in one go.
alter table public.payments
  add column event_id uuid references public.events (id) on delete set null deferrable initially deferred,
  add column event_type_id uuid references public.event_ticket_types (id) on delete set null deferrable initially deferred;
create index payments_event on public.payments (event_id) where event_id is not null;
-- Last of the changes to payments: the deferred checks it queues would block any later one in this transaction.
update public.payments p set event_id = t.event_id, event_type_id = t.type_id
  from public.event_tickets t where t.id = p.event_ticket_id;

-- Member: I opened this event's page. Counted once a day; the organiser's and their team's own visits aren't.
create or replace function public.note_event_view(p_event uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.event_views (event_id, user_id, day)
  select e.id, p.id, public.lagos_today() from public.events e, public.profiles p
   where e.id = p_event and e.status = 'live' and p.id = auth.uid() and e.organiser <> p.id
     and not exists (select 1 from public.organiser_team t where t.organiser = e.organiser and t.member = p.id)
  on conflict do nothing
$$;

-- Organiser or co-host: an event's numbers. 42501 not yours.
--   views         member-days
--   types         [{name, sold}]: payments still paid for each type on sale (or removed after selling)
--   earnings_kobo the organiser's 90% of payments still paid (not refunded or waiting to be)
--   checkins      null until the event ends, as organiser_events() has it: a live count would show who just arrived
--   matches       matches made between two people who checked in, from the start until 7 days after the end;
--                 null until the event has ended and at least 5 people have checked in
create or replace function public.event_stats(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e public.events;
  came int;
begin
  if not public.can_run_event(p_event, auth.uid(), 'stats') then
    raise exception 'not your event' using errcode = '42501';
  end if;
  select * into e from public.events where id = p_event;
  select count(*) into came from public.checkins c where c.event_id = p_event;
  return jsonb_build_object(
    'views', (select count(*) from public.event_views v where v.event_id = p_event),
    'types', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'sold', x.sold) order by x.position, x.name)
      from (select k.name, k.position, k.archived,
                   (select count(*) from public.payments p where p.event_id = p_event and p.event_type_id = k.id
                     and p.status = 'paid') as sold
              from public.event_ticket_types k where k.event_id = p_event) x
     where not x.archived or x.sold > 0), '[]'::jsonb),
    'earnings_kobo', (select coalesce(sum(p.organiser_kobo), 0) from public.payments p
     where p.event_id = p_event and p.status = 'paid'),
    'checkins', case when e.ends_at <= public.app_now() then came end,
    'matches', case when came >= 5 and e.ends_at <= public.app_now() then (select count(*) from public.matches m
      where m.created_at >= e.starts_at and m.created_at <= e.ends_at + interval '7 days'
        and exists (select 1 from public.checkins c where c.event_id = p_event and c.user_id = m.user_a)
        and exists (select 1 from public.checkins c where c.event_id = p_event and c.user_id = m.user_b)) end);
end $$;

revoke execute on function public.note_event_view(uuid), public.event_stats(uuid) from public, anon;
grant execute on function public.note_event_view(uuid), public.event_stats(uuid) to authenticated;

-- The checkout and Pay for me, as in 20261228000002_event_tickets.sql and 20261228000006_pay_for_me.sql but for the
-- payment's event_id and event_type_id.
create or replace function public.event_checkout_hold(p_type uuid, p_user uuid, p_promo text, p_hold interval)
returns table (reference text, ticket_id uuid, price_kobo int, fee_kobo int, amount_kobo int, subaccount text, amor_charge_kobo int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  k public.event_ticket_types;
  e public.events;
  pr public.event_promos;
  sub text;
  price int;
  cut int;
  amt int;
  t uuid;
  ref text := 'amor_' || replace(gen_random_uuid()::text, '-', '');
begin
  select * into k from public.event_ticket_types x where x.id = p_type and not x.archived;
  if not found then raise exception 'no such ticket' using errcode = 'P0002'; end if;
  select * into e from public.events x where x.id = k.event_id;
  select o.subaccount into sub from public.organiser_payouts o where o.user_id = e.organiser;
  if e.status <> 'live' or e.starts_at <= public.app_now() or not public.payouts_ready(e.organiser) or sub is null then
    raise exception 'not on sale' using errcode = 'P0002';
  end if;
  if public.event_owner_ok(e.id, p_user) then raise exception 'your own event' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('event_type:' || p_type::text));
  update public.event_tickets x set status = 'expired'
   where x.event_id = e.id and x.user_id = p_user and x.status = 'held' and x.held_until <= public.app_now();
  if exists (select 1 from public.event_tickets x where x.event_id = e.id and x.user_id = p_user and x.status in ('held', 'paid')) then
    raise exception 'you already have a ticket' using errcode = 'P0001';
  end if;
  if public.event_type_free(p_type) <= 0 then raise exception 'full' using errcode = 'P0002'; end if;
  price := public.event_type_price(k);
  if nullif(btrim(coalesce(p_promo, '')), '') is not null then
    -- The promo's row lock counts its uses one checkout at a time, across all of the event's types.
    select * into pr from public.event_promos x where x.event_id = e.id and x.code = upper(btrim(p_promo)) for update;
    if pr.id is null or pr.ends_at <= public.app_now()
       or (pr.max_uses is not null and public.promo_taken(pr.id) >= pr.max_uses) then
      raise exception 'that code doesn''t work' using errcode = 'P0003';
    end if;
    price := (round(price * (100 - pr.percent_off) / 10000.0) * 100)::int;
  end if;
  cut := (round(price / 1000.0) * 100)::int;          -- Amor's 10%, to the nearest naira
  amt := public.checkout_amount(price);
  insert into public.event_tickets (event_id, type_id, user_id, promo_id, status, held_until, created_at)
  values (e.id, p_type, p_user, pr.id, 'held', least(public.app_now() + p_hold, e.starts_at), public.app_now())
  returning id into t;
  insert into public.payments (reference, user_id, kind, event_ticket_id, mixer_name, class_name, price_kobo, fee_kobo,
                               amount_kobo, organiser_kobo, amor_kobo, subaccount, status, created_at, event_id, event_type_id)
  values (ref, p_user, 'event_ticket', t, e.name, k.name, price, amt - price, amt, price - cut, cut, sub, 'initiated',
          public.app_now(), e.id, p_type);
  if pr.id is not null then perform public.promo_sync(pr.id); end if;
  return query select ref, t, price, amt - price, amt, sub, cut + (amt - price);
end $$;

create or replace function public.start_pay_request_checkout(p_token text, p_email text)
returns table (reference text, price_kobo int, fee_kobo int, amount_kobo int, subaccount text, amor_charge_kobo int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  r public.pay_requests;
  ref text := 'amor_' || replace(gen_random_uuid()::text, '-', '');
  email text := lower(btrim(coalesce(p_email, '')));
begin
  if char_length(email) > 254 or email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'check the email' using errcode = '23514';
  end if;
  select * into r from public.pay_requests x where x.token = p_token for update;
  if not found or public.pay_request_status(r) <> 'open' then raise exception 'this request has ended' using errcode = 'P0002'; end if;
  if (select count(*) from public.payments x where x.pay_request_id = r.id
       and x.created_at > public.app_now() - interval '15 minutes') >= 5 then
    raise exception 'slow down' using errcode = 'P0004';
  end if;
  insert into public.payments (reference, user_id, kind, ticket_id, event_ticket_id, mixer_name, class_name, price_kobo,
                               fee_kobo, amount_kobo, organiser_kobo, amor_kobo, subaccount, status, created_at, pay_request_id,
                               event_id, event_type_id)
  values (ref, r.requester, case r.kind when 'event' then 'event_ticket' else 'mixer_ticket' end,
          case when r.kind = 'mixer' then r.ticket_id end, case when r.kind = 'event' then r.ticket_id end,
          r.item_name, r.ticket_name, r.price_kobo, r.fee_kobo, r.amount_kobo, r.organiser_kobo, r.amor_kobo, r.subaccount,
          'initiated', public.app_now(), r.id,
          case when r.kind = 'event' then r.target_id end, case when r.kind = 'event' then r.type_id end);
  update public.pay_requests x set payer_email_hash = public.email_hash(email) where x.id = r.id;
  return query select ref, r.price_kobo, r.fee_kobo, r.amount_kobo, r.subaccount,
                      case when r.kind = 'event' then r.amor_kobo + r.fee_kobo end;
end $$;

-- As in 20261228000008_event_door.sql, but co-hosts also get events that ended in the last 30 days, marked "past",
-- for their numbers. The door's list is unchanged.
create or replace function public.my_teams()
returns table (organiser uuid, organisation text, role text, events jsonb)
language sql stable security definer set search_path = public as $$
  select t.organiser, o.organisation, t.role,
    coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'venue', e.venue, 'area', a.name,
                'area_id', e.area_id, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'link', e.link,
                'description', e.description, 'category', e.category, 'price_naira', e.price_naira,
                'dress_code', e.dress_code, 'age_min', e.age_min, 'age_max', e.age_max, 'capacity', e.capacity,
                'past', e.ends_at + interval '1 hour' < public.app_now())
              order by e.ends_at + interval '1 hour' < public.app_now(), e.starts_at, e.id)
       from public.events e join public.areas a on a.id = e.area_id
      where e.organiser = t.organiser and e.status = 'live'
        and (e.ends_at + interval '1 hour' >= public.app_now()
             or (t.role = 'cohost' and e.ends_at + interval '30 days' >= public.app_now()))), '[]'::jsonb)
  from public.organiser_team t
  join public.organisers o on o.user_id = t.organiser and o.status = 'approved'
  where t.member = auth.uid() and not public.helper_blocked(t.member)
  order by o.organisation, t.organiser
$$;

-- As in 20261228000002_event_tickets.sql, but the refunds find payments by their own event_id, not through the ticket:
-- a buyer who erased their account has no ticket left, and must still get their money back.
create or replace function public.events_ticket_changes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'live' and new.status = 'cancelled' then
    if old.ends_at <= public.app_now() then return null; end if;
    update public.payments set status = 'refund_pending' where event_id = new.id and status = 'paid';
    update public.event_tickets set status = 'refunded' where event_id = new.id and status = 'paid';
    update public.event_tickets set status = 'expired' where event_id = new.id and status = 'held';
  elsif new.status = 'live'
        and (old.starts_at, old.ends_at, old.venue, old.area_id) is distinct from (new.starts_at, new.ends_at, new.venue, new.area_id) then
    update public.event_tickets set change_refund_until = public.app_now() + interval '48 hours'
     where event_id = new.id and status = 'paid';
  end if;
  return null;
end $$;

create or replace function public.events_ticket_erasure() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'live' and old.ends_at > public.app_now() then
    update public.payments set status = 'refund_pending' where event_id = old.id and status = 'paid';
  end if;
  return old;
end $$;
