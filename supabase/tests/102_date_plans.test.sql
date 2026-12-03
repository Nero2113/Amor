-- Date plans: propose up to 3 times, the other person picks one; cancel; the blocker keeps their
-- card; reports keep the plan; old plans are cleaned up (Phase 6A, task 4 ⭐).
begin;
select plan(31);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-04 12:00:00+01', true);  -- a Friday, noon in Lagos
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000102' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1','e1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Lekki Phase 1'), 'active'),
  (pg_temp.u('c1'), 'Chidi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikoyi'), 'active'),
  (pg_temp.u('d1'), 'Dayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active'),
  (pg_temp.u('e1'), 'Emeka', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active');
insert into public.matches (id, user_a, user_b, created_at) values
  (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'), '2026-12-04 10:00+01'),
  (pg_temp.u('f2'), pg_temp.u('a1'), pg_temp.u('c1'), '2026-12-04 10:00+01'),
  (pg_temp.u('f3'), pg_temp.u('a1'), pg_temp.u('d1'), '2026-12-04 10:00+01');
insert into public.spots (id, name, kind, address, area_id, lat, lng, source) values
  (pg_temp.u('aa'), 'Terra Kulture', 'gallery', '1376 Tiamiyu Savage St', pg_temp.area('Victoria Island'), 6.43, 3.42, 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.t(s text, e text) returns jsonb language sql as $$ select jsonb_build_object('starts_at', s, 'ends_at', e) $$;
create or replace function pg_temp.times(variadic x jsonb[]) returns jsonb language sql as $$ select to_jsonb(x) $$;
create or replace function pg_temp.one(s text, e text) returns jsonb language sql as $$ select jsonb_build_array(pg_temp.t(s, e)) $$;

-- Proposing
select pg_temp.as_user(pg_temp.u('a1'));
select isnt(public.propose_date(pg_temp.u('f1'), pg_temp.u('aa'), pg_temp.times(
  pg_temp.t('2026-12-05 14:00+01', '2026-12-05 16:00+01'), pg_temp.t('2026-12-05 18:00+01', '2026-12-05 20:00+01'),
  pg_temp.t('2026-12-06 16:00+01', '2026-12-06 18:00+01'))), null, 'propose a spot and 3 times');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select array[status, spot_name, other_name, jsonb_array_length(times)::text, can_act::text, proposer_is_me::text]
             from public.my_date_plan(pg_temp.u('f1'))),
  array['proposed', 'Terra Kulture', 'Ada', '3', 'true', 'false'], 'the other person sees the plan and can act');
-- Time rules (Lagos): 1–3 times, within 14 days, on the half hour, 07:00–22:00 starts, 1–6 hours.
select pg_temp.as_user(pg_temp.u('c1'));
select throws_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.times(
  pg_temp.t('2026-12-05 14:00+01', '2026-12-05 16:00+01'), pg_temp.t('2026-12-05 15:00+01', '2026-12-05 17:00+01'),
  pg_temp.t('2026-12-05 16:00+01', '2026-12-05 18:00+01'), pg_temp.t('2026-12-05 17:00+01', '2026-12-05 19:00+01'))),
  '23514', null, '4 times are too many');
select throws_ok(format($$ select public.propose_date(%L, %L, '[]') $$, pg_temp.u('f2'), pg_temp.u('aa')), '23514', null, 'at least one time');
select throws_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.one('2026-12-05 22:30+01', '2026-12-06 00:30+01')), '23514', null, 'no start after 22:00');
select throws_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.one('2026-12-05 06:30+01', '2026-12-05 08:30+01')), '23514', null, 'no start before 07:00');
select throws_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.one('2026-12-05 14:15+01', '2026-12-05 16:15+01')), '23514', null, 'on the half hour');
select throws_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.one('2026-12-05 14:00+01', '2026-12-05 14:45+01')), '23514', null, 'at least an hour');
select throws_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.one('2026-12-05 14:00+01', '2026-12-05 21:00+01')), '23514', null, 'at most 6 hours');
select throws_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.one('2026-12-18 12:30+01', '2026-12-18 14:30+01')), '23514', null, 'not more than 14 days ahead');
select throws_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.one('2026-12-04 11:30+01', '2026-12-04 13:30+01')), '23514', null, 'not in the past');
select lives_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.times(
  pg_temp.t('2026-12-05 22:00+01', '2026-12-06 00:00+01'), pg_temp.t('2026-12-18 11:30+01', '2026-12-18 13:30+01'))),
  '22:00 starts and 14 days minus 30 minutes are fine');

-- Picking
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.pick_date_time(%L, 1) $$, (select id from public.my_date_plan(pg_temp.u('f1')))), 'P0002', null, 'the proposer can''t pick');
select pg_temp.as_user(pg_temp.u('b1'));
select lives_ok(format($$ select public.pick_date_time(%L, 2) $$, (select id from public.my_date_plan(pg_temp.u('f1')))), 'the other person picks Saturday 6pm');
select is((select array[status, chosen::text] from public.my_date_plan(pg_temp.u('f1'))), array['set', '2'], 'the date is set');
select throws_ok(format($$ select public.pick_date_time(%L, 1) $$, (select id from public.my_date_plan(pg_temp.u('f1')))), 'P0002', null, 'a second pick does nothing');
reset role;
select isnt((select first_message_at from public.matches where id = pg_temp.u('f1')), null, 'a set date keeps the match alive');

-- One plan at a time; Suggest changes replaces a proposal
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f1'), pg_temp.u('aa'), pg_temp.one('2026-12-07 14:00+01', '2026-12-07 16:00+01')), 'P0001', null, 'not while a date is set');
select lives_ok(format($$ select public.propose_date(%L, %L, %L) $$, pg_temp.u('f2'), pg_temp.u('aa'), pg_temp.one('2026-12-07 14:00+01', '2026-12-07 16:00+01')), 'Suggest changes: a new proposal');
reset role;
select is((select array_agg(status order by created_at) from public.date_plans where match_id = pg_temp.u('f2')), array['replaced', 'proposed'],
  'it replaces the earlier proposal');
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok(format($$ select public.cancel_date(%L) $$, (select id from public.my_date_plan(pg_temp.u('f2')))), 'either person can cancel');
select is((select count(*)::int from public.my_date_plan(pg_temp.u('f2'))), 0, 'a cancelled plan is gone from the chat');

-- Nobody else, and no direct writes
select pg_temp.as_user(pg_temp.u('e1'));
select is((select count(*)::int from public.date_plans), 0, 'others can''t read date plans');
select throws_ok(format($$ insert into public.date_plans (match_id, proposer, spot_id, status) values (%L, %L, %L, 'set') $$,
  pg_temp.u('f1'), pg_temp.u('e1'), pg_temp.u('aa')), '42501', null, 'or write them');

-- After a date is set: Ada blocks Bayo
reset role;
create temp table set_plan as select id from public.date_plans where match_id = pg_temp.u('f1') and status = 'set';
grant select on set_plan to authenticated;
select pg_temp.as_user(pg_temp.u('a1'));
select public.block_user(pg_temp.u('b1'));
select is((select array[status, can_act::text] from public.my_date_plan(pg_temp.u('f1'))), array['set', 'false'],
  'the person who blocked keeps their card (read-only)');
select throws_ok(format($$ select public.cancel_date(%L) $$, (select id from set_plan)), 'P0002', null, 'but can''t change it');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from public.my_date_plan(pg_temp.u('f1'))), 0, 'the blocked person''s card goes');

-- A set date, then the other person is suspended: they get nothing
select pg_temp.as_user(pg_temp.u('a1'));
select public.propose_date(pg_temp.u('f3'), pg_temp.u('aa'), pg_temp.one('2026-12-05 14:00+01', '2026-12-05 16:00+01'));
select pg_temp.as_user(pg_temp.u('d1'));
select public.pick_date_time((select id from public.my_date_plan(pg_temp.u('f3'))), 1);
reset role;
update public.profiles set suspended_until = '2026-12-20 00:00+01' where id = pg_temp.u('d1');
select pg_temp.as_user(pg_temp.u('d1'));
select is((select count(*)::int from public.my_date_plan(pg_temp.u('f3'))), 0, 'a suspended person sees no date');

-- Reports keep the plan
select pg_temp.as_user(pg_temp.u('a1'));
select public.report_user(pg_temp.u('d1'), 'danger', 'He scared me');
reset role;
select is((select array[c.spot_name, c.status, to_char(c.starts_at at time zone 'Africa/Lagos', 'YYYY-MM-DD HH24:MI')]
             from public.report_date_context c join public.reports r on r.id = c.report_id where r.reported = pg_temp.u('d1')),
  array['Terra Kulture', 'set', '2026-12-05 14:00'], 'a report keeps a copy of the date plan');

-- Cleanup: 30 days after the end, unless the match has an open report
select set_config('amor.now', '2027-01-05 12:00:00+01', true);  -- Saturday 6pm + 31 days
select public.cleanup_date_plans();
select is((select count(*)::int from public.date_plans where match_id = pg_temp.u('f1')), 0, 'plans go 30 days after the date');
select is((select count(*)::int from public.date_plans where match_id = pg_temp.u('f3')), 1, 'unless the match has an open report');

select * from finish();
rollback;
