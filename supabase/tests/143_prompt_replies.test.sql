-- Replying to someone's prompt in the chat (the prompt is quoted on the message), and the chat
-- list knowing when the last message was deleted for everyone.
begin;
select plan(7);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000143' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', 'active');
insert into public.matches (id, user_a, user_b) values (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'));
insert into public.prompt_answers (user_id, position, prompt_id, answer)
select pg_temp.u('b1'), 1, id, 'Suya in Yaba, then live music.' from public.prompts where text = 'My toxic trait is…';
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- Ada replies to Bayo's prompt.
select lives_ok($$ select public.send_message(p_sender => pg_temp.u('a1'), p_match => pg_temp.u('f1'), p_kind => 'text',
  p_body => 'Live music where?!', p_quote_question => 'My toxic trait is…', p_quote_answer => 'Suya in Yaba, then live music.') $$,
  'reply to one of his prompts');
select is((select array[quote_question, quote_answer] from public.messages where body = 'Live music where?!'),
  array['My toxic trait is…', 'Suya in Yaba, then live music.'], 'the prompt is quoted on the message');
select throws_ok($$ select public.send_message(p_sender => pg_temp.u('a1'), p_match => pg_temp.u('f1'), p_kind => 'text',
  p_body => 'Hm', p_quote_question => 'My toxic trait is…', p_quote_answer => 'Something he never wrote') $$,
  '23514', null, 'only a prompt he actually answered');
select throws_ok($$ select public.send_message(p_sender => pg_temp.u('b1'), p_match => pg_temp.u('f1'), p_kind => 'text',
  p_body => 'Hm', p_quote_question => 'My toxic trait is…', p_quote_answer => 'Suya in Yaba, then live music.') $$,
  '23514', null, 'and not your own prompt (it''s the other person''s you reply to)');

-- The chat list knows a deleted photo is deleted. (A second later than the texts: in one test
-- transaction every message would otherwise share a timestamp, and "the last" would be a coin toss.)
select set_config('amor.now', (now() + interval '1 second')::text, true);
select public.send_message(p_sender => pg_temp.u('a1'), p_match => pg_temp.u('f1'), p_kind => 'photo',
  p_media_path => pg_temp.u('f1') || '/p.webp', p_media_width => 800, p_media_height => 1000);
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array[last_kind, last_deleted::text] from public.my_chats() where match_id = pg_temp.u('f1')), array['photo', 'false'],
  'the last message is a photo');
select public.unsend_message((select id from public.messages where kind = 'photo'));
select is((select last_deleted from public.my_chats() where match_id = pg_temp.u('f1')), true, 'once deleted for everyone, the list knows');
select is((select person_id from public.my_chats() where match_id = pg_temp.u('f1')), pg_temp.u('b1'), 'everything else unchanged');
reset role;

select * from finish();
rollback;
