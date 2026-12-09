-- VIP guests, "I'd like to sit with…" with consent, the door, and "You were both at…" (Phase 6C, task 4).
begin;
select plan(20);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-08 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000115' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['a1','a2','b1','b2','b3','b4','b5','b6','b7','c1','d1','e1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), nm, '1996-01-01', g, case when g = 'man' then '{women}'::text[] else '{men}'::text[] end, 'lagos', pg_temp.area('Yaba'), 'active'
  from (values ('a1', 'Ayo', 'man'), ('a2', 'Ade', 'man'), ('c1', 'Chidi', 'man'), ('b1', 'Bisi', 'woman'), ('b2', 'Bunmi', 'woman'),
               ('b3', 'Bimpe', 'woman'), ('b4', 'Banke', 'woman'), ('b5', 'Busola', 'woman'), ('b6', 'Bukky', 'woman'),
               ('b7', 'Bose', 'woman')) v(n, nm, g);
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin'), (pg_temp.u('e1'), 'moderator');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table ids (k text primary key, v text);
grant select, insert on ids to authenticated;
create or replace function pg_temp.id(k text) returns text language sql as $$ select v from ids where k = $1 $$;

select pg_temp.as_user(pg_temp.u('d1'));
insert into ids select 'mx', public.admin_save_mixer(null, jsonb_build_object('name', 'December Mixer', 'venue', 'The Garden Room',
  'area_id', pg_temp.area('Ikoyi'), 'starts_at', '2026-12-19 18:00+01', 'ends_at', '2026-12-19 23:00+01', 'classes', jsonb_build_array(
    jsonb_build_object('name', 'Standard', 'price_kobo', 1000000, 'places', 10, 'perks', '[]'::jsonb),
    jsonb_build_object('name', 'VIP', 'price_kobo', 2500000, 'places_men', 2, 'places_women', 3, 'perks', '[]'::jsonb, 'vip_see', true, 'vip_sit', true))))::text;
reset role;
-- Paid tickets (payments are task 3's business): Ayo and Ade VIP; everyone else Standard.
insert into public.tickets (mixer_id, class_id, user_id, side, status, show_to_vip, paid_at)
  select pg_temp.id('mx')::uuid, c.id, pg_temp.u(n), p.gender, 'paid', n in ('b1','b2','b4','b5','b6','b7','c1'), now()
  from unnest(array['a1','a2','b1','b2','b3','b4','b5','b6','b7','c1']) n
  join public.profiles p on p.id = pg_temp.u(n)
  join public.mixer_classes c on c.mixer_id = pg_temp.id('mx')::uuid and c.name = case when n in ('a1','a2') then 'VIP' else 'Standard' end;
insert into public.blocks (blocker, blocked) values (pg_temp.u('b4'), pg_temp.u('a1')), (pg_temp.u('a1'), pg_temp.u('b5'));
insert into ids select 'tok-a1', qr_token from public.tickets where user_id = pg_temp.u('a1');
insert into ids select 'tok-b2', qr_token from public.tickets where user_id = pg_temp.u('b2');

-- Who's coming: VIPs see only guests who switched it on, never anyone blocked either way.
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(first_name order by first_name) from public.whos_coming(pg_temp.id('mx')::uuid)),
  array['Bisi', 'Bose', 'Bukky', 'Bunmi', 'Chidi'], 'a VIP sees guests who opted in, minus blocks both ways');
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok(format($$ select * from public.whos_coming(%L) $$, pg_temp.id('mx')), '42501', null, 'Standard tickets don''t see who''s coming');
select throws_ok(format($$ select public.ask_to_sit(%L, %L) $$, pg_temp.id('mx'), pg_temp.u('b2')), '42501', null,
  'and can''t ask to sit with anyone');

-- "I'd like to sit with…": up to 3, only people on the list.
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok(format($$ select public.ask_to_sit(%L, %L) $$, pg_temp.id('mx'), pg_temp.u('b1')), 'a VIP asks to sit with someone');
select public.ask_to_sit(pg_temp.id('mx')::uuid, pg_temp.u('b2'));
select public.ask_to_sit(pg_temp.id('mx')::uuid, pg_temp.u('b6'));
select throws_ok(format($$ select public.ask_to_sit(%L, %L) $$, pg_temp.id('mx'), pg_temp.u('b7')), 'P0001', null, 'at most 3 per mixer');
select pg_temp.as_user(pg_temp.u('a2'));
select throws_ok(format($$ select public.ask_to_sit(%L, %L) $$, pg_temp.id('mx'), pg_temp.u('b3')), 'P0002', null,
  'not someone who isn''t shown to VIPs');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.ask_to_sit(%L, %L) $$, pg_temp.id('mx'), pg_temp.u('b4')), 'P0002', null,
  'not someone who blocked them');
reset role;
select is((select array_agg(kind || ':' || p.first_name order by kind, p.first_name) from public.mixer_tick() t join public.profiles p on p.id = t.user_id
  where t.kind like 'sit%'), array['sit:Bisi', 'sit:Bukky', 'sit:Bunmi'], 'each person asked gets a push');

-- Only a yes is ever shown.
select pg_temp.as_user(pg_temp.u('b1'));
select is((select from_first_name from public.sit_requests_for_me(pg_temp.id('mx')::uuid)), 'Ayo', 'the person asked sees who asked');
select public.answer_sit((select request_id from public.sit_requests_for_me(pg_temp.id('mx')::uuid)), false);
select pg_temp.as_user(pg_temp.u('b2'));
select public.answer_sit((select request_id from public.sit_requests_for_me(pg_temp.id('mx')::uuid)), true);
select pg_temp.as_user(pg_temp.u('a1'));
select is((select request_status from public.whos_coming(pg_temp.id('mx')::uuid) where first_name = 'Bisi'), 'pending',
  'a no looks the same as no answer');
select is((select request_status from public.whos_coming(pg_temp.id('mx')::uuid) where first_name = 'Bunmi'), 'yes', 'a yes is shown');
reset role;
select is((select array_agg(kind || ':' || p.first_name order by kind, p.first_name) from public.mixer_tick() t join public.profiles p on p.id = t.user_id
  where t.kind like 'sit%'), array['sit_yes:Ayo'], 'the asker hears only about a yes');

-- Requests close 2 hours before the start.
select set_config('amor.now', '2026-12-19 16:30:00+01', true);
select pg_temp.as_user(pg_temp.u('a2'));
select throws_ok(format($$ select public.ask_to_sit(%L, %L) $$, pg_temp.id('mx'), pg_temp.u('b7')), 'P0001', null, 'closed 2 hours before');

-- The door.
select set_config('amor.now', '2026-12-19 18:30:00+01', true);
select pg_temp.as_user(pg_temp.u('d1'));
select is((select result from public.admin_scan(pg_temp.id('mx')::uuid, pg_temp.id('tok-a1'))), 'ok', 'a ticket scans in');
select is((select result from public.admin_scan(pg_temp.id('mx')::uuid, pg_temp.id('tok-a1'))), 'used', 'only once');
select is((select result from public.admin_scan(pg_temp.id('mx')::uuid, 'not-a-ticket')), 'wrong', 'a made-up code is refused');
select public.admin_scan(pg_temp.id('mx')::uuid, pg_temp.id('tok-b2'));
select is((select seat_with from public.admin_door_list(pg_temp.id('mx')::uuid) where first_name = 'Ayo'), 'Bunmi', 'the door list pairs who agreed');
select pg_temp.as_user(pg_temp.u('e1'));
select throws_ok(format($$ select * from public.admin_scan(%L, %L) $$, pg_temp.id('mx'), pg_temp.id('tok-b2')), '42501', null, 'moderators don''t run the door');

-- Afterwards: "You were both at…" for people who were scanned in.
select set_config('amor.now', '2026-12-20 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('a1'));
select is(public.both_at(pg_temp.u('b2')), 'December Mixer', 'two guests scanned in see where they met');
select is(public.both_at(pg_temp.u('b1')), null, 'not with someone who wasn''t scanned in');

select * from finish();
rollback;
