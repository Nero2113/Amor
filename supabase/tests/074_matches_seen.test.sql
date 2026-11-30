-- "It's a match" and the matches list (Phase 3, task 8 ⭐).
begin;
select plan(9);

update public.app_settings set require_verification = false;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ada@test.amor'),
  ('00000000-0000-0000-0000-0000000000b2', 'bayo@test.amor'),
  ('00000000-0000-0000-0000-0000000000c3', 'chidi@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000c3', 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active');
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- Ada likes Bayo first; Bayo likes back (he makes the match, so he sees it straight away).
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.like_user('00000000-0000-0000-0000-0000000000b2');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select public.like_user('00000000-0000-0000-0000-0000000000a1');
select is((select count(*) from public.unseen_matches()), 0::bigint, 'Bayo saw the moment as he made the match');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is((select array_agg(first_name) from public.unseen_matches()), array['Bayo'],
  'Ada sees it the next time she opens the app');
select lives_ok($$select public.mark_match_seen((select match_id from public.unseen_matches() limit 1))$$, 'she sees it');
select is((select count(*) from public.unseen_matches()), 0::bigint, 'and only once');
select is((select array_agg(first_name) from public.my_matches()), array['Bayo'], 'Bayo is in her matches');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3');
select is((select count(*) from public.my_matches()), 0::bigint, 'Chidi sees nobody else''s matches');
select is((select count(*) from public.matches), 0::bigint, 'not even in the table');
select lives_ok($$select public.mark_match_seen((select id from public.matches limit 1))$$, 'marking someone else''s match does nothing');
reset role;

-- Someone deleting their account leaves the matches list.
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
update public.profiles set status = 'pending_deletion' where id = auth.uid();
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is((select count(*) from public.my_matches()), 0::bigint, 'someone deleting their account leaves her matches');
reset role;

select * from finish();
rollback;
