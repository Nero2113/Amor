-- Voice intro (Phase 2, task 7 ⭐): private storage, owner-only writes, visible-people reads.
begin;
select plan(9);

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

select is((select public from storage.buckets where id = 'voice'), false, 'the voice bucket is private');
select is((select allowed_mime_types from storage.buckets where id = 'voice'),
  array['audio/webm', 'audio/ogg', 'audio/mp4'], 'only recordings can be stored there');

-- Only the server uploads (after cleaning or checking the file); it uses the service role.
insert into storage.objects (bucket_id, name) values ('voice', '00000000-0000-0000-0000-0000000000c1/intro.webm');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('voice', '00000000-0000-0000-0000-0000000000c1/raw.bin')$$,
  '42501', null, 'members can''t upload files directly, even into their own folder (no skipping the server''s checks)');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('voice', '00000000-0000-0000-0000-0000000000d2/intro.webm')$$,
  '42501', null, 'nobody can upload into someone else''s folder');
select lives_ok(
  $$insert into public.voice_intros (user_id, storage_path, duration_s) values (auth.uid(), '00000000-0000-0000-0000-0000000000c1/intro.webm', 12.5)$$,
  'a member records their own voice intro');
reset role;
select throws_ok(
  $$insert into public.voice_intros (user_id, storage_path, duration_s) values ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1/intro.webm', 5)$$,
  '23514', null, 'a voice intro must point into the owner''s own folder');

-- Efe (still onboarding) has one too.
insert into storage.objects (bucket_id, name) values ('voice', '00000000-0000-0000-0000-0000000000e3/intro.webm');
insert into public.voice_intros (user_id, storage_path, duration_s) values ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000e3/intro.webm', 8);

select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select is((select count(*) from storage.objects where bucket_id = 'voice' and name like '00000000-0000-0000-0000-0000000000c1/%'), 1::bigint,
  'an active member can listen to a visible member''s voice intro');
select is((select count(*) from storage.objects where bucket_id = 'voice' and name like '00000000-0000-0000-0000-0000000000e3/%'), 0::bigint,
  'nobody hears the voice intro of someone still onboarding');
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where bucket_id = 'voice' and name = '00000000-0000-0000-0000-0000000000c1/intro.webm';
reset role;
select is((select count(*) from storage.objects where bucket_id = 'voice' and name = '00000000-0000-0000-0000-0000000000c1/intro.webm'), 1::bigint,
  'nobody can delete someone else''s recording');

select * from finish();
rollback;
