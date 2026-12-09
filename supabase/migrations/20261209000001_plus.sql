-- Phase 7A, task 1: Amor Plus (₦6,000 a month). Two ways to pay (owner): renew automatically by card (Amor
-- charges Paystack's saved card token each month; task 2) or pay for one month by card, transfer or USSD.
-- Plus is only ever granted by apply_payment, after Paystack has confirmed the payment, exactly once.

alter table public.payments add column kind text not null default 'mixer_ticket'
  check (kind in ('mixer_ticket', 'plus_month', 'plus_renewal'));
alter table public.payments add column auto_renew boolean not null default false;

create table public.plus_memberships (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  ends_at timestamptz,
  auto_renew boolean not null default false,
  -- Paystack's reusable card token (never the card itself); forgotten on cancel, ban, suspension or deletion.
  authorization_code text,
  card_label text,
  grace_until timestamptz,
  last_attempt_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.plus_memberships enable row level security;
revoke all on public.plus_memberships from anon, authenticated;

create or replace function public.plus_price() returns int language sql immutable as $$ select 600000 $$;

-- Plus right now: inside a paid month, or in the 3 days' grace after a failed card renewal.
create or replace function public.is_plus(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.plus_memberships m where m.user_id = uid
                  and (m.ends_at > public.app_now() or m.grace_until > public.app_now()))
$$;

-- Start paying for Plus. P0001 while a Plus checkout from the last 15 minutes is still open.
create or replace function public.start_plus_checkout(p_auto boolean)
returns table (reference text, price_kobo int, fee_kobo int, amount_kobo int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  ref text := 'amor_' || replace(gen_random_uuid()::text, '-', '');
  amt int := public.checkout_amount(public.plus_price());
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me and p.status in ('active', 'paused', 'onboarding')
                                 and (p.suspended_until is null or p.suspended_until <= public.app_now())) then
    raise exception 'can''t buy Plus' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('plus:' || me::text));
  -- Only the member's own open checkout blocks them (not a background card renewal).
  if exists (select 1 from public.payments x where x.user_id = me and x.kind = 'plus_month'
              and x.status = 'initiated' and x.created_at > public.app_now() - interval '15 minutes') then
    raise exception 'a Plus payment is already open' using errcode = 'P0001';
  end if;
  insert into public.payments (reference, user_id, kind, auto_renew, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status, created_at)
  values (ref, me, 'plus_month', p_auto, 'Amor Plus', case when p_auto then 'Monthly, renews by card' else '1 month' end,
          public.plus_price(), amt - public.plus_price(), amt, 'initiated', public.app_now());
  return query select ref, public.plus_price(), amt - public.plus_price(), amt;
end $$;

-- Called by apply_payment for a Plus payment it has already checked (status, amount, currency, event).
-- Adds one month after the current one (after the old end date during grace), saves a reusable card for
-- auto-renew, and clears grace.
create or replace function public.apply_plus_payment(p public.payments, p_paystack_id bigint, p_authorization jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  m public.plus_memberships;
  base timestamptz;
  reusable boolean := coalesce((p_authorization ->> 'reusable')::boolean, false) and (p_authorization ->> 'authorization_code') is not null;
begin
  if p.user_id is null or not exists (select 1 from public.profiles where id = p.user_id) then
    -- The account is gone: give the money back.
    update public.payments set status = 'refund_pending', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
    return 'late_refund';
  end if;
  perform pg_advisory_xact_lock(hashtext('plus:' || p.user_id::text));
  insert into public.plus_memberships (user_id) values (p.user_id) on conflict do nothing;
  select * into m from public.plus_memberships where user_id = p.user_id for update;
  base := case
    when m.ends_at is not null and m.ends_at <= public.app_now() and m.grace_until > public.app_now() then m.ends_at
    else greatest(coalesce(m.ends_at, public.app_now()), public.app_now()) end;
  update public.plus_memberships set
    ends_at = base + interval '1 month',
    grace_until = null,
    last_attempt_at = case when p.kind = 'plus_renewal' then null else last_attempt_at end,
    auto_renew = case when p.auto_renew and reusable then true else auto_renew end,
    authorization_code = case when p.auto_renew and reusable then p_authorization ->> 'authorization_code' else authorization_code end,
    card_label = case when p.auto_renew and reusable
                      then lower(coalesce(p_authorization ->> 'brand', 'card')) || ' •••• ' || coalesce(p_authorization ->> 'last4', '')
                      else card_label end,
    updated_at = public.app_now()
  where user_id = p.user_id;
  update public.payments set status = 'paid', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
  return 'issued';
end $$;

drop function public.apply_payment(text, int, text, bigint, text);
create function public.apply_payment(p_reference text, p_amount int, p_currency text, p_paystack_id bigint,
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

-- Members: their Plus (never the card token).
create or replace function public.my_plus()
returns table (active boolean, ends_at timestamptz, auto_renew boolean, card_label text, in_grace boolean, grace_until timestamptz)
language sql stable security definer set search_path = public as $$
  select coalesce(m.ends_at > public.app_now() or m.grace_until > public.app_now(), false), m.ends_at,
         coalesce(m.auto_renew, false), m.card_label,
         coalesce(m.ends_at <= public.app_now() and m.grace_until > public.app_now(), false), m.grace_until
    from (select auth.uid() as uid) me
    left join public.plus_memberships m on m.user_id = me.uid
$$;

-- Cancel: no more charges, the card is forgotten, Plus stays until the end of the paid month.
create or replace function public.cancel_plus() returns void
language sql security definer set search_path = public as $$
  update public.plus_memberships set auto_renew = false, authorization_code = null, card_label = null, updated_at = public.app_now()
   where user_id = auth.uid()
$$;

-- A ban, a suspension or a deletion request stops auto-renew and forgets the card at once (no refund).
create or replace function public.plus_stop_on_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('banned', 'pending_deletion')
     or (new.suspended_until is not null and new.suspended_until > public.app_now()) then
    update public.plus_memberships set auto_renew = false, authorization_code = null, card_label = null, updated_at = public.app_now()
     where user_id = new.id and (auto_renew or authorization_code is not null);
  end if;
  return new;
end $$;
create trigger profiles_plus_stop after update of status, suspended_until on public.profiles
  for each row execute function public.plus_stop_on_status();

revoke execute on function public.is_plus(uuid), public.apply_plus_payment(public.payments, bigint, jsonb),
  public.plus_stop_on_status() from public, anon, authenticated;
revoke execute on function public.apply_payment(text, int, text, bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_payment(text, int, text, bigint, text, jsonb) to service_role;
revoke execute on function public.start_plus_checkout(boolean), public.my_plus(), public.cancel_plus() from public, anon;
grant execute on function public.start_plus_checkout(boolean), public.my_plus(), public.cancel_plus() to authenticated;
