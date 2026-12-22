-- Amor Plus: checkout, payments of two kinds, the Plus state (Phase 7A, task 1 ⭐).
begin;
select plan(18);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-10 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000118' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
  from unnest(array['a1','b1','c1']) n;
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table kv (k text primary key, v text);
grant select, insert on kv to authenticated;
create or replace function pg_temp.v(k text) returns text language sql as $$ select v from kv where k = $1 $$;
create or replace function pg_temp.card(reusable boolean) returns jsonb language sql as $$
  select jsonb_build_object('authorization_code', 'AUTH_test_123', 'reusable', reusable, 'last4', '4081', 'brand', 'visa')
$$;
create or replace function pg_temp.pay(w text, k text, auth jsonb default null, amount int default null) returns text language sql as $$
  select public.apply_payment(pg_temp.v(w), coalesce(amount, (select amount_kobo from public.payments where reference = pg_temp.v(w))),
    'NGN', 1, k, auth)
$$;

-- One month, paid any way.
select pg_temp.as_user(pg_temp.u('a1'));
insert into kv select 'a1', reference from public.start_plus_checkout(false);
select throws_ok($$ select * from public.start_plus_checkout(false) $$, 'P0001', null, 'one Plus checkout at a time');
reset role;
select is((select amount_kobo from public.payments where reference = pg_temp.v('a1')), public.checkout_amount(2000000),
  'Plus costs ₦20,000 plus Paystack''s fee');
select is(pg_temp.pay('a1', 'charge.success:1'), 'issued', 'Paystack''s confirmation starts Plus');
select is(pg_temp.pay('a1', 'reconcile:a1'), 'duplicate', 'the same payment again changes nothing');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array[active::text, ends_at::text] from public.my_plus()), array['true', '2027-01-10 11:00:00+00'], 'Plus for one month');

-- Paying again while Plus runs adds a month after the current one.
select set_config('amor.now', '2026-12-20 12:00:00+01', true);
insert into kv select 'a1b', reference from public.start_plus_checkout(false);
reset role;
select pg_temp.pay('a1b', 'charge.success:2');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select ends_at from public.my_plus()), '2027-02-10 11:00:00+00'::timestamptz, 'a second month comes after the first');

-- A wrong amount is never Plus.
select pg_temp.as_user(pg_temp.u('b1'));
insert into kv select 'b1', reference from public.start_plus_checkout(false);
reset role;
select is(pg_temp.pay('b1', 'charge.success:3', null, 100), 'mismatch', 'an amount other than price + fee is refused');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select active from public.my_plus()), false, 'and doesn''t start Plus');

-- Renew automatically: a reusable card is saved; a card Paystack can't reuse isn't.
select set_config('amor.now', '2026-12-20 12:30:00+01', true);
insert into kv select 'b1b', reference from public.start_plus_checkout(true);
reset role;
select pg_temp.pay('b1b', 'charge.success:4', pg_temp.card(false));
select pg_temp.as_user(pg_temp.u('b1'));
select is((select array[active::text, auto_renew::text] from public.my_plus()), array['true', 'false'],
  'a card Paystack can''t reuse: Plus on, auto-renew off');
select is((select card_refused from public.my_plus()), true, 'and the member is told their card can''t renew');
select pg_temp.as_user(pg_temp.u('c1'));
insert into kv select 'c1', reference from public.start_plus_checkout(true);
reset role;
select pg_temp.pay('c1', 'charge.success:5', pg_temp.card(true));
select pg_temp.as_user(pg_temp.u('c1'));
select is((select array[auto_renew::text, card_label] from public.my_plus()), array['true', 'visa •••• 4081'], 'a reusable card renews automatically');
select ok(pg_get_function_result('public.my_plus'::regproc) not like '%authorization%', 'members never get the card token back');

-- Cancelling keeps the paid month; a ban stops auto-renew too.
select public.cancel_plus();
select is((select array[active::text, auto_renew::text, coalesce(card_label, '-')] from public.my_plus()), array['true', 'false', '-'],
  'cancelling keeps Plus to the end and forgets the card');
reset role;
select is((select authorization_code from public.plus_memberships where user_id = pg_temp.u('c1')), null, 'the card token is gone');
update public.plus_memberships set auto_renew = true, authorization_code = 'AUTH_again' where user_id = pg_temp.u('c1');
update public.profiles set status = 'banned' where id = pg_temp.u('c1');
select is((select array[auto_renew::text, coalesce(authorization_code, '-')] from public.plus_memberships where user_id = pg_temp.u('c1')),
  array['false', '-'], 'a ban stops auto-renew and forgets the card');

-- Members never read Plus state directly.
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select * from public.plus_memberships $$, '42501', null, 'members can''t read Plus state directly');

-- Notifications: an "Amor Plus" switch (on unless turned off), and Plus pushes can be logged.
reset role;
select is((select column_default from information_schema.columns where table_schema = 'public' and table_name = 'notification_prefs'
  and column_name = 'plus'), 'true', 'an "Amor Plus" notification switch, on by default');
select lives_ok($$ insert into public.push_log (user_id, kind, payload) values ('00000000-0000-0000-0000-0000000118a1', 'plus_heads_up', '{}') $$,
  'Plus pushes are logged');

select * from finish();
rollback;
