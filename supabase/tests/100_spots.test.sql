-- Date spots and the venue-admin role (Phase 6A, task 1).
begin;
select plan(12);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000100' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','e1','e2']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Wale', '1997-02-02', 'man', '{women}', 'elsewhere', null, 'active');
insert into public.staff (user_id, role) values (pg_temp.u('c1'), 'venue_admin'), (pg_temp.u('e1'), 'moderator'), (pg_temp.u('e2'), 'admin');
insert into public.spots (id, name, kind, area_id, lat, lng, source) values
  (pg_temp.u('f1'), 'Suya Spot', 'grill', pg_temp.area('Yaba'), 6.51, 3.38, 'admin'),
  (pg_temp.u('f2'), 'Closed Cafe', 'cafe', pg_temp.area('Yaba'), 6.51, 3.38, 'admin');
update public.spots set active = false where id = pg_temp.u('f2');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(name) from public.spots where id in (pg_temp.u('f1'), pg_temp.u('f2'))), array['Suya Spot'], 'an active member sees active spots only');
select throws_ok($$ insert into public.spots (name, kind, area_id, lat, lng, source) values ('Mine', 'cafe', 1, 6.5, 3.3, 'admin') $$,
  '42501', null, 'members can''t add spots');
select throws_ok($$ update public.spots set name = 'x' $$, '42501', null, 'or change them');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from public.spots), 0, 'a waitlisted member sees none');
reset role;
select ok(not public.is_staff(pg_temp.u('c1')) and public.can_manage_spots(pg_temp.u('c1')),
  'a venue admin manages spots but isn''t moderation staff');
select ok(public.is_staff(pg_temp.u('e1')) and not public.can_manage_spots(pg_temp.u('e1')),
  'a moderator is staff but doesn''t manage spots');
select ok(public.can_manage_spots(pg_temp.u('e2')), 'an admin manages spots');
-- Hotels became a kind of spot (owner, 2026-12-23); places of worship never are.
select throws_ok($$ insert into public.spots (name, kind, area_id, lat, lng, source) values ('Church', 'church', 1, 6.5, 3.3, 'admin') $$,
  '23514', null, 'places of worship are never a spot');
select is((select count(*)::int from public.taste_spot_kinds where taste_id = 'suya' and kind = 'grill'), 1, 'suya lovers like grills');

-- The Overture import (as the owner).
select ok((select count(*) from public.spots where source = 'overture') >= 500, 'about 1,000 Lagos spots are imported');
select is((select count(*)::int from public.spots where kind not in ('cafe','eatery','restaurant','grill','lounge','bar','cinema','gallery','theatre','park','beach','mall','hotel')), 0, 'only date-spot kinds');
select is((select count(*)::int from public.spots where area_id is null), 0, 'every spot has a neighbourhood');

select * from finish();
rollback;
