-- Extra Discover filters (Amor Plus, 2026-12-22): verified only, height range, has a voice intro or
-- clip, close values (compatibility 70%+). Age and area stay free; filters work only with Plus.
begin;
select plan(8);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-22 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000149' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','a2','b1','b2','b3','b4']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status, verification_status)
select pg_temp.u(n), initcap(n), '1995-01-01', case when n like 'a%' then 'woman' else 'man' end,
       case when n like 'a%' then '{men}'::text[] else '{women}'::text[] end, 'lagos', 'active',
       case when n in ('b1','b2') then 'verified' else 'unverified' end
  from unnest(array['a1','a2','b1','b2','b3','b4']) n;
insert into public.plus_memberships (user_id, ends_at) values (pg_temp.u('a1'), '2027-01-22 12:00+01');
-- Heights: B1 6'0" (72), B2 5'6" (66), B3 6'2" (74), B4 none.
insert into public.profile_traits (user_id, height_in) values (pg_temp.u('b1'), 72), (pg_temp.u('b2'), 66), (pg_temp.u('b3'), 74);
-- B3 has a voice intro.
insert into public.voice_intros (user_id, storage_path, duration_s) values (pg_temp.u('b3'), pg_temp.u('b3') || '/v.webm', 20);
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.names() returns text[] language sql as $$
  select coalesce(array_agg(first_name order by first_name), '{}') from public.discover_deck(100) $$;

select pg_temp.as_user(pg_temp.u('a2'));
select throws_ok($$ select public.save_plus_filters(true, null, null, false, false) $$, '42501', null, 'the extra filters are Amor Plus');
reset role;
select pg_temp.as_user(pg_temp.u('a1'));
select is(pg_temp.names(), array['B1','B2','B3','B4'], 'no filters: everyone');
select public.save_plus_filters(true, null, null, false, false);
select is(pg_temp.names(), array['B1','B2'], 'verified only');
select public.save_plus_filters(false, 70, null, false, false);
select is(pg_temp.names(), array['B1','B3'], 'at least 5''10" (people with no height left out)');
select public.save_plus_filters(false, null, 70, false, false);
select is(pg_temp.names(), array['B2'], 'at most 5''10"');
select public.save_plus_filters(false, null, null, true, false);
select is(pg_temp.names(), array['B3'], 'has a voice intro or video clip');
select is((select verified_only from public.my_plus_filters()), false, 'she can read her filters back');
reset role;
-- Plus ends: the filters stop applying (and are kept for when she comes back).
select set_config('amor.now', '2027-02-01 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('a1'));
select is(pg_temp.names(), array['B1','B2','B3','B4'], 'without Plus the filters stop applying');
reset role;

select * from finish();
rollback;
