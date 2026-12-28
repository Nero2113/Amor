-- Final review fixes: a banned or suspended organiser can't sell, run, scan or see stats for their events, and the
-- events drop off What's on and their page, without being cancelled (lifting the ban brings it all back). And a Pay for
-- me payment can't be paid once the organiser can't sell (since 20261228000014 nothing is split).
begin;
select plan(24);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0175-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
end $$;
create temp table v (k text primary key, val text);
grant select, insert, update on v to authenticated, anon;
create or replace function pg_temp.v(key text) returns text language sql as $$ select val from v where k = key $$;

insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['o1','m1','m2','d1','c1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
    from unnest(array['o1','m1','m2','d1','c1']) n;
insert into public.organisers (user_id, name, organisation, phone, link, status)
  values (pg_temp.u('o1'), 'Tobi', 'Final Vibes', '08031234567', 'https://vibes.example/o1', 'approved');
select public.save_payout_recipient(pg_temp.u('o1'), 'RCP_old', 'Test Bank', 'TEST ACCOUNT', '6789');
insert into public.organiser_team (organiser, member, role) values (pg_temp.u('o1'), pg_temp.u('d1'), 'door'),
  (pg_temp.u('o1'), pg_temp.u('c1'), 'cohost');
insert into v select 'slug', slug from public.organisers where user_id = pg_temp.u('o1');

select pg_temp.as_user(pg_temp.u('o1'));
insert into v select 'ev', public.organiser_save_event(null, jsonb_build_object('name', 'Games Night', 'venue', 'Bature Brewery',
  'area_id', pg_temp.area('Victoria Island'), 'starts_at', '2027-01-10 19:00+01', 'ends_at', '2027-01-10 23:00+01',
  'link', 'https://vibes.example/g'));
select public.save_ticket_types(pg_temp.v('ev')::uuid, '[{"name": "Standard", "price_kobo": 1000000, "places": 5}]');
reset role;
insert into v select 'type', id from public.event_ticket_types where event_id = pg_temp.v('ev')::uuid;

-- Everything the checks below look at, as one row per check: true when it's open.
create or replace function pg_temp.open_for_business() returns table (what text, ok boolean) language plpgsql as $$
begin
  perform pg_temp.as_user(pg_temp.u('m1'));
  what := 'tickets on sale'; ok := exists (select 1 from public.event_ticket_options(pg_temp.v('ev')::uuid)); return next;
  what := 'on What''s on'; ok := exists (select 1 from public.whats_on() w where w.id = pg_temp.v('ev')::uuid); return next;
  what := 'organiser page'; ok := public.organiser_page(pg_temp.v('slug')) is not null; return next;
  what := 'By line links the page'; ok := public.event_organiser_slug(pg_temp.v('ev')::uuid) is not null; return next;
  reset role;
  what := 'payouts ready'; ok := public.payouts_ready(pg_temp.u('o1')); return next;
  what := 'organiser can scan'; ok := public.can_run_event(pg_temp.v('ev')::uuid, pg_temp.u('o1'), 'scan'); return next;
  what := 'organiser can edit'; ok := public.can_run_event(pg_temp.v('ev')::uuid, pg_temp.u('o1'), 'edit'); return next;
  what := 'organiser can see stats'; ok := public.can_run_event(pg_temp.v('ev')::uuid, pg_temp.u('o1'), 'stats'); return next;
  what := 'door team can scan'; ok := public.can_run_event(pg_temp.v('ev')::uuid, pg_temp.u('d1'), 'scan'); return next;
  what := 'co-host can edit'; ok := public.can_run_event(pg_temp.v('ev')::uuid, pg_temp.u('c1'), 'edit'); return next;
end $$;

select is((select bool_and(ok) from pg_temp.open_for_business()), true, 'to start with, everything is open');

-- Banned.
update public.profiles set status = 'banned' where id = pg_temp.u('o1');
select results_eq($$ select what, ok from pg_temp.open_for_business() $$,
  $$ values ('tickets on sale', false), ('on What''s on', false), ('organiser page', false), ('By line links the page', false),
            ('payouts ready', false), ('organiser can scan', false), ('organiser can edit', false),
            ('organiser can see stats', false), ('door team can scan', false), ('co-host can edit', false) $$,
  'a banned organiser: no sales, no listing, no page, and nobody runs the event');
select pg_temp.as_user(pg_temp.u('m1'));
select throws_ok(format($$ select * from public.start_event_checkout(%L) $$, pg_temp.v('type')), 'P0002', null,
  'checkout refuses');
select throws_ok(format($$ select public.create_pay_request('event', %L, null, null) $$, pg_temp.v('type')), 'P0002', null,
  'and so does Pay for me');
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok(format($$ select * from public.scan_event_ticket(%L, 'abc') $$, pg_temp.v('ev')), '42501', null,
  'the organiser can''t scan');
select throws_ok(format($$ select public.event_stats(%L) $$, pg_temp.v('ev')), '42501', null, 'or see stats');
select pg_temp.as_user(pg_temp.u('d1'));
select throws_ok(format($$ select * from public.scan_event_ticket(%L, 'abc') $$, pg_temp.v('ev')), '42501', null,
  'nor can their door team');
reset role;
select is((select status from public.events where id = pg_temp.v('ev')::uuid), 'live', 'the event isn''t cancelled');

-- Unbanned: all back.
update public.profiles set status = 'active' where id = pg_temp.u('o1');
select is((select bool_and(ok) from pg_temp.open_for_business()), true, 'lifting the ban brings it all back');

-- Suspended: the same until the suspension ends.
update public.profiles set suspended_until = '2026-12-30 12:00+01' where id = pg_temp.u('o1');
select is((select bool_or(ok) from pg_temp.open_for_business()), false, 'a suspended organiser: all closed');
select pg_temp.as_user(pg_temp.u('m1'));
select throws_ok(format($$ select * from public.start_event_checkout(%L) $$, pg_temp.v('type')), 'P0002', null,
  'checkout refuses while suspended');
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok(format($$ select * from public.scan_event_ticket(%L, 'abc') $$, pg_temp.v('ev')), '42501', null,
  'no scanning while suspended');
select throws_ok(format($$ select public.event_stats(%L) $$, pg_temp.v('ev')), '42501', null, 'no stats while suspended');
reset role;
select set_config('amor.now', '2026-12-30 12:00:01+01', true);
select is((select bool_and(ok) from pg_temp.open_for_business()), true, 'open again once the suspension ends');
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
update public.profiles set suspended_until = null where id = pg_temp.u('o1');

-- A helper's own ban still counts on its own.
update public.profiles set status = 'banned' where id = pg_temp.u('d1');
select is(public.can_run_event(pg_temp.v('ev')::uuid, pg_temp.u('d1'), 'scan'), false, 'a banned door helper can''t scan');
select is(public.can_run_event(pg_temp.v('ev')::uuid, pg_temp.u('o1'), 'scan'), true, 'their organiser still can');
update public.profiles set status = 'active' where id = pg_temp.u('d1');

-- Pay for me: the place is held, then the organiser changes their payouts account. Since 20261228000014_hold_payouts.sql
-- nothing is split (Amor pays the organiser after the event), so neither the request nor the payment names an account.
select pg_temp.as_user(pg_temp.u('m2'));
insert into v select 'req', public.create_pay_request('event', pg_temp.v('type')::uuid, null, null);
reset role;
select is((select subaccount from public.pay_requests where token = pg_temp.v('req')), null, 'held with no split');
select public.save_payout_recipient(pg_temp.u('o1'), 'RCP_new', 'Test Bank', 'TEST ACCOUNT', '4321');
select pg_temp.as_anon();
insert into v select 'pay', reference from public.start_pay_request_checkout(pg_temp.v('req'), 'payer@example.com');
select is((select subaccount from public.start_pay_request_checkout(pg_temp.v('req'), 'payer@example.com')), null,
  'the payer''s checkout asks for no split');
reset role;
select is((select subaccount from public.payments where reference = pg_temp.v('pay')), null,
  'and the payment Amor expects has none');
select is((select subaccount from public.pay_requests where token = pg_temp.v('req')), null, 'nor does the request');
select is((select organiser_kobo + amor_kobo from public.payments where reference = pg_temp.v('pay')), 1000000,
  'the amounts are unchanged');

-- A banned organiser's open request can't be paid.
update public.profiles set status = 'banned' where id = pg_temp.u('o1');
select pg_temp.as_anon();
select throws_ok($$ select * from public.start_pay_request_checkout(pg_temp.v('req'), 'payer@example.com') $$, 'P0002', null,
  'nobody can pay for a ticket to a banned organiser''s event');
reset role;
update public.profiles set status = 'active' where id = pg_temp.u('o1');
select pg_temp.as_anon();
select is((select count(*)::int from public.start_pay_request_checkout(pg_temp.v('req'), 'payer@example.com')), 1,
  'and they can again once it''s lifted');
reset role;

-- Without payouts any more (the organiser removed as such): not payable.
update public.organisers set status = 'removed' where user_id = pg_temp.u('o1');
select pg_temp.as_anon();
select throws_ok($$ select * from public.start_pay_request_checkout(pg_temp.v('req'), 'payer@example.com') $$, 'P0002', null,
  'nor for an organiser who is no longer approved');
reset role;

select * from finish();
rollback;
