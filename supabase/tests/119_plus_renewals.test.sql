-- Amor Plus renewals with the saved card, grace and reminders (Phase 7A, task 2 ⭐).
begin;
select plan(15);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-10 12:01:00+01', true);  -- a minute after most periods end
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000119' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['a1','b1','c1','e1','f1','d2','d3','d4','d5']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
  from unnest(array['a1','b1','c1','e1','f1','d2','d3','d4','d5']) n;
-- Plus as payments left it: auto-renew with a saved card ends at noon today, except b1 (one month, ends in ~3 days),
-- c1 (cancelled), d4 (renews in 2 days 23 hours).
insert into public.plus_memberships (user_id, ends_at, auto_renew, authorization_code, card_label) values
  (pg_temp.u('a1'), '2026-12-10 12:00+01', true, 'AUTH_a1', 'visa •••• 1111'),
  (pg_temp.u('b1'), '2026-12-13 11:00+01', false, null, null),
  (pg_temp.u('c1'), '2026-12-10 12:00+01', false, null, null),
  (pg_temp.u('e1'), '2026-12-10 12:00+01', true, 'AUTH_e1', 'visa •••• 2222'),
  (pg_temp.u('f1'), '2026-12-10 12:00+01', true, 'AUTH_f1', 'visa •••• 3333'),
  (pg_temp.u('d2'), '2026-12-10 12:00+01', true, 'AUTH_g1', 'visa •••• 4444'),
  (pg_temp.u('d3'), '2026-12-10 12:00+01', true, 'AUTH_i1', 'visa •••• 5555'),
  (pg_temp.u('d4'), '2026-12-13 11:00+01', true, 'AUTH_j1', 'visa •••• 6666'),
  (pg_temp.u('d5'), '2026-12-10 12:00+01', true, 'AUTH_k1', 'visa •••• 7777');
update public.profiles set status = 'banned' where id = pg_temp.u('e1');
update public.profiles set suspended_until = '2026-12-20 00:00+01' where id = pg_temp.u('f1');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table due (user_id uuid, reference text, authorization_code text, email text, amount_kobo int);
create or replace function pg_temp.ref(n text) returns text language sql as $$ select reference from due where user_id = pg_temp.u(n) $$;
create or replace function pg_temp.pay(r text, k text) returns text language sql as $$
  select public.apply_payment(r, (select amount_kobo from public.payments where reference = r), 'NGN', 1, k, null)
$$;
create temp table tick (user_id uuid, kind text, ref text);
create or replace function pg_temp.names(kind_ text) returns text[] language sql as $$
  select coalesce(array_agg(p.first_name order by p.first_name), '{}') from tick t join public.profiles p on p.id = t.user_id where t.kind = kind_
$$;

-- Renewals are due for auto-renew members whose month just ended; never the cancelled, banned or suspended.
insert into due select * from public.plus_renewals_due();
select is((select array_agg(p.first_name order by p.first_name) from due d join public.profiles p on p.id = d.user_id),
  array['A1', 'D2', 'D3', 'D5'], 'renewals are due only for auto-renew members whose month ended (not cancelled, banned or suspended)');
select is((select array[authorization_code, email, amount_kobo::text] from due where user_id = pg_temp.u('a1')),
  array['AUTH_a1', 'a1@test.amor', public.checkout_amount(2000000)::text], 'with the saved card, the email Paystack needs and the amount');
select is((select count(*)::int from public.plus_renewals_due()), 0, 'each member is tried at most once a day');

-- Charged: one more month.
select is(pg_temp.pay(pg_temp.ref('a1'), 'renewal:a1'), 'issued', 'a successful renewal is applied');
select is((select ends_at from public.plus_memberships where user_id = pg_temp.u('a1')), '2027-01-10 11:00:00+00'::timestamptz, 'one month on');

-- A failed card: 3 days' grace with Plus still on, retried the next day.
select public.plus_renewal_failed(pg_temp.ref('d2'));
select public.plus_renewal_failed(pg_temp.ref('d3'));
select is((select grace_until from public.plus_memberships where user_id = pg_temp.u('d2')), '2026-12-13 11:00:00+00'::timestamptz, '3 days of grace');
select pg_temp.as_user(pg_temp.u('d2'));
select is((select array[active::text, in_grace::text] from public.my_plus()), array['true', 'true'], 'Plus stays on during grace');
reset role;
select set_config('amor.now', '2026-12-11 12:05:00+01', true);
select is((select array_agg(p.first_name order by p.first_name) from public.plus_renewals_due() d join public.profiles p on p.id = d.user_id),
  array['D2', 'D3'], 'a failed card is tried again the next day');

-- Paying for a month during grace counts from the old end date.
select pg_temp.as_user(pg_temp.u('d2'));
create temp table d2 as select reference from public.start_plus_checkout(false);
reset role;
select pg_temp.pay((select reference from d2), 'charge.success:d2');
select is((select array[ends_at::text, coalesce(grace_until::text, '-')] from public.plus_memberships where user_id = pg_temp.u('d2')),
  array['2027-01-10 11:00:00+00', '-'], 'a month paid in grace starts from the old end date');

-- Review Focus 1: a renewal and a manual payment both land → two months, never two for one period.
select pg_temp.as_user(pg_temp.u('d5'));
create temp table d5 as select reference from public.start_plus_checkout(false);
reset role;
select pg_temp.pay((select reference from d5), 'charge.success:d5');
select pg_temp.pay(pg_temp.ref('d5'), 'renewal:d5');
select is((select ends_at from public.plus_memberships where user_id = pg_temp.u('d5')), '2027-02-10 11:00:00+00'::timestamptz,
  'a renewal and a manual payment add two months, one after the other');
select is((select count(*)::int from public.plus_renewals_due() where user_id = pg_temp.u('d5')), 0, 'and no renewal is due while Plus runs');

-- Pushes, each once: heads-up before a card renewal, reminders for one-month members, failed renewal, lapsed.
select set_config('amor.now', '2026-12-10 12:30:00+01', true);
insert into tick select * from public.plus_tick();
select is(pg_temp.names('heads_up'), array['D4'], 'a heads-up 3 days before a card renewal');
select is(pg_temp.names('reminder_3d') || pg_temp.names('renewal_failed'), array['B1', 'D2', 'D3'],
  'a 3-day reminder for one-month members, and a push when a card fails');
select is((select count(*)::int from public.plus_tick() where kind in ('heads_up', 'reminder_3d', 'renewal_failed')), 0, 'each push once');
delete from tick;
select set_config('amor.now', '2026-12-13 12:00:00+01', true);  -- past d3's grace
insert into tick select * from public.plus_tick();
select is((select array[pg_temp.names('lapsed')::text, coalesce(authorization_code, '-'), auto_renew::text, public.is_plus(pg_temp.u('d3'))::text]
    from public.plus_memberships where user_id = pg_temp.u('d3')),
  array['{D3}', '-', 'false', 'false'], 'after grace: Plus lapses, auto-renew stops, the card is forgotten');

select * from finish();
rollback;
