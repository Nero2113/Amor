-- Phase 6C, task 3: tickets, holds, payments, the waitlist and refunds.
-- A ticket is issued only by apply_payment (service role: the Paystack webhook after Paystack's verify API, or
-- the reconcile job), exactly once per payment and per Paystack event. Starting checkout holds a place for 15
-- minutes; a full class (or side, for a men/women split) has a waitlist whose offers last 24 hours. Refunds only
-- when Amor cancels, a late payment finds no place, or a holder asks within 48 hours of a date/venue change.

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  mixer_id uuid not null references public.mixers (id) on delete cascade,
  class_id uuid not null references public.mixer_classes (id),
  user_id uuid not null references public.profiles (id) on delete cascade,
  side text check (side in ('man', 'woman')),
  status text not null check (status in ('held', 'expired', 'paid', 'removed', 'refunded')),
  held_until timestamptz,
  show_to_vip boolean not null default false,
  qr_token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  scanned_at timestamptz,
  change_refund_until timestamptz,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create unique index tickets_one_per_mixer on public.tickets (mixer_id, user_id) where status in ('held', 'paid');
create index tickets_class on public.tickets (class_id, status);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  -- Checked at the end of the statement: erasing an account deletes its tickets and clears user_id here in
  -- the same cascade, and an immediate check would see the ticket gone before ticket_id is cleared.
  ticket_id uuid references public.tickets (id) on delete set null deferrable initially deferred,
  mixer_name text not null,
  class_name text not null,
  price_kobo int not null,
  fee_kobo int not null,
  amount_kobo int not null,
  status text not null check (status in ('initiated', 'paid', 'mismatch', 'refund_pending', 'refund_sent', 'refunded', 'refund_failed')),
  paystack_id bigint,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz
);
create index payments_user on public.payments (user_id, created_at desc);
create index payments_open on public.payments (status, created_at) where status in ('initiated', 'refund_pending');

create table public.paystack_events (
  event_key text primary key,
  at timestamptz not null default now()
);

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  mixer_id uuid not null references public.mixers (id) on delete cascade,
  class_id uuid not null references public.mixer_classes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  side text check (side in ('man', 'woman')),
  status text not null default 'waiting' check (status in ('waiting', 'offered', 'lapsed', 'done')),
  joined_at timestamptz not null default now(),
  offered_until timestamptz,
  unique (class_id, user_id)
);

create table public.mixer_pushes (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  ref text not null,
  at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);

alter table public.tickets enable row level security;
alter table public.payments enable row level security;
alter table public.paystack_events enable row level security;
alter table public.waitlist enable row level security;
alter table public.mixer_pushes enable row level security;
revoke all on public.tickets, public.payments, public.paystack_events, public.waitlist, public.mixer_pushes from anon, authenticated;

alter table public.push_log drop constraint push_log_kind_check;
alter table public.push_log add constraint push_log_kind_check
  check (kind in ('match', 'message', 'expiry', 'urgent_report', 'date', 'date_checkin', 'date_night', 'mixer_ticket',
                  'mixer_offer', 'mixer_offer_reminder', 'mixer_sit', 'mixer_sit_yes', 'mixer_changed', 'mixer_cancelled', 'mixer_day'));

-- Places left in a class (or one side of a split class): places minus paid tickets, live holds and open offers
-- (an offer that's already being paid for counts once, as its hold).
create or replace function public.class_free(p_class uuid, p_side text) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(case when c.places is not null then c.places
                       when p_side = 'man' then c.places_men else c.places_women end, 0)
    - (select count(*) from public.tickets t
        where t.class_id = c.id and (c.places is not null or t.side = p_side)
          and (t.status = 'paid' or (t.status = 'held' and t.held_until > public.app_now())))::int
    - (select count(*) from public.waitlist w
        where w.class_id = c.id and (c.places is not null or w.side = p_side)
          and w.status = 'offered' and w.offered_until > public.app_now()
          and not exists (select 1 from public.tickets t where t.class_id = c.id and t.user_id = w.user_id
                            and (t.status = 'paid' or (t.status = 'held' and t.held_until > public.app_now()))))::int
  from public.mixer_classes c where c.id = p_class
$$;

-- Someone is already waiting for this class (or side): new buyers queue behind them.
create or replace function public.class_has_queue(p_class uuid, p_side text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.waitlist w join public.mixer_classes c on c.id = w.class_id
                  where w.class_id = p_class and w.status = 'waiting' and (c.places is not null or w.side = p_side))
$$;

create or replace function public.my_side(p_class uuid, p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when c.places is null then p.gender end
  from public.mixer_classes c, public.profiles p where c.id = p_class and p.id = p_user
$$;

-- Start buying a ticket: holds a place for 15 minutes (or until a waitlist offer ends) and records the payment
-- Amor expects. 42501 can't buy; P0001 already has a ticket or a hold; P0002 full (join the waitlist) or not on sale.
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
  select * into c from public.mixer_classes x where x.id = p_class;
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

-- Paystack's page couldn't be opened, or the member gave up: free the place now.
create or replace function public.release_hold(p_reference text) returns void
language sql security definer set search_path = public as $$
  update public.tickets t set status = 'expired'
    from public.payments p
   where p.reference = p_reference and p.user_id = auth.uid() and p.status = 'initiated'
     and t.id = p.ticket_id and t.status = 'held'
$$;

-- Service role only: Paystack confirmed a payment (after Amor checked it with Paystack's verify API).
-- 'issued' | 'duplicate' (this event or payment was already applied) | 'mismatch' (amount or currency isn't what
-- Amor asked for: no ticket) | 'late_refund' (the place is gone: refund queued) | 'unknown' (not Amor's).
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
    select * into m from public.mixers where id = t.mixer_id;
  end if;
  if t.id is not null and m.status = 'live' and t.status in ('held', 'expired')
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

-- Member: join or leave a full class's waitlist.
create or replace function public.join_waitlist(p_class uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c public.mixer_classes; s text;
begin
  if me is null or not public.can_see_people(me) then raise exception 'can''t buy tickets' using errcode = '42501'; end if;
  select * into c from public.mixer_classes where id = p_class;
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

create or replace function public.leave_waitlist(p_class uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.waitlist where class_id = p_class and user_id = auth.uid() and status in ('waiting', 'offered')
$$;

create or replace function public.my_tickets()
returns table (ticket_id uuid, mixer_id uuid, mixer_name text, venue text, area_name text, starts_at timestamptz,
               ends_at timestamptz, mixer_status text, class_name text, perks text[], vip_see boolean, vip_sit boolean,
               status text, held_until timestamptz, show_to_vip boolean, qr_token text, change_refund_until timestamptz)
language sql stable security definer set search_path = public as $$
  select t.id, m.id, m.name, m.venue, a.name, m.starts_at, m.ends_at, m.status, c.name, c.perks, c.vip_see, c.vip_sit,
         t.status, t.held_until, t.show_to_vip, case when t.status = 'paid' then t.qr_token end, t.change_refund_until
  from public.tickets t
  join public.mixers m on m.id = t.mixer_id
  join public.areas a on a.id = m.area_id
  join public.mixer_classes c on c.id = t.class_id
  where t.user_id = auth.uid() and t.status <> 'expired'
  order by m.starts_at desc, t.created_at desc
$$;

create or replace function public.my_purchases()
returns table (reference text, mixer_name text, class_name text, price_kobo int, fee_kobo int, amount_kobo int,
               status text, created_at timestamptz, paid_at timestamptz, refunded_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.reference, p.mixer_name, p.class_name, p.price_kobo, p.fee_kobo, p.amount_kobo, p.status, p.created_at,
         p.paid_at, p.refunded_at
  from public.payments p where p.user_id = auth.uid()
  order by p.created_at desc
$$;

-- Member: a holder asks for their money back within 48 hours of a date, time or venue change.
create or replace function public.request_change_refund(p_ticket uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.tickets set status = 'refunded'
   where id = p_ticket and user_id = auth.uid() and status = 'paid' and change_refund_until > public.app_now();
  if not found then raise exception 'no refund for this ticket' using errcode = 'P0001'; end if;
  update public.payments set status = 'refund_pending' where ticket_id = p_ticket and status = 'paid';
end $$;

-- Admins: take a ticket away (no refund, owner decision); the place goes to the waitlist.
create or replace function public.admin_remove_ticket(p_ticket uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); mid uuid;
begin
  if coalesce(btrim(p_reason), '') = '' then raise exception 'give a reason' using errcode = '23514'; end if;
  update public.tickets set status = 'removed' where id = p_ticket and status = 'paid' returning mixer_id into mid;
  if mid is null then raise exception 'no such ticket' using errcode = 'P0002'; end if;
  insert into public.mixer_log (mixer_id, actor, action, reason, at) values (mid, me, 'ticket removed', btrim(p_reason), public.app_now());
end $$;

-- Admins: cancelling a mixer refunds everyone who paid.
create or replace function public.admin_cancel_mixer(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  if coalesce(btrim(p_reason), '') = '' then raise exception 'give a reason' using errcode = '23514'; end if;
  update public.mixers set status = 'cancelled', updated_at = public.app_now() where id = p_id and status = 'live';
  if not found then raise exception 'no such mixer' using errcode = 'P0002'; end if;
  update public.payments p set status = 'refund_pending'
    from public.tickets t where t.id = p.ticket_id and t.mixer_id = p_id and t.status = 'paid' and p.status = 'paid';
  update public.tickets set status = 'refunded' where mixer_id = p_id and status = 'paid';
  update public.tickets set status = 'expired' where mixer_id = p_id and status = 'held';
  update public.waitlist set status = 'done' where mixer_id = p_id and status in ('waiting', 'offered');
  insert into public.mixer_log (mixer_id, actor, action, reason, at) values (p_id, me, 'cancelled', btrim(p_reason), public.app_now());
end $$;

-- Admins: task 1's editor, now with sold prices locked, places never below what's sold or held, and a change of
-- date, time or venue after sales opening the 48-hour refund window.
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
         where id = (c ->> 'id')::uuid and mixer_id = id_;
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
  delete from public.mixer_classes k where k.mixer_id = id_ and not (k.id = any (keep))
    and not exists (select 1 from public.tickets t where t.class_id = k.id);
  for x in select k.id, k.places from public.mixer_classes k where k.mixer_id = id_ loop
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
         (select coalesce(sum(coalesce(c.places, c.places_men + c.places_women)), 0)::int from public.mixer_classes c where c.mixer_id = m.id)
    from public.mixers m order by m.starts_at desc;
end $$;

-- A mixer's classes for the member: what they pay and where they stand.
-- state: 'mine' (ticket or hold in this class) | 'offered' (a waitlist place, until offer_until) | 'waiting' |
-- 'available' | 'full' (join the waitlist).
drop function public.mixer_detail(uuid);
create function public.mixer_detail(p_id uuid)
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
  where c.mixer_id = p_id and m.status = 'live' and public.can_see_people(auth.uid())
  order by c.position
$$;

-- Service role: the every-5-minutes job. Expires holds and offers, offers freed places to the waitlist in order,
-- and returns each push that's due exactly once: offer, offer_reminder (2 hours before an offer ends), day (09:00
-- Lagos on the day), changed (date, time or venue), cancelled.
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
  ), sent as (
    insert into public.mixer_pushes (user_id, kind, ref, at)
    select d.user_id, d.kind, d.ref, now() from due d
    on conflict do nothing
    returning mixer_pushes.user_id, mixer_pushes.kind, mixer_pushes.ref
  )
  select sent.user_id, sent.kind, sent.ref, due.mixer_id from sent join due using (user_id, kind, ref);
end $$;

-- Service role: payments still waiting after 10 minutes (checked with Paystack's verify API, in case the webhook
-- was lost), refunds to send, and recording what happened to them.
create or replace function public.payments_to_reconcile() returns table (reference text)
language sql stable security definer set search_path = public as $$
  select p.reference from public.payments p
   where p.status = 'initiated' and p.created_at <= public.app_now() - interval '10 minutes'
     and p.created_at > public.app_now() - interval '24 hours'
$$;

create or replace function public.refunds_due() returns table (reference text)
language sql stable security definer set search_path = public as $$
  select p.reference from public.payments p where p.status = 'refund_pending' order by p.created_at
$$;

-- p_state: 'sent' (Paystack accepted the refund), 'refunded' (Paystack says it's done), 'failed'.
create or replace function public.mark_refund(p_reference text, p_state text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_state = 'sent' then
    update public.payments set status = 'refund_sent' where reference = p_reference and status = 'refund_pending';
  elsif p_state = 'refunded' then
    update public.payments set status = 'refunded', refunded_at = public.app_now()
     where reference = p_reference and status in ('refund_pending', 'refund_sent', 'refund_failed');
  elsif p_state = 'failed' then
    update public.payments set status = 'refund_failed' where reference = p_reference and status in ('refund_pending', 'refund_sent');
  else
    raise exception 'unknown refund state' using errcode = '23514';
  end if;
end $$;

revoke execute on function public.class_free(uuid, text), public.class_has_queue(uuid, text), public.my_side(uuid, uuid),
  public.apply_payment(text, int, text, bigint, text), public.mixer_tick(), public.payments_to_reconcile(),
  public.refunds_due(), public.mark_refund(text, text) from public, anon, authenticated;
grant execute on function public.apply_payment(text, int, text, bigint, text), public.mixer_tick(),
  public.payments_to_reconcile(), public.refunds_due(), public.mark_refund(text, text) to service_role;
revoke execute on function public.start_checkout(uuid), public.release_hold(text), public.join_waitlist(uuid),
  public.leave_waitlist(uuid), public.my_tickets(), public.my_purchases(), public.request_change_refund(uuid),
  public.admin_remove_ticket(uuid, text), public.mixer_detail(uuid) from public, anon;
grant execute on function public.start_checkout(uuid), public.release_hold(text), public.join_waitlist(uuid),
  public.leave_waitlist(uuid), public.my_tickets(), public.my_purchases(), public.request_change_refund(uuid),
  public.admin_remove_ticket(uuid, text), public.mixer_detail(uuid) to authenticated;
