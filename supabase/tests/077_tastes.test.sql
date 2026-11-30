-- Loves and can't stand (full profile view, Task 1 ⭐).
begin;
select plan(24);

update public.app_settings set require_verification = false;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000077a1', 'ada@test.amor'),
  ('00000000-0000-0000-0000-0000000077b2', 'bayo@test.amor'),
  ('00000000-0000-0000-0000-0000000077c3', 'chidi@test.amor'),
  ('00000000-0000-0000-0000-0000000077d4', 'dayo@test.amor'),
  ('00000000-0000-0000-0000-0000000077e5', 'efe@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000077a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000077b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000077c3', 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'onboarding'),
  ('00000000-0000-0000-0000-0000000077d4', 'Dayo', '1994-04-04', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000077e5', 'Efe', '1994-04-04', 'man', '{women}', 'elsewhere', 'active');
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- ---------- The list ----------
select ok((select count(*) from public.tastes where active) >= 35, 'about 40 things to pick from');
select is((select count(distinct id) from public.tastes), (select count(*) from public.tastes), 'each has its own id');
select ok((select bool_and(id ~ '^[a-z0-9]+(-[a-z0-9]+)*$') from public.tastes), 'ids are slugs (jollof, beach-days)');
select pg_temp.as_user('00000000-0000-0000-0000-0000000077a1');
select ok((select count(*) from public.tastes) >= 35, 'members can read the list');
select throws_ok($$insert into public.tastes (id, label, emoji, position) values ('x', 'X', 'x', 99)$$, '42501', null, 'but not change it');

-- ---------- Saving ----------
select lives_ok($$select public.save_tastes('{jollof,suya,owambe}', '{traffic}')$$, '3 loves and 1 can''t-stand');
select is((select array_agg(taste_id order by taste_id) from public.profile_tastes where user_id = auth.uid() and kind = 'love'),
  array['jollof', 'owambe', 'suya'], 'loves are saved');
select is((select array_agg(taste_id) from public.profile_tastes where user_id = auth.uid() and kind = 'hate'),
  array['traffic'], 'can''t-stands are saved');
select lives_ok($$select public.save_tastes('{jollof,suya,beach-days,football}', '{}')$$, 'saving again');
select is((select count(*) from public.profile_tastes where user_id = auth.uid()), 4::bigint, 'replaces, not adds');
select throws_ok($$select public.save_tastes('{jollof,suya}', '{}')$$, '23514', null, 'at least 3 loves');
select throws_ok($$select public.save_tastes('{jollof,suya,owambe,football,gym,books}', '{}')$$, '23514', null, 'at most 5 loves');
select throws_ok($$select public.save_tastes('{jollof,suya,owambe}', '{traffic,smoking,lateness,loud-music,bad-network,nepa}')$$,
  '23514', null, 'at most 5 can''t-stands');
select throws_ok($$select public.save_tastes('{jollof,suya,owambe}', '{jollof}')$$, '23514', null, 'not in both lists');
select throws_ok($$select public.save_tastes('{jollof,suya,nope}', '{}')$$, '23514', null, 'only things on the list');
select is((select count(*) from public.profile_tastes where user_id = auth.uid()), 4::bigint, 'a refused save changes nothing');
select throws_ok($$insert into public.profile_tastes (user_id, taste_id, kind) values (auth.uid(), 'gym', 'love')$$,
  '42501', null, 'picks go only through save_tastes');
reset role;

-- ---------- Retiring something from the list takes it out of everyone's picks ----------
update public.tastes set active = false where id = 'beach-days';
select is((select array_agg(taste_id order by taste_id) from public.profile_tastes where user_id = '00000000-0000-0000-0000-0000000077a1'),
  array['football', 'jollof', 'suya'], 'a retired item leaves Ada''s picks');
select pg_temp.as_user('00000000-0000-0000-0000-0000000077a1');
select lives_ok($$select public.save_tastes('{jollof,suya,football}', '{}')$$, 'and she can still save');
reset role;

-- ---------- Who sees them ----------
insert into public.profile_tastes (user_id, taste_id, kind) values
  ('00000000-0000-0000-0000-0000000077b2', 'jollof', 'love'), ('00000000-0000-0000-0000-0000000077d4', 'suya', 'love');
update public.profiles set status = 'paused' where id = '00000000-0000-0000-0000-0000000077d4';
select pg_temp.as_user('00000000-0000-0000-0000-0000000077a1');
select is((select count(*) from public.profile_tastes where user_id = '00000000-0000-0000-0000-0000000077b2'), 1::bigint, 'Ada sees Bayo''s picks');
select is((select count(*) from public.profile_tastes where user_id = '00000000-0000-0000-0000-0000000077d4'), 0::bigint, 'but not a paused member''s');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000077e5');
select is((select count(*) from public.profile_tastes where user_id <> auth.uid()), 0::bigint, 'someone on the waitlist sees nobody''s');
reset role;

-- ---------- Finishing onboarding needs 3 loves; un-pausing never does ----------
insert into public.consents (user_id, terms_version, privacy_version) values ('00000000-0000-0000-0000-0000000077c3', 'v', 'v');
insert into public.prompt_answers (user_id, position, prompt_id, answer)
  select '00000000-0000-0000-0000-0000000077c3', n, n, 'Answer ' || n from generate_series(1, 3) n;
insert into storage.objects (bucket_id, name) values
  ('photos', '00000000-0000-0000-0000-0000000077c3/1.webp'), ('photos', '00000000-0000-0000-0000-0000000077c3/2.webp');
insert into public.photos (user_id, position, storage_path) values
  ('00000000-0000-0000-0000-0000000077c3', 1, '00000000-0000-0000-0000-0000000077c3/1.webp'),
  ('00000000-0000-0000-0000-0000000077c3', 2, '00000000-0000-0000-0000-0000000077c3/2.webp');
select pg_temp.as_user('00000000-0000-0000-0000-0000000077c3');
select throws_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, '23514',
  'pick at least 3 things you love before finishing onboarding', 'finishing needs 3 loves');
select public.save_tastes('{jollof,suya,owambe}', '{}');
select public.save_values((select jsonb_agg(jsonb_build_object('question_id', id, 'answer', 'A')) from public.values_questions));
update public.profiles set status = 'active' where id = auth.uid();
reset role;
-- Dayo finished before loves existed (none saved): he can still come back from a pause.
select pg_temp.as_user('00000000-0000-0000-0000-0000000077d4');
select lives_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, 'un-pausing with no loves is fine');
reset role;

select * from finish();
rollback;
