-- Phase 7A, task 2: card renewals with Paystack's saved card token, 3 days of grace after a failure, and the
-- Plus pushes (each once). Every renewal is an ordinary payment, applied by apply_payment after Paystack's verify
-- API confirms it.

alter table public.payments drop constraint payments_status_check;
alter table public.payments add constraint payments_status_check
  check (status in ('initiated', 'paid', 'mismatch', 'failed', 'refund_pending', 'refund_sent', 'refunded', 'refund_failed'));

-- A paid month continues from the old end date when Plus has only just ended for someone who renews by card or is
-- in grace (no drift, no gap); otherwise it starts now (or after a month still running).
create or replace function public.plus_period_base(m public.plus_memberships) returns timestamptz
language sql stable set search_path = public as $$
  select case
    when m.ends_at is not null and m.ends_at <= public.app_now()
         and (m.grace_until > public.app_now() or (m.auto_renew and m.ends_at > public.app_now() - interval '3 days'))
      then m.ends_at
    else greatest(coalesce(m.ends_at, public.app_now()), public.app_now()) end
$$;

create or replace function public.apply_plus_payment(p public.payments, p_paystack_id bigint, p_authorization jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  m public.plus_memberships;
  reusable boolean := coalesce((p_authorization ->> 'reusable')::boolean, false) and (p_authorization ->> 'authorization_code') is not null;
begin
  if p.user_id is null or not exists (select 1 from public.profiles where id = p.user_id) then
    update public.payments set status = 'refund_pending', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
    return 'late_refund';
  end if;
  perform pg_advisory_xact_lock(hashtext('plus:' || p.user_id::text));
  insert into public.plus_memberships (user_id) values (p.user_id) on conflict do nothing;
  select * into m from public.plus_memberships where user_id = p.user_id for update;
  update public.plus_memberships set
    ends_at = public.plus_period_base(m) + interval '1 month',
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

-- Service role: card renewals to charge now. Auto-renew members (active or paused, not suspended) whose month has
-- ended, within grace, tried at most once a day, and with no Plus payment still waiting from the last 2 days (so a
-- charge whose result isn't known yet is never repeated). Records the payment Amor expects for each.
create or replace function public.plus_renewals_due()
returns table (user_id uuid, reference text, authorization_code text, email text, amount_kobo int)
language plpgsql security definer set search_path = public, auth as $$
#variable_conflict use_column
declare
  r record;
  ref text;
  amt int := public.checkout_amount(public.plus_price());
begin
  for r in
    select m.user_id, m.authorization_code, u.email
      from public.plus_memberships m
      join public.profiles p on p.id = m.user_id
      join auth.users u on u.id = m.user_id
     where m.auto_renew and m.authorization_code is not null
       and m.ends_at <= public.app_now()
       and (m.grace_until is null or m.grace_until > public.app_now())
       and (m.last_attempt_at is null or m.last_attempt_at <= public.app_now() - interval '1 day')
       and p.status in ('active', 'paused') and (p.suspended_until is null or p.suspended_until <= public.app_now())
     order by m.ends_at
     limit 100
  loop
    perform pg_advisory_xact_lock(hashtext('plus:' || r.user_id::text));
    -- A charge whose result isn't known yet (still 'initiated') is never repeated; the reconcile job settles it
    -- within a day.
    continue when exists (select 1 from public.payments x where x.user_id = r.user_id and x.kind in ('plus_month', 'plus_renewal')
                            and x.status = 'initiated' and x.created_at > public.app_now() - interval '2 days');
    ref := 'amor_' || replace(gen_random_uuid()::text, '-', '');
    insert into public.payments (reference, user_id, kind, auto_renew, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status, created_at)
    values (ref, r.user_id, 'plus_renewal', true, 'Amor Plus', 'Monthly renewal', public.plus_price(), amt - public.plus_price(), amt,
            'initiated', public.app_now());
    update public.plus_memberships set last_attempt_at = public.app_now(), updated_at = public.app_now() where plus_memberships.user_id = r.user_id;
    user_id := r.user_id; reference := ref; authorization_code := r.authorization_code; email := r.email; amount_kobo := amt;
    return next;
  end loop;
end $$;

-- Service role: Paystack refused a renewal charge. 3 days of grace from the end of the paid month (Plus stays on).
create or replace function public.plus_renewal_failed(p_reference text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  update public.payments set status = 'failed' where reference = p_reference and kind = 'plus_renewal' and status = 'initiated'
  returning user_id into uid;
  if uid is null then return; end if;
  update public.plus_memberships set grace_until = coalesce(grace_until, ends_at + interval '3 days'), updated_at = public.app_now()
   where user_id = uid;
end $$;

-- Service role: lapses members past grace, and returns each Plus push that's due exactly once: heads_up (3 days
-- before a card renewal), reminder_3d / reminder_1d (one-month members), renewal_failed, lapsed.
create or replace function public.plus_tick() returns table (user_id uuid, kind text, ref text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  return query
  with lapsed as (
    update public.plus_memberships m set auto_renew = false, authorization_code = null, card_label = null, updated_at = public.app_now()
     where m.grace_until is not null and m.grace_until <= public.app_now() and m.ends_at <= public.app_now()
       and (m.auto_renew or m.authorization_code is not null)
    returning m.user_id, m.ends_at
  ), due as (
    select l.user_id, 'lapsed'::text as kind, 'plus:' || l.ends_at::text as ref from lapsed l
    union all
    select m.user_id, 'heads_up', 'plus:' || m.ends_at::text from public.plus_memberships m
     where m.auto_renew and m.authorization_code is not null
       and m.ends_at > public.app_now() and m.ends_at <= public.app_now() + interval '3 days'
    union all
    select m.user_id, 'reminder_3d', 'plus:' || m.ends_at::text from public.plus_memberships m
     where not m.auto_renew and m.ends_at > public.app_now() + interval '1 day' and m.ends_at <= public.app_now() + interval '3 days'
    union all
    select m.user_id, 'reminder_1d', 'plus:' || m.ends_at::text from public.plus_memberships m
     where not m.auto_renew and m.ends_at > public.app_now() and m.ends_at <= public.app_now() + interval '1 day'
    union all
    select x.user_id, 'renewal_failed', x.reference from public.payments x
     where x.kind = 'plus_renewal' and x.status = 'failed' and x.user_id is not null
  ), sent as (
    insert into public.mixer_pushes (user_id, kind, ref, at)
    select d.user_id, 'plus_' || d.kind, d.ref, now() from due d
    on conflict do nothing
    returning mixer_pushes.user_id, mixer_pushes.kind, mixer_pushes.ref
  )
  select s.user_id, substr(s.kind, 6), s.ref from sent s;
end $$;

revoke execute on function public.plus_period_base(public.plus_memberships), public.plus_renewals_due(),
  public.plus_renewal_failed(text), public.plus_tick() from public, anon, authenticated;
grant execute on function public.plus_renewals_due(), public.plus_renewal_failed(text), public.plus_tick() to service_role;
