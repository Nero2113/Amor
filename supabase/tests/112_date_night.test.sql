-- Friday date night: 7–11pm Lagos; a rounded live counter; the 7pm nudge, once (Phase 6B, task 3 ⭐).
begin;
select plan(14);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-000000112' || lpad(n::text, 3, '0'))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(g), 'n' || g || '@test.amor' from generate_series(1, 45) g;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(g), 'P' || g, '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active' from generate_series(1, 45) g;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.swipers(a int, b int, at timestamptz) returns void language sql as $$
  insert into public.swipes (from_id, to_id, kind, created_at) select pg_temp.u(g), pg_temp.u(45), 'pass', at from generate_series(a, b) g
$$;

-- When it's on
select ok(not public.is_date_night('2026-12-11 18:59+01'), 'Friday 6:59pm: not yet');
select ok(public.is_date_night('2026-12-11 19:00+01'), 'Friday 7pm: date night');
select ok(public.is_date_night('2026-12-11 22:59+01'), 'until 11pm');
select ok(not public.is_date_night('2026-12-11 23:00+01'), '11pm: over');
select ok(not public.is_date_night('2026-12-12 20:00+01'), 'not on Saturdays');

-- The counter: swipers in the last 10 minutes, rounded down to 10, from 20.
select set_config('amor.now', '2026-12-11 20:00:00+01', true);
select pg_temp.swipers(1, 19, '2026-12-11 19:55+01');
select pg_temp.swipers(40, 44, '2026-12-11 19:49+01');  -- 11 minutes ago: not counted
select pg_temp.as_user(pg_temp.u(45));
select is(public.swiping_now(), null, '19 swiping: no number');
reset role;
select pg_temp.swipers(20, 20, '2026-12-11 19:58+01');
select pg_temp.as_user(pg_temp.u(45));
select is(public.swiping_now(), 20, '20 swiping: about 20');
reset role;
select pg_temp.swipers(21, 37, '2026-12-11 19:59+01');
select pg_temp.as_user(pg_temp.u(45));
select is(public.swiping_now(), 30, '37 swiping: about 30');
select set_config('amor.now', '2026-12-12 20:00:00+01', true);
select is(public.swiping_now(), null, 'nothing outside date night');
reset role;

-- The 7pm nudge: active members with the switch on, once.
insert into public.notification_prefs (user_id, date_night) values (pg_temp.u(1), false);
update auth.users set last_sign_in_at = '2026-11-01 12:00+01' where id = pg_temp.u(38);  -- 40 days ago, no swipes
update auth.users set last_sign_in_at = '2026-12-01 12:00+01' where id = pg_temp.u(39);  -- 10 days ago
select set_config('amor.now', '2026-12-11 18:59:00+01', true);
select is((select count(*)::int from public.date_night_due()), 0, 'nothing before 7pm');
select set_config('amor.now', '2026-12-11 19:00:00+01', true);
select ok((select bool_and(x) from (values
  (exists (select 1 from public.date_night_due() where user_id = pg_temp.u(2))),
  (exists (select 1 from public.date_night_due() where user_id = pg_temp.u(39)))) v(x)),
  'at 7pm: members who swiped or signed in recently');
select ok(not exists (select 1 from public.date_night_due() where user_id = pg_temp.u(1)), 'not with the switch off');
select ok(not exists (select 1 from public.date_night_due() where user_id = pg_temp.u(38)), 'not people away for over 30 days');
select ok(public.mark_date_night(pg_temp.u(2)) and not public.mark_date_night(pg_temp.u(2)), 'once per Friday');

select * from finish();
rollback;
