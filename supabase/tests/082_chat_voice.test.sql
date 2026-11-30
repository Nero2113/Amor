-- Voice notes in chats (Phase 4, task 4 ⭐): a private bucket; only the two people in a live chat hear them.
begin;
select plan(7);

update public.app_settings set require_verification = false;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000082a1', 'ada@test.amor'),
  ('00000000-0000-0000-0000-0000000082b2', 'bayo@test.amor'),
  ('00000000-0000-0000-0000-0000000082c3', 'chidi@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000082a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000082b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000082c3', 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active');
insert into public.matches (id, user_a, user_b) values
  ('00000000-0000-0000-0000-00000000820a', '00000000-0000-0000-0000-0000000082a1', '00000000-0000-0000-0000-0000000082b2');
insert into storage.objects (bucket_id, name) values
  ('chat-voice', '00000000-0000-0000-0000-00000000820a/note.webm'),
  ('chat-voice', '00000000-0000-0000-0000-00000000820a/stray.webm');
set local role service_role;
select public.send_message('00000000-0000-0000-0000-0000000082a1', '00000000-0000-0000-0000-00000000820a', 'voice', null,
  '00000000-0000-0000-0000-00000000820a/note.webm', 12, '{}');
reset role;
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select is((select public from storage.buckets where id = 'chat-voice'), false, 'the chat voice bucket is private');
select is((select file_size_limit from storage.buckets where id = 'chat-voice'), 1258291::bigint, 'up to 1.2 MB');
select pg_temp.as_user('00000000-0000-0000-0000-0000000082b2');
select is((select count(*) from storage.objects where bucket_id = 'chat-voice'), 1::bigint,
  'Bayo hears the voice note sent to him (and no file that isn''t a message)');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('chat-voice', '00000000-0000-0000-0000-00000000820a/mine.webm')$$,
  '42501', null, 'members can''t upload (the server checks and uploads)');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000082a1');
select is((select count(*) from storage.objects where bucket_id = 'chat-voice'), 1::bigint, 'Ada hears her own');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000082c3');
select is((select count(*) from storage.objects where bucket_id = 'chat-voice'), 0::bigint, 'Chidi hears nothing');
reset role;
select set_config('amor.now', (now() + interval '10 days')::text, true);
update public.matches set expired_at = now() where id = '00000000-0000-0000-0000-00000000820a';
select pg_temp.as_user('00000000-0000-0000-0000-0000000082b2');
select is((select count(*) from storage.objects where bucket_id = 'chat-voice'), 0::bigint, 'once the chat is gone, so is the voice note');
reset role;

select * from finish();
rollback;
