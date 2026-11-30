-- The 72-hour job (Phase 4, task 6): expiring quiet matches and the 12-hours-left warning.
begin;
select plan(9);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-10 12:00:00+00', true);
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000083a1', 'ada@test.amor'), ('00000000-0000-0000-0000-0000000083b2', 'bayo@test.amor'),
  ('00000000-0000-0000-0000-0000000083c3', 'chidi@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000083a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000083b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000083c3', 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active');
-- Ada–Bayo: nobody writes. Ada–Chidi: Chidi writes.
insert into public.matches (id, user_a, user_b, created_at) values
  ('00000000-0000-0000-0000-00000000830a', '00000000-0000-0000-0000-0000000083a1', '00000000-0000-0000-0000-0000000083b2', public.app_now()),
  ('00000000-0000-0000-0000-00000000830b', '00000000-0000-0000-0000-0000000083a1', '00000000-0000-0000-0000-0000000083c3', public.app_now());
set local role service_role;
select public.send_message('00000000-0000-0000-0000-0000000083c3', '00000000-0000-0000-0000-00000000830b', 'text', 'Hey!', null, null, '{}');
reset role;

select set_config('amor.now', '2026-12-12 23:00:00+00', true); -- 59h: 13 hours left, no warning yet
set local role service_role;
select is((select count(*) from public.matches_needing_warning()), 0::bigint, 'with 13 hours left: no warning yet');
reset role;
select set_config('amor.now', '2026-12-13 00:30:00+00', true); -- 60h30m: 11h30m left
set local role service_role;
select is((select array_agg(user_id order by user_id) from public.matches_needing_warning()),
  array['00000000-0000-0000-0000-0000000083a1', '00000000-0000-0000-0000-0000000083b2']::uuid[],
  'with 12 hours or less left, both people get a warning (not the match with a message)');
select lives_ok($$select public.mark_warned('00000000-0000-0000-0000-00000000830a', '00000000-0000-0000-0000-0000000083a1')$$, 'marking one warned');
select is((select count(*) from public.matches_needing_warning()), 1::bigint, 'only once each');
select is(public.expire_matches(), 0, 'nothing expires before 72 hours');
reset role;
select set_config('amor.now', '2026-12-13 12:00:00+00', true);
set local role service_role;
select is(public.expire_matches(), 1, 'at 72 hours the quiet match expires');
select ok((select expired_at is not null from public.matches where id = '00000000-0000-0000-0000-00000000830a'), 'and is marked');
select ok((select expired_at is null from public.matches where id = '00000000-0000-0000-0000-00000000830b'), 'a match with a message never expires');
reset role;
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-0000000083a1');
select throws_ok($$select public.expire_matches()$$, '42501', null, 'members can''t run the job');
reset role;

select * from finish();
rollback;
