-- Organiser features, task 4b: Pay for me. A member picks a ticket (an organiser's event or an Amor Mixer) and asks
-- someone else to pay: the place is held for 24 hours (never past the start) and they get a link anyone can open
-- without an account, and/or send the request to one of their matches (a card in that chat and a push). The payer
-- pays on Paystack (for events, split with the organiser as usual); apply_payment issues the held ticket to the
-- member. The money only ever buys that ticket: tickets can't be transferred or cashed, and refunds go back to the
-- card that paid (Paystack refunds the original transaction).
-- Safety (money requests between matches are a romance-scam pattern): only to your own matches, at most 3 a week,
-- never for an event you organise; the person asked can report a request (and block); the link page shows only the
-- event, date, venue, the member's first name, the ticket, the amounts and the status, never photos or contacts.
-- Only a hash of the payer's email is kept. Depends only on migrations up to 20261228000002.

create table public.pay_requests (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  requester uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('event', 'mixer')),
  target_id uuid not null,        -- the event or the mixer
  type_id uuid not null,          -- the event ticket type or the mixer class
  ticket_id uuid not null,        -- the held ticket (event_tickets or tickets), issued to the requester when paid
  match_id uuid references public.matches (id) on delete set null,
  match_asked_at timestamptz,     -- when it was sent to a match (3 a week)
  shared boolean not null default false,   -- the member copied or shared the link outside Amor
  status text not null default 'open' check (status in ('open', 'paid', 'cancelled', 'expired')),
  expires_at timestamptz not null,
  payer_email_hash text,
  -- What the payer pays, fixed when the place was held (the early-bird price or a promo code then).
  item_name text not null,
  ticket_name text not null,
  price_kobo int not null,
  fee_kobo int not null,
  amount_kobo int not null,
  organiser_kobo int,
  amor_kobo int,
  subaccount text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create unique index pay_requests_one_open on public.pay_requests (requester, target_id) where status = 'open';
create index pay_requests_match on public.pay_requests (match_id) where match_id is not null;
create index pay_requests_ticket on public.pay_requests (ticket_id);
create index pay_requests_asked on public.pay_requests (requester, match_asked_at) where match_asked_at is not null;
alter table public.pay_requests enable row level security;   -- functions only
revoke all on public.pay_requests from anon, authenticated;

-- Each start on the link page records a payment for the held ticket (a new reference each time: Paystack takes a
-- reference once). Read by no existing page.
alter table public.payments add column pay_request_id uuid references public.pay_requests (id) on delete set null;
create index payments_pay_request on public.payments (pay_request_id, created_at) where pay_request_id is not null;

alter table public.push_log drop constraint push_log_kind_check;
alter table public.push_log add constraint push_log_kind_check
  check (kind in ('match', 'message', 'expiry', 'urgent_report', 'date', 'date_checkin', 'date_night', 'mixer_ticket',
                  'mixer_offer', 'mixer_offer_reminder', 'mixer_sit', 'mixer_sit_yes', 'mixer_changed', 'mixer_cancelled', 'mixer_day',
                  'plus_started', 'plus_renewed', 'plus_failed', 'plus_lapsed', 'plus_heads_up', 'plus_reminder',
                  'city_open', 'city_move', 'organiser_decision', 'event_media', 'pay_request'));

-- Internal: the one implementation of a mixer hold (start_checkout and Pay for me): hold a place for p_user for
-- p_hold, or until their waitlist offer ends if they have one (the offer's window is theirs), never past the start,
-- and record the payment Amor expects. 42501-free: callers check who may buy. P0001 already have a ticket or a hold,
-- or Plus early access; P0002 full (join the waitlist) or not on sale.
create or replace function public.mixer_checkout_hold(p_class uuid, p_user uuid, p_hold interval)
returns table (reference text, ticket_id uuid, price_kobo int, fee_kobo int, amount_kobo int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  c public.mixer_classes;
  m public.mixers;
  s text;
  offer_until timestamptz;
  t uuid;
  ref text := 'amor_' || replace(gen_random_uuid()::text, '-', '');
  amt int;
begin
  select * into c from public.mixer_classes x where x.id = p_class and not x.archived;
  if not found then raise exception 'no such ticket' using errcode = 'P0002'; end if;
  select * into m from public.mixers x where x.id = c.mixer_id;
  if m.status <> 'live' or m.starts_at <= public.app_now() then raise exception 'not on sale' using errcode = 'P0002'; end if;
  if m.general_sale_at > public.app_now() and not public.is_plus(p_user) then
    raise exception 'on sale to Amor Plus first' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('mixer_class:' || p_class::text));
  update public.tickets x set status = 'expired'
   where x.mixer_id = m.id and x.user_id = p_user and x.status = 'held' and x.held_until <= public.app_now();
  if exists (select 1 from public.tickets x where x.mixer_id = m.id and x.user_id = p_user and x.status in ('held', 'paid')) then
    raise exception 'you already have a ticket' using errcode = 'P0001';
  end if;
  s := public.my_side(p_class, p_user);
  select w.offered_until into offer_until from public.waitlist w
   where w.class_id = p_class and w.user_id = p_user and w.status = 'offered' and w.offered_until > public.app_now();
  if offer_until is null and (public.class_free(p_class, s) <= 0 or public.class_has_queue(p_class, s)) then
    raise exception 'full' using errcode = 'P0002';
  end if;
  insert into public.tickets (mixer_id, class_id, user_id, side, status, held_until, created_at)
  values (m.id, p_class, p_user, (select gender from public.profiles where id = p_user), 'held',
          least(coalesce(offer_until, public.app_now() + p_hold), m.starts_at), public.app_now())
  returning id into t;
  amt := public.checkout_amount(c.price_kobo);
  insert into public.payments (reference, user_id, ticket_id, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status, created_at)
  values (ref, p_user, t, m.name, c.name, c.price_kobo, amt - c.price_kobo, amt, 'initiated', public.app_now());
  return query select ref, t, c.price_kobo, amt - c.price_kobo, amt;
end $$;

-- start_checkout (20261222000012_mixer_early_access.sql) as a thin wrapper over mixer_checkout_hold: same signature,
-- grants, errors and return shape; a 15-minute hold, or until the member's waitlist offer ends.
create or replace function public.start_checkout(p_class uuid)
returns table (reference text, ticket_id uuid, price_kobo int, fee_kobo int, amount_kobo int)
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not public.can_see_people(me) then raise exception 'can''t buy tickets' using errcode = '42501'; end if;
  return query select * from public.mixer_checkout_hold(p_class, me, interval '15 minutes');
end $$;

-- A request as it stands now: 'open' until it's paid or cancelled, its 24 hours are up, its hold has gone (the
-- event or mixer was cancelled) or the member can no longer use Amor.
create or replace function public.pay_request_status(r public.pay_requests) returns text
language sql stable security definer set search_path = public as $$
  select case
    when r.status <> 'open' then r.status
    when r.expires_at <= public.app_now() then 'expired'
    when r.kind = 'event' and not exists (select 1 from public.event_tickets t join public.events e on e.id = t.event_id
           where t.id = r.ticket_id and t.status = 'held' and t.held_until > public.app_now() and e.status = 'live') then 'expired'
    when r.kind = 'mixer' and not exists (select 1 from public.tickets t join public.mixers m on m.id = t.mixer_id
           where t.id = r.ticket_id and t.status = 'held' and t.held_until > public.app_now() and m.status = 'live') then 'expired'
    when not exists (select 1 from public.profiles p where p.id = r.requester and p.status in ('active', 'paused')
           and (p.suspended_until is null or p.suspended_until <= public.app_now())) then 'expired'
    else 'open' end
$$;

-- Internal: end an open request: its held ticket is deleted (so a payment already under way finds no ticket and is
-- refunded) and the place freed. False when the ticket has already been paid for.
create or replace function public.pay_request_end(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  r public.pay_requests;
  pid uuid;
begin
  select * into r from public.pay_requests where id = p_id;
  if not found then return false; end if;
  -- The ticket type's lock first (as apply_payment takes it), then the request.
  perform pg_advisory_xact_lock(hashtext(case r.kind when 'event' then 'event_type:' else 'mixer_class:' end || r.type_id::text));
  select * into r from public.pay_requests where id = p_id for update;
  if r.status not in ('open', 'expired') then return false; end if;
  if r.kind = 'event' then
    if exists (select 1 from public.event_tickets where id = r.ticket_id and status not in ('held', 'expired')) then return false; end if;
    delete from public.event_tickets where id = r.ticket_id returning promo_id into pid;
    if pid is not null then perform public.promo_sync(pid); end if;
  else
    if exists (select 1 from public.tickets where id = r.ticket_id and status not in ('held', 'expired')) then return false; end if;
    delete from public.tickets where id = r.ticket_id;
  end if;
  update public.pay_requests set status = 'cancelled' where id = p_id;
  return true;
end $$;

-- Internal: p_match is one of p_me's matches they can still chat in (not a stranger, not blocked), and they've sent
-- fewer than 3 requests to matches this week. Returns the person asked.
create or replace function public.pay_request_match_ok(p_me uuid, p_match uuid) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare other uuid;
begin
  select case when m.user_a = p_me then m.user_b else m.user_a end into other
    from public.matches m where m.id = p_match and p_me in (m.user_a, m.user_b);
  if other is null or not public.chat_visible(p_match, p_me) then
    raise exception 'only to your matches' using errcode = '42501';
  end if;
  if (select count(*) from public.pay_requests x where x.requester = p_me
       and x.match_asked_at > public.app_now() - interval '7 days') >= 3 then
    raise exception 'three requests to matches a week' using errcode = 'P0001';
  end if;
  return other;
end $$;

-- Member: hold a ticket for 24 hours (never past the start) for someone else to pay. p_kind 'event' (p_type_or_class
-- an event ticket type; p_promo an optional code) or 'mixer' (a mixer class). p_match: also send it to that match.
-- Returns the link's token. 42501 can't buy, or p_match isn't one of your matches; P0001 already have a ticket or an
-- open request, your own event, 3 requests to matches this week; P0002 not on sale or full; P0003 the code.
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

-- Member: send an open request (made as a link) to one of their matches too. Same rules as create_pay_request.
-- Returns the person asked (for the push).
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
  if r.kind = 'event' and public.event_owner_ok(r.target_id, me) then
    raise exception 'your own event' using errcode = 'P0001';
  end if;
  update public.pay_requests set match_id = p_match, match_asked_at = public.app_now() where id = p_id;
  return other;
end $$;

-- Member: they copied or shared the link (so it outlives the match, if the match ends).
create or replace function public.share_pay_request(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.pay_requests set shared = true where id = p_id and requester = auth.uid() and status = 'open'
$$;

-- Member: cancel their request. The place is freed and no payment can land after (one under way is refunded).
-- P0002 not yours (or over); P0001 already paid.
create or replace function public.cancel_pay_request(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r public.pay_requests;
begin
  select * into r from public.pay_requests where id = p_id and requester = auth.uid();
  if not found or r.status not in ('open', 'expired') then raise exception 'no such request' using errcode = 'P0002'; end if;
  if not public.pay_request_end(p_id) then raise exception 'already paid' using errcode = 'P0001'; end if;
end $$;

-- Member: their open requests (for the event or mixer page).
create or replace function public.my_pay_requests()
returns table (id uuid, token text, kind text, target_id uuid, type_id uuid, ticket_name text, amount_kobo int,
               expires_at timestamptz, shared boolean, asked_name text)
language sql stable security definer set search_path = public as $$
  select r.id, r.token, r.kind, r.target_id, r.type_id, r.ticket_name, r.amount_kobo, r.expires_at, r.shared,
         (select p.first_name from public.matches m
            join public.profiles p on p.id = case when m.user_a = r.requester then m.user_b else m.user_a end
           where m.id = r.match_id)
  from public.pay_requests r
  where r.requester = auth.uid() and public.pay_request_status(r) = 'open'
  order by r.created_at desc
$$;

-- Either person in a chat: the requests sent in it (open or paid). Gone once the chat is (blocked, unmatched).
create or replace function public.chat_pay_requests(p_match uuid)
returns table (id uuid, token text, mine boolean, first_name text, event_name text, starts_at timestamptz, venue text,
               ticket_name text, amount_kobo int, status text, kind text, target_id uuid)
language sql stable security definer set search_path = public as $$
  select r.id, r.token, r.requester = auth.uid(), p.first_name, r.item_name, x.starts_at, x.venue, r.ticket_name,
         r.amount_kobo, public.pay_request_status(r), r.kind, r.target_id
  from public.pay_requests r
  join public.profiles p on p.id = r.requester
  cross join lateral (
    select e.starts_at, e.venue || ', ' || a.name as venue from public.events e join public.areas a on a.id = e.area_id
     where r.kind = 'event' and e.id = r.target_id
    union all
    select m.starts_at, m.venue || ', ' || a.name from public.mixers m join public.areas a on a.id = m.area_id
     where r.kind = 'mixer' and m.id = r.target_id) x
  where r.match_id = p_match and public.chat_visible(p_match, auth.uid())
    and public.pay_request_status(r) in ('open', 'paid')
  order by r.created_at
$$;

-- Anyone with the link, signed out included: only what the payer needs. Nothing for an unknown token.
create or replace function public.pay_request_view(p_token text)
returns table (event_name text, starts_at timestamptz, venue text, first_name text, ticket_name text, price_kobo int,
               fee_kobo int, amount_kobo int, status text)
language sql stable security definer set search_path = public as $$
  select r.item_name, x.starts_at, x.venue, p.first_name, r.ticket_name, r.price_kobo, r.fee_kobo, r.amount_kobo,
         public.pay_request_status(r)
  from public.pay_requests r
  join public.profiles p on p.id = r.requester
  cross join lateral (
    select e.starts_at, e.venue || ', ' || a.name as venue from public.events e join public.areas a on a.id = e.area_id
     where r.kind = 'event' and e.id = r.target_id
    union all
    select m.starts_at, m.venue || ', ' || a.name from public.mixers m join public.areas a on a.id = m.area_id
     where r.kind = 'mixer' and m.id = r.target_id) x
  where r.token = p_token
$$;

-- Anyone with the link: start paying. Records the payment Amor expects for the member's held ticket (for events, with
-- the organiser's split). Keeps only a hash of the payer's email. 23514 not an email; P0002 the request has ended;
-- P0004 too many tries (5 in 15 minutes per link).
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
                               fee_kobo, amount_kobo, organiser_kobo, amor_kobo, subaccount, status, created_at, pay_request_id)
  values (ref, r.requester, case r.kind when 'event' then 'event_ticket' else 'mixer_ticket' end,
          case when r.kind = 'mixer' then r.ticket_id end, case when r.kind = 'event' then r.ticket_id end,
          r.item_name, r.ticket_name, r.price_kobo, r.fee_kobo, r.amount_kobo, r.organiser_kobo, r.amor_kobo, r.subaccount,
          'initiated', public.app_now(), r.id);
  update public.pay_requests x set payer_email_hash = public.email_hash(email) where x.id = r.id;
  return query select ref, r.price_kobo, r.fee_kobo, r.amount_kobo, r.subaccount,
                      case when r.kind = 'event' then r.amor_kobo + r.fee_kobo end;
end $$;

-- The person asked, in the chat: report the request like a message (staff see which request it was), and block.
create or replace function public.report_pay_request(p_id uuid, p_reason text, p_note text default null,
                                                     p_block boolean default true) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r public.pay_requests;
begin
  select * into r from public.pay_requests x where x.id = p_id and x.match_id is not null and x.requester <> me
    and exists (select 1 from public.matches m where m.id = x.match_id and me in (m.user_a, m.user_b));
  if not found then raise exception 'no such request' using errcode = 'P0002'; end if;
  return public.report_user(r.requester, p_reason,
    left('Pay for me request: ' || r.item_name || ', ' || r.ticket_name || ', ₦' || to_char(r.amount_kobo / 100.0, 'FM999,999,990.00')
         || coalesce('. ' || nullif(btrim(p_note), ''), ''), 500),
    null, p_block);
end $$;

-- Paying issues the held ticket: the request is paid (also when it lapsed and a late payment still found a place).
create or replace function public.pay_requests_ticket_paid() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.pay_requests set status = 'paid', paid_at = public.app_now()
   where ticket_id = new.id and kind = tg_argv[0] and status in ('open', 'expired');
  return null;
end $$;
create trigger event_tickets_pay_request after update of status on public.event_tickets
  for each row when (new.status = 'paid' and old.status is distinct from 'paid')
  execute function public.pay_requests_ticket_paid('event');
create trigger tickets_pay_request after update of status on public.tickets
  for each row when (new.status = 'paid' and old.status is distinct from 'paid')
  execute function public.pay_requests_ticket_paid('mixer');

-- A match ends (blocked, unmatched or expired): its cards go. A request that was also shared outside lives on as a
-- link; one that only went to the match ends and frees the place.
create or replace function public.pay_requests_match_ended() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select x.id, x.shared from public.pay_requests x where x.match_id = new.id and x.status = 'open' loop
    if r.shared then
      update public.pay_requests set match_id = null where id = r.id;
    else
      perform public.pay_request_end(r.id);
    end if;
  end loop;
  return null;
end $$;
create trigger matches_pay_requests after update of expired_at on public.matches
  for each row when (old.expired_at is null and new.expired_at is not null)
  execute function public.pay_requests_match_ended();

revoke execute on function public.mixer_checkout_hold(uuid, uuid, interval), public.pay_request_status(public.pay_requests),
  public.pay_request_end(uuid), public.pay_request_match_ok(uuid, uuid), public.pay_requests_ticket_paid(),
  public.pay_requests_match_ended() from public, anon, authenticated;
revoke execute on function public.create_pay_request(text, uuid, text, uuid), public.send_pay_request(uuid, uuid),
  public.share_pay_request(uuid), public.cancel_pay_request(uuid), public.my_pay_requests(), public.chat_pay_requests(uuid),
  public.report_pay_request(uuid, text, text, boolean) from public, anon;
grant execute on function public.create_pay_request(text, uuid, text, uuid), public.send_pay_request(uuid, uuid),
  public.share_pay_request(uuid), public.cancel_pay_request(uuid), public.my_pay_requests(), public.chat_pay_requests(uuid),
  public.report_pay_request(uuid, text, text, boolean) to authenticated;
revoke execute on function public.pay_request_view(text), public.start_pay_request_checkout(text, text) from public;
grant execute on function public.pay_request_view(text), public.start_pay_request_checkout(text, text) to anon, authenticated;
