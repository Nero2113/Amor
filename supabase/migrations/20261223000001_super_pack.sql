-- Extra Super Likes (owner, 2026-12-23): ₦5,000 buys 10 more Super Likes for the current Lagos week
-- (Monday to Sunday), for anyone. They're used after the free daily one and Plus's 5 a week, and unused
-- ones end with the week. Paid through the same Paystack checkout as Plus; not refundable once added.

create or replace function public.super_pack_price() returns int language sql immutable as $$ select 500000 $$;
create or replace function public.super_pack_size() returns int language sql immutable as $$ select 10 $$;

alter table public.payments drop constraint payments_kind_check,
  add constraint payments_kind_check check (kind in ('mixer_ticket', 'plus_month', 'plus_renewal', 'super_pack'));
alter table public.weekly_usage
  add column extra_super_likes int not null default 0,
  add column extra_super_likes_used int not null default 0;

-- Start paying for a pack. P0001 while one from the last 15 minutes is still open.
create function public.start_super_pack_checkout()
returns table (reference text, price_kobo int, fee_kobo int, amount_kobo int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  ref text := 'amor_' || replace(gen_random_uuid()::text, '-', '');
  amt int := public.checkout_amount(public.super_pack_price());
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me and p.status = 'active'
                                 and (p.suspended_until is null or p.suspended_until <= public.app_now())) then
    raise exception 'can''t buy Super Likes' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('super_pack:' || me::text));
  if exists (select 1 from public.payments x where x.user_id = me and x.kind = 'super_pack'
              and x.status = 'initiated' and x.created_at > public.app_now() - interval '15 minutes') then
    raise exception 'a Super Like payment is already open' using errcode = 'P0001';
  end if;
  insert into public.payments (reference, user_id, kind, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status, created_at)
  values (ref, me, 'super_pack', 'Super Likes', '10 extra this week', public.super_pack_price(),
          amt - public.super_pack_price(), amt, 'initiated', public.app_now());
  return query select ref, public.super_pack_price(), amt - public.super_pack_price(), amt;
end $$;

-- Called by apply_payment for a pack payment it has already checked: 10 more for the week it's paid in.
create function public.apply_super_pack_payment(p public.payments, p_paystack_id bigint) returns text
language plpgsql security definer set search_path = public as $$
begin
  if p.user_id is null or not exists (select 1 from public.profiles where id = p.user_id) then
    -- The account is gone: give the money back.
    update public.payments set status = 'refund_pending', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
    return 'refund';
  end if;
  insert into public.weekly_usage (user_id, week, extra_super_likes) values (p.user_id, public.lagos_week(), public.super_pack_size())
  on conflict (user_id, week) do update set extra_super_likes = weekly_usage.extra_super_likes + public.super_pack_size();
  update public.payments set status = 'paid', paid_at = public.app_now(), paystack_id = p_paystack_id where id = p.id;
  return 'issued';
end $$;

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

-- Super Like: the free one each Lagos day, then Plus's 5 a week, then extras bought this week.
create or replace function public.super_like_user(target uuid, note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  used int;
  match uuid;
  w public.weekly_usage;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if note is not null and char_length(btrim(note)) not between 1 and 140 then
    raise exception 'a note is 1 to 140 characters' using errcode = '23514';
  end if;
  -- Same pair lock as like_user: a Super Like and a like back at the same moment take turns.
  perform pg_advisory_xact_lock(hashtextextended(least(me, target)::text || greatest(me, target)::text, 0));
  -- A decision on the card: someone already liked (or not in your deck) can't be Super Liked.
  if not public.is_deck_candidate(me, target) or exists (
       select 1 from public.swipes where from_id = me and to_id = target and kind = 'like' and rewound_at is null) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  insert into public.daily_usage (user_id, day, super_likes) values (me, public.lagos_today(), 1)
  on conflict (user_id, day) do update set super_likes = daily_usage.super_likes + 1
  returning super_likes into used;
  if used > 1 then
    insert into public.weekly_usage (user_id, week) values (me, public.lagos_week())
    on conflict (user_id, week) do nothing;
    select * into w from public.weekly_usage where user_id = me and week = public.lagos_week() for update;
    if public.is_plus(me) and w.super_likes < 5 then
      update public.weekly_usage set super_likes = super_likes + 1 where user_id = me and week = w.week;
    elsif w.extra_super_likes_used < w.extra_super_likes then
      update public.weekly_usage set extra_super_likes_used = extra_super_likes_used + 1 where user_id = me and week = w.week;
    elsif public.is_plus(me) then
      raise exception 'weekly super like limit reached' using errcode = 'P0001';
    else
      raise exception 'daily super like limit reached' using errcode = 'P0001';
    end if;
  end if;
  insert into public.swipes (from_id, to_id, kind, note, super, created_at)
  values (me, target, 'like', nullif(btrim(note), ''), true, public.app_now())
  on conflict (from_id, to_id) do update
    set kind = 'like', note = excluded.note, super = true, created_at = excluded.created_at,
        rewound_at = null, seq = nextval('public.swipes_seq');
  if public.is_visible_profile(target) and exists (select 1 from public.swipes
              where from_id = target and to_id = me and kind = 'like' and rewound_at is null) then
    insert into public.matches (user_a, user_b, created_at)
    values (least(me, target), greatest(me, target), public.app_now())
    on conflict (user_a, user_b) do nothing;
    select id into match from public.matches where user_a = least(me, target) and user_b = greatest(me, target);
  end if;
  return jsonb_build_object('matched', match is not null, 'match_id', match);
end $$;

-- What's left: today's free one, Plus's this week, extras this week, and when the week ends (Sunday
-- midnight in Lagos).
create function public.my_super_likes()
returns table (free_left int, plus_left int, extra_left int, week_ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select greatest(0, 1 - coalesce(d.super_likes, 0)),
         case when public.is_plus(auth.uid()) then greatest(0, 5 - coalesce(w.super_likes, 0)) else 0 end,
         greatest(0, coalesce(w.extra_super_likes, 0) - coalesce(w.extra_super_likes_used, 0)),
         ((public.lagos_week() + 7)::timestamp at time zone 'Africa/Lagos')
    from (select 1) one
    left join public.daily_usage d on d.user_id = auth.uid() and d.day = public.lagos_today()
    left join public.weekly_usage w on w.user_id = auth.uid() and w.week = public.lagos_week()
   where auth.uid() is not null
$$;

revoke execute on function public.start_super_pack_checkout(), public.my_super_likes() from public, anon;
grant execute on function public.start_super_pack_checkout(), public.my_super_likes() to authenticated;
revoke execute on function public.apply_super_pack_payment(public.payments, bigint) from public, anon, authenticated;
revoke execute on function public.apply_payment(text, int, text, bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_payment(text, int, text, bigint, text, jsonb) to service_role;
