-- Chats (Phase 4, task 1 ⭐): who can read and write, the 72-hour rule, the chat list.
begin;
select plan(21);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-10 12:00:00+00', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000080' || n)::uuid
$$;
insert into auth.users (id, email) values
  (pg_temp.u('a1'), 'ada@test.amor'), (pg_temp.u('b2'), 'bayo@test.amor'),
  (pg_temp.u('c3'), 'chidi@test.amor'), (pg_temp.u('d4'), 'dayo@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('b2'), 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('c3'), 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('d4'), 'Dayo', '1994-04-04', 'man', '{women}', 'lagos', 'active');
insert into public.matches (user_a, user_b, created_at) values
  (least(pg_temp.u('a1'), pg_temp.u('b2')), greatest(pg_temp.u('a1'), pg_temp.u('b2')), public.app_now()),
  (least(pg_temp.u('a1'), pg_temp.u('d4')), greatest(pg_temp.u('a1'), pg_temp.u('d4')), public.app_now());
create or replace function pg_temp.m(x text, y text) returns uuid language sql as $$
  select id from public.matches where user_a = least(pg_temp.u(x), pg_temp.u(y)) and user_b = greatest(pg_temp.u(x), pg_temp.u(y))
$$;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.send(who text, x text, y text, body text) returns public.messages language plpgsql as $$
declare r public.messages;
begin
  perform set_config('role', 'service_role', true);
  select * into r from public.send_message(pg_temp.u(who), pg_temp.m(x, y), 'text', body, null, null, '{}');
  perform set_config('role', 'postgres', true);
  return r;
end $$;

-- ---------- Sending (only the server can; only inside a live match) ----------
select is((pg_temp.send('a1', 'a1', 'b2', 'Hi Bayo!')).body, 'Hi Bayo!', 'the server sends Ada''s first message');
select ok((select first_message_at from public.matches where id = pg_temp.m('a1', 'b2')) is not null, 'the first message stops the 72-hour clock');
select throws_ok($$select pg_temp.send('c3', 'a1', 'b2', 'Hello?')$$, 'P0002', null, 'someone outside the match can''t send into it');
select throws_ok($$select pg_temp.send('a1', 'a1', 'b2', repeat('x', 1001))$$, '23514', null, 'at most 1000 characters');
select throws_ok($$select pg_temp.send('a1', 'a1', 'b2', '')$$, '23514', null, 'not empty');
select throws_ok($$set local role service_role; select public.send_message(pg_temp.u('a1'), pg_temp.m('a1', 'b2'), 'voice', null, 'x/y.webm', 61, '{}')$$,
  '23514', null, 'voice notes are at most 60 seconds');
reset role;

-- ---------- Reading ----------
select pg_temp.as_user(pg_temp.u('b2'));
select is((select array_agg(body) from public.messages), array['Hi Bayo!'], 'Bayo reads it');
select throws_ok($$select public.send_message(auth.uid(), (select id from public.matches limit 1), 'text', 'x', null, null, '{}')$$,
  '42501', null, 'members can''t call send_message');
select throws_ok($$insert into public.messages (match_id, sender, kind, body) values ((select id from public.matches limit 1), auth.uid(), 'text', 'x')$$,
  '42501', null, 'or write messages directly');
reset role;
select pg_temp.as_user(pg_temp.u('c3'));
select is((select count(*) from public.messages), 0::bigint, 'Chidi reads nobody else''s chat');
reset role;

-- ---------- The 72-hour rule (Ada and Dayo never wrote) ----------
select set_config('amor.now', '2026-12-13 11:59:00+00', true); -- 71h59m
select pg_temp.as_user(pg_temp.u('a1'));
select is((select expires_at from public.my_chats() where person_id = pg_temp.u('d4')), '2026-12-13 12:00:00+00'::timestamptz,
  'a new match shows when it expires');
select is((select expires_at from public.my_chats() where person_id = pg_temp.u('b2')), null, 'a match with a message never expires');
reset role;
select set_config('amor.now', '2026-12-13 12:00:00+00', true); -- 72h
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*) from public.my_chats() where person_id = pg_temp.u('d4')), 0::bigint, 'at 72 hours with no message it''s gone');
select is((select count(*) from public.my_matches() where other_id = pg_temp.u('d4')), 0::bigint, 'from matches too');
select ok(not exists (select 1 from public.discover_deck(100) where id = pg_temp.u('d4')), 'and Dayo never comes back in her deck');
reset role;
select throws_ok($$select pg_temp.send('a1', 'a1', 'd4', 'Sorry, late!')$$, 'P0002', null, 'too late to message');
select set_config('amor.now', '2026-12-20 12:00:00+00', true);
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*) from public.my_chats() where person_id = pg_temp.u('b2')), 1::bigint, 'a chat with a message stays');
reset role;

-- ---------- The chat list ----------
select pg_temp.send('b2', 'a1', 'b2', 'How was your week?');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array[first_name, last_body] from public.my_chats() limit 1), array['Bayo', 'How was your week?'],
  'the list shows the other person and the last message');
reset role;

-- ---------- An erased partner leaves "Deleted member" ----------
delete from auth.users where id = pg_temp.u('b2');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select deleted from public.my_chats() limit 1), true, 'an erased partner shows as deleted');
select is((select count(*) from public.messages), 1::bigint, 'and their messages are erased (Ada''s own stays)');
reset role;
delete from auth.users where id = pg_temp.u('a1');
select is((select count(*) from public.matches where user_a is null and user_b is null), 0::bigint,
  'once both people are erased, the match goes too');

select * from finish();
rollback;
