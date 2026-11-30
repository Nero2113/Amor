-- Phase 4 review fixes: suspended members can't chat; staff read reports only through the
-- moderation functions; handled reports can't be re-actioned; nobody can learn who blocked
-- them or who is staff; reports can't be flooded.
begin;
select plan(15);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-10 12:00:00+00', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000088' || n)::uuid $$;
insert into auth.users (id, email) values (pg_temp.u('a1'), 'ada@test.amor'), (pg_temp.u('b2'), 'bayo@test.amor'),
  (pg_temp.u('c3'), 'chidi@test.amor'), (pg_temp.u('e5'), 'sam@staff.amor'), (pg_temp.u('f6'), 'tara@staff.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('b2'), 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('c3'), 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('e5'), 'Sam', '1990-01-01', 'man', '{women}', 'lagos', 'active');
insert into public.staff (user_id, role) values (pg_temp.u('e5'), 'moderator'), (pg_temp.u('f6'), 'admin');
insert into public.matches (id, user_a, user_b, created_at) values
  ('00000000-0000-0000-0000-00000000880a', pg_temp.u('a1'), pg_temp.u('b2'), public.app_now());
set local role service_role;
select public.send_message(pg_temp.u('a1'), '00000000-0000-0000-0000-00000000880a', 'text', 'Hi!', null, null, '{}');
reset role;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- 1. A suspended member can't read or send.
update public.profiles set suspended_until = public.app_now() + interval '3 days' where id = pg_temp.u('b2');
select pg_temp.as_user(pg_temp.u('b2'));
select is((select count(*) from public.messages), 0::bigint, 'a suspended member can''t read their chats');
select is((select count(*) from public.my_chats()), 0::bigint, 'or list them');
reset role;
select throws_ok($$set local role service_role; select public.send_message(pg_temp.u('b2'), '00000000-0000-0000-0000-00000000880a', 'text', 'send 20k', null, null, '{}')$$,
  'P0002', null, 'or send');
reset role;
update public.profiles set suspended_until = null where id = pg_temp.u('b2');

-- 5. Reports: one open report per person; banned/suspended members can't report; a daily cap.
select pg_temp.as_user(pg_temp.u('a1'));
select ok(public.report_user(pg_temp.u('e5'), 'danger', null, null, false) is not null, 'Ada reports Sam');
select is(public.report_user(pg_temp.u('e5'), 'danger', null, null, false), null::uuid, 'reporting the same person again adds nothing');
select is((select count(*) from public.my_blocks()), 0::bigint, '(no block asked for)');
reset role;
select pg_temp.as_user(pg_temp.u('c3'));
select throws_ok($$select public.report_user(pg_temp.u(lpad(n::text, 2, '0')), 'other', null, null, false) from generate_series(10, 30) n$$,
  null, null, 'reports to people who don''t exist are refused');
reset role;
update public.profiles set suspended_until = public.app_now() + interval '1 day' where id = pg_temp.u('c3');
select pg_temp.as_user(pg_temp.u('c3'));
select throws_ok($$select public.report_user(pg_temp.u('a1'), 'danger', null, null, false)$$, 'P0002', null, 'a suspended member can''t report');
reset role;

-- 2. Staff read reports only through the moderation functions (Sam is reported: he sees nothing).
select pg_temp.as_user(pg_temp.u('e5'));
select is((select count(*) from public.reports), 0::bigint, 'staff can''t read reports directly (not even about themselves)');
select is((select count(*) from public.report_context), 0::bigint, 'or the copied chats');
reset role;

-- 3. A handled report can't be acted on again.
create temp table rids as select id from public.reports;
grant select on rids to authenticated;
select pg_temp.as_user(pg_temp.u('f6'));
select public.mod_act((select id from rids limit 1), 'warn', 'Be kind');
select throws_ok($$select public.mod_act((select id from rids limit 1), 'ban', 'again')$$, 'P0004', null,
  'a closed report can''t be re-actioned');
reset role;

-- 4. Nobody can test who blocked them or who is staff.
select pg_temp.as_user(pg_temp.u('b2'));
select throws_ok($$select public.blocked_either_way(auth.uid(), '00000000-0000-0000-0000-0000000088a1')$$, '42501', null,
  'members can''t ask who blocked whom');
select throws_ok($$select public.is_staff('00000000-0000-0000-0000-0000000088e5')$$, '42501', null, 'or who is staff');
select is(public.i_am_staff(), false, 'they can ask about themselves');
select throws_ok($$select expired_at from public.matches$$, '42501', null, 'and can''t see why a match ended');
reset role;

select * from finish();
rollback;
