-- Hotels on the date map (owner, 2026-12-23).
begin;
select plan(5);
select ok((select count(*) from public.spots s join public.areas a on a.id = s.area_id where s.kind = 'hotel' and a.city_id = 'lagos') > 400,
  'hundreds of Lagos hotels');
select ok((select count(*) from public.spots s join public.areas a on a.id = s.area_id where s.kind = 'hotel' and a.city_id = 'abuja') > 100,
  'Abuja hotels too');
select ok((select count(*) from public.spots s join public.areas a on a.id = s.area_id where s.kind = 'hotel' and a.city_id = 'port-harcourt') > 50,
  'and Port Harcourt');
select is((select count(*)::int from public.spots where kind = 'hotel' and name ~* '(guest ?house|motel|hostel|short[- ]?let|room)'),
  0, 'no guest houses, motels, hostels or room listings');
select throws_ok($$ insert into public.spots (name, kind, area_id, lat, lng, source) values ('Somewhere', 'motel', 1, 6.5, 3.4, 'admin') $$,
  '23514', null, 'only known kinds');
select * from finish();
rollback;
