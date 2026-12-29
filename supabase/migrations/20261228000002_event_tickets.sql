-- Organiser features, task 2: approved organisers sell tickets to their events inside Amor. Paystack splits each
-- payment: the organiser's subaccount gets the ticket price less Amor's 10% (after any promo, rounded to the naira);
-- Amor gets its 10% plus the fee line. As for mixers, a ticket is issued only by apply_payment after Paystack's
-- verify API, holds last 15 minutes, sales stop at the start, and refunds happen only when the event is cancelled
-- (or its organiser removed or erased), a payment arrives after the last place went, or a holder asks within 48
-- hours of a date, time or venue change. One ticket per member per event. Nobody but the buyer sees who bought.

create table public.event_ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  price_kobo int not null check (price_kobo between 50000 and 100000000 and price_kobo % 100 = 0),
  early_price_kobo int check (early_price_kobo >= 50000 and early_price_kobo % 100 = 0),
  early_until timestamptz,
  places int not null check (places between 1 and 10000),
  perks text check (char_length(perks) between 1 and 120),
  position int not null default 0,
  archived boolean not null default false,   -- removed by the organiser, kept because tickets point at it
  check ((early_price_kobo is null) = (early_until is null)),
  check (early_price_kobo < price_kobo)
);
create index event_ticket_types_event on public.event_ticket_types (event_id) where not archived;

create table public.event_promos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]{4,16}$'),
  percent_off int not null check (percent_off between 5 and 90),
  max_uses int check (max_uses between 1 and 10000),
  ends_at timestamptz,
  uses int not null default 0,   -- paid tickets and live holds, refreshed at each checkout and payment
  unique (event_id, code)
);

create table public.event_tickets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  type_id uuid not null references public.event_ticket_types (id),
  user_id uuid not null references public.profiles (id) on delete cascade,
  promo_id uuid references public.event_promos (id) on delete set null,
  status text not null check (status in ('held', 'expired', 'paid', 'removed', 'refunded')),
  held_until timestamptz,
  qr_token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  scanned_at timestamptz,
  scanned_by uuid references auth.users (id) on delete set null,
  change_refund_until timestamptz,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create unique index event_tickets_one_per_event on public.event_tickets (event_id, user_id) where status in ('held', 'paid');
create index event_tickets_type on public.event_tickets (type_id, status);
create index event_tickets_promo on public.event_tickets (promo_id) where promo_id is not null;

alter table public.event_ticket_types enable row level security;   -- functions only
alter table public.event_promos enable row level security;
alter table public.event_tickets enable row level security;
revoke all on public.event_ticket_types, public.event_promos, public.event_tickets from anon, authenticated;

-- Event ticket payments share payments (receipts: mixer_name is the event, class_name the ticket type).
-- Nullable, and read by no existing page, so deploying before this migration breaks nothing.
alter table public.payments
  add column event_ticket_id uuid references public.event_tickets (id) on delete set null deferrable initially deferred,
  add column organiser_kobo int,
  add column amor_kobo int,
  add column subaccount text;
alter table public.payments drop constraint payments_kind_check,
  add constraint payments_kind_check check (kind in ('mixer_ticket', 'plus_month', 'plus_renewal', 'super_pack', 'event_ticket'));
create index payments_event_ticket on public.payments (event_ticket_id) where event_ticket_id is not null;

-- The one organiser-permission check for event tickets (a later task adds the door team's co-hosts).
create or replace function public.event_owner_ok(p_event uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_user is not null and public.is_organiser(p_user)
     and exists (select 1 from public.events e where e.id = p_event and e.organiser = p_user)
$$;

-- Places left of a type: places minus paid tickets and live holds.
create or replace function public.event_type_free(p_type uuid) returns int
language sql stable security definer set search_path = public as $$
  select k.places - (select count(*) from public.event_tickets t where t.type_id = k.id
                      and (t.status = 'paid' or (t.status = 'held' and t.held_until > public.app_now())))::int
  from public.event_ticket_types k where k.id = p_type
$$;

-- A promo's uses: paid tickets and live holds with it.
create or replace function public.promo_taken(p_promo uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.event_tickets t
   where t.promo_id = p_promo and (t.status = 'paid' or (t.status = 'held' and t.held_until > public.app_now()))
$$;

create or replace function public.promo_sync(p_promo uuid) returns void
language sql security definer set search_path = public as $$
  update public.event_promos set uses = public.promo_taken(id) where id = p_promo
$$;

-- What a type costs right now: the early-bird price until early_until, then the price.
create or replace function public.event_type_price(k public.event_ticket_types) returns int
language sql stable set search_path = public as $$
  select case when k.early_price_kobo is not null and public.app_now() < k.early_until then k.early_price_kobo else k.price_kobo end
$$;

-- Organiser (or, later, a co-host): set an event's ticket types (p: an array, in order; an item with "id" edits that
-- type, one without adds a type, a type left out is removed). Paid tickets need the organiser's payouts set up.
-- 42501 not yours; 23514 check the details; P0001 a rule (payouts, a sold type's price or removal, places below
-- what's sold or held); P0002 the event is over, started or cancelled.
create or replace function public.save_ticket_types(p_event uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  e public.events;
  x jsonb;
  keep uuid[] := '{}';
  i int := 0;
  tid uuid;
  old public.event_ticket_types;
  r record;
begin
  if not public.event_owner_ok(p_event, auth.uid()) then raise exception 'not your event' using errcode = '42501'; end if;
  select * into e from public.events where id = p_event for update;
  if e.status <> 'live' or e.starts_at <= public.app_now() then raise exception 'not on sale' using errcode = 'P0002'; end if;
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) > 5 then
    raise exception 'check the ticket types' using errcode = '23514';
  end if;
  if jsonb_array_length(p) > 0 and not public.payouts_ready(e.organiser) then
    raise exception 'set up payouts first' using errcode = 'P0001';
  end if;
  for x in select * from jsonb_array_elements(p) loop
    i := i + 1;
    begin
      if (x ->> 'early_until')::timestamptz > e.starts_at then raise exception using errcode = '23514'; end if;
      if x ? 'id' and (x ->> 'id') is not null then
        select * into old from public.event_ticket_types k where k.id = (x ->> 'id')::uuid and k.event_id = p_event and not k.archived for update;
        if not found then raise exception 'no such ticket type' using errcode = 'P0002'; end if;
        if old.price_kobo <> (x ->> 'price_kobo')::int
           and exists (select 1 from public.event_tickets t where t.type_id = old.id and t.status in ('paid', 'refunded', 'removed')) then
          raise exception 'a sold ticket type''s price can''t change' using errcode = 'P0001';
        end if;
        update public.event_ticket_types set name = btrim(x ->> 'name'), price_kobo = (x ->> 'price_kobo')::int,
          early_price_kobo = (x ->> 'early_price_kobo')::int, early_until = (x ->> 'early_until')::timestamptz,
          places = (x ->> 'places')::int, perks = nullif(btrim(coalesce(x ->> 'perks', '')), ''), position = i
         where id = old.id;
        keep := keep || old.id;
      else
        insert into public.event_ticket_types (event_id, name, price_kobo, early_price_kobo, early_until, places, perks, position)
        values (p_event, btrim(x ->> 'name'), (x ->> 'price_kobo')::int, (x ->> 'early_price_kobo')::int,
                (x ->> 'early_until')::timestamptz, (x ->> 'places')::int, nullif(btrim(coalesce(x ->> 'perks', '')), ''), i)
        returning id into tid;
        keep := keep || tid;
      end if;
    exception when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format
                   or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'check the ticket types' using errcode = '23514';
    end;
  end loop;
  if exists (select 1 from public.event_tickets t join public.event_ticket_types k on k.id = t.type_id
              where k.event_id = p_event and not k.archived and not (k.id = any (keep))
                and (t.status in ('paid', 'refunded', 'removed') or (t.status = 'held' and t.held_until > public.app_now()))) then
    raise exception 'a ticket type with sales can''t be removed' using errcode = 'P0001';
  end if;
  delete from public.event_ticket_types k where k.event_id = p_event and not (k.id = any (keep))
    and not exists (select 1 from public.event_tickets t where t.type_id = k.id);
  update public.event_ticket_types set archived = true where event_id = p_event and not (id = any (keep));
  for r in select k.id from public.event_ticket_types k where k.event_id = p_event and not k.archived loop
    if public.event_type_free(r.id) < 0 then
      raise exception 'places can''t be fewer than tickets sold or held' using errcode = 'P0001';
    end if;
  end loop;
end $$;

-- Organiser: set an event's promo codes (p: an array of {id?, code, percent_off, max_uses?, ends_at?}; a code left
-- out is removed). 42501 not yours; 23514 check the codes; P0002 the event is over or cancelled.
create or replace function public.save_promos(p_event uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  e public.events;
  x jsonb;
  keep uuid[] := '{}';
  pid uuid;
begin
  if not public.event_owner_ok(p_event, auth.uid()) then raise exception 'not your event' using errcode = '42501'; end if;
  select * into e from public.events where id = p_event for update;
  if e.status <> 'live' or e.starts_at <= public.app_now() then raise exception 'not on sale' using errcode = 'P0002'; end if;
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) > 20 then
    raise exception 'check the codes' using errcode = '23514';
  end if;
  for x in select * from jsonb_array_elements(p) loop
    begin
      if x ? 'id' and (x ->> 'id') is not null then
        update public.event_promos set code = upper(btrim(x ->> 'code')), percent_off = (x ->> 'percent_off')::int,
          max_uses = (x ->> 'max_uses')::int, ends_at = (x ->> 'ends_at')::timestamptz
         where id = (x ->> 'id')::uuid and event_id = p_event
        returning id into pid;
        if pid is null then raise exception 'no such code' using errcode = 'P0002'; end if;
      else
        insert into public.event_promos (event_id, code, percent_off, max_uses, ends_at)
        values (p_event, upper(btrim(x ->> 'code')), (x ->> 'percent_off')::int, (x ->> 'max_uses')::int, (x ->> 'ends_at')::timestamptz)
        returning id into pid;
      end if;
      keep := keep || pid;
      pid := null;
    exception when check_violation or not_null_violation or unique_violation or invalid_text_representation
                   or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
      raise exception 'check the codes' using errcode = '23514';
    end;
  end loop;
  delete from public.event_promos where event_id = p_event and not (id = any (keep));
end $$;

-- Organiser: the event's ticket types and promo codes, for the Studio editor. Never who bought.
create or replace function public.organiser_ticket_setup(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.event_owner_ok(p_event, auth.uid()) then raise exception 'not your event' using errcode = '42501'; end if;
  return jsonb_build_object(
    'types', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'price_kobo', k.price_kobo,
        'early_price_kobo', k.early_price_kobo, 'early_until', k.early_until, 'places', k.places, 'perks', k.perks,
        'sold', (select count(*) from public.event_tickets t where t.type_id = k.id and t.status = 'paid'),
        'places_left', public.event_type_free(k.id)) order by k.position)
      from public.event_ticket_types k where k.event_id = p_event and not k.archived), '[]'::jsonb),
    'promos', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'percent_off', x.percent_off,
        'max_uses', x.max_uses, 'ends_at', x.ends_at, 'uses', public.promo_taken(x.id)) order by x.code)
      from public.event_promos x where x.event_id = p_event), '[]'::jsonb),
    'payouts_ready', public.payouts_ready((select organiser from public.events where id = p_event)));
end $$;

-- Members: an event's ticket types with what they cost now and how many places are left.
create or replace function public.event_ticket_options(p_event uuid)
returns table (type_id uuid, name text, price_kobo int, regular_price_kobo int, early_until timestamptz, amount_kobo int,
               perks text, places_left int, mine boolean)
language sql stable security definer set search_path = public as $$
  select k.id, k.name, public.event_type_price(k), k.price_kobo,
         case when public.event_type_price(k) <> k.price_kobo then k.early_until end,
         public.checkout_amount(public.event_type_price(k)), k.perks, greatest(public.event_type_free(k.id), 0),
         exists (select 1 from public.event_tickets t where t.type_id = k.id and t.user_id = auth.uid()
                  and (t.status = 'paid' or (t.status = 'held' and t.held_until > public.app_now())))
  from public.event_ticket_types k
  join public.events e on e.id = k.event_id
  where k.event_id = p_event and not k.archived and e.status = 'live' and e.ends_at > public.app_now()
    and public.payouts_ready(e.organiser) and public.can_see_people(auth.uid())
  order by k.position
$$;

-- Internal: hold a place for p_user for p_hold (never past the start) and record the payment Amor expects.
-- start_event_checkout uses 15 minutes; Pay for me (a later task) a longer hold. Errors: P0002 no such ticket, not
-- on sale or full; P0001 your own event or already have a ticket; P0003 the promo code doesn't work.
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
                               amount_kobo, organiser_kobo, amor_kobo, subaccount, status, created_at)
  values (ref, p_user, 'event_ticket', t, e.name, k.name, price, amt - price, amt, price - cut, cut, sub, 'initiated',
          public.app_now());
  if pr.id is not null then perform public.promo_sync(pr.id); end if;
  return query select ref, t, price, amt - price, amt, sub, cut + (amt - price);
end $$;

-- Member: start buying a ticket (a 15-minute hold). 42501 can't buy; see event_checkout_hold for the rest.
create or replace function public.start_event_checkout(p_type uuid, p_promo text default null)
returns table (reference text, ticket_id uuid, price_kobo int, fee_kobo int, amount_kobo int, subaccount text, amor_charge_kobo int)
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.can_see_people(me) then raise exception 'can''t buy tickets' using errcode = '42501'; end if;
  return query select * from public.event_checkout_hold(p_type, me, p_promo, interval '15 minutes');
end $$;

-- Called by apply_payment for an event ticket payment it has already checked (event, status, amount, currency).
-- A live hold is issued; a lapsed one only if the event hasn't started, the member has no other ticket, a place is
-- left and its promo code (if any) has a use left. Otherwise the money goes back.
create or replace function public.apply_event_ticket_payment(p public.payments, p_paystack_id bigint) returns text
language plpgsql security definer set search_path = public as $$
declare
  t public.event_tickets;
  e public.events;
  pr public.event_promos;
  live_hold boolean;
begin
  select * into t from public.event_tickets where id = p.event_ticket_id;
  if found then
    perform pg_advisory_xact_lock(hashtext('event_type:' || t.type_id::text));
    select * into t from public.event_tickets where id = p.event_ticket_id;
    -- Shares the row lock that cancelling takes, so a cancel and a payment can't pass each other.
    select * into e from public.events where id = t.event_id for share;
    if t.promo_id is not null then select * into pr from public.event_promos where id = t.promo_id for update; end if;
  end if;
  live_hold := t.status = 'held' and t.held_until > public.app_now();
  if t.id is not null and e.status = 'live' and t.status in ('held', 'expired')
     and (live_hold
          or (e.starts_at > public.app_now()
              and not exists (select 1 from public.event_tickets x where x.event_id = t.event_id and x.user_id = t.user_id
                                and x.id <> t.id and x.status in ('held', 'paid'))
              and public.event_type_free(t.type_id) > 0
              and (pr.id is null or pr.max_uses is null or public.promo_taken(pr.id) < pr.max_uses))) then
    update public.event_tickets set status = 'paid', paid_at = public.app_now(), held_until = null where id = t.id;
    update public.payments set status = 'paid', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
    if pr.id is not null then perform public.promo_sync(pr.id); end if;
    return 'issued';
  end if;
  if t.id is not null and t.status = 'held' then update public.event_tickets set status = 'expired' where id = t.id; end if;
  update public.payments set status = 'refund_pending', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
  if pr.id is not null then perform public.promo_sync(pr.id); end if;
  return 'late_refund';
end $$;

-- apply_payment as in 20261223000001_super_pack.sql, with event tickets handed to apply_event_ticket_payment.
create or replace function public.apply_payment(p_reference text, p_amount int, p_currency text, p_paystack_id bigint,
                                     p_event_key text, p_authorization jsonb default null) returns text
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
  if p.kind in ('plus_month', 'plus_renewal') then
    return public.apply_plus_payment(p, p_paystack_id, p_authorization);
  end if;
  if p.kind = 'super_pack' then
    return public.apply_super_pack_payment(p, p_paystack_id);
  end if;
  if p.kind = 'event_ticket' then
    return public.apply_event_ticket_payment(p, p_paystack_id);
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

-- Paystack's page couldn't be opened, or the member gave up: free the place (a mixer's or an event's) now.
create or replace function public.release_hold(p_reference text) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  update public.tickets t set status = 'expired'
    from public.payments p
   where p.reference = p_reference and p.user_id = auth.uid() and p.status = 'initiated'
     and t.id = p.ticket_id and t.status = 'held';
  update public.event_tickets t set status = 'expired'
    from public.payments p
   where p.reference = p_reference and p.user_id = auth.uid() and p.status = 'initiated'
     and t.id = p.event_ticket_id and t.status = 'held'
  returning t.promo_id into pid;
  if pid is not null then perform public.promo_sync(pid); end if;
end $$;

-- Member: your event tickets (the QR only once paid). Lapsed holds aren't shown.
create or replace function public.my_event_tickets()
returns table (ticket_id uuid, event_id uuid, event_name text, venue text, area_name text, starts_at timestamptz,
               ends_at timestamptz, event_status text, organisation text, type_name text, perks text, status text,
               held_until timestamptz, qr_token text, scanned_at timestamptz, change_refund_until timestamptz)
language sql stable security definer set search_path = public as $$
  select t.id, e.id, e.name, e.venue, a.name, e.starts_at, e.ends_at, e.status, o.organisation, k.name, k.perks, t.status,
         t.held_until, case when t.status = 'paid' then t.qr_token end, t.scanned_at, t.change_refund_until
  from public.event_tickets t
  join public.events e on e.id = t.event_id
  join public.areas a on a.id = e.area_id
  join public.event_ticket_types k on k.id = t.type_id
  left join public.organisers o on o.user_id = e.organiser
  where t.user_id = auth.uid() and t.status <> 'expired' and not (t.status = 'held' and t.held_until <= public.app_now())
  order by e.starts_at desc, t.created_at desc
$$;

-- Member: a holder asks for their money back within 48 hours of a date, time or venue change (before the start,
-- and not once scanned).
create or replace function public.request_event_change_refund(p_ticket uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.event_tickets set status = 'refunded'
   where id = p_ticket and user_id = auth.uid() and status = 'paid' and change_refund_until > public.app_now()
     and scanned_at is null
     and exists (select 1 from public.events e where e.id = event_id and e.status = 'live' and e.starts_at > public.app_now());
  if not found then raise exception 'no refund for this ticket' using errcode = 'P0001'; end if;
  update public.payments set status = 'refund_pending' where event_ticket_id = p_ticket and status = 'paid';
end $$;

-- Whatever cancels an event (its organiser, or removing the organiser) refunds every paid ticket, fee included,
-- and ends the holds (not once the event has ended: it took place). A change of date, time or venue opens the
-- 48-hour refund window for holders.
create or replace function public.events_ticket_changes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'live' and new.status = 'cancelled' then
    if old.ends_at <= public.app_now() then return null; end if;
    update public.payments p set status = 'refund_pending'
      from public.event_tickets t where t.id = p.event_ticket_id and t.event_id = new.id and t.status = 'paid' and p.status = 'paid';
    update public.event_tickets set status = 'refunded' where event_id = new.id and status = 'paid';
    update public.event_tickets set status = 'expired' where event_id = new.id and status = 'held';
  elsif new.status = 'live'
        and (old.starts_at, old.ends_at, old.venue, old.area_id) is distinct from (new.starts_at, new.ends_at, new.venue, new.area_id) then
    update public.event_tickets set change_refund_until = public.app_now() + interval '48 hours'
     where event_id = new.id and status = 'paid';
  end if;
  return null;
end $$;
create trigger events_ticket_changes after update of status, starts_at, ends_at, venue, area_id on public.events
  for each row execute function public.events_ticket_changes();

-- Erasing an organiser's account deletes their events: refund the paid tickets of any that hadn't ended.
create or replace function public.events_ticket_erasure() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'live' and old.ends_at > public.app_now() then
    update public.payments p set status = 'refund_pending'
      from public.event_tickets t where t.id = p.event_ticket_id and t.event_id = old.id and t.status = 'paid' and p.status = 'paid';
  end if;
  return old;
end $$;
create trigger events_ticket_erasure before delete on public.events
  for each row execute function public.events_ticket_erasure();

revoke execute on function public.event_owner_ok(uuid, uuid), public.event_type_free(uuid), public.promo_taken(uuid),
  public.promo_sync(uuid), public.event_type_price(public.event_ticket_types),
  public.event_checkout_hold(uuid, uuid, text, interval), public.apply_event_ticket_payment(public.payments, bigint),
  public.events_ticket_changes(), public.events_ticket_erasure() from public, anon, authenticated;
revoke execute on function public.apply_payment(text, int, text, bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_payment(text, int, text, bigint, text, jsonb) to service_role;
revoke execute on function public.save_ticket_types(uuid, jsonb), public.save_promos(uuid, jsonb),
  public.organiser_ticket_setup(uuid), public.event_ticket_options(uuid), public.start_event_checkout(uuid, text),
  public.release_hold(text), public.my_event_tickets(), public.request_event_change_refund(uuid) from public, anon;
grant execute on function public.save_ticket_types(uuid, jsonb), public.save_promos(uuid, jsonb),
  public.organiser_ticket_setup(uuid), public.event_ticket_options(uuid), public.start_event_checkout(uuid, text),
  public.release_hold(text), public.my_event_tickets(), public.request_event_change_refund(uuid) to authenticated;
