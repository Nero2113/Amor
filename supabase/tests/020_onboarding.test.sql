-- Onboarding: consent records, the "elsewhere" city, finishing onboarding (Phase 2, task 5 ⭐).
begin;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'amaka@test.amor'),
  ('00000000-0000-0000-0000-0000000000b2', 'bayo@test.amor');

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.onboarded(uid uuid) returns text language sql as $$
  select raw_app_meta_data ->> 'onboarded' from auth.users where id = uid
$$;

-- ---------- Consent ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$insert into public.consents (user_id, terms_version, privacy_version)
    values ('00000000-0000-0000-0000-0000000000a1', '2026-11-draft', '2026-11-draft')$$,
  'a member records their own consent');
select throws_ok(
  $$insert into public.consents (user_id, terms_version, privacy_version)
    values ('00000000-0000-0000-0000-0000000000b2', '2026-11-draft', '2026-11-draft')$$,
  '42501', null, 'nobody can record consent for someone else');
select is((select count(*) from public.consents), 1::bigint, 'a member sees only their own consent');
select isnt((select accepted_at from public.consents), null, 'consent is time-stamped');
reset role;

-- ---------- Profiles and the onboarded flag in the login token ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id)
  values ('00000000-0000-0000-0000-0000000000a1', 'Amaka', '1998-04-04', 'woman', '{men}', 'lagos');
reset role;
select is(pg_temp.onboarded('00000000-0000-0000-0000-0000000000a1'), 'false',
  'a new profile is marked as not finished onboarding in the login token');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select throws_ok(
  $$update public.profiles set status = 'active' where id = auth.uid()$$,
  '23514', 'add at least 2 photos before finishing onboarding',
  'onboarding cannot finish without photos (prompts can be skipped)');
insert into public.prompt_answers (user_id, position, prompt_id, answer)
select auth.uid(), n, n, 'Answer ' || n from generate_series(1, 3) n;
-- (2 photos are needed too, one in frame 1; see 030_photos. Files are uploaded by the server.)
reset role;
insert into public.profile_tastes (user_id, taste_id, kind) values ('00000000-0000-0000-0000-0000000000a1', 'jollof', 'love'), ('00000000-0000-0000-0000-0000000000a1', 'suya', 'love'), ('00000000-0000-0000-0000-0000000000a1', 'owambe', 'love'); -- 3 loves (finishing needs them)
insert into public.values_answers (user_id, question_id, answer) select '00000000-0000-0000-0000-0000000000a1', id, 'A' from public.values_questions; -- 5 values answers (finishing needs them)
insert into storage.objects (bucket_id, name)
select 'photos', '00000000-0000-0000-0000-0000000000a1/' || n || '.webp' from generate_series(1, 2) n;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into public.photos (user_id, position, storage_path)
select auth.uid(), n, auth.uid()::text || '/' || n || '.webp' from generate_series(1, 2) n;
select lives_ok(
  $$update public.profiles set status = 'active' where id = auth.uid()$$,
  'with consent, 3 answers and 2 photos, onboarding finishes');
reset role;
select is(pg_temp.onboarded('00000000-0000-0000-0000-0000000000a1'), 'true',
  'finishing onboarding marks the login token as onboarded');

-- Consent is required too.
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id)
  values ('00000000-0000-0000-0000-0000000000b2', 'Bayo', '1996-02-02', 'man', '{women}', 'lagos');
insert into public.prompt_answers (user_id, position, prompt_id, answer)
select '00000000-0000-0000-0000-0000000000b2', n, n, 'Answer ' || n from generate_series(1, 3) n;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select throws_ok(
  $$update public.profiles set status = 'active' where id = auth.uid()$$,
  '23514', 'agree to the Terms and Privacy policy before finishing onboarding',
  'onboarding cannot finish without consent');
reset role;

-- Members can't edit the login token flag themselves.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select throws_ok(
  $$update auth.users set raw_app_meta_data = '{"onboarded": true}' where id = auth.uid()$$,
  '42501', null, 'members cannot mark themselves as onboarded');
reset role;

-- ---------- Elsewhere (waitlist) ----------
select is((select active from public.cities where id = 'elsewhere'), false,
  'people outside launch cities belong to the inactive "elsewhere" city');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select lives_ok(
  $$update public.profiles set city_id = 'elsewhere', area_id = null where id = auth.uid()$$,
  'a member outside Lagos can move to "elsewhere"');
select lives_ok(
  $$insert into public.city_waitlist (user_id, city_name) values (auth.uid(), 'Ibadan')$$,
  'and join the waitlist for their city');
reset role;

-- Area must belong to the chosen city.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select throws_ok(
  $$update public.profiles set city_id = 'elsewhere', area_id = (select id from public.areas where name = 'Yaba') where id = auth.uid()$$,
  '23514', 'area must be in the chosen city',
  'an area must belong to the chosen city');
reset role;

select * from finish();
rollback;
