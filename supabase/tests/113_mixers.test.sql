-- Amor mixers with ticket classes; the Paystack fee (Phase 6C, task 1).
begin;
select plan(14);

select set_config('amor.now', '2026-12-08 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000113' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','c1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  values (pg_temp.u('a1'), 'Ada', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active');
insert into public.staff (user_id, role) values (pg_temp.u('c1'), 'moderator'), (pg_temp.u('d1'), 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.mx(s text, e text, classes jsonb) returns jsonb language sql as $$
  select jsonb_build_object('name', 'December Mixer', 'venue', 'The Garden Room', 'area_id', pg_temp.area('Ikoyi'),
    'starts_at', s, 'ends_at', e, 'description', 'Meet Amor members over small chops.', 'classes', classes)
$$;
create or replace function pg_temp.classes() returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('name', 'Standard', 'price_kobo', 1000000, 'places', 100, 'perks', jsonb_build_array('Entry and name tag'), 'vip_see', false, 'vip_sit', false),
    jsonb_build_object('name', 'VIP', 'price_kobo', 2500000, 'places_men', 10, 'places_women', 10,
      'perks', jsonb_build_array('Reserved seating', 'After-party'), 'vip_see', true, 'vip_sit', true))
$$;

-- The fee: grossed up from 1.5% + ₦100 (the ₦100 waived under ₦2,500), capped at ₦2,000.
select is(public.checkout_amount(1000000), 1025381, '₦10,000 → ₦10,253.81');
select is(public.checkout_amount(200000), 203046, '₦2,000 → ₦2,030.46 (no ₦100 under ₦2,500)');
select is(public.checkout_amount(15000000), 15200000, '₦150,000 → the fee is capped at ₦2,000');

-- Admins create mixers with classes.
select pg_temp.as_user(pg_temp.u('d1'));
create temp table mx as select public.admin_save_mixer(null, pg_temp.mx('2026-12-19 18:00+01', '2026-12-19 23:00+01', pg_temp.classes())) as id;
grant select on mx to authenticated;
reset role;
select is((select count(*)::int from public.mixer_classes where mixer_id = (select id from mx)), 2, 'an admin creates a mixer with two classes');
select pg_temp.as_user(pg_temp.u('d1'));
select throws_ok($$ select public.admin_save_mixer(null, pg_temp.mx('2026-12-19 08:00+01', '2026-12-20 03:00+01', pg_temp.classes())) $$,
  '23514', null, 'at most 18 hours');
select throws_ok($$ select public.admin_save_mixer(null, pg_temp.mx('2026-12-19 18:00+01', '2026-12-19 23:00+01',
  jsonb_build_array(jsonb_build_object('name', 'Odd', 'price_kobo', 100000, 'places', 10, 'places_men', 5, 'places_women', 5, 'perks', '[]'::jsonb)))) $$,
  '23514', null, 'a class has one shared number of places or a men/women split, not both');
select pg_temp.as_user(pg_temp.u('c1'));
select throws_ok($$ select public.admin_save_mixer(null, pg_temp.mx('2026-12-19 18:00+01', '2026-12-19 23:00+01', pg_temp.classes())) $$,
  '42501', null, 'moderators don''t make mixers');

select pg_temp.as_user(pg_temp.u('d1'));
select is((public.admin_mixer((select id from mx)) -> 'classes' -> 1 ->> 'places_men')::int, 10, 'admins load a mixer with its classes to edit');
select pg_temp.as_user(pg_temp.u('c1'));
select throws_ok(format($$ select public.admin_mixer(%L) $$, (select id from mx)), '42501', null, 'only admins');

-- Members see it.
select pg_temp.as_user(pg_temp.u('a1'));
select is((select from_kobo from public.mixers_on() where id = (select id from mx)), 1000000, 'members see it, from the cheapest class');
select is((select array_agg(amount_kobo order by price_kobo) from public.mixer_detail((select id from mx))), array[1025381, 2548224],
  'each class shows what the member pays (price + fee)');
select throws_ok($$ select * from public.mixers $$, '42501', null, 'members can''t read the tables');

-- Cancelling takes it off the list.
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_cancel_mixer((select id from mx), 'Venue fell through');
reset role;
select is((select status from public.mixers where id = (select id from mx)), 'cancelled', 'an admin cancels with a reason');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.mixers_on() where id = (select id from mx)), 0, 'a cancelled mixer leaves the list');

select * from finish();
rollback;
