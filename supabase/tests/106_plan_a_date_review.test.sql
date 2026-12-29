-- Phase 6A final review fixes.
begin;
select plan(15);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-04 12:00:00+01', true);  -- Friday noon, Lagos
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000106' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1','e1','e2']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Lekki Phase 1'), 'active'),
  (pg_temp.u('c1'), 'Chidi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikoyi'), 'active'),
  (pg_temp.u('d1'), 'Dayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active');
insert into public.staff (user_id, role) values (pg_temp.u('e1'), 'moderator'), (pg_temp.u('e2'), 'venue_admin');
insert into public.matches (id, user_a, user_b, created_at) values
  (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'), '2026-12-04 10:00+01'),
  (pg_temp.u('f2'), pg_temp.u('a1'), pg_temp.u('c1'), '2026-12-04 10:00+01'),
  (pg_temp.u('f3'), pg_temp.u('a1'), pg_temp.u('d1'), '2026-12-04 10:00+01');
insert into public.spots (id, name, kind, area_id, lat, lng, source) values
  (pg_temp.u('aa'), 'Terra Kulture', 'gallery', pg_temp.area('Victoria Island'), 6.43, 3.42, 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.set_date(m text, other text, s text, e text) returns void language plpgsql as $$
begin
  perform pg_temp.as_user(pg_temp.u('a1'));
  perform public.propose_date(pg_temp.u(m), pg_temp.u('aa'), jsonb_build_array(jsonb_build_object('starts_at', s, 'ends_at', e)));
  perform pg_temp.as_user(pg_temp.u(other));
  perform public.pick_date_time((select id from public.my_date_plan(pg_temp.u(m))), 1);
end $$;
select pg_temp.set_date('f1', 'b1', '2026-12-05 14:00+01', '2026-12-05 16:00+01');
select pg_temp.set_date('f2', 'c1', '2026-12-06 14:00+01', '2026-12-06 16:00+01');
select pg_temp.set_date('f3', 'd1', '2026-12-06 18:00+01', '2026-12-06 20:00+01');
reset role;
create temp table old as select id from public.date_plans where match_id = pg_temp.u('f1');
grant select on old to authenticated;

-- 1. After a date, the couple can plan another.
select set_config('amor.now', '2026-12-06 12:00:00+01', true);  -- Sunday: Saturday's date is over
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.my_date_plan(pg_temp.u('f1'))), 0, 'a date that has happened leaves the chat');
select throws_ok(format($$ select public.cancel_date(%L) $$, (select id from old)), 'P0002', null, 'and can''t be "cancelled" afterwards');
select is((select count(*)::int from public.my_checkins() where plan_id = (select id from old)), 1, 'Home safe? still asks about it');
select lives_ok(format($$ select public.propose_date(%L, %L, '[{"starts_at":"2026-12-12 14:00+01","ends_at":"2026-12-12 16:00+01"}]') $$,
  pg_temp.u('f1'), pg_temp.u('aa')), 'they can plan their next date');
reset role;
select is((select status from public.date_plans where id = (select id from old)), 'done', 'the first date is marked done');

-- 2. A retaliatory report doesn't give the blocked person their card back.
select pg_temp.as_user(pg_temp.u('a1'));
select public.block_user(pg_temp.u('c1'));
reset role;
-- Blocks are stamped with the real time and reports with the test clock: put Ada's block on the test
-- clock, before Chidi's report (in real use both are real time, and Ada's came first).
update public.blocks set created_at = '2026-12-06 11:00+01' where blocker = pg_temp.u('a1');
select pg_temp.as_user(pg_temp.u('c1'));
select public.report_user(pg_temp.u('a1'), 'other', 'She blocked me');
select is((select count(*)::int from public.my_date_plan(pg_temp.u('f2'))), 0, 'the blocked person stays without the card, even after reporting back');

-- 3. Reports: moderators see the date plan through mod_report; no direct table reads.
select pg_temp.as_user(pg_temp.u('a1'));
create temp table rep as select public.report_user(pg_temp.u('d1'), 'danger', 'Scary') as id;
grant select on rep to authenticated;
select pg_temp.as_user(pg_temp.u('e1'));
select is((public.mod_report((select id from rep)) -> 'date' ->> 'spot_name'), 'Terra Kulture', 'moderators see where the date was');
select is((select count(*)::int from public.report_date_context), 0, 'only through the report screen');

-- 4. Hiding a spot tells only people who can still see their date, with the spot's name.
reset role;
update public.profiles set status = 'banned' where id = pg_temp.u('d1');
select pg_temp.as_user(pg_temp.u('e2'));
create temp table hit as select * from public.admin_set_spot_active(pg_temp.u('aa'), false, 'Closed');
reset role;
select is((select array_agg(u.first_name || ':' || h.change order by h.change, h.plan_id) from hit h join public.profiles u on u.id = h.user_id),
  array['Ada:changed', 'Ada:changed', 'Ada:lapsed'], 'never the blocked or banned person (no push naming the place)');
select is((select distinct spot_name from hit), 'Terra Kulture', 'the push names the spot');

-- 5. Staff checks: members can't ask about anyone else.
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.can_manage_spots(%L) $$, pg_temp.u('e2')), '42501', null, 'members can''t check whether someone is staff');
select ok(not public.i_manage_spots(), 'a member manages no spots');
select pg_temp.as_user(pg_temp.u('e2'));
select ok(public.i_manage_spots(), 'a venue admin does');
reset role;
select is((select array_agg(user_id) from public.staff_to_alert()), array[pg_temp.u('e1')], 'urgent reports go to moderators and admins, not venue admins');

-- 6. The imported spots never include homes or places of worship; hotels only as the hotel kind
--    (owner, 2026-12-23).
select is((select count(*)::int from public.spots where source = 'overture'
             and (name ~* '\m(guest ?house|apartments?|motel|lodge|church|mosque|chapel|cathedral|roundabout)\M'
                  or (kind <> 'hotel' and name ~* '\m(hotel|suites?)\M'))), 0,
  'no apartments, churches or roundabouts, and hotels only as hotels');

select * from finish();
rollback;
