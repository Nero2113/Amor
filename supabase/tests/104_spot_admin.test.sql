-- Venue admin: add, edit, hide spots (logged); hiding affects date plans; members flag closed spots
-- (Phase 6A, task 8 ⭐).
begin;
select plan(12);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-04 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000104' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1','e1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Lekki Phase 1'), 'active'),
  (pg_temp.u('c1'), 'Chidi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikoyi'), 'active');
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'venue_admin'), (pg_temp.u('e1'), 'moderator');
insert into public.matches (id, user_a, user_b, created_at) values
  (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'), '2026-12-04 10:00+01'),
  (pg_temp.u('f2'), pg_temp.u('a1'), pg_temp.u('c1'), '2026-12-04 10:00+01');
insert into public.spots (id, name, kind, area_id, lat, lng, source) values
  (pg_temp.u('aa'), 'Terra Kulture', 'gallery', pg_temp.area('Victoria Island'), 6.43, 3.42, 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
-- Ada has a set date with Bayo and a proposal to Chidi, both at Terra Kulture.
select pg_temp.as_user(pg_temp.u('a1'));
select public.propose_date(pg_temp.u('f1'), pg_temp.u('aa'), '[{"starts_at":"2026-12-05 14:00+01","ends_at":"2026-12-05 16:00+01"}]');
select public.propose_date(pg_temp.u('f2'), pg_temp.u('aa'), '[{"starts_at":"2026-12-06 14:00+01","ends_at":"2026-12-06 16:00+01"}]');
select pg_temp.as_user(pg_temp.u('b1'));
select public.pick_date_time((select id from public.my_date_plan(pg_temp.u('f1'))), 1);

-- A venue admin adds and edits spots; others can't.
select pg_temp.as_user(pg_temp.u('d1'));
create temp table made as select public.admin_save_spot(null, jsonb_build_object('name', 'New Cafe', 'kind', 'cafe',
  'area_id', pg_temp.area('Yaba'), 'lat', 6.51, 'lng', 3.38)) as id;
select is((select name from public.admin_spots('New Cafe', null, null, 0)), 'New Cafe', 'a venue admin adds a spot');
select public.admin_save_spot((select id from made), jsonb_build_object('name', 'Better Cafe', 'kind', 'cafe',
  'area_id', pg_temp.area('Yaba'), 'lat', 6.51, 'lng', 3.38));
select is((select name from public.admin_spots('Better Cafe', null, null, 0)), 'Better Cafe', 'and edits it');
reset role;
select is((select array[before ->> 'name', after ->> 'name'] from public.spot_changes where spot_id = (select id from made) and action = 'edit'),
  array['New Cafe', 'Better Cafe'], 'every change is logged with before and after');
grant select on made to authenticated;
select pg_temp.as_user(pg_temp.u('e1'));
select throws_ok($$ select public.admin_save_spot(null, '{"name":"X","kind":"cafe","area_id":1,"lat":6.5,"lng":3.3}') $$,
  '42501', null, 'a moderator can''t manage spots');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.admin_set_spot_active(%L, false, 'x') $$, pg_temp.u('aa')), '42501', null, 'nor can a member');

-- Hiding a spot: the proposal lapses (Ada is told), the set date stays, marked (both are told).
select pg_temp.as_user(pg_temp.u('d1'));
create temp table hit as select * from public.admin_set_spot_active(pg_temp.u('aa'), false, 'Closed for good');
reset role;
select is((select status from public.date_plans where match_id = pg_temp.u('f2')), 'lapsed', 'a proposal at a hidden spot lapses');
select ok((select spot_changed and status = 'set' from public.date_plans where match_id = pg_temp.u('f1')), 'a set date stays, marked as changed');
select is((select array_agg(user_id::text || ':' || change order by change, user_id) from hit),
  array[pg_temp.u('a1') || ':changed', pg_temp.u('b1') || ':changed', pg_temp.u('a1') || ':lapsed'],
  'who to tell: both people of the set date, and the proposer');

select pg_temp.as_user(pg_temp.u('d1'));
select is((select count(*)::int from public.admin_set_spot_active(pg_temp.u('aa'), false, 'again')), 0,
  'hiding it again tells nobody twice');
reset role;

-- Members flag a spot once; the admin's queue; resolving.
select pg_temp.as_user(pg_temp.u('c1'));
select public.flag_spot((select id from made), 'It closed last month');
select throws_ok(format($$ select public.flag_spot(%L) $$, (select id from made)), '23505', null, 'one open flag per member per spot');
select pg_temp.as_user(pg_temp.u('d1'));
select is((select array[spot_name, note] from public.admin_spot_flags()), array['Better Cafe', 'It closed last month'], 'the admin sees flags, oldest first');
select public.admin_resolve_flag((select id from public.admin_spot_flags() limit 1));
select is((select count(*)::int from public.admin_spot_flags()), 0, 'resolved flags leave the queue');

select * from finish();
rollback;
