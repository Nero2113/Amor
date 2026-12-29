-- Launch prep: tidy-ups left from Phases 7A and 7B.
begin;
select plan(15);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000133' || n)::uuid $$;
create or replace function pg_temp.area(c text, n text) returns int language sql as $$ select id from public.areas where city_id = c and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','a2','b1','c1','d1','e1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Amina', '1997-02-02', 'woman', '{men}', 'elsewhere', null, 'active'),
  (pg_temp.u('a2'), 'Bisi', '1997-02-02', 'woman', '{men}', 'elsewhere', null, 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active'),
  (pg_temp.u('c1'), 'Chioma', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('lagos', 'Ikeja'), 'active'),
  (pg_temp.u('e1'), 'Efe', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('lagos', 'Ikeja'), 'active');
insert into public.city_waitlist (user_id, city_name) values (pg_temp.u('a1'), 'FCT'), (pg_temp.u('a2'), 'Ibadan');
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table kv (k text primary key, v text);
grant select, insert on kv to authenticated;

-- Joining from "Somewhere else": only the city you typed, or a city that's open.
select pg_temp.as_user(pg_temp.u('a2'));
select throws_ok($$ update public.profiles set city_id = 'abuja', area_id = pg_temp.area('abuja', 'Wuse') where id = pg_temp.u('a2') $$,
  '42501', null, 'someone who typed Ibadan can''t jump into closed Abuja');
select lives_ok($$ update public.profiles set city_id = 'lagos', area_id = pg_temp.area('lagos', 'Yaba') where id = pg_temp.u('a2') $$,
  'but can join open Lagos');
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok($$ update public.profiles set city_id = 'abuja', area_id = pg_temp.area('abuja', 'Wuse') where id = pg_temp.u('a1') $$,
  'someone who typed FCT can join Abuja');

-- Approving a move re-checks the member.
select pg_temp.as_user(pg_temp.u('c1'));
insert into kv values ('m1', public.request_city_move('abuja', pg_temp.area('abuja', 'Jabi'), null));
reset role;
update public.profiles set status = 'banned' where id = pg_temp.u('c1');
select pg_temp.as_user(pg_temp.u('d1'));
select ok(not public.admin_decide_move((select v from kv where k = 'm1')::uuid, true, null), 'a banned member''s move isn''t approved');
reset role;
select is((select city_id from public.profiles where id = pg_temp.u('c1')), 'lagos', 'and they stay where they were');
select is((select status from public.city_moves where id = (select v from kv where k = 'm1')::uuid), 'cancelled', 'the request is closed');

-- Plan a Date never takes a spot in another city, even through a crafted request.
insert into public.matches (id, user_a, user_b, first_message_at) values (pg_temp.u('f1'), pg_temp.u('b1'), pg_temp.u('e1'), now());
insert into public.spots (id, name, kind, area_id, lat, lng, source, active) values
  (pg_temp.u('aa'), 'Abuja Cafe', 'cafe', pg_temp.area('abuja', 'Wuse'), 9.07, 7.48, 'admin', true);
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok($$ select public.propose_date(pg_temp.u('f1'), pg_temp.u('aa'),
    jsonb_build_array(jsonb_build_object('starts_at', date_trunc('hour', now()) + interval '2 days 12 hours',
                                         'ends_at', date_trunc('hour', now()) + interval '2 days 14 hours'))) $$,
  'P0002', null, 'a Lagos pair can''t propose an Abuja spot');

-- Reopening a city after it was closed by hand returns false instead of failing.
reset role;
update public.cities set active = false where id = 'port-harcourt';
insert into public.city_launches (city_id, opened_by) values ('port-harcourt', pg_temp.u('d1'));
select pg_temp.as_user(pg_temp.u('d1'));
select lives_ok($$ select public.admin_open_city('port-harcourt') $$, 'reopening a city doesn''t error');
reset role;
select ok((select active from public.cities where id = 'port-harcourt'), 'and it is open again');

-- Plus: one "card didn't go through" push per period, however many retries fail; the 1-day reminder goes once.
insert into public.plus_memberships (user_id, ends_at, auto_renew, authorization_code, grace_until)
  values (pg_temp.u('b1'), now() - interval '1 hour', true, 'AUTH_x', now() + interval '2 days');
insert into public.payments (reference, user_id, kind, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status)
  values ('ren-1', pg_temp.u('b1'), 'plus_renewal', 'Amor Plus', 'Month', 600000, 19290, 619290, 'initiated'),
         ('ren-2', pg_temp.u('b1'), 'plus_renewal', 'Amor Plus', 'Month', 600000, 19290, 619290, 'initiated');
update public.payments set status = 'failed' where reference in ('ren-1', 'ren-2');
select is((select count(*)::int from public.plus_tick() where user_id = pg_temp.u('b1') and kind = 'renewal_failed'), 1,
  'two failed retries in one grace period send one push');
insert into public.plus_memberships (user_id, ends_at, auto_renew) values (pg_temp.u('e1'), now() + interval '12 hours', false);
select is((select count(*)::int from public.plus_tick() where user_id = pg_temp.u('e1') and kind = 'reminder_1d'), 1,
  'a one-month member gets the 1-day reminder');
select is((select count(*)::int from public.plus_tick() where user_id = pg_temp.u('e1') and kind = 'reminder_1d'), 0, 'once');

-- No imported spot appears twice (same name, same neighbourhood, within about 150 m).
select is((select count(*)::int from public.spots a join public.spots b
             on a.id < b.id and a.source = 'overture' and b.source = 'overture' and a.area_id = b.area_id
            and lower(btrim(a.name)) = lower(btrim(b.name))
            and abs(a.lat - b.lat) < 0.0014 and abs(a.lng - b.lng) < 0.0014), 0, 'no duplicate imported spots');

-- The staff area shows admin-only pages (organisers, mixers, cities) to admins only.
insert into public.staff (user_id, role) values (pg_temp.u('e1'), 'moderator');
select pg_temp.as_user(pg_temp.u('d1'));
select ok(public.i_am_admin(), 'an admin is an admin');
select pg_temp.as_user(pg_temp.u('e1'));
select ok(not public.i_am_admin(), 'a moderator is not');

select * from finish();
rollback;
