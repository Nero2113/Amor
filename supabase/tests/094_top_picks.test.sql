-- Top Picks: 5 a day (10 on Fridays), the most compatible, kept until midnight (Phase 5, task 6 ⭐).
begin;
select plan(11);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-02 09:00:00+01', true);  -- a Wednesday in Lagos
create or replace function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000094' || lpad(n::text, 2, '0'))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(g), 't' || g || '@test.amor' from generate_series(1, 20) g;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u(1), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(g), 'Man' || g, '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active'
  from generate_series(2, 20) g;
create or replace function pg_temp.answer(n int, letters text) returns void language sql as $$
  insert into public.values_answers (user_id, question_id, answer)
  select pg_temp.u(n), q.id, substr(letters, q.position, 1) from public.values_questions q
$$;
select pg_temp.answer(1, 'CABAB');
select pg_temp.answer(2, 'CABAB');   -- 100%: the very best
select pg_temp.answer(3, 'CABAC');   -- next best
select pg_temp.answer(g, 'EEDBC') from generate_series(4, 8) g;  -- low
-- 20 super-liked Ada: already at the top of her deck, so not a pick.
insert into public.swipes (from_id, to_id, kind, super) values (pg_temp.u(20), pg_temp.u(1), 'like', true);
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u(1));
select is((select count(*)::int from public.my_top_picks()), 5, '5 picks on a Wednesday');
select is((select array_agg(first_name) from (select first_name from public.my_top_picks() limit 2) p),
  array['Man2', 'Man3'], 'most compatible first');
select ok(not exists (select 1 from public.my_top_picks() where id = pg_temp.u(20)),
  'someone who Super Liked you stays at the top of the deck, not on the board');
create temp table first_set as select id from public.my_top_picks();
grant select on first_set to authenticated;
select set_config('amor.now', '2026-12-02 23:30:00+01', true);
select set_eq('select id from public.my_top_picks()', 'select id from first_set', 'the same set all day');
select ok(not exists (select 1 from public.discover_deck(100) d join first_set f using (id)),
  'today''s picks never appear in the deck too');
select is((select count(*)::int from public.discover_deck(100, pg_temp.u(2))), 1,
  'a single card can still be fetched (rewind)');
select public.pass_user(pg_temp.u(2));
select ok(not exists (select 1 from public.my_top_picks() where id = pg_temp.u(2)), 'a swiped pick leaves the board');
select is((select count(*)::int from public.my_top_picks()), 4, 'and is not replaced that day');

select set_config('amor.now', '2026-12-03 08:00:00+01', true);  -- Thursday
select ok(exists (select 1 from public.my_top_picks() where id not in (select id from first_set)),
  'a new set the next day');
select set_config('amor.now', '2026-12-04 08:00:00+01', true);  -- Friday
select is((select count(*)::int from public.my_top_picks()), 5, 'Friday: still 5 free (the date night extras are Amor Plus since 2026-12-22)');
select throws_ok($$ select * from public.top_picks $$, '42501', null, 'members can''t read the picks table');
reset role;

select * from finish();
rollback;
