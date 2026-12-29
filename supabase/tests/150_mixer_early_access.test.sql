-- Mixer early access (Amor Plus, 2026-12-22): a new mixer is on sale to Plus members at once and to
-- everyone 24 hours later.
begin;
select plan(5);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-22 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000150' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','a2','f9']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
select pg_temp.u(n), initcap(n), '1995-01-01', 'woman', '{men}'::text[], 'lagos', pg_temp.area('Yaba'), 'active'
  from unnest(array['a1','a2']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values (pg_temp.u('f9'), 'Admin', '1990-01-01', 'man', '{women}', 'lagos', 'active');
insert into public.staff (user_id, role) values (pg_temp.u('f9'), 'admin');
insert into public.plus_memberships (user_id, ends_at) values (pg_temp.u('a1'), '2027-01-22 12:00+01');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
select pg_temp.as_user(pg_temp.u('f9'));
create temp table mx as select public.admin_save_mixer(null, jsonb_build_object('name', 'New Year Mixer', 'venue', 'The Garden Room',
  'area_id', pg_temp.area('Ikoyi'), 'starts_at', '2027-01-09 18:00+01', 'ends_at', '2027-01-09 23:00+01',
  'classes', jsonb_build_array(jsonb_build_object('name', 'Standard', 'price_kobo', 1000000, 'places', 50, 'perks', '[]'::jsonb)))) as id;
reset role;
create temp table cls as select c.id from public.mixer_classes c where c.mixer_id = (select id from mx);
grant select on mx, cls to authenticated;

select is((select general_sale_at from public.mixers where id = (select id from mx)), '2026-12-23 12:00+01'::timestamptz,
  'a new mixer opens to everyone 24 hours after it''s listed');
select pg_temp.as_user(pg_temp.u('a2'));
select throws_ok($$ select * from public.start_checkout((select id from cls)) $$, 'P0001', null, 'free members wait for the general sale');
reset role;
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok($$ select * from public.start_checkout((select id from cls)) $$, 'Plus members can buy at once');
reset role;
select set_config('amor.now', '2026-12-23 12:30:00+01', true);
select pg_temp.as_user(pg_temp.u('a2'));
select lives_ok($$ select * from public.start_checkout((select id from cls)) $$, 'after 24 hours everyone can');
reset role;
select is((select count(*)::int from public.mixers where general_sale_at > created_at + interval '24 hours'), 0, 'never later than 24 hours');

select * from finish();
rollback;
