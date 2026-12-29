-- Richer events: category, price, dress code, ages, capacity, longer description (Studio spec goal 5).
begin;
select plan(16);

select set_config('amor.now', '2026-12-11 18:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000156' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  values (pg_temp.u('a1'), 'Ada', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active');
insert into public.organisers (user_id, name, organisation, phone, link, status) values
  (pg_temp.u('b1'), 'Tobi', 'Lagos Vibes', '08031234567', 'https://lagosvibes.example', 'approved');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.ev(extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', 'Games Night', 'venue', 'Bature Brewery', 'area_id', pg_temp.area('Victoria Island'),
    'starts_at', '2026-12-12 19:00+01', 'ends_at', '2026-12-12 23:00+01', 'link', 'https://lagosvibes.example/g',
    'description', repeat('x', 900), 'category', 'games', 'price_naira', 5000, 'dress_code', 'Smart casual',
    'age_min', 21, 'age_max', 35, 'capacity', 60) || extra
$$;

select pg_temp.as_user(pg_temp.u('b1'));
select lives_ok($$ select public.organiser_save_event(null, pg_temp.ev()) $$, 'a full event saves (900-character description)');
select is((select category from public.organiser_events() limit 1), 'games', 'organisers see the category');
select is((select price_naira from public.organiser_events() limit 1), 5000, '…and the price');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev(jsonb_build_object('description', repeat('x', 1001)))) $$, '23514', null, 'description at most 1,000');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('{"category": "rave"}')) $$, '23514', null, 'known categories only');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('{"price_naira": -1}')) $$, '23514', null, 'no negative price');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('{"price_naira": 1000001}')) $$, '23514', null, 'price at most ₦1,000,000');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('{"age_min": 17}')) $$, '23514', null, 'adults only');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('{"age_min": 40, "age_max": 30}')) $$, '23514', null, 'youngest not above oldest');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('{"capacity": 0}')) $$, '23514', null, 'capacity at least 1');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('{"capacity": 10001}')) $$, '23514', null, 'capacity at most 10,000');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev(jsonb_build_object('dress_code', repeat('x', 61)))) $$, '23514', null, 'dress code at most 60');
select lives_ok($$ select public.organiser_save_event(null, pg_temp.ev() - 'category' - 'price_naira' - 'dress_code' - 'age_min' - 'age_max' - 'capacity') $$,
  'the old, plain event still saves');
select is((select count(*)::int from public.organiser_events() where category = 'other' and price_naira is null), 1, 'with category Other and no price');

select pg_temp.as_user(pg_temp.u('a1'));
select is((select dress_code from public.whats_on() where category = 'games'), 'Smart casual', 'members see the details on What''s on');
select is((select age_min || '-' || age_max || '/' || capacity from public.whats_on() where category = 'games'), '21-35/60', '…ages and capacity too');

select * from finish();
rollback;
