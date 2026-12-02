-- Spot suggestions: a fair trip for both, shared loves first, can't-stands steer away (Phase 6A, task 3 ⭐).
begin;
select plan(9);

update public.app_settings set require_verification = false;
update public.spots set active = false where source = 'overture';  -- only this test's spots
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000101' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into public.areas (city_id, name, lat, lng, side) values ('lagos', 'Testland', 6.60000, 3.30000, 'mainland');
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Lekki Phase 1'), 'active'),
  (pg_temp.u('c1'), 'Chidi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('d1'), 'Dayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active');
insert into public.matches (id, user_a, user_b) values (pg_temp.u('e1'), pg_temp.u('a1'), pg_temp.u('b1')),
  (pg_temp.u('e2'), pg_temp.u('a1'), pg_temp.u('c1'));
insert into public.profile_tastes (user_id, taste_id, kind) values
  (pg_temp.u('a1'), 'suya', 'love'), (pg_temp.u('b1'), 'suya', 'love'), (pg_temp.u('c1'), 'loud-music', 'hate');
insert into public.spots (id, name, kind, area_id, lat, lng, source, active) values
  (pg_temp.u('f1'), 'Suya Grill VI', 'grill', pg_temp.area('Victoria Island'), 6.43, 3.42, 'admin', true),
  (pg_temp.u('f2'), 'Yaba Gallery', 'gallery', pg_temp.area('Yaba'), 6.51, 3.38, 'admin', true),
  (pg_temp.u('f3'), 'VI Gallery', 'gallery', pg_temp.area('Victoria Island'), 6.43, 3.42, 'admin', true),
  (pg_temp.u('f4'), 'Ikoyi Gallery', 'gallery', pg_temp.area('Ikoyi'), 6.45, 3.43, 'admin', true),
  (pg_temp.u('f5'), 'Yaba Lounge', 'lounge', pg_temp.area('Yaba'), 6.51, 3.38, 'admin', true),
  (pg_temp.u('f6'), 'Hidden Beach', 'beach', pg_temp.area('Victoria Island'), 6.43, 3.42, 'admin', false),
  (pg_temp.u('f7'), 'Elegushi Beach', 'beach', pg_temp.area('Lekki Phase 1'), 6.43, 3.47, 'admin', true),
  (pg_temp.u('f8'), 'Faraway Cafe', 'cafe', pg_temp.area('Testland'), 6.60, 3.30, 'admin', true);
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a1'));
select is((select array[name, reason] from public.suggest_spots(pg_temp.u('e1')) limit 1), array['Suya Grill VI', 'suya'],
  'a spot of a kind you both love comes first, saying why');
select ok((with g as (select greatest(my_minutes, their_minutes) m, row_number() over () r
                      from public.suggest_spots(pg_temp.u('e1'), 10, 0, 'Gallery'))
           select (select m from g where r = 1) = (select min(m) from g)),
  'otherwise the fairest trip comes first: the longer of the two trips is the shortest (a halfway spot)');
select ok(not exists (select 1 from public.suggest_spots(pg_temp.u('e2'), 100) where kind in ('lounge', 'bar')),
  'can''t stand loud music: no lounges or bars');
select ok(not exists (select 1 from public.suggest_spots(pg_temp.u('e1'), 100) where name = 'Hidden Beach'), 'hidden spots never appear');
select is((select array[my_minutes, their_minutes] from public.suggest_spots(pg_temp.u('e2')) limit 1), array[0, 0],
  'same neighbourhood: spots right there come first');
select is((select name from public.suggest_spots(pg_temp.u('e1'), 100) offset 6 limit 1), 'Faraway Cafe',
  'a spot with no known trip still appears, last');
select is((select array_agg(name) from public.suggest_spots(pg_temp.u('e1'), 10, 0, 'beach')), array['Elegushi Beach'],
  'search by name');
reset role;
select ok(public.spot_score(20, 28, false, false, false) < public.spot_score(33, 33, false, false, false)
      and public.spot_score(20, 28, false, false, true) > public.spot_score(33, 33, false, false, true),
  'can''t stand traffic: an uneven trip counts for more');
select pg_temp.as_user(pg_temp.u('d1'));
select throws_ok($$ select * from public.suggest_spots('00000000-0000-0000-0000-0000000101e1') $$, 'P0002', null,
  'only the two people in the chat');

select * from finish();
rollback;
