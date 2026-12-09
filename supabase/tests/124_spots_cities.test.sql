-- Phase 7B, task 2: spots in every city, and Plan a Date never suggests a spot in another city.
begin;
select plan(8);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000124' || n)::uuid $$;
create or replace function pg_temp.area(c text, n text) returns int language sql as $$ select id from public.areas where city_id = c and name = n $$;
-- the imported seeds, counted before this test's own spots
select ok((select count(*) from public.spots s join public.areas a on a.id = s.area_id where a.city_id = 'abuja' and s.source = 'overture') > 50,
  'Abuja spots are imported');
select ok((select count(*) from public.spots s join public.areas a on a.id = s.area_id where a.city_id = 'port-harcourt' and s.source = 'overture') > 50,
  'Port Harcourt spots are imported');

update public.spots set active = false where source = 'overture';  -- only this test's spots below
update public.cities set active = true where id = 'abuja';
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1','e1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('lagos', 'Ikeja'), 'active'),
  (pg_temp.u('c1'), 'Chioma', '1997-02-02', 'woman', '{men}', 'abuja', pg_temp.area('abuja', 'Wuse'), 'active'),
  (pg_temp.u('d1'), 'Dauda', '1995-01-01', 'man', '{women}', 'abuja', pg_temp.area('abuja', 'Jabi'), 'active'),
  (pg_temp.u('e1'), 'Efe', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active');
insert into public.matches (id, user_a, user_b) values
  (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1')),   -- Lagos pair
  (pg_temp.u('f2'), pg_temp.u('c1'), pg_temp.u('d1')),   -- Abuja pair
  (pg_temp.u('f3'), pg_temp.u('a1'), pg_temp.u('d1'));   -- Lagos and Abuja
insert into public.spots (name, kind, area_id, lat, lng, source, active) values
  ('Jollof Corner Lagos', 'restaurant', pg_temp.area('lagos', 'Yaba'), 6.51, 3.38, 'admin', true),
  ('Jollof Corner Abuja', 'restaurant', pg_temp.area('abuja', 'Wuse'), 9.07, 7.48, 'admin', true);
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(name) from public.suggest_spots(pg_temp.u('f1'), 10, 0, 'Jollof')), array['Jollof Corner Lagos'],
  'a Lagos pair never gets an Abuja spot, even searching its name');
select is((select count(*)::int from public.suggest_spots(pg_temp.u('f3'))), 0, 'a pair in different cities gets no spots');
select ok(public.plan_date_cities_differ(pg_temp.u('f3')), 'and is told they are in different cities');
select ok(not public.plan_date_cities_differ(pg_temp.u('f1')), 'a same-city pair is not');
select pg_temp.as_user(pg_temp.u('c1'));
select is((select array_agg(name) from public.suggest_spots(pg_temp.u('f2'), 10, 0, 'Jollof')), array['Jollof Corner Abuja'],
  'an Abuja pair gets Abuja spots only');
select pg_temp.as_user(pg_temp.u('e1'));
select ok(not public.plan_date_cities_differ(pg_temp.u('f3')), 'someone outside the match learns nothing');

select * from finish();
rollback;
