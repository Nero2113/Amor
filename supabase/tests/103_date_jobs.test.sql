-- Date reminders, "Home safe?" check-ins and lapsed proposals (Phase 6A, task 5 ⭐).
begin;
select plan(13);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-04 08:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000103' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Lekki Phase 1'), 'active'),
  (pg_temp.u('c1'), 'Chidi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikoyi'), 'active');
insert into public.matches (id, user_a, user_b, created_at) values
  (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'), '2026-12-04 07:00+01'),
  (pg_temp.u('f2'), pg_temp.u('a1'), pg_temp.u('c1'), '2026-12-04 07:00+01');
insert into public.spots (id, name, kind, area_id, lat, lng, source) values
  (pg_temp.u('aa'), 'Terra Kulture', 'gallery', pg_temp.area('Victoria Island'), 6.43, 3.42, 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
select pg_temp.as_user(pg_temp.u('a1'));
select public.propose_date(pg_temp.u('f1'), pg_temp.u('aa'), '[{"starts_at":"2026-12-05 14:00+01","ends_at":"2026-12-05 16:00+01"}]');
select public.propose_date(pg_temp.u('f2'), pg_temp.u('aa'), '[{"starts_at":"2026-12-05 10:00+01","ends_at":"2026-12-05 12:00+01"}]');
select pg_temp.as_user(pg_temp.u('b1'));
select public.pick_date_time((select id from public.my_date_plan(pg_temp.u('f1'))), 1);
reset role;
create temp table p as select id from public.date_plans where match_id = pg_temp.u('f1');
grant select on p to authenticated;

select set_config('amor.now', '2026-12-05 08:59:00+01', true);
select is((select count(*)::int from public.dates_due('reminder')), 0, 'no reminder before 09:00 on the day');
select set_config('amor.now', '2026-12-05 09:00:00+01', true);
select is((select count(*)::int from public.dates_due('reminder') where plan_id = (select id from p)), 2, 'at 09:00 both people are reminded');
select set_config('amor.now', '2026-12-05 10:01:00+01', true);
select is(public.lapse_date_plans(), 1, 'a proposal whose times have all passed lapses');
select is((select status from public.date_plans where match_id = pg_temp.u('f2')), 'lapsed', 'and is marked lapsed');
select set_config('amor.now', '2026-12-05 15:59:00+01', true);
select is((select count(*)::int from public.dates_due('checkin')), 0, 'no check-in before the end time');
-- Ada blocks Bayo during the date: only Ada gets "Home safe?".
select pg_temp.as_user(pg_temp.u('a1'));
select public.block_user(pg_temp.u('b1'));
reset role;
select set_config('amor.now', '2026-12-05 16:00:00+01', true);
select is((select array_agg(user_id) from public.dates_due('checkin')), array[pg_temp.u('a1')],
  'at the end time, Home safe? for the person who blocked, not the blocked person');
select ok(public.mark_date_push((select id from p), pg_temp.u('a1'), 'checkin'), 'marking a push the first time');
select ok(not public.mark_date_push((select id from p), pg_temp.u('a1'), 'checkin'), 'never twice (a re-run sends nothing)');
select is((select count(*)::int from public.dates_due('checkin')), 0, 'and it''s no longer due');
select set_config('amor.now', '2026-12-05 16:30:00+01', true);
select pg_temp.as_user(pg_temp.u('a1'));
select is((select spot_name from public.my_checkins()), 'Terra Kulture', 'the in-app Home safe? banner');
select public.answer_checkin((select id from p), 'safe');
select is((select count(*)::int from public.my_checkins()), 0, 'answered: it goes');
select throws_ok(format($$ select public.answer_checkin(%L, 'maybe') $$, (select id from p)), '23514', null, 'only safe or help');

select col_default_is('public', 'notification_prefs', 'dates', 'true', 'the Dates switch is on unless turned off');

select * from finish();
rollback;
