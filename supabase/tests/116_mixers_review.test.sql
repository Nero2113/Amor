-- Phase 6C final review fixes.
begin;
select plan(15);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-08 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000116' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['a1','b1','c1','c2','e1','e2','f1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), nm, '1996-01-01', g, case when g = 'man' then '{women}'::text[] else '{men}'::text[] end, 'lagos', pg_temp.area('Yaba'), 'active'
  from (values ('a1', 'Ada', 'woman'), ('b1', 'Bola', 'woman'), ('c1', 'Chidi', 'man'), ('c2', 'Chuka', 'man'),
               ('e1', 'Emeka', 'man'), ('e2', 'Ebuka', 'man'), ('f1', 'Funke', 'woman')) v(n, nm, g);
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table kv (k text primary key, v text);
grant select, insert, update on kv to authenticated;
create or replace function pg_temp.v(k text) returns text language sql as $$ select v from kv where k = $1 $$;
create or replace function pg_temp.mx(name text, s text, e text, classes jsonb) returns jsonb language sql as $$
  select jsonb_build_object('name', name, 'venue', 'The Garden Room', 'area_id', pg_temp.area('Ikoyi'),
    'starts_at', s, 'ends_at', e, 'classes', classes)
$$;
create or replace function pg_temp.std(places int) returns jsonb language sql as $$
  select jsonb_build_object('name', 'Standard', 'price_kobo', 1000000, 'places', places, 'perks', '[]'::jsonb)
$$;
create or replace function pg_temp.pay(w text) returns text language sql as $$
  select public.apply_payment(pg_temp.v(w), (select amount_kobo from public.payments where reference = pg_temp.v(w)), 'NGN', 1, 'ev:' || w)
$$;

select pg_temp.as_user(pg_temp.u('d1'));
insert into kv select 'm1', public.admin_save_mixer(null, pg_temp.mx('December Mixer', '2026-12-19 18:00+01', '2026-12-19 23:00+01',
  jsonb_build_array(pg_temp.std(3), jsonb_build_object('name', 'VIP', 'price_kobo', 2500000, 'places_men', 1, 'places_women', 1,
    'perks', '[]'::jsonb, 'vip_see', true, 'vip_sit', true))))::text;
insert into kv select 'm2', public.admin_save_mixer(null, pg_temp.mx('Weeknight Mixer', '2026-12-10 18:00+01', '2026-12-10 23:00+01',
  jsonb_build_array(pg_temp.std(5))))::text;
insert into kv select 'm3', public.admin_save_mixer(null, pg_temp.mx('January Mixer', '2026-12-30 18:00+01', '2026-12-30 23:00+01',
  jsonb_build_array(jsonb_build_object('name', 'Early bird', 'price_kobo', 800000, 'places', 5, 'perks', '[]'::jsonb), pg_temp.std(5))))::text;
reset role;
-- Open the general sale at once (Plus early access has its own test, 150).
update public.mixers set general_sale_at = created_at;
insert into kv select 'm1-std', id::text from public.mixer_classes where mixer_id = pg_temp.v('m1')::uuid and name = 'Standard';
insert into kv select 'm1-vip', id::text from public.mixer_classes where mixer_id = pg_temp.v('m1')::uuid and name = 'VIP';
insert into kv select 'm2-std', id::text from public.mixer_classes where mixer_id = pg_temp.v('m2')::uuid;
insert into kv select 'm3-early', id::text from public.mixer_classes where mixer_id = pg_temp.v('m3')::uuid and name = 'Early bird';
insert into kv select 'm3-std', id::text from public.mixer_classes where mixer_id = pg_temp.v('m3')::uuid and name = 'Standard';

-- Tickets for the December mixer: Ada and Chidi (Standard), Chuka (VIP man), Funke (VIP woman, shown to VIPs).
select pg_temp.as_user(pg_temp.u('a1')); insert into kv select 'a1', reference from public.start_checkout(pg_temp.v('m1-std')::uuid);
select pg_temp.as_user(pg_temp.u('c1')); insert into kv select 'c1', reference from public.start_checkout(pg_temp.v('m1-std')::uuid);
select pg_temp.as_user(pg_temp.u('c2')); insert into kv select 'c2', reference from public.start_checkout(pg_temp.v('m1-vip')::uuid);
select pg_temp.as_user(pg_temp.u('f1')); insert into kv select 'f1', reference from public.start_checkout(pg_temp.v('m1-vip')::uuid);
-- Bola starts paying for the weeknight mixer; Emeka starts on January's early-bird class and gives up.
select pg_temp.as_user(pg_temp.u('b1')); insert into kv select 'b1', reference from public.start_checkout(pg_temp.v('m2-std')::uuid);
select pg_temp.as_user(pg_temp.u('e1')); insert into kv select 'e1', reference from public.start_checkout(pg_temp.v('m3-early')::uuid);
select public.release_hold(pg_temp.v('e1'));
reset role;
select pg_temp.pay('a1'), pg_temp.pay('c1'), pg_temp.pay('c2'), pg_temp.pay('f1');
insert into kv select 'tok-' || n, t.qr_token from unnest(array['a1','c1','c2','f1']) n join public.tickets t on t.user_id = pg_temp.u(n) and t.status = 'paid';
update public.tickets set show_to_vip = true where user_id = pg_temp.u('f1');

-- 1. A payment that only completes after the mixer is over is refunded, not turned into a ticket.
select set_config('amor.now', '2026-12-11 00:30:00+01', true);
select is(pg_temp.pay('b1'), 'late_refund', 'a payment after the mixer has ended is refunded');
select set_config('amor.now', '2026-12-08 12:30:00+01', true);

-- 2. A class removed by an admin goes off sale, even when someone once started paying for it.
select pg_temp.as_user(pg_temp.u('d1'));
select lives_ok(format($$ select public.admin_save_mixer(%L, pg_temp.mx('January Mixer', '2026-12-30 18:00+01', '2026-12-30 23:00+01',
  jsonb_build_array(jsonb_build_object('id', %L, 'name', 'Standard', 'price_kobo', 1000000, 'places', 5, 'perks', '[]'::jsonb)))) $$,
  pg_temp.v('m3'), pg_temp.v('m3-std')), 'an admin removes the early-bird class');
select pg_temp.as_user(pg_temp.u('e2'));
select is((select array_agg(class_name) from public.mixer_detail(pg_temp.v('m3')::uuid)), array['Standard'], 'it leaves the mixer page');
select throws_ok(format($$ select * from public.start_checkout(%L) $$, pg_temp.v('m3-early')), 'P0002', null, 'and can''t be bought');

-- 3. A date-change refund isn't for someone who has already been let in.
select pg_temp.as_user(pg_temp.u('d1'));
-- The venue moves after tickets were sold: holders get 48 hours to ask for their money back.
select public.admin_save_mixer(pg_temp.v('m1')::uuid, pg_temp.mx('December Mixer', '2026-12-19 18:00+01', '2026-12-19 23:00+01',
  jsonb_build_array(
    jsonb_build_object('id', pg_temp.v('m1-std'), 'name', 'Standard', 'price_kobo', 1000000, 'places', 3, 'perks', '[]'::jsonb),
    jsonb_build_object('id', pg_temp.v('m1-vip'), 'name', 'VIP', 'price_kobo', 2500000, 'places_men', 1, 'places_women', 1,
      'perks', '[]'::jsonb, 'vip_see', true, 'vip_sit', true))) || jsonb_build_object('venue', 'The Rooftop VI'));
select lives_ok(format($$ select * from public.admin_scan(%L, %L) $$, pg_temp.v('m1'), pg_temp.v('tok-a1')), 'Ada is let in');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.request_change_refund((select ticket_id from public.my_tickets() where mixer_id = %L)) $$, pg_temp.v('m1')),
  'P0001', null, 'no date-change refund after being let in');

-- 4. The door only accepts tickets for its own mixer.
select pg_temp.as_user(pg_temp.u('d1'));
select is((select result from public.admin_scan(pg_temp.v('m3')::uuid, pg_temp.v('tok-c1'))), 'other_mixer', 'a ticket for another mixer is turned away');
select is((select result from public.admin_scan(pg_temp.v('m1')::uuid, pg_temp.v('tok-c1'))), 'ok', 'and still works at its own door');

-- 5. Banned members' tickets don't work at the door.
reset role;
update public.profiles set status = 'banned' where id = pg_temp.u('c2');
select pg_temp.as_user(pg_temp.u('d1'));
select is((select result from public.admin_scan(pg_temp.v('m1')::uuid, pg_temp.v('tok-c2'))), 'refused', 'a banned member is refused at the door');
select is((select count(*)::int from public.admin_door_list(pg_temp.v('m1')::uuid) where first_name = 'Chuka'), 0, 'and isn''t on the door list');

-- 6. Nobody is seated next to someone they blocked.
reset role;
update public.profiles set status = 'active' where id = pg_temp.u('c2');
select pg_temp.as_user(pg_temp.u('c2'));
select public.ask_to_sit(pg_temp.v('m1')::uuid, pg_temp.u('f1'));
select pg_temp.as_user(pg_temp.u('f1'));
select public.answer_sit((select request_id from public.sit_requests_for_me(pg_temp.v('m1')::uuid)), true);
select public.block_user(pg_temp.u('c2'));
select pg_temp.as_user(pg_temp.u('d1'));
select is((select seat_with from public.admin_door_list(pg_temp.v('m1')::uuid) where first_name = 'Funke'), null, 'a block undoes the seating');

-- 7. Payments still waiting are re-checked with backing off, not on every run.
reset role;
select set_config('amor.now', '2026-12-08 12:45:00+01', true);
select ok((select count(*) from public.payments_to_reconcile() where reference = pg_temp.v('e1')) = 1, 'a waiting payment is re-checked');
select is((select count(*)::int from public.payments_to_reconcile() where reference = pg_temp.v('e1')), 0, 'but not again straight away');

-- 8. Staff see money that needs a person, and can retry a failed refund.
select public.mark_refund(pg_temp.v('b1'), 'failed');
select pg_temp.as_user(pg_temp.u('d1'));
select is((select status from public.admin_payments_attention() where reference = pg_temp.v('b1')), 'refund_failed', 'a failed refund is listed for staff');
select public.admin_retry_refund(pg_temp.v('b1'));
reset role;
select is((select status from public.payments where reference = pg_temp.v('b1')), 'refund_pending', 'and can be retried');

select * from finish();
rollback;
