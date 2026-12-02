-- Code review fixes (Phase 2, task 10 ⭐).
begin;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ada@test.amor'),
  ('00000000-0000-0000-0000-0000000000b2', 'bayo@test.amor'),
  ('00000000-0000-0000-0000-0000000000e5', 'eko@test.amor');
update public.app_settings set require_verification = false;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'onboarding'),
  ('00000000-0000-0000-0000-0000000000e5', 'Eko', '1995-05-05', 'man', '{women}', 'elsewhere', 'active');

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- ---------- Waitlisted members (city not open yet) ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e5');
select is((select count(*) from public.profiles where id <> auth.uid()), 0::bigint,
  'someone on the waitlist (city not open) can''t see Lagos members');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is((select count(*) from public.profiles where id = '00000000-0000-0000-0000-0000000000e5'), 0::bigint,
  'and Lagos members can''t see them until their city opens');
reset role;

-- ---------- Prompt answers are replaced all-or-nothing ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select lives_ok($$select public.save_prompt_answers('[{"prompt_id":1,"answer":"One."},{"prompt_id":2,"answer":"Two."},{"prompt_id":3,"answer":"Three."}]')$$,
  'a member saves 3 answers in one go');
select throws_ok($$select public.save_prompt_answers('[{"prompt_id":1,"answer":"New."},{"prompt_id":999999,"answer":"Bad."},{"prompt_id":3,"answer":"New."}]')$$,
  '23503', null, 'a bad prompt is refused');
select is((select string_agg(answer, ' ' order by position) from public.prompt_answers where user_id = auth.uid()),
  'One. Two. Three.', 'and the saved answers are untouched (nothing deleted)');
select throws_ok($$select public.save_prompt_answers('[{"prompt_id":1,"answer":"Only one."}]')$$,
  '23514', null, 'exactly 3 answers are needed');
reset role;

-- ---------- Finishing needs a photo in frame 1 (the main photo) ----------
insert into public.consents (user_id, terms_version, privacy_version) values ('00000000-0000-0000-0000-0000000000b2', 'v', 'v');
insert into public.profile_tastes (user_id, taste_id, kind) values ('00000000-0000-0000-0000-0000000000b2', 'jollof', 'love'), ('00000000-0000-0000-0000-0000000000b2', 'suya', 'love'), ('00000000-0000-0000-0000-0000000000b2', 'owambe', 'love'); -- 3 loves (finishing needs them)
insert into public.values_answers (user_id, question_id, answer) select '00000000-0000-0000-0000-0000000000b2', id, 'A' from public.values_questions; -- 5 values answers (finishing needs them)
insert into storage.objects (bucket_id, name) values
  ('photos', '00000000-0000-0000-0000-0000000000b2/2.webp'), ('photos', '00000000-0000-0000-0000-0000000000b2/3.webp');
insert into public.photos (user_id, position, storage_path) values
  ('00000000-0000-0000-0000-0000000000b2', 2, '00000000-0000-0000-0000-0000000000b2/2.webp'),
  ('00000000-0000-0000-0000-0000000000b2', 3, '00000000-0000-0000-0000-0000000000b2/3.webp');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select throws_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, '23514',
  'put a photo in frame 1 (your main photo) before finishing onboarding',
  'two photos but none in frame 1: onboarding can''t finish');
select lives_ok($$select public.make_main_photo((select id from public.photos where user_id = auth.uid() and position = 3))$$,
  'moving one into frame 1');
select lives_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, 'then it finishes');
reset role;

select * from finish();
rollback;
