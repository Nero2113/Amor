-- Skippable sign-up (owner, 2026-12-23): only consent, about you, city and 2 photos are required.
-- Prompts, loves, values, voice and verification can be skipped and added later.
begin;
select plan(5);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000016101', 'skip@test.amor');
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-000000016101');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id)
  values (auth.uid(), 'Tolu', '1999-02-02', 'woman', '{men}', 'lagos');
select throws_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, '23514',
  'agree to the Terms and Privacy policy before finishing onboarding', 'consent is still required');
insert into public.consents (user_id, terms_version, privacy_version) values (auth.uid(), 'v', 'v');
select throws_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, '23514',
  'add at least 2 photos before finishing onboarding', 'photos are still required');
reset role;
insert into storage.objects (bucket_id, name) values
  ('photos', '00000000-0000-0000-0000-000000016101/2.webp'), ('photos', '00000000-0000-0000-0000-000000016101/3.webp');
insert into public.photos (user_id, position, storage_path) values
  ('00000000-0000-0000-0000-000000016101', 2, '00000000-0000-0000-0000-000000016101/2.webp'),
  ('00000000-0000-0000-0000-000000016101', 3, '00000000-0000-0000-0000-000000016101/3.webp');
select pg_temp.as_user('00000000-0000-0000-0000-000000016101');
select throws_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, '23514',
  'put a photo in frame 1 (your main photo) before finishing onboarding', 'and a main photo');
update public.photos set position = 1 where position = 3 and user_id = auth.uid();
select lives_ok($$update public.profiles set status = 'active' where id = auth.uid()$$,
  'with no prompts, loves or values answers, the profile still goes live');
select is((select status from public.profiles where id = auth.uid()), 'active', 'and is active');
reset role;

select * from finish();
rollback;
