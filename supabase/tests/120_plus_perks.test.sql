-- Likes you, weekly Super Likes and Boost for Amor Plus (Phase 7A, task 3).
begin;
select plan(14);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-10 12:00:00+01', true);  -- a Thursday
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000120' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['a1','a2','a3','b1','b2','b3','b4','b5','b6','b7','b8','b9','c1']) n;
-- Women a1 (Plus), a2 (free, ages 18–35), a3; men b1..b9, c1 (a man who'll browse women).
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), d::date, g, case when g = 'man' then '{women}'::text[] else '{men}'::text[] end, 'lagos', pg_temp.area('Yaba'), 'active'
  from (values ('a1', '1996-01-01', 'woman'), ('a2', '1996-01-01', 'woman'), ('a3', '1996-01-01', 'woman'),
               ('b1', '1998-01-01', 'man'), ('b2', '1997-01-01', 'man'), ('b3', '1986-01-01', 'man'),
               ('b4', '1995-01-01', 'man'), ('b5', '1995-01-01', 'man'), ('b6', '1995-01-01', 'man'), ('b7', '1995-01-01', 'man'),
               ('b8', '1995-01-01', 'man'), ('b9', '1995-01-01', 'man'), ('c1', '1995-01-01', 'man')) v(n, d, g);
insert into public.discovery_prefs (user_id, age_min, age_max) values (pg_temp.u('a2'), 18, 35);
insert into public.plus_memberships (user_id, ends_at) values (pg_temp.u('a1'), '2027-01-10 12:00+01');
-- b1, b2 (with a note), b3 (40) like a1 and a2; a3 likes c1 with a note.
insert into public.swipes (from_id, to_id, kind, note, created_at)
  select pg_temp.u(f), pg_temp.u(t), 'like', case when f = 'b2' then 'Suya this weekend?' end, '2026-12-10 12:00+01'::timestamptz - make_interval(hours => h)
  from (values ('b1', 3), ('b2', 1), ('b3', 2)) v(f, h), unnest(array['a1', 'a2']) t;
insert into public.swipes (from_id, to_id, kind, note, created_at) values (pg_temp.u('a3'), pg_temp.u('c1'), 'like', 'Hello!', '2026-12-10 11:00+01');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- Likes you: free members get a count of the people they'll meet in their deck; Plus members see them.
select pg_temp.as_user(pg_temp.u('a2'));
select throws_ok($$ select * from public.likes_you() $$, '42501', null, 'free members don''t see who liked them');
select is(public.likes_you_count(), 2, 'they see how many, counting only people their filters show (not the 40-year-old)');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(first_name) from public.likes_you()), array['B2', 'B3', 'B1'], 'Plus members see everyone who liked them, newest first');
select is((select note from public.likes_you() where first_name = 'B2'), 'Suya this weekend?', 'with any note');
select is((public.like_user(pg_temp.u('b2')) ->> 'matched')::boolean, true, 'Like back makes a match');
select is(public.likes_you_count(), 2, 'and they leave the list');

-- Super Likes: 1 free a day, then 5 a week with Plus.
select public.super_like_user(pg_temp.u(n)) from unnest(array['b1', 'b4', 'b5', 'b6', 'b7', 'b8']) n;
select is((select super_likes_left from public.my_plus_perks()), 0, 'one free plus five Plus Super Likes used');
select throws_ok(format($$ select public.super_like_user(%L) $$, pg_temp.u('b9')), 'P0001', null, 'the 7th this week is refused');
select pg_temp.as_user(pg_temp.u('a2'));
select public.super_like_user(pg_temp.u('b4'));
select throws_ok(format($$ select public.super_like_user(%L) $$, pg_temp.u('b5')), 'P0001', null, 'free members still get exactly 1 a day');

-- Boost: once a week, right after note-likes in other people's decks, for 30 minutes.
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok($$ select public.boost_me() $$, 'a Plus member boosts');
select throws_ok($$ select public.boost_me() $$, 'P0001', null, 'once a week');
select pg_temp.as_user(pg_temp.u('c1'));
select is((select array_agg(first_name) from (select first_name from public.discover_deck(3)) d), array['A3', 'A1', 'A2'],
  'a boosted member comes right after note-likes');

-- New week: 5 again; but a lapsed Plus loses its perks at once while the free Super Like stays.
select set_config('amor.now', '2026-12-14 09:00:00+01', true);  -- Monday
select pg_temp.as_user(pg_temp.u('a1'));
select is((select super_likes_left from public.my_plus_perks()), 5, 'a new week: 5 again');
reset role;
update public.plus_memberships set ends_at = '2026-12-14 08:00+01' where user_id = pg_temp.u('a1');
select pg_temp.as_user(pg_temp.u('a1'));
select public.super_like_user(pg_temp.u('b9'));
select throws_ok(format($$ select public.super_like_user(%L) $$, pg_temp.u('b3')), 'P0001', null,
  'after Plus lapses only the free daily Super Like is left');

select * from finish();
rollback;
