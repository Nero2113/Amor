-- Phase 7B, task 6: opening a city (admins only, exactly once) and its one push per waiting member.
begin;
select plan(15);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000127' || n)::uuid $$;
create or replace function pg_temp.area(c text, n text) returns int language sql as $$ select id from public.areas where city_id = c and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['a1','a2','a3','a4','a5','c1','c2','d1','e1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status, verification_status) values
  (pg_temp.u('a1'), 'Amina', '1997-02-02', 'woman', '{men}', 'abuja', pg_temp.area('abuja', 'Wuse'), 'active', 'verified'),
  (pg_temp.u('a2'), 'Bala', '1995-01-01', 'man', '{women}', 'abuja', pg_temp.area('abuja', 'Jabi'), 'active', 'unverified'),
  (pg_temp.u('a3'), 'Chika', '1996-01-01', 'woman', '{men}', 'abuja', pg_temp.area('abuja', 'Garki'), 'paused', 'unverified'),
  (pg_temp.u('a4'), 'Dauda', '1995-01-01', 'man', '{women}', 'abuja', pg_temp.area('abuja', 'Garki'), 'banned', 'unverified'),
  (pg_temp.u('a5'), 'Ebere', '1995-01-01', 'woman', '{men}', 'abuja', pg_temp.area('abuja', 'Garki'), 'onboarding', 'unverified'),
  (pg_temp.u('c1'), 'Ifeoma', '1997-02-02', 'woman', '{men}', 'elsewhere', null, 'active', 'unverified'),
  (pg_temp.u('c2'), 'Tunde', '1995-01-01', 'man', '{women}', 'elsewhere', null, 'active', 'unverified');
insert into public.city_waitlist (user_id, city_name) values (pg_temp.u('c1'), 'FCT'), (pg_temp.u('c2'), 'Ibadan');
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin'), (pg_temp.u('e1'), 'moderator');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select public.admin_open_city('abuja') $$, '42501', null, 'members can''t open a city');
select throws_ok($$ select * from public.admin_city_overview() $$, '42501', null, 'or see the waiting numbers');
select pg_temp.as_user(pg_temp.u('e1'));
select throws_ok($$ select public.admin_open_city('abuja') $$, '42501', null, 'nor can moderators (admins only)');

select pg_temp.as_user(pg_temp.u('d1'));
select is((select row(open, women, men, women_verified, men_verified, typed_no_area)::text
             from public.admin_city_overview() where city_id = 'abuja'),
  row(false, 1, 1, 1, 0, 1)::text, 'admins see Abuja closed: 1 woman, 1 man waiting (1 verified), 1 typed FCT');
select is((select people from public.admin_typed_cities() where city_name = 'ibadan'), 1, 'and what else people typed');
select ok(not public.admin_open_city('elsewhere'), '"Somewhere else" can''t be opened');
select ok(not public.admin_open_city('atlantis'), 'nor an unknown city');
select ok(public.admin_open_city('abuja'), 'an admin opens Abuja');
select ok(not public.admin_open_city('abuja'), 'opening it again does nothing');
reset role;
select is((select count(*)::int from public.city_launches where city_id = 'abuja'), 1, 'one launch is recorded');
select ok((select active from public.cities where id = 'abuja'), 'Abuja is open');
select is((select array_agg(user_id order by user_id) from public.city_pushes_due(200)),
  array[pg_temp.u('a1'), pg_temp.u('a2'), pg_temp.u('a3'), pg_temp.u('c1')],
  'pushes are due for active, paused and typed-FCT members (not banned or unfinished)');
select is((select typed_only from public.city_pushes_due(200) where user_id = pg_temp.u('c1')), true,
  'the typed-FCT member is told to pick an area');
select public.mark_city_push_sent('abuja', pg_temp.u('a1'));
select is((select count(*)::int from public.city_pushes_due(200) where user_id = pg_temp.u('a1')), 0, 'a sent push is not due again');
select pg_temp.as_user(pg_temp.u('d1'));
select throws_ok($$ select * from public.city_pushes_due(200) $$, '42501', null, 'the push queue is for the server only');

select * from finish();
rollback;
