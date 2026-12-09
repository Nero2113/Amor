-- Phase 7B, task 8: events and mixers in every Amor city; members only see their own city's, once it's open.
begin;
select plan(9);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000129' || n)::uuid $$;
create or replace function pg_temp.area(c text, n text) returns int language sql as $$ select id from public.areas where city_id = c and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Amina', '1997-02-02', 'woman', '{men}', 'abuja', pg_temp.area('abuja', 'Wuse'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active'),
  (pg_temp.u('c1'), 'Chioma', '1996-01-01', 'woman', '{men}', 'port-harcourt', pg_temp.area('port-harcourt', 'GRA'), 'active');
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
insert into public.organisers (user_id, name, organisation, phone, link, status) values
  (pg_temp.u('c1'), 'Chioma', 'Garden City Socials', '08031234567', 'https://gardencity.example', 'approved');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.mx(area int) returns jsonb language sql as $$
  select jsonb_build_object('name', 'Abuja Launch Mixer', 'venue', 'The Terrace', 'area_id', area,
    'starts_at', now() + interval '5 days', 'ends_at', now() + interval '5 days 4 hours',
    'classes', jsonb_build_array(jsonb_build_object('name', 'Standard', 'price_kobo', 1000000, 'places', 50, 'perks', '[]'::jsonb)))
$$;
create or replace function pg_temp.ev(area int) returns jsonb language sql as $$
  select jsonb_build_object('name', 'Garden City Jazz', 'venue', 'Pleasure Park', 'area_id', area,
    'starts_at', now() + interval '3 days', 'ends_at', now() + interval '3 days 3 hours',
    'link', 'https://gardencity.example/jazz', 'description', 'Live jazz by the park')
$$;
create temp table kv (k text primary key, v text);
grant select, insert on kv to authenticated;

select pg_temp.as_user(pg_temp.u('d1'));
select lives_ok($$ insert into kv select 'm', public.admin_save_mixer(null, pg_temp.mx(pg_temp.area('abuja', 'Maitama'))) $$,
  'admins create a mixer in Abuja while it is still closed');
select throws_ok($$ select public.admin_save_mixer(null, pg_temp.mx(999999)) $$, '23514', null, 'an unknown area is refused');
select pg_temp.as_user(pg_temp.u('c1'));
select lives_ok($$ select public.organiser_save_event(null, pg_temp.ev(pg_temp.area('port-harcourt', 'GRA'))) $$,
  'an organiser creates an event in Port Harcourt');

select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.mixers_on()), 0, 'an Abuja member sees nothing while Abuja is closed');
reset role;
update public.cities set active = true where id in ('abuja', 'port-harcourt');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(name) from public.mixers_on()), array['Abuja Launch Mixer'], 'once open, Abuja members see Abuja''s mixer');
select is((select count(*)::int from public.whats_on()), 0, 'but not Port Harcourt''s event');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from public.mixers_on() where name = 'Abuja Launch Mixer'), 0, 'Lagos members never see Abuja''s mixer');
select is((select count(*)::int from public.whats_on() where name = 'Garden City Jazz'), 0, 'nor Port Harcourt''s event');
select pg_temp.as_user(pg_temp.u('c1'));
select is((select array_agg(name) from public.whats_on()), array['Garden City Jazz'], 'Port Harcourt members see their event');

select * from finish();
rollback;
