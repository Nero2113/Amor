-- Tester fixes, item 4: short clips in photo frames 2-6 (never the main photo), at most 2 per profile.
begin;
select plan(11);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000138001'::uuid $$;
insert into auth.users (id, email) values (pg_temp.u(), 'ada@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
values (pg_temp.u(), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'onboarding');
create or replace function pg_temp.add(pos int, kind text) returns void language sql as $$
  insert into public.photos (user_id, position, storage_path, kind)
  values (pg_temp.u(), pos, pg_temp.u()::text || '/' || gen_random_uuid() || case when kind = 'video' then '.mp4' else '.webp' end, kind)
$$;

select is((select allowed_mime_types from storage.buckets where id = 'photos'),
  array['image/webp', 'video/mp4', 'video/quicktime'], 'the photo store takes clips too');
select is((select file_size_limit from storage.buckets where id = 'photos'), 26214400::bigint, 'up to 25 MB');

select lives_ok($$select pg_temp.add(1, 'photo')$$, 'a photo in the main frame');
select throws_ok($$select pg_temp.add(1, 'video')$$, '23514', null, 'a clip can never be the main photo');
select lives_ok($$select pg_temp.add(2, 'video')$$, 'a clip in frame 2');
select lives_ok($$select pg_temp.add(3, 'video')$$, 'a second clip');
select throws_ok($$select pg_temp.add(4, 'video')$$, '23514', null, 'a third clip is refused');
select throws_ok($$insert into public.photos (user_id, position, storage_path, kind) values (pg_temp.u(), 5, pg_temp.u()::text || '/x.gif', 'gif')$$,
  '23514', null, 'only photos and clips');

-- Making a clip the main photo is refused.
select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(), 'role', 'authenticated')::text, true);
select throws_ok(format($$select public.make_main_photo(%L)$$, (select id from public.photos where position = 2)),
  '23514', null, 'a clip can''t be swapped into the main frame');
reset role;

-- Finishing onboarding counts photos, not clips: 1 photo + 2 clips isn't enough.
insert into public.consents (user_id, terms_version, privacy_version) values (pg_temp.u(), '1', '1');
insert into public.prompt_answers (user_id, position, prompt_id, answer)
select pg_temp.u(), n, (select id from public.prompts where active order by id offset n limit 1), 'An answer' from generate_series(1, 3) n;
insert into public.profile_tastes (user_id, taste_id, kind) values (pg_temp.u(), 'jollof', 'love'), (pg_temp.u(), 'suya', 'love'), (pg_temp.u(), 'shawarma', 'love');
insert into public.values_answers (user_id, question_id, answer)
select pg_temp.u(), q.id, (select o.key from public.values_options o where o.question_id = q.id limit 1) from public.values_questions q;
select throws_ok($$update public.profiles set status = 'active' where id = pg_temp.u()$$, '23514',
  'add at least 2 photos before finishing onboarding', 'clips don''t count toward the 2 photos');
select pg_temp.add(4, 'photo');
select lives_ok($$update public.profiles set status = 'active' where id = pg_temp.u()$$, 'with 2 photos it works');

select * from finish();
rollback;
