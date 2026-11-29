-- Security review fixes (Phase 2, task 10 ⭐).
-- 1. Members can only make the status changes the app offers (no skipping onboarding rules).
-- 2. Other members can't read private profile fields (exact birthday, deletion details).
begin;
select plan(16);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ada@test.amor'),
  ('00000000-0000-0000-0000-0000000000b2', 'bayo@test.amor'),
  ('00000000-0000-0000-0000-0000000000c3', 'chi@test.amor');
update public.app_settings set require_verification = false;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000c3', 'Chi', '1996-06-06', 'woman', '{men}', 'lagos', 'onboarding');

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
select set_config('amor.now', '2026-12-01 12:00:00+01', true);

-- ---------- 1. Status changes: only the ones the app offers ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3');
select throws_ok($$update public.profiles set status = 'paused' where id = auth.uid()$$, '23514', null,
  'someone still onboarding can''t pause (that was a way round the onboarding rules)');
select throws_ok($$update public.profiles set status = 'pending_deletion' where id = auth.uid()$$, '23514', null,
  'someone still onboarding can''t use the delete route either');
select throws_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, '23514', null,
  'and can''t finish without consent, prompts and photos');
reset role;
select is((select status from public.profiles where id = '00000000-0000-0000-0000-0000000000c3'), 'onboarding',
  'they are still onboarding');
select is((select (raw_app_meta_data ->> 'onboarded')::boolean from auth.users where id = '00000000-0000-0000-0000-0000000000c3'),
  false, 'and their login is not marked onboarded');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select throws_ok($$update public.profiles set status = 'onboarding' where id = auth.uid()$$, '23514', null,
  'a finished member can''t go back to onboarding');
select lives_ok($$update public.profiles set status = 'paused' where id = auth.uid()$$, 'pausing still works');
select lives_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, 'and resuming');
reset role;

-- ---------- 2. Private profile fields ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select is((select first_name from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'Ada',
  'members still see other members'' names');
select throws_ok($$select dob from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'$$, '42501', null,
  'but not their exact date of birth');
select throws_ok($$select deletion_requested_at from public.profiles$$, '42501', null,
  'nor anyone''s deletion details');
select throws_ok($$select * from public.profiles$$, '42501', null, 'nor every column at once');
select is(public.person_age('00000000-0000-0000-0000-0000000000a1'), 29, 'only their age (29 on 1 Dec 2026)');
select is(public.person_age('00000000-0000-0000-0000-0000000000c3'), null,
  'and no age for someone they can''t see (still onboarding)');
select is((select dob from public.my_profile()), '1995-05-05'::date, 'a member reads their own private fields');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3');
select is((select onboarding_step from public.my_profile()), 'about',
  'even while onboarding, and only their own row');
reset role;

select * from finish();
rollback;
