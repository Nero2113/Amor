-- Lagos neighbourhoods and travel times (Phase 3, task 1 ⭐): behind the scenes, so the deck
-- can show people close to you more often.
begin;
select plan(10);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'ada@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active');
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.area(n text) returns int language sql as $$
  select id from public.areas where city_id = 'lagos' and name = n
$$;

select cmp_ok((select count(*) from public.areas where city_id = 'lagos'), '>=', 50::bigint,
  'Lagos has at least 50 neighbourhoods');
select is((select count(*) from public.areas where city_id = 'lagos' and (lat is null or lng is null or side is null)),
  0::bigint, 'every Lagos neighbourhood has a centre point and a side (Island or Mainland)');
select is((select count(*) from public.area_travel t join public.areas a on a.id = t.from_area where a.city_id = 'lagos'),
  (select count(*) * count(*) from public.areas where city_id = 'lagos'),
  'there is a travel time for every pair of Lagos neighbourhoods');
select is(public.trip_minutes(pg_temp.area('Yaba'), pg_temp.area('Yaba')), 0, 'your own area is 0 minutes away');
select ok(public.trip_minutes(pg_temp.area('Yaba'), pg_temp.area('Surulere')) between 5 and 30,
  'Yaba to Surulere is a short trip');
select ok(public.trip_minutes(pg_temp.area('Yaba'), pg_temp.area('Victoria Island'))
        > public.trip_minutes(pg_temp.area('Yaba'), pg_temp.area('Surulere')),
  'crossing to the Island takes longer than staying on the Mainland');
select cmp_ok((select min(t.minutes) from public.area_travel t
                 join public.areas a on a.id = t.from_area join public.areas b on b.id = t.to_area
                where a.side <> b.side), '>=', 15, 'every Island↔Mainland trip includes the bridge (15+ min)');
select is(public.trip_minutes(null, pg_temp.area('Yaba')), null, 'no area, no trip time');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is((select count(*) from public.area_travel where from_area = pg_temp.area('Ikeja')) > 0, true,
  'members can read travel times');
select throws_ok($$insert into public.area_travel (from_area, to_area, minutes) values (1, 2, 1)$$, '42501', null,
  'members can''t change travel times');
reset role;

select * from finish();
rollback;
