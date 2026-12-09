-- Phase 7A final review fixes.
begin;
select plan(9);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-10 12:01:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000122' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1','e1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
  from unnest(array['a1','b1','c1','d1','e1']) n;
insert into public.plus_memberships (user_id, ends_at, auto_renew, authorization_code, card_label) values
  (pg_temp.u('a1'), '2026-12-10 12:00+01', true, 'AUTH_a1', 'visa •••• 1111'),
  (pg_temp.u('c1'), '2026-12-10 12:00+01', true, 'AUTH_c1', 'visa •••• 3333'),
  (pg_temp.u('d1'), '2026-12-10 12:00+01', true, 'AUTH_d1', 'visa •••• 4444');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.card(channel text default 'card') returns jsonb language sql as $$
  select jsonb_build_object('authorization_code', 'AUTH_new', 'reusable', true, 'last4', '9999', 'brand', 'visa', 'channel', channel)
$$;
create temp table kv (k text primary key, v text);
grant select, insert on kv to authenticated;
create or replace function pg_temp.v(k text) returns text language sql as $$ select v from kv where k = $1 $$;
create or replace function pg_temp.pay(r text, k text, auth jsonb) returns text language sql as $$
  select public.apply_payment(r, (select amount_kobo from public.payments where reference = r), 'NGN', 1, k, auth)
$$;

-- d1 left a "pay for one month" checkout open an hour ago: it doesn't hold back her card renewal.
select pg_temp.as_user(pg_temp.u('d1'));
select set_config('amor.now', '2026-12-10 11:00:00+01', true);
select * from public.start_plus_checkout(false);
select set_config('amor.now', '2026-12-10 12:01:00+01', true);
reset role;
insert into kv select 'ren-' || p.first_name, d.reference from public.plus_renewals_due() d join public.profiles p on p.id = d.user_id;
select ok(pg_temp.v('ren-D1') is not null, 'an abandoned one-month checkout doesn''t block a card renewal');

-- A renewal in progress keeps Plus on (grace starts when it's charged).
select is(public.is_plus(pg_temp.u('c1')), true, 'Plus stays on while a renewal is being charged');

-- C1: the member cancels while the renewal is in flight; it succeeds afterwards: Plus extended, auto-renew stays off.
select pg_temp.as_user(pg_temp.u('a1'));
select public.cancel_plus();
reset role;
select pg_temp.pay(pg_temp.v('ren-A1'), 'renewal:a1', pg_temp.card());
select is((select array[auto_renew::text, coalesce(authorization_code, '-')] from public.plus_memberships where user_id = pg_temp.u('a1')),
  array['false', '-'], 'a renewal landing after a cancel never turns auto-renew back on');

-- I2: banned during an open auto-renew checkout: the card isn't saved.
select pg_temp.as_user(pg_temp.u('b1'));
insert into kv select 'b1', reference from public.start_plus_checkout(true);
reset role;
update public.profiles set status = 'banned' where id = pg_temp.u('b1');
select pg_temp.pay(pg_temp.v('b1'), 'charge.success:b1', pg_temp.card());
select is((select array[auto_renew::text, coalesce(authorization_code, '-')] from public.plus_memberships where user_id = pg_temp.u('b1')),
  array['false', '-'], 'a banned member''s card is never saved');

-- I6: a reusable authorization that isn't a card (e.g. bank debit) isn't saved.
select pg_temp.as_user(pg_temp.u('e1'));
insert into kv select 'e1', reference from public.start_plus_checkout(true);
reset role;
select pg_temp.pay(pg_temp.v('e1'), 'charge.success:e1', pg_temp.card('bank'));
select is((select array[auto_renew::text, coalesce(authorization_code, '-')] from public.plus_memberships where user_id = pg_temp.u('e1')),
  array['false', '-'], 'only a card is saved to renew automatically');
select pg_temp.as_user(pg_temp.u('e1'));
select is((select card_refused from public.my_plus()), true, 'and the member is told');

-- I3: a charge whose result never comes: Plus lapses after 3 days, auto-renew stops, no endless retries.
select set_config('amor.now', '2026-12-13 12:30:00+01', true);
reset role;
select count(*) from public.plus_tick();
select is((select array[public.is_plus(pg_temp.u('c1'))::text, auto_renew::text] from public.plus_memberships where user_id = pg_temp.u('c1')),
  array['false', 'false'], 'with no answer, Plus lapses after 3 days and auto-renew stops');
select is((select count(*)::int from public.plus_renewals_due() where user_id = pg_temp.u('c1')), 0, 'and the card isn''t tried again');

-- I5: after a lapse the member isn't told their card "can't renew".
select pg_temp.as_user(pg_temp.u('c1'));
select is((select card_refused from public.my_plus()), false, 'a lapse isn''t a refused card');

select * from finish();
rollback;
