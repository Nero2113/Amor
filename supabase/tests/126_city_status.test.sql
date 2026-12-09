-- Phase 7B, task 5: a member's city status (open, or how many people are waiting there).
begin;
select plan(7);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000126' || n)::uuid $$;
create or replace function pg_temp.area(c text, n text) returns int language sql as $$ select id from public.areas where city_id = c and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','a2','a3','a4','a5','b1','c1','c2']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Amina', '1997-02-02', 'woman', '{men}', 'abuja', pg_temp.area('abuja', 'Wuse'), 'active'),
  (pg_temp.u('a2'), 'Bala', '1995-01-01', 'man', '{women}', 'abuja', pg_temp.area('abuja', 'Jabi'), 'active'),
  (pg_temp.u('a3'), 'Chika', '1996-01-01', 'woman', '{men}', 'abuja', pg_temp.area('abuja', 'Garki'), 'active'),
  (pg_temp.u('a4'), 'Dayo', '1995-01-01', 'man', '{women}', 'abuja', pg_temp.area('abuja', 'Garki'), 'paused'),
  (pg_temp.u('a5'), 'Ebere', '1995-01-01', 'woman', '{men}', 'abuja', pg_temp.area('abuja', 'Garki'), 'onboarding'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active'),
  (pg_temp.u('c1'), 'Ifeoma', '1997-02-02', 'woman', '{men}', 'elsewhere', null, 'active'),
  (pg_temp.u('c2'), 'Tunde', '1995-01-01', 'man', '{women}', 'elsewhere', null, 'active');
insert into public.city_waitlist (user_id, city_name) values (pg_temp.u('c1'), ' F.C.T '), (pg_temp.u('c2'), 'Ibadan');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a1'));
select is((select row(city_id, city_name, open, waiting)::text from public.my_city_status()),
  row('abuja', 'Abuja', false, 3)::text, 'an Abuja member sees Abuja closed with 3 people waiting (paused and unfinished not counted)');
select pg_temp.as_user(pg_temp.u('a5'));
select is((select waiting from public.my_city_status()), 3, 'the same number for someone still onboarding');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select row(city_id, open, waiting)::text from public.my_city_status()), row('lagos', true, null::int)::text,
  'a Lagos member: open, no count');
select pg_temp.as_user(pg_temp.u('c1'));
select is((select suggested_city from public.my_city_status()), 'abuja', 'someone who typed F.C.T is pointed to Abuja');
select is((select open from public.my_city_status()), false, 'and is not in an open city');
select pg_temp.as_user(pg_temp.u('c2'));
select is((select suggested_city from public.my_city_status()), null, 'someone in Ibadan is not pointed anywhere');
reset role;
select throws_ok($$ set local role anon; select * from public.my_city_status() $$, '42501', null, 'not for signed-out visitors');

select * from finish();
rollback;
