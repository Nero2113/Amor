-- Super Like: 1 free a Lagos day, on top of the 50 likes (Phase 5, task 5 ⭐).
begin;
select plan(12);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-04 10:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000093' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(lpad(g::text, 2, '0')), 'p' || g || '@test.amor' from generate_series(1, 60) g;
-- 01 is Ada; 02–60 are men she can see.
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('01'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(lpad(g::text, 2, '0')), 'Man' || g, '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active'
  from generate_series(2, 60) g;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('01'));
-- 50 plain likes first: the Super Like has its own counter.
select public.like_user(pg_temp.u(lpad(g::text, 2, '0'))) from generate_series(11, 60) g;
select throws_ok($$ select public.like_user(pg_temp.u('10')) $$, 'P0001', null, 'the 51st plain like is refused');
select is(public.super_like_user(pg_temp.u('02'), 'You look kind'), '{"matched": false, "match_id": null}'::jsonb,
  'a Super Like still works after 50 likes');
select is((select super_likes from public.daily_usage where user_id = pg_temp.u('01') and day = public.lagos_today()), 1,
  'it is counted on its own counter');
select throws_ok($$ select public.super_like_user(pg_temp.u('03')) $$, 'P0001', null, 'the second Super Like that day is refused');
select is((select count(*)::int from public.swipes where from_id = pg_temp.u('01') and to_id = pg_temp.u('03')), 0,
  'and nothing is saved for it');
select throws_ok($$ select public.super_like_user(pg_temp.u('11')) $$, 'P0002', null,
  'someone already liked can''t be Super Liked (no upgrading)');
select throws_ok($$ select public.super_like_user(pg_temp.u('01')) $$, 'P0002', null, 'not yourself');
select throws_ok($$ select public.super_like_user(pg_temp.u('04'), repeat('x', 141)) $$, '23514', null, 'a note is 1 to 140 characters');

-- The receiver sees it at the very top, marked.
select pg_temp.as_user(pg_temp.u('02'));
select is((select array[id::text, super_liked::text, note] from public.discover_deck(1)),
  array[pg_temp.u('01')::text, 'true', 'You look kind'], 'the receiver has Ada first, Super Liked with her note');
select is((public.like_user(pg_temp.u('01')))->>'matched', 'true', 'a like back makes a match');

-- Next Lagos day: a fresh Super Like.
select pg_temp.as_user(pg_temp.u('01'));
select set_config('amor.now', '2026-12-04 23:59:00+01', true);
select throws_ok($$ select public.super_like_user(pg_temp.u('03')) $$, 'P0001', null, 'still refused just before midnight');
select set_config('amor.now', '2026-12-05 00:01:00+01', true);
select is((public.super_like_user(pg_temp.u('03')))->>'matched', 'false', 'after midnight in Lagos it works again');
reset role;

select * from finish();
rollback;
