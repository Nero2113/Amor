-- Phase 7B final review fixes.
begin;
select plan(5);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000131' || n)::uuid $$;
create or replace function pg_temp.area(c text, n text) returns int language sql as $$ select id from public.areas where city_id = c and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Amina', '1997-02-02', 'woman', '{men}', 'abuja', pg_temp.area('abuja', 'Wuse'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active');
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
insert into public.profile_traits (user_id, personality) values (pg_temp.u('b1'), (public.trait_list('personality'))[1:1]);
insert into public.mixers (id, name, venue, area_id, starts_at, ends_at) values
  (pg_temp.u('aa'), 'Lagos Mixer', 'The Garden Room', pg_temp.area('lagos', 'Ikoyi'), now() + interval '3 days', now() + interval '3 days 4 hours');
insert into public.sit_requests (mixer_id, from_user, to_user, at) values (pg_temp.u('aa'), pg_temp.u('b1'), pg_temp.u('a1'), now());
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- Important 3: someone in a closed city learns nothing about others through older lookups.
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.public_traits(pg_temp.u('b1'))), 0, 'a closed-city member can''t read an open-city person''s traits');
select is((select count(*)::int from public.sit_requests_for_me(pg_temp.u('aa'))), 0, 'nor who asked to sit with them');

-- Important 1: a push is claimed once; only the claimer sends it.
reset role;
update public.cities set active = false where id = 'abuja';
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_open_city('abuja');
reset role;
select ok(public.mark_city_push_sent('abuja', pg_temp.u('a1')), 'the first run claims the push');
select ok(not public.mark_city_push_sent('abuja', pg_temp.u('a1')), 'an overlapping run can''t claim it again');
select is((select count(*)::int from public.city_pushes_due(200) where user_id = pg_temp.u('a1')), 0, 'and it isn''t due any more');

select * from finish();
rollback;
