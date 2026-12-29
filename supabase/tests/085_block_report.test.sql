-- Block and report (Phase 4, task 8 ⭐).
begin;
select plan(17);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000085' || n)::uuid $$;
insert into auth.users (id, email) values (pg_temp.u('a1'), 'ada@test.amor'), (pg_temp.u('b2'), 'bayo@test.amor'), (pg_temp.u('c3'), 'chidi@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('b2'), 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('c3'), 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active');
insert into public.matches (id, user_a, user_b) values ('00000000-0000-0000-0000-00000000850a', pg_temp.u('a1'), pg_temp.u('b2'));
-- 50 messages, alternating.
-- (inserted directly: send_message allows 20 a minute per sender, which isn't what this test is about)
insert into public.messages (match_id, sender, kind, body)
select '00000000-0000-0000-0000-00000000850a', case when n % 2 = 0 then pg_temp.u('a1') else pg_temp.u('b2') end,
  'text', 'Message ' || n
from generate_series(1, 50) n;
update public.matches set first_message_at = now() where id = '00000000-0000-0000-0000-00000000850a';
update public.messages set created_at = created_at + (substring(body from 9)::int * interval '1 second');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- ---------- Report ----------
select pg_temp.as_user(pg_temp.u('a1'));
select ok(public.report_user(pg_temp.u('b2'), 'danger', 'He said he knows where I live.',
  (select id from public.messages where body = 'Message 25'), false) is not null, 'Ada reports a message from Bayo');
reset role;
select is((select count(*) from public.report_context), 30::bigint, 'the report keeps a copy of the 30 messages around it');
select ok((select bool_or(body = 'Message 25') from public.report_context), 'including the reported one');
select is((select array_agg(distinct sender_label order by sender_label) from public.report_context), array['reported', 'reporter'],
  'labelled by who sent each');
select ok((select urgent from public.reports limit 1), 'a danger report is urgent');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*) from public.reports), 0::bigint, 'reporters can''t read reports (staff only)');
select is((select count(*) from public.report_context), 0::bigint, 'or the copied messages');
select throws_ok($$select public.report_user(pg_temp.u('b2'), 'rude', null, null, false)$$, '23514', null, 'only the listed reasons');
select throws_ok($$select public.report_user(auth.uid(), 'other', null, null, false)$$, 'P0002', null, 'not yourself');
select throws_ok($$select public.report_user(pg_temp.u('b2'), 'other', repeat('x', 501), null, false)$$, '23514', null, 'notes up to 500 characters');

-- ---------- Block ----------
select public.block_user(pg_temp.u('b2'));
select is((select count(*) from public.my_chats()), 0::bigint, 'after blocking, the chat is gone for Ada');
select is((select count(*) from public.profiles where id = pg_temp.u('b2')), 0::bigint, 'and so is his profile');
reset role;
select pg_temp.as_user(pg_temp.u('b2'));
select is((select count(*) from public.my_chats()), 0::bigint, 'and for Bayo');
select is((select count(*) from public.messages), 0::bigint, 'he can''t read the messages any more');
select is((select count(*) from public.profiles where id = pg_temp.u('a1')), 0::bigint, 'or see her');
reset role;
select pg_temp.as_user(pg_temp.u('a1'));
select public.unblock_user(pg_temp.u('b2'));
select is((select count(*) from public.my_chats()), 0::bigint, 'unblocking doesn''t bring the chat back');
-- Reporting with "also block".
select public.report_user(pg_temp.u('c3'), 'scam', null, null, true);
select is((select count(*) from public.my_blocks() where person_id = pg_temp.u('c3')), 1::bigint, 'reporting can also block');
reset role;

select * from finish();
rollback;
