-- Moderation (Phase 4, task 9 ⭐): staff-only queue, warn / suspend / ban, appeals, erasure.
begin;
select plan(29);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-10 12:00:00+00', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000086' || n)::uuid $$;
insert into auth.users (id, email) values
  (pg_temp.u('a1'), 'ada@test.amor'), (pg_temp.u('b2'), 'Bayo@Test.Amor'), (pg_temp.u('c3'), 'chidi@test.amor'),
  (pg_temp.u('d4'), 'dayo@test.amor'), (pg_temp.u('e5'), 'sam@staff.amor'), (pg_temp.u('f6'), 'tara@staff.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('b2'), 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('c3'), 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('d4'), 'Dayo', '1994-04-04', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('e5'), 'Sam', '1990-01-01', 'woman', '{men}', 'lagos', 'active');
insert into public.staff (user_id, role) values (pg_temp.u('e5'), 'moderator'), (pg_temp.u('f6'), 'admin');
-- Sam (staff) is matched with Chidi; Ada and Bayo chat; Dayo and Bayo are matched.
insert into public.matches (id, user_a, user_b, created_at) values
  ('00000000-0000-0000-0000-00000000860a', pg_temp.u('a1'), pg_temp.u('b2'), public.app_now()),
  ('00000000-0000-0000-0000-00000000860b', pg_temp.u('c3'), pg_temp.u('e5'), public.app_now()),
  ('00000000-0000-0000-0000-00000000860c', pg_temp.u('b2'), pg_temp.u('d4'), public.app_now());
set local role service_role;
select public.send_message(pg_temp.u('b2'), '00000000-0000-0000-0000-00000000860a', 'text', 'I know where you live.', null, null, '{}');
reset role;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
-- Ada reports Chidi (scam) first, then Bayo (danger) an hour later.
select pg_temp.as_user(pg_temp.u('a1'));
select public.report_user(pg_temp.u('c3'), 'scam', null, null, false);
reset role;
select set_config('amor.now', '2026-12-10 13:00:00+00', true);
select pg_temp.as_user(pg_temp.u('a1'));
select public.report_user(pg_temp.u('b2'), 'danger', 'Threat in chat', null, false);
reset role;
-- Report ids, noted down now (staff read reports only through the moderation functions).
create temp table rids as select reported, id from public.reports;
grant select on rids to authenticated;
create or replace function pg_temp.report_about(n text) returns uuid language sql as $$
  select id from rids where reported = pg_temp.u(n) limit 1
$$;

-- ---------- Only staff ----------
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$select * from public.mod_queue()$$, '42501', null, 'members can''t open the queue');
select is((select count(*) from public.staff), 0::bigint, 'or see who staff are');
select throws_ok($$update public.profiles set suspended_until = now() where id = auth.uid()$$, '42501', null,
  'or clear their own suspension or warning');
reset role;

-- ---------- The queue ----------
select set_config('amor.now', '2026-12-10 14:30:00+00', true);
select pg_temp.as_user(pg_temp.u('f6'));
select is((select array_agg(reported_name) from public.mod_queue()), array['Bayo', 'Chidi'], 'urgent first, then oldest');
select is((select due_at from public.mod_queue() where reported_name = 'Bayo'), '2026-12-10 14:00:00+00'::timestamptz, 'urgent: due in 1 hour');
select is((select due_at from public.mod_queue() where reported_name = 'Chidi'), '2026-12-11 12:00:00+00'::timestamptz, 'normal: due in 24 hours');
select ok((select overdue from public.mod_queue() where reported_name = 'Bayo'), 'and marked overdue once past');
select is((select count(*) from public.mod_queue()), 2::bigint, 'staff see open reports in the queue');
select ok((public.mod_report(pg_temp.report_about('b2')) -> 'context') is not null, 'with the copied chat');
reset role;

-- ---------- Conflicts of interest ----------
select pg_temp.as_user(pg_temp.u('e5'));
select throws_ok($$select public.mod_act(pg_temp.report_about('c3'), 'warn', 'x')$$, 'P0003', null,
  'Sam can''t handle a report about her own match');
select throws_ok($$select public.mod_act(pg_temp.report_about('b2'), 'suspend', 'x', 5)$$, '23514', null, 'suspensions are 1, 3, 7 or 30 days');
select throws_ok($$select public.mod_act(pg_temp.report_about('b2'), 'warn', '')$$, '23514', null, 'every action needs a reason');

-- ---------- Ban ----------
select lives_ok($$select public.mod_act(pg_temp.report_about('b2'), 'ban', 'Threatened a member')$$, 'Sam bans Bayo');
reset role;
select is((select status from public.profiles where id = pg_temp.u('b2')), 'banned', 'Bayo is banned');
select is((select count(*) from public.banned_emails where email = 'bayo@test.amor'), 1::bigint, 'his email (lower-cased) can''t sign up again');
select is((select status from public.reports where reported = pg_temp.u('b2')), 'actioned', 'the report is closed');
select pg_temp.as_user(pg_temp.u('d4'));
select is((select count(*) from public.my_chats()), 0::bigint, 'his matches are gone for everyone');
reset role;

-- ---------- Appeals ----------
select pg_temp.as_user(pg_temp.u('b2'));
select ok((public.my_moderation_state() ->> 'can_appeal')::boolean, 'Bayo can appeal');
select lives_ok($$select public.appeal_ban('I was joking, it was a song lyric. Please look again.')$$, 'he appeals once');
select throws_ok($$select public.appeal_ban('Please, one more time, I promise I am sorry.')$$, '23505', null, 'only once per ban');
reset role;
select pg_temp.as_user(pg_temp.u('e5'));
select throws_ok($$select public.mod_decide_appeal((select id from public.appeals limit 1), 'lifted', 'ok')$$, 'P0003', null,
  'the moderator who banned can''t decide the appeal');
reset role;
select pg_temp.as_user(pg_temp.u('f6'));
select lives_ok($$select public.mod_decide_appeal((select id from public.appeals limit 1), 'lifted', 'Lyric, not a threat')$$,
  'another moderator lifts it');
reset role;
select is((select status from public.profiles where id = pg_temp.u('b2')), 'active', 'Bayo is back');
select is((select count(*) from public.banned_emails where email = 'bayo@test.amor'), 0::bigint, 'and his email is unbanned');

-- ---------- Suspension ----------
select pg_temp.as_user(pg_temp.u('f6'));
select lives_ok($$select public.mod_act(pg_temp.report_about('c3'), 'suspend', 'Scam attempt', 3)$$, 'Tara suspends Chidi for 3 days');
reset role;
select pg_temp.as_user(pg_temp.u('a1'));
select ok(not exists (select 1 from public.profiles where id = pg_temp.u('c3')), 'while suspended he''s hidden');
reset role;
select set_config('amor.now', '2026-12-13 15:00:00+00', true);
select pg_temp.as_user(pg_temp.u('a1'));
select ok(exists (select 1 from public.profiles where id = pg_temp.u('c3')), 'and back after 3 days');
reset role;

-- ---------- Erasure keeps the evidence ----------
select public.erase_account(pg_temp.u('b2'));
select is((select count(*) from public.reports where reported = pg_temp.u('b2')), 1::bigint, 'erasing a reported member keeps the report');
select ok((select count(*) from public.report_context c join public.reports r on r.id = c.report_id
            where r.reported = pg_temp.u('b2')) > 0, 'and its copied chat');

select * from finish();
rollback;
