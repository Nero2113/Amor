-- Organiser features, task 10 (owner, 2026-12-28): organisers are paid after the event, not at payment.
-- Paystack doesn't clearly take a refund of a split payment from the organiser's share, so with split payments a
-- cancellation could cost Amor the organiser's 90%. Now:
--   1. Event-ticket payments (Pay for me included) are no longer split: the whole amount goes to Amor's Paystack balance
--      (subaccount null on new payments; checkout returns no subaccount and no charge). Amounts are unchanged:
--      organiser_kobo is still the organiser's 90%. Mixer, Plus and Super pack payments are untouched.
--   2. Payout details are a Paystack transfer recipient (recipient_code). An organiser with only a subaccount (set up
--      before this change) can't sell paid tickets until they confirm their bank account again. The subaccount column
--      is kept (nothing is dropped) but no longer used.
--   3. Release: 24 hours after a live (not cancelled) event ends, and while its organiser can be paid, Amor sends them the
--      sum of organiser_kobo of the event's paid payments that weren't split (a split payment already paid them), by
--      Paystack Transfer: one event_payouts row per event, reference amor_payout_<event id>, never sent twice (a retry
--      reuses the reference). Paystack's answers (verified by the app) move it to sent, failed or reversed. Failed or
--      reversed transfers are retried an hour apart, at most 3 tries in all, then left failed for staff.
--   4. A payment Paystack confirms after the event has ended or its payout exists is refunded (late refund).
--   5. The door's wrong-code tries are purged by the job too (not only when someone types a wrong code).
--   6. Consenting to sensitive data records the Terms version as well as the Privacy version.
--   7. Nothing owed goes unseen: staff see payouts that failed, are stuck, or wait because the organiser can't be
--      paid; the ledger outlives the event and the organiser's account; an ended event can't be cancelled.
-- Each redefined function is as in its latest migration (named above it), with only these changes. Existing pages read
-- none of the new columns: the app reads them through new functions only and fails soft until this is applied.

alter table public.organiser_payouts
  alter column subaccount drop not null,
  add column recipient_code text check (recipient_code ~ '^RCP_[A-Za-z0-9_-]{1,60}$'),
  add constraint organiser_payouts_some_account check (subaccount is not null or recipient_code is not null);

-- The payout ledger. Kept when the event or the organiser's account goes (event_id and organiser become null), so
-- the event's name, the organisation and the amounts are plain columns. 'stuck': money was due but can't be sent
-- (the organiser erased their account before it went), for staff to settle by hand.
create table public.event_payouts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid unique references public.events (id) on delete set null,
  organiser uuid references auth.users (id) on delete set null,
  event_name text not null,
  organisation text,
  amount_kobo int not null check (amount_kobo > 0),
  reference text not null unique check (reference ~ '^amor_payout_[0-9a-f-]{36}$'),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'reversed', 'stuck')),
  recipient text check (recipient ~ '^RCP_[A-Za-z0-9_-]{1,60}$'),
  attempts int not null default 1 check (attempts between 1 and 3),
  transfer_code text check (transfer_code ~ '^TRF_[A-Za-z0-9_-]{1,60}$'),
  -- Paystack's refusal message (never account details: long digit runs are removed) or why it's stuck.
  failure text check (char_length(failure) <= 200 and failure !~ '[0-9]{5}'),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'stuck' or recipient is not null)
);
create index event_payouts_open on public.event_payouts (status, updated_at) where status <> 'sent';
create index event_payouts_organiser on public.event_payouts (organiser);
alter table public.event_payouts enable row level security;   -- functions only
revoke all on public.event_payouts from anon, authenticated;

-- The server saves the transfer recipient once Paystack has accepted the account (the service key names the user).
create function public.save_payout_recipient(p_user uuid, p_recipient text, p_bank text, p_name text, p_last4 text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_organiser(p_user) then
    raise exception 'approved organisers only' using errcode = '42501';
  end if;
  insert into public.organiser_payouts (user_id, recipient_code, bank_name, account_name, last4, updated_at)
  values (p_user, p_recipient, p_bank, p_name, p_last4, public.app_now())
  on conflict (user_id) do update set recipient_code = excluded.recipient_code, bank_name = excluded.bank_name,
    account_name = excluded.account_name, last4 = excluded.last4, updated_at = excluded.updated_at;
end $$;

-- As in 20261228000013_final_fixes.sql, but ready means a transfer recipient (a subaccount alone no longer pays out).
create or replace function public.payouts_ready(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_organiser(p_user) and not public.helper_blocked(p_user)
     and exists (select 1 from public.organiser_payouts where user_id = p_user and recipient_code is not null)
$$;

-- Organiser: your payout account, and whether it's confirmed for payouts after the event (false: confirm it again).
create function public.my_payout_account() returns table (bank_name text, account_name text, last4 text, confirmed boolean)
language sql stable security definer set search_path = public as $$
  select p.bank_name, p.account_name, p.last4::text, p.recipient_code is not null
    from public.organiser_payouts p where p.user_id = auth.uid()
$$;

-- As in 20261228000012_export_organiser_data.sql, but only organisers who can be paid.
create or replace function public.admin_payouts_ready() returns table (user_id uuid)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query select p.user_id from public.organiser_payouts p where p.recipient_code is not null;
end $$;

-- As in 20261228000009_event_stats.sql, but no split: no subaccount on the payment, none returned (and no charge).
create or replace function public.event_checkout_hold(p_type uuid, p_user uuid, p_promo text, p_hold interval)
returns table (reference text, ticket_id uuid, price_kobo int, fee_kobo int, amount_kobo int, subaccount text, amor_charge_kobo int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  k public.event_ticket_types;
  e public.events;
  pr public.event_promos;
  price int;
  cut int;
  amt int;
  t uuid;
  ref text := 'amor_' || replace(gen_random_uuid()::text, '-', '');
begin
  select * into k from public.event_ticket_types x where x.id = p_type and not x.archived;
  if not found then raise exception 'no such ticket' using errcode = 'P0002'; end if;
  select * into e from public.events x where x.id = k.event_id;
  if e.status <> 'live' or e.starts_at <= public.app_now() or not public.payouts_ready(e.organiser) then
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
  values (ref, p_user, 'event_ticket', t, e.name, k.name, price, amt - price, amt, price - cut, cut, null, 'initiated',
          public.app_now(), e.id, p_type);
  if pr.id is not null then perform public.promo_sync(pr.id); end if;
  return query select ref, t, price, amt - price, amt, null::text, null::int;
end $$;

-- As in 20261228000013_final_fixes.sql, but no split: the payer can pay while the organiser can sell, and the payment
-- has no subaccount (whatever an older request was held with).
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
  if r.kind = 'event' and not exists (select 1 from public.events e where e.id = r.target_id and public.payouts_ready(e.organiser)) then
    raise exception 'this request has ended' using errcode = 'P0002';
  end if;
  if (select count(*) from public.payments x where x.pay_request_id = r.id
       and x.created_at > public.app_now() - interval '15 minutes') >= 5 then
    raise exception 'slow down' using errcode = 'P0004';
  end if;
  insert into public.payments (reference, user_id, kind, ticket_id, event_ticket_id, mixer_name, class_name, price_kobo,
                               fee_kobo, amount_kobo, organiser_kobo, amor_kobo, subaccount, status, created_at, pay_request_id,
                               event_id, event_type_id)
  values (ref, r.requester, case r.kind when 'event' then 'event_ticket' else 'mixer_ticket' end,
          case when r.kind = 'mixer' then r.ticket_id end, case when r.kind = 'event' then r.ticket_id end,
          r.item_name, r.ticket_name, r.price_kobo, r.fee_kobo, r.amount_kobo, r.organiser_kobo, r.amor_kobo, null,
          'initiated', public.app_now(), r.id,
          case when r.kind = 'event' then r.target_id end, case when r.kind = 'event' then r.type_id end);
  update public.pay_requests x set payer_email_hash = public.email_hash(email) where x.id = r.id;
  return query select ref, r.price_kobo, r.fee_kobo, r.amount_kobo, null::text, null::int;
end $$;

-- As in 20261228000002_event_tickets.sql, but nothing is issued once the event has ended or its payout exists: the
-- money goes back (the organiser's share has been, or is about to be, sent).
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
    -- Shares the row lock that cancelling (and releasing the payout) takes, so neither can pass a payment.
    select * into e from public.events where id = t.event_id for share;
    if t.promo_id is not null then select * into pr from public.event_promos where id = t.promo_id for update; end if;
  end if;
  live_hold := t.status = 'held' and t.held_until > public.app_now();
  if t.id is not null and e.status = 'live' and t.status in ('held', 'expired')
     and e.ends_at > public.app_now()
     and not exists (select 1 from public.event_payouts x where x.event_id = e.id)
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

-- Internal: what an event's organiser is owed: their share of its paid payments that weren't split.
create function public.event_payout_due(p_event uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(p.organiser_kobo), 0)::int from public.payments p
   where p.event_id = p_event and p.kind = 'event_ticket' and p.status = 'paid' and p.subaccount is null
     and p.amount_kobo > 0 and p.organiser_kobo > 0
$$;

-- The job (service role): the transfers to send now. New payouts for events that ended 24 hours ago, weren't cancelled
-- and whose organiser can be paid; and failed or reversed ones again (same reference and amount), an hour after the
-- last try, while fewer than 3 tries have been made. Each row is marked pending before it's returned.
create function public.release_event_payouts()
returns table (event_id uuid, amount_kobo int, reference text, recipient text, attempts int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  e record;
  owed int;
  rcp text;
  org text;
  nm text;
begin
  for e in select x.id, x.organiser from public.events x
            where x.status = 'live' and x.ends_at + interval '24 hours' <= public.app_now()
              and not exists (select 1 from public.event_payouts o where o.event_id = x.id)
              and exists (select 1 from public.payments p where p.event_id = x.id and p.kind = 'event_ticket'
                            and p.status = 'paid' and p.subaccount is null)
              and public.payouts_ready(x.organiser)
            order by x.ends_at, x.id loop
    -- The event's row lock: payments (which share it) and cancelling wait, so the sum is final.
    perform 1 from public.events x where x.id = e.id and x.status = 'live' for update;
    if not found then continue; end if;
    owed := public.event_payout_due(e.id);
    select o.recipient_code into rcp from public.organiser_payouts o where o.user_id = e.organiser;
    if owed <= 0 or rcp is null then continue; end if;
    select x.name into nm from public.events x where x.id = e.id;
    select o.organisation into org from public.organisers o where o.user_id = e.organiser;
    insert into public.event_payouts (event_id, organiser, event_name, organisation, amount_kobo, reference, recipient,
                                      created_at, updated_at)
    values (e.id, e.organiser, nm, org, owed, 'amor_payout_' || e.id::text, rcp, public.app_now(), public.app_now())
    on conflict do nothing;
    if found then
      event_id := e.id; amount_kobo := owed; reference := 'amor_payout_' || e.id::text; recipient := rcp; attempts := 1;
      return next;
    end if;
  end loop;
  -- Retries go to the organiser's account as it is now (they may have fixed it), and only while they can be paid.
  return query
    update public.event_payouts x set status = 'pending', attempts = x.attempts + 1, updated_at = public.app_now(),
           recipient = o.recipient_code
      from public.organiser_payouts o
     where o.user_id = x.organiser and o.recipient_code is not null and public.payouts_ready(x.organiser)
       and x.status in ('failed', 'reversed') and x.attempts < 3 and x.updated_at <= public.app_now() - interval '1 hour'
    returning x.event_id, x.amount_kobo, x.reference, x.recipient, x.attempts;
end $$;

-- The job: pending transfers with no word for 15 minutes, to ask Paystack about (and send again if it never got one).
create function public.payouts_to_check()
returns table (event_id uuid, amount_kobo int, reference text, recipient text, attempts int)
language sql stable security definer set search_path = public as $$
  select x.event_id, x.amount_kobo, x.reference, x.recipient, x.attempts from public.event_payouts x
   where x.status = 'pending' and x.updated_at <= public.app_now() - interval '15 minutes'
   order by x.updated_at
   limit 100
$$;

-- The server, with what Paystack's verify API said about a transfer: 'pending' (on its way), 'sent', 'failed' or
-- 'reversed'. A success must be for the amount Amor sent. Once sent, only a reversal changes it. Returns 'ok',
-- 'unknown' (not one of ours), 'mismatch' (another amount: not trusted) or 'ignored'.
create function public.mark_payout(p_reference text, p_status text, p_amount int, p_transfer_code text,
                                    p_failure text default null) returns text
language plpgsql security definer set search_path = public as $$
declare x public.event_payouts;
begin
  if p_status is null or p_status not in ('pending', 'sent', 'failed', 'reversed') then
    raise exception 'unknown status' using errcode = '23514';
  end if;
  select * into x from public.event_payouts where reference = p_reference for update;
  if not found then return 'unknown'; end if;
  if p_status in ('pending', 'sent') and p_amount is distinct from x.amount_kobo then return 'mismatch'; end if;
  if x.status = 'stuck' or (x.status = 'sent' and p_status <> 'reversed') then return 'ignored'; end if;
  update public.event_payouts
     set status = p_status, updated_at = public.app_now(),
         transfer_code = coalesce(p_transfer_code, transfer_code),
         sent_at = case when p_status = 'sent' then public.app_now() else sent_at end,
         failure = case when p_status in ('failed', 'reversed')
                        then nullif(left(btrim(regexp_replace(coalesce(p_failure, ''), '[0-9]{5,}', '…', 'g')), 200), '')
                        when p_status = 'sent' then null else failure end
   where id = x.id;
  return 'ok';
end $$;

-- Organiser: each of your events with money held or paid out. status 'held' (waiting for release_at), 'pending'
-- (on its way), 'sent' (paid_at says when) or 'failed' (a failed or reversed transfer; we're retrying or staff are).
create function public.my_event_payouts()
returns table (event_id uuid, held_kobo int, status text, release_at timestamptz, paid_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.id, coalesce(x.amount_kobo, public.event_payout_due(e.id)),
         case when x.status is null then 'held' when x.status = 'reversed' then 'failed' else x.status end,
         e.ends_at + interval '24 hours', x.sent_at
    from public.events e left join public.event_payouts x on x.event_id = e.id
   where e.organiser = auth.uid() and (x.event_id is not null or (e.status = 'live' and public.event_payout_due(e.id) > 0))
   order by e.starts_at desc, e.id
$$;

-- Staff (admins): money owed to organisers that needs a person.
--   failed / reversed   after 3 tries, or the organiser can't be paid now (so no retry); failure = Paystack's message
--   pending             still not done after a day (e.g. Paystack is waiting for an OTP)
--   stuck               due when the organiser erased their account (or the event was deleted) before it went
--   waiting             not released 24 hours after the end because the organiser can't be paid: reason
--                       'not_approved' (removed), 'blocked' (banned or suspended) or 'no_account' (no confirmed account)
create function public.admin_payout_problems()
returns table (event_id uuid, event_name text, organisation text, amount_kobo int, status text, attempts int,
               reference text, updated_at timestamptz, reason text, failure text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
    select * from (
      select x.event_id, x.event_name, x.organisation, x.amount_kobo, x.status, x.attempts, x.reference, x.updated_at,
             case when x.status = 'stuck' then 'erased' end as reason, x.failure
        from public.event_payouts x
       where (x.status in ('failed', 'reversed') and (x.attempts >= 3 or x.organiser is null or not public.payouts_ready(x.organiser)))
          or (x.status = 'pending' and x.created_at <= public.app_now() - interval '1 day')
          or x.status = 'stuck'
      union all
      select e.id, e.name, o.organisation, public.event_payout_due(e.id), 'waiting', 0, 'amor_payout_' || e.id::text,
             e.ends_at + interval '24 hours',
             case when not public.is_organiser(e.organiser) then 'not_approved'
                  when public.helper_blocked(e.organiser) then 'blocked' else 'no_account' end, null::text
        from public.events e left join public.organisers o on o.user_id = e.organiser
       where e.status = 'live' and e.ends_at + interval '24 hours' <= public.app_now()
         and not exists (select 1 from public.event_payouts x where x.event_id = e.id)
         and not public.payouts_ready(e.organiser) and public.event_payout_due(e.id) > 0
    ) p
    order by p.updated_at, p.reference;
end $$;

-- Internal: money due for an ended event that can no longer be sent (its organiser's account or the event is going):
-- kept as a 'stuck' payout for staff. Not for events that hadn't ended: erasing refunds those.
create function public.flag_stuck_payout(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  e public.events;
  owed int;
begin
  select * into e from public.events where id = p_event;
  if not found or e.status <> 'live' or e.ends_at > public.app_now()
     or exists (select 1 from public.event_payouts x where x.event_id = p_event) then return; end if;
  owed := public.event_payout_due(p_event);
  if owed <= 0 then return; end if;
  insert into public.event_payouts (event_id, organiser, event_name, organisation, amount_kobo, reference, status, failure,
                                    created_at, updated_at)
  select e.id, null, e.name, (select o.organisation from public.organisers o where o.user_id = e.organiser), owed,
         'amor_payout_' || e.id::text, 'stuck', 'The organiser''s account was deleted before the payout',
         public.app_now(), public.app_now()
  on conflict do nothing;
end $$;

create function public.events_payout_erasure() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.flag_stuck_payout(old.id);
  return old;
end $$;
create trigger events_payout_erasure before delete on public.events
  for each row execute function public.events_payout_erasure();

-- Erasing an account deletes its organisers row (possibly before its events): flag their events while the
-- organisation's name is still there.
create function public.organisers_payout_erasure() returns trigger
language plpgsql security definer set search_path = public as $$
declare ev uuid;
begin
  for ev in select e.id from public.events e where e.organiser = old.user_id loop
    perform public.flag_stuck_payout(ev);
  end loop;
  return old;
end $$;
create trigger organisers_payout_erasure before delete on public.organisers
  for each row execute function public.organisers_payout_erasure();

-- As in 20261205000002_events.sql, but not once the event has ended: it took place (nobody is refunded), and
-- cancelling then would leave the organiser's money neither paid out nor refunded. During the event is still allowed.
create or replace function public.organiser_cancel_event(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_organiser();
begin
  if exists (select 1 from public.events where id = p_event and organiser = me and status = 'live'
               and ends_at <= public.app_now()) then
    raise exception 'this event has ended' using errcode = 'P0001';
  end if;
  update public.events set status = 'cancelled', updated_at = public.app_now()
   where id = p_event and organiser = me and status = 'live';
  if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  insert into public.event_log (event_id, actor, action, at) values (p_event, me, 'cancel', public.app_now());
end $$;

-- The job: wrong-code tries at the door are kept a day (the 10-an-hour pause needs only the last hour).
create function public.purge_door_tries() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from public.door_tries d where d.at < public.app_now() - interval '1 day';
  get diagnostics n = row_count;
  return n;
end $$;

-- As in 20261222000013_sensitive_consent.sql, and the Terms version is recorded too.
drop function public.give_sensitive_consent(text);
create function public.give_sensitive_consent(p_privacy_version text, p_terms_version text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_privacy_version is null or char_length(p_privacy_version) not between 1 and 40
     or char_length(p_terms_version) not between 1 and 40 then
    raise exception 'bad version' using errcode = '23514';
  end if;
  update public.consents set sensitive_at = public.app_now(), privacy_version = p_privacy_version,
         terms_version = coalesce(p_terms_version, terms_version)
   where user_id = auth.uid();
end $$;

revoke execute on function public.save_payout_recipient(uuid, text, text, text, text), public.event_payout_due(uuid),
  public.release_event_payouts(), public.payouts_to_check(), public.mark_payout(text, text, int, text, text),
  public.purge_door_tries(), public.flag_stuck_payout(uuid), public.events_payout_erasure(),
  public.organisers_payout_erasure() from public, anon, authenticated;
grant execute on function public.save_payout_recipient(uuid, text, text, text, text), public.release_event_payouts(),
  public.payouts_to_check(), public.mark_payout(text, text, int, text, text), public.purge_door_tries() to service_role;
revoke execute on function public.my_payout_account(), public.my_event_payouts(), public.admin_payout_problems(),
  public.give_sensitive_consent(text, text) from public, anon;
grant execute on function public.my_payout_account(), public.my_event_payouts(), public.admin_payout_problems(),
  public.give_sensitive_consent(text, text) to authenticated;
