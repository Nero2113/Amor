-- "Nothing free becomes paid" (Phase 7A, task 6): a member without Amor Plus keeps everything that's free.
begin;
select plan(10);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-10 12:00:00+01', true);
create or replace function pg_temp.u(n int) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-000000121' || lpad(to_hex(n), 3, '0'))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
-- 0: the free member (a woman); 1..60: men she can see; 61: an admin.
insert into auth.users (id, email) select pg_temp.u(n), 'u' || n || '@test.amor' from generate_series(0, 61) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), 'P' || n, '1995-01-01', case when n = 0 then 'woman' else 'man' end,
         case when n = 0 then '{men}'::text[] else '{women}'::text[] end, 'lagos', pg_temp.area('Yaba'), 'active'
  from generate_series(0, 60) n;
insert into public.staff (user_id, role) values (pg_temp.u(61), 'admin');
-- Man 1 already likes her (so her like back is a match).
insert into public.swipes (from_id, to_id, kind, created_at) values (pg_temp.u(1), pg_temp.u(0), 'like', '2026-12-10 10:00+01');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
select pg_temp.as_user(pg_temp.u(61));
create temp table mx as select public.admin_save_mixer(null, jsonb_build_object('name', 'December Mixer', 'venue', 'The Garden Room',
  'area_id', pg_temp.area('Ikoyi'), 'starts_at', '2026-12-19 18:00+01', 'ends_at', '2026-12-19 23:00+01',
  'classes', jsonb_build_array(jsonb_build_object('name', 'Standard', 'price_kobo', 1000000, 'places', 50, 'perks', '[]'::jsonb)))) as id;
reset role;
-- Open the general sale at once (Plus early access has its own test, 150).
update public.mixers set general_sale_at = created_at;
create temp table cls as select c.id from public.mixer_classes c where c.mixer_id = (select id from mx);
grant select on mx, cls to authenticated;

select pg_temp.as_user(pg_temp.u(0));
select is(public.likes_you_count(), 1, 'free members see how many people like them');
select is((public.like_user(pg_temp.u(1)) ->> 'matched')::boolean, true, 'liking back is free, and matches');
select is((select count(*)::int from (select public.like_user(pg_temp.u(n)) from generate_series(2, 50) n) x), 49,
  '50 likes a day, free');
select throws_ok(format($$ select public.like_user(%L) $$, pg_temp.u(51)), 'P0001', null, 'the 50-a-day limit is the same as before (anti-bot, not a paywall)');
select lives_ok(format($$ select public.super_like_user(%L) $$, pg_temp.u(52)), 'one free Super Like a day');
select lives_ok(format($$ select public.pass_user(%L) $$, pg_temp.u(53)), 'passing is free');
select lives_ok($$ select public.rewind_pass() $$, 'rewinding is free');
reset role;
select is(public.chat_visible((select id from public.matches where pg_temp.u(0) in (user_a, user_b)), pg_temp.u(0)), true, 'chatting is free');
select pg_temp.as_user(pg_temp.u(0));
select lives_ok(format($$ select public.report_user(%L, 'other', 'Rude') $$, pg_temp.u(54)), 'reporting is free');
select lives_ok(format($$ select * from public.start_checkout((select id from cls)) $$),
  'buying a mixer ticket doesn''t need Plus');

select * from finish();
rollback;
