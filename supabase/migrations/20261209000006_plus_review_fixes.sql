-- Phase 7A final review fixes.
-- 1. A renewal never changes auto-renew or the saved card (a renewal landing after a cancel, ban or deletion
--    can't switch charging back on); only the member's own "renew automatically" checkout saves a card, and only
--    a card, and only while the account is in good standing.
-- 2. Grace starts when a renewal is charged, so Plus stays on while the result is unknown and lapses on time even
--    if Paystack never answers; only open renewals (or a checkout from the last 15 minutes) hold back the next one.
-- 3. "Your card can't renew" is an explicit flag, set and cleared by payments (not guessed from a missing token).

alter table public.plus_memberships add column card_refused boolean not null default false;

create or replace function public.apply_plus_payment(p public.payments, p_paystack_id bigint, p_authorization jsonb)
returns text
language plpgsql security definer set search_path = public as $$
declare
  m public.plus_memberships;
  wants_card boolean := p.kind = 'plus_month' and p.auto_renew;
  good_standing boolean;
  saves_card boolean;
begin
  if p.user_id is null or not exists (select 1 from public.profiles where id = p.user_id) then
    update public.payments set status = 'refund_pending', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
    return 'late_refund';
  end if;
  perform pg_advisory_xact_lock(hashtext('plus:' || p.user_id::text));
  select exists (select 1 from public.profiles pr where pr.id = p.user_id and pr.status in ('active', 'paused', 'onboarding')
                  and (pr.suspended_until is null or pr.suspended_until <= public.app_now()))
    into good_standing;
  saves_card := wants_card and good_standing
    and coalesce((p_authorization ->> 'reusable')::boolean, false)
    and (p_authorization ->> 'authorization_code') is not null
    and coalesce(p_authorization ->> 'channel', 'card') = 'card';
  insert into public.plus_memberships (user_id) values (p.user_id) on conflict do nothing;
  select * into m from public.plus_memberships where user_id = p.user_id for update;
  update public.plus_memberships set
    ends_at = public.plus_period_base(m) + interval '1 month',
    grace_until = null,
    last_attempt_at = case when p.kind = 'plus_renewal' then null else last_attempt_at end,
    auto_renew = case when saves_card then true else auto_renew end,
    authorization_code = case when saves_card then p_authorization ->> 'authorization_code' else authorization_code end,
    card_label = case when saves_card
                      then lower(coalesce(p_authorization ->> 'brand', 'card')) || ' •••• ' || coalesce(p_authorization ->> 'last4', '')
                      else card_label end,
    card_refused = case when wants_card then not saves_card else card_refused end,
    updated_at = public.app_now()
  where user_id = p.user_id;
  update public.payments set status = 'paid', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
  return 'issued';
end $$;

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
     where m.auto_renew and m.authorization_code is not null and u.email is not null
       and m.ends_at <= public.app_now()
       and (m.grace_until is null or m.grace_until > public.app_now())
       and (m.last_attempt_at is null or m.last_attempt_at <= public.app_now() - interval '1 day')
       and p.status in ('active', 'paused') and (p.suspended_until is null or p.suspended_until <= public.app_now())
       -- A charge whose result isn't known yet is never repeated (the reconcile job settles it); a member's own
       -- checkout from the last 15 minutes waits too.
       and not exists (select 1 from public.payments x where x.user_id = m.user_id and x.status = 'initiated'
                        and ((x.kind = 'plus_renewal' and x.created_at > public.app_now() - interval '2 days')
                             or (x.kind = 'plus_month' and x.created_at > public.app_now() - interval '15 minutes')))
     order by m.ends_at
     limit 100
  loop
    perform pg_advisory_xact_lock(hashtext('plus:' || r.user_id::text));
    continue when exists (select 1 from public.payments x where x.user_id = r.user_id and x.status = 'initiated'
                            and ((x.kind = 'plus_renewal' and x.created_at > public.app_now() - interval '2 days')
                                 or (x.kind = 'plus_month' and x.created_at > public.app_now() - interval '15 minutes')));
    ref := 'amor_' || replace(gen_random_uuid()::text, '-', '');
    insert into public.payments (reference, user_id, kind, auto_renew, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status, created_at)
    values (ref, r.user_id, 'plus_renewal', true, 'Amor Plus', 'Monthly renewal', public.plus_price(), amt - public.plus_price(), amt,
            'initiated', public.app_now());
    -- Grace starts with the charge: Plus stays on while the result is unknown, and lapses on time if none comes.
    update public.plus_memberships set last_attempt_at = public.app_now(),
           grace_until = coalesce(grace_until, ends_at + interval '3 days'), updated_at = public.app_now()
     where plus_memberships.user_id = r.user_id;
    user_id := r.user_id; reference := ref; authorization_code := r.authorization_code; email := r.email; amount_kobo := amt;
    return next;
  end loop;
end $$;

create or replace function public.cancel_plus() returns void
language sql security definer set search_path = public as $$
  update public.plus_memberships
     set auto_renew = false, authorization_code = null, card_label = null, card_refused = false,
         cancelled_at = public.app_now(), updated_at = public.app_now()
   where user_id = auth.uid()
$$;

drop function public.my_plus();
create function public.my_plus()
returns table (active boolean, ends_at timestamptz, auto_renew boolean, card_label text, in_grace boolean, grace_until timestamptz,
               card_refused boolean)
language sql stable security definer set search_path = public as $$
  select coalesce(m.ends_at > public.app_now() or m.grace_until > public.app_now(), false), m.ends_at,
         coalesce(m.auto_renew, false), m.card_label,
         coalesce(m.ends_at <= public.app_now() and m.grace_until > public.app_now(), false), m.grace_until,
         coalesce(m.card_refused and (m.ends_at > public.app_now() or m.grace_until > public.app_now()), false)
    from (select auth.uid() as uid) me
    left join public.plus_memberships m on m.user_id = me.uid
$$;
revoke execute on function public.my_plus() from public, anon;
grant execute on function public.my_plus() to authenticated;
