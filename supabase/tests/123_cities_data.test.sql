-- Phase 7B, task 1: Abuja and Port Harcourt neighbourhoods and travel times.
begin;
select plan(10);

create or replace function pg_temp.area(c text, n text) returns int language sql as $$
  select id from public.areas where city_id = c and name = n $$;

select is((select count(*)::int from public.areas where city_id = 'abuja'), 28, 'Abuja has 28 neighbourhoods');
select is((select count(*)::int from public.areas where city_id = 'port-harcourt'), 23, 'Port Harcourt has 23 neighbourhoods');
select ok(pg_temp.area('abuja', 'Abuja (other)') is not null and pg_temp.area('port-harcourt', 'Port Harcourt (other)') is not null,
  'each city has an (other) area');
select is((select count(*)::int from public.areas where city_id in ('abuja', 'port-harcourt')
           and (lat is null or lng is null or side is not null)), 0, 'every new area has a centre point and no side');
select is(public.trip_minutes(pg_temp.area('abuja', 'Wuse'), pg_temp.area('abuja', 'Wuse')), 0, 'same area is 0 minutes');
select is(public.trip_minutes(pg_temp.area('abuja', 'Maitama'), pg_temp.area('abuja', 'Gwagwalada')),
  (select greatest(5, round(6371 * 2 * asin(sqrt(
      power(sin(radians((b.lat - a.lat)::float8) / 2), 2)
      + cos(radians(a.lat::float8)) * cos(radians(b.lat::float8))
        * power(sin(radians((b.lng - a.lng)::float8) / 2), 2))) * 1.4 / 22 * 60)::int)
   from public.areas a, public.areas b
   where a.id = pg_temp.area('abuja', 'Maitama') and b.id = pg_temp.area('abuja', 'Gwagwalada')),
  'Abuja travel uses distance only (no Island/Mainland penalty)');
select ok(public.trip_minutes(pg_temp.area('port-harcourt', 'GRA'), pg_temp.area('port-harcourt', 'Choba')) >= 5,
  'Port Harcourt pairs have travel times');
select is(public.trip_minutes(pg_temp.area('lagos', 'Ikeja'), pg_temp.area('abuja', 'Wuse')), null, 'no travel times across cities');
select is((select count(*)::int from public.areas where city_id = 'lagos'), 57, 'Lagos areas unchanged');
select is((select count(*)::int from public.cities where id in ('abuja', 'port-harcourt') and active), 0, 'both cities stay closed');

select * from finish();
rollback;
