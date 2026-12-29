-- Likes, passes, rewinds and matches (Phase 3, task 4 ⭐).
begin;
select plan(28);

update public.app_settings set require_verification = false;
-- Ada (woman, likes men) is the main member. Everyone else is made up.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ada@test.amor'),
  ('00000000-0000-0000-0000-0000000000b2', 'bayo@test.amor'),
  ('00000000-0000-0000-0000-0000000000c3', 'chidi@test.amor'),
  ('00000000-0000-0000-0000-0000000000d4', 'dayo@test.amor'),
  ('00000000-0000-0000-0000-0000000000e5', 'efe@test.amor'),
  ('00000000-0000-0000-0000-0000000000f6', 'femi@test.amor'),
  ('00000000-0000-0000-0000-0000000000a7', 'gbenga@test.amor'),
  ('00000000-0000-0000-0000-0000000000a8', 'ifeoma@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000c3', 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000d4', 'Dayo', '1994-04-04', 'man', '{women}', 'lagos', 'paused'),
  ('00000000-0000-0000-0000-0000000000e5', 'Efe', '1994-04-04', 'man', '{women}', 'lagos', 'onboarding'),
  ('00000000-0000-0000-0000-0000000000f6', 'Femi', '1994-04-04', 'man', '{women}', 'elsewhere', 'active'),
  ('00000000-0000-0000-0000-0000000000a7', 'Gbenga', '1994-04-04', 'man', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000a8', 'Ifeoma', '1996-06-06', 'woman', '{men}', 'lagos', 'active');
-- 55 more men in Lagos who like women: 50+ for the daily limit, a few to pass on.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-0000000010' || lpad(n::text, 2, '0'))::uuid, 'm' || n || '@test.amor'
from generate_series(1, 55) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
select ('00000000-0000-0000-0000-0000000010' || lpad(n::text, 2, '0'))::uuid, 'M' || n, '1993-03-03', 'man', '{women}', 'lagos', 'active'
from generate_series(1, 55) n;

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.m(n int) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000010' || lpad(n::text, 2, '0'))::uuid
$$;
-- 23:30 in Lagos on 1 December (22:30 UTC).
select set_config('amor.now', '2026-12-01 22:30:00+00', true);

-- ---------- Matches ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(public.like_user('00000000-0000-0000-0000-0000000000b2') ->> 'matched', 'false', 'a one-sided like is not a match');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
select is(public.like_user('00000000-0000-0000-0000-0000000000a1') ->> 'matched', 'true', 'liking back makes a match');
select is(public.like_user('00000000-0000-0000-0000-0000000000a1') ->> 'matched', 'true', 'liking again is harmless');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(public.like_user('00000000-0000-0000-0000-0000000000b2') ->> 'matched', 'true', 'from either side');
select is((select count(*) from public.matches), 1::bigint, 'exactly one match for the pair, however many times they like');
select is(public.like_user('00000000-0000-0000-0000-0000000000c3') ->> 'matched', 'false', 'liking Chidi: no match yet');
select is((select likes from public.daily_usage where user_id = auth.uid()), 2, 'liking the same person again isn''t counted twice');

-- ---------- Only people you could see in your deck ----------
select throws_ok($$select public.like_user('00000000-0000-0000-0000-0000000000d4')$$, 'P0002', 'not available', 'can''t like someone paused');
select throws_ok($$select public.like_user('00000000-0000-0000-0000-0000000000e5')$$, 'P0002', 'not available', 'or still onboarding');
select throws_ok($$select public.like_user('00000000-0000-0000-0000-0000000000f6')$$, 'P0002', 'not available', 'or on the waitlist (city not open)');
select throws_ok($$select public.like_user('00000000-0000-0000-0000-0000000000a7')$$, 'P0002', 'not available', 'or someone not interested in women');
select throws_ok($$select public.like_user('00000000-0000-0000-0000-0000000000a8')$$, 'P0002', 'not available', 'or a woman, when Ada likes men');
select throws_ok($$select public.like_user(auth.uid())$$, 'P0002', 'not available', 'or yourself');

-- ---------- Notes ----------
select throws_ok($$select public.like_user(pg_temp.m(55), repeat('x', 141))$$, '23514', null, 'a note can be at most 140 characters');
select lives_ok($$select public.like_user(pg_temp.m(55), 'Suya at Yaba?')$$, 'a like with a note');
reset role;
select is((select note from public.swipes where to_id = pg_temp.m(55)), 'Suya at Yaba?', 'the note is kept with the like');

-- ---------- 50 likes a day (midnight in Lagos) ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$select public.like_user(pg_temp.m(n)) from generate_series(1, 47) n$$, 'up to 50 likes in a day');
select throws_ok($$select public.like_user(pg_temp.m(48))$$, 'P0001', 'daily like limit reached', 'the 51st like waits until midnight');
select set_config('amor.now', '2026-12-01 23:05:00+00', true); -- 00:05 on 2 December in Lagos
select lives_ok($$select public.like_user(pg_temp.m(48))$$, 'a new day in Lagos, new likes');

-- ---------- Passes and rewinds ----------
select public.pass_user(pg_temp.m(49));
select public.pass_user(pg_temp.m(50));
select public.pass_user(pg_temp.m(51));
select throws_ok($$select public.like_user(pg_temp.m(51))$$, 'P0002', 'not available', 'a passed person can''t be liked (they never reappear)');
select is(public.rewind_pass(), pg_temp.m(51), 'rewind brings back the most recent pass');
select lives_ok($$select public.like_user(pg_temp.m(51))$$, 'and they can be liked after all');
-- 1 free rewind a day since 2026-12-22 (unlimited with Amor Plus, see 146).
select throws_ok($$select public.rewind_pass()$$, 'P0001', 'no rewinds left today', 'the 2nd rewind waits until tomorrow (or Plus)');
select is((select kind from public.swipes where from_id = auth.uid() and to_id = pg_temp.m(50)), 'pass', 'so earlier passes stay passed');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000c3');
select throws_ok($$select public.rewind_pass()$$, 'P0003', 'nothing to rewind', 'nothing to rewind without a pass today');

-- ---------- Nobody sees who liked them; nobody writes directly ----------
select is((select count(*) from public.swipes where to_id = auth.uid()), 0::bigint,
  'Chidi can''t see that Ada liked him (that''s Amor Plus)');
select throws_ok($$insert into public.swipes (from_id, to_id, kind) values (auth.uid(), '00000000-0000-0000-0000-0000000000a1', 'like')$$,
  '42501', null, 'likes go only through like_user (limits and rules apply)');
reset role;

-- ---------- A retried like never matches someone who has since gone ----------
-- (Chidi's like back arrived but no match was made, then he paused; Ada's app retries.)
insert into public.swipes (from_id, to_id, kind) values ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000a1', 'like');
update public.profiles set status = 'paused' where id = '00000000-0000-0000-0000-0000000000c3';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is(public.like_user('00000000-0000-0000-0000-0000000000c3') ->> 'matched', 'false',
  'a retried like doesn''t match someone who has paused');
reset role;

select * from finish();
rollback;
