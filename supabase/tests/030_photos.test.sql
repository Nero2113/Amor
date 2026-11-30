-- Photos (Phase 2, task 6 ⭐): private storage, owner-only writes, visible-people reads, 2–6 rule.
begin;
select plan(18);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'chioma@test.amor'),
  ('00000000-0000-0000-0000-0000000000d2', 'dele@test.amor'),
  ('00000000-0000-0000-0000-0000000000e3', 'efe@test.amor');
update public.app_settings set require_verification = false;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000000c1', 'Chioma', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000d2', 'Dele', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000e3', 'Efe', '1998-08-08', 'woman', '{men}', 'lagos', 'onboarding');

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select is((select public from storage.buckets where id = 'photos'), false, 'the photos bucket is private');

-- ---------- Writing ----------
-- Only the server uploads (after cleaning or checking the file); it uses the service role.
insert into storage.objects (bucket_id, name) values ('photos', '00000000-0000-0000-0000-0000000000c1/a.webp');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('photos', '00000000-0000-0000-0000-0000000000c1/raw.bin')$$,
  '42501', null, 'members can''t upload files directly, even into their own folder (no skipping the server''s checks)');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('photos', '00000000-0000-0000-0000-0000000000d2/x.webp')$$,
  '42501', null, 'nobody can upload into someone else''s folder');
select lives_ok(
  $$insert into public.photos (user_id, position, storage_path) values (auth.uid(), 1, '00000000-0000-0000-0000-0000000000c1/a.webp')$$,
  'a member records their own photo');
select throws_ok(
  $$insert into public.photos (user_id, position, storage_path) values (auth.uid(), 2, '00000000-0000-0000-0000-0000000000d2/x.webp')$$,
  '23514', null, 'a photo record must point into the owner''s own folder');
reset role;

-- Efe (still onboarding) has a photo too.
insert into storage.objects (bucket_id, name) values ('photos', '00000000-0000-0000-0000-0000000000e3/e.webp');
insert into public.photos (user_id, position, storage_path) values ('00000000-0000-0000-0000-0000000000e3', 1, '00000000-0000-0000-0000-0000000000e3/e.webp');

-- ---------- Reading ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-0000000000c1/%'), 1::bigint,
  'an active member can see a visible member''s photo');
select is((select count(*) from storage.objects where name like '00000000-0000-0000-0000-0000000000e3/%'), 0::bigint,
  'nobody sees photos of someone still onboarding');
select is((select count(*) from storage.objects where bucket_id = 'photos' and name not like '%/%'), 0::bigint,
  'no stray files outside folders');
-- Real Supabase blocks plain SQL deletes on storage tables (the app uses the Storage API, which
-- applies these same row rules); this setting lifts that guard for this test transaction only.
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where name = '00000000-0000-0000-0000-0000000000c1/a.webp';
reset role;
select is((select count(*) from storage.objects where name = '00000000-0000-0000-0000-0000000000c1/a.webp'), 1::bigint,
  'nobody can delete someone else''s photo');

-- ---------- Frames: each photo keeps the frame it was put in ----------
-- Dele has photos in frames 1, 2 and 4 (frame 3 left empty on purpose).
insert into storage.objects (bucket_id, name) values
  ('photos', '00000000-0000-0000-0000-0000000000d2/1.webp'),
  ('photos', '00000000-0000-0000-0000-0000000000d2/2.webp'),
  ('photos', '00000000-0000-0000-0000-0000000000d2/4.webp');
insert into public.photos (id, user_id, position, storage_path) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000d2', 1, '00000000-0000-0000-0000-0000000000d2/1.webp'),
  ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-0000000000d2', 2, '00000000-0000-0000-0000-0000000000d2/2.webp'),
  ('00000000-0000-0000-0000-00000000f004', '00000000-0000-0000-0000-0000000000d2', 4, '00000000-0000-0000-0000-0000000000d2/4.webp');
create or replace function pg_temp.frames(uid uuid) returns text language sql as $$
  select string_agg(position || '=' || right(storage_path, 6), ' ' order by position) from public.photos where user_id = uid
$$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select public.make_main_photo('00000000-0000-0000-0000-00000000f004');
select is(pg_temp.frames(auth.uid()), '1=4.webp 2=2.webp 4=1.webp', 'making a photo main swaps it with the photo in frame 1');
select public.make_main_photo('00000000-0000-0000-0000-00000000f004');
select is(pg_temp.frames(auth.uid()), '1=4.webp 2=2.webp 4=1.webp', 'making the main photo main again changes nothing');
select is(public.remove_photo('00000000-0000-0000-0000-00000000f002'), '00000000-0000-0000-0000-0000000000d2/2.webp',
  'removing a photo returns its file so the app can delete it');
select is(pg_temp.frames(auth.uid()), '1=4.webp 4=1.webp', 'removing a photo leaves its frame empty; the others stay put');
select is(public.remove_photo('00000000-0000-0000-0000-0000000000a0'), null, 'removing a photo that isn''t there does nothing');
select public.remove_photo('00000000-0000-0000-0000-00000000f004');
select public.make_main_photo('00000000-0000-0000-0000-00000000f001');
select is(pg_temp.frames(auth.uid()), '1=1.webp', 'with frame 1 empty, making a photo main moves it into frame 1');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select public.make_main_photo('00000000-0000-0000-0000-00000000f001');
select public.remove_photo('00000000-0000-0000-0000-00000000f001');
reset role;
select is(pg_temp.frames('00000000-0000-0000-0000-0000000000d2'), '1=1.webp', 'nobody can rearrange or remove someone else''s photos');

-- ---------- Finishing onboarding needs 2 photos ----------
insert into public.consents (user_id, terms_version, privacy_version) values ('00000000-0000-0000-0000-0000000000e3', 'v', 'v');
insert into public.profile_tastes (user_id, taste_id, kind) values ('00000000-0000-0000-0000-0000000000e3', 'jollof', 'love'), ('00000000-0000-0000-0000-0000000000e3', 'suya', 'love'), ('00000000-0000-0000-0000-0000000000e3', 'owambe', 'love'); -- 3 loves (finishing needs them)
insert into public.values_answers (user_id, question_id, answer) select '00000000-0000-0000-0000-0000000000e3', id, 'A' from public.values_questions; -- 5 values answers (finishing needs them)
insert into public.prompt_answers (user_id, position, prompt_id, answer)
select '00000000-0000-0000-0000-0000000000e3', n, n, 'Answer ' || n from generate_series(1, 3) n;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
select throws_ok(
  $$update public.profiles set status = 'active' where id = auth.uid()$$,
  '23514', 'add at least 2 photos before finishing onboarding',
  'onboarding cannot finish with only 1 photo');
reset role;
insert into storage.objects (bucket_id, name) values ('photos', '00000000-0000-0000-0000-0000000000e3/f.webp');
insert into public.photos (user_id, position, storage_path) values ('00000000-0000-0000-0000-0000000000e3', 2, '00000000-0000-0000-0000-0000000000e3/f.webp');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
select lives_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, 'with 2 photos it finishes');
reset role;

select * from finish();
rollback;
