-- Tickets, holds, exactly-once payments, waitlist and refunds (Phase 6C, task 3 ⭐).
begin;
select plan(30);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-08 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000114' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['a1','b1','c1','c2','d1','e1','f1','f2','f3']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bola', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('c1'), 'Chidi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active'),
  (pg_temp.u('c2'), 'Chuka', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active'),
  (pg_temp.u('e1'), 'Emeka', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active'),
  (pg_temp.u('f1'), 'Femi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ikeja'), 'active'),
  (pg_temp.u('f2'), 'Funmi', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'paused'),
  (pg_temp.u('f3'), 'Fola', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active');
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table refs (who text primary key, ref text);
create temp table cls (name text primary key, id uuid);
create temp table mx (n int primary key, id uuid);
grant select, insert, update on refs, cls, mx to authenticated;
create or replace function pg_temp.ref(w text) returns text language sql as $$ select ref from refs where who = w $$;
create or replace function pg_temp.cls(n text) returns uuid language sql as $$ select id from cls where name = n $$;
-- Paystack's confirmation, as the webhook passes it on (amount defaults to what Amor asked for).
create or replace function pg_temp.pay(w text, k text, amount int default null, cur text default 'NGN') returns text language sql as $$
  select public.apply_payment(pg_temp.ref(w), coalesce(amount, (select amount_kobo from public.payments where reference = pg_temp.ref(w))),
    cur, 1000, k)
$$;

select pg_temp.as_user(pg_temp.u('d1'));
insert into mx select 1, public.admin_save_mixer(null, jsonb_build_object('name', 'December Mixer', 'venue', 'The Garden Room',
  'area_id', pg_temp.area('Ikoyi'), 'starts_at', '2026-12-19 18:00+01', 'ends_at', '2026-12-19 23:00+01', 'classes', jsonb_build_array(
    jsonb_build_object('name', 'Standard', 'price_kobo', 1000000, 'places', 2, 'perks', '[]'::jsonb),
    jsonb_build_object('name', 'VIP', 'price_kobo', 2500000, 'places_men', 1, 'places_women', 1, 'perks', '[]'::jsonb, 'vip_see', true, 'vip_sit', true))));
reset role;
-- Open the general sale at once (Plus early access has its own test, 150).
update public.mixers set general_sale_at = created_at;
insert into cls select c.name, c.id from public.mixer_classes c where c.mixer_id = (select id from mx where n = 1);

-- Buying: a 15-minute hold, then Paystack's confirmation issues the ticket, exactly once.
select pg_temp.as_user(pg_temp.u('a1'));
insert into refs select 'a1', reference from public.start_checkout(pg_temp.cls('Standard'));
select is((select amount_kobo from public.my_purchases() where reference = pg_temp.ref('a1')), public.checkout_amount(1000000),
  'checkout asks for the price plus the fee');
select throws_ok(format($$ select * from public.start_checkout(%L) $$, pg_temp.cls('Standard')), 'P0001', null, 'one ticket per member per mixer');
reset role;
select is(pg_temp.pay('a1', 'charge.success:1'), 'issued', 'Paystack''s confirmation issues the ticket');
select is(pg_temp.pay('a1', 'reconcile:a1'), 'duplicate', 'the same payment checked again changes nothing');
select is(pg_temp.pay('a1', 'charge.success:1'), 'duplicate', 'the same webhook delivered twice changes nothing');
select is((select count(*)::int from public.tickets where user_id = pg_temp.u('a1') and status = 'paid'), 1, 'one ticket, not two');

-- Amounts that don't match are never trusted.
select pg_temp.as_user(pg_temp.u('b1'));
insert into refs select 'b1', reference from public.start_checkout(pg_temp.cls('Standard'));
reset role;
select is(pg_temp.pay('b1', 'charge.success:2', 100), 'mismatch', 'a smaller amount than asked → no ticket');
select is(pg_temp.pay('b1', 'charge.success:3', null, 'USD'), 'duplicate', 'and the payment stays refused');
select is((select status from public.payments where reference = pg_temp.ref('b1')), 'mismatch', 'it is marked for a person to look at');
select is(public.apply_payment('amor_nope', 100, 'NGN', 1, 'charge.success:4'), 'unknown', 'a payment Amor never started → unknown');

-- Gender balance: the men's VIP place is held; a man waits, a woman still buys.
select pg_temp.as_user(pg_temp.u('c1'));
insert into refs select 'c1', reference from public.start_checkout(pg_temp.cls('VIP'));
select pg_temp.as_user(pg_temp.u('c2'));
select throws_ok(format($$ select * from public.start_checkout(%L) $$, pg_temp.cls('VIP')), 'P0002', null, 'the men''s side is full');
select pg_temp.as_user(pg_temp.u('f3'));
select lives_ok(format($$ select * from public.start_checkout(%L) $$, pg_temp.cls('VIP')), 'a woman can still buy');

-- The last place: Chidi's hold lapses, Emeka takes the place, Chidi's late payment is refunded.
select set_config('amor.now', '2026-12-08 12:16:00+01', true);
select pg_temp.as_user(pg_temp.u('e1'));
insert into refs select 'e1', reference from public.start_checkout(pg_temp.cls('VIP'));
reset role;
select is(pg_temp.pay('e1', 'charge.success:5'), 'issued', 'after a hold lapses the place can be sold');
select is(pg_temp.pay('c1', 'charge.success:6'), 'late_refund', 'a late payment for a place that''s gone is refunded');
select is((select status from public.payments where reference = pg_temp.ref('c1')), 'refund_pending', 'its refund is queued');

-- The waitlist: a removed ticket isn't refunded; its place is offered to the first in line, once.
select pg_temp.as_user(pg_temp.u('c2'));
select public.join_waitlist(pg_temp.cls('VIP'));
select pg_temp.as_user(pg_temp.u('f1'));
select public.join_waitlist(pg_temp.cls('VIP'));
reset role;
-- (In one test transaction both joins get the same time; in real use Chuka joined first.)
update public.waitlist set joined_at = joined_at - interval '1 minute' where user_id = pg_temp.u('c2');
reset role;
insert into refs select 'e1-ticket', id::text from public.tickets where user_id = pg_temp.u('e1') and status = 'paid';
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_remove_ticket(pg_temp.ref('e1-ticket')::uuid, 'Harassed staff');
reset role;
select is((select status from public.payments where reference = pg_temp.ref('e1')), 'paid', 'a removed ticket is not refunded');
select is((select count(*)::int from public.mixer_tick() where user_id = pg_temp.u('c2') and kind = 'offer'), 1, 'the place is offered to the first in line');
select is((select count(*)::int from public.mixer_tick() where kind = 'offer'), 0, 'once');
select pg_temp.as_user(pg_temp.u('c2'));
insert into refs select 'c2', reference from public.start_checkout(pg_temp.cls('VIP'));
select is((select status from public.my_tickets() where mixer_id = (select id from mx where n = 1)), 'held', 'the offer lets them buy');
select set_config('amor.now', '2026-12-09 10:30:00+01', true);
reset role;
select is((select count(*)::int from public.mixer_tick() where user_id = pg_temp.u('c2') and kind = 'offer_reminder'), 1,
  'a reminder 2 hours before the offer ends');
select set_config('amor.now', '2026-12-09 12:30:00+01', true);
select is((select count(*)::int from public.mixer_tick() where user_id = pg_temp.u('f1') and kind = 'offer'), 1,
  'after 24 hours it moves on to the next person');

-- Who can buy.
select pg_temp.as_user(pg_temp.u('f2'));
select throws_ok(format($$ select * from public.start_checkout(%L) $$, pg_temp.cls('Standard')), '42501', null, 'a paused member can''t buy');
reset role;
update public.app_settings set require_verification = true;
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok(format($$ select * from public.start_checkout(%L) $$, pg_temp.cls('Standard')), '42501', null,
  'with verification on, only verified members can buy');
reset role;
update public.app_settings set require_verification = false;

-- A changed date: holders may ask for a refund within 48 hours.
reset role;
insert into refs select 'classes', jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'price_kobo', c.price_kobo, 'places', c.places,
     'places_men', c.places_men, 'places_women', c.places_women, 'perks', '[]'::jsonb, 'vip_see', c.vip_see, 'vip_sit', c.vip_sit) order by c.position)::text
  from public.mixer_classes c where c.mixer_id = (select id from mx where n = 1);
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_save_mixer((select id from mx where n = 1), jsonb_build_object('name', 'December Mixer', 'venue', 'The Garden Room',
  'area_id', pg_temp.area('Ikoyi'), 'starts_at', '2026-12-20 18:00+01', 'ends_at', '2026-12-20 23:00+01',
  'classes', pg_temp.ref('classes')::jsonb));
select set_config('amor.now', '2026-12-12 12:30:00+01', true);
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.request_change_refund(%L) $$,
  (select ticket_id from public.my_tickets() where mixer_id = (select id from mx where n = 1))), 'P0001', null, 'not after 48 hours');
select set_config('amor.now', '2026-12-09 13:00:00+01', true);
select lives_ok(format($$ select public.request_change_refund(%L) $$,
  (select ticket_id from public.my_tickets() where mixer_id = (select id from mx where n = 1))), 'within 48 hours of the change');

-- Amor cancels: everyone who paid is refunded.
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_cancel_mixer((select id from mx where n = 1), 'Venue fell through');
reset role;
select ok((select array_agg(reference) from public.refunds_due()) @> array[pg_temp.ref('a1'), pg_temp.ref('c1')], 'refunds are queued');
select public.mark_refund(pg_temp.ref('c1'), 'refunded');
select is((select status from public.payments where reference = pg_temp.ref('c1')), 'refunded', 'Paystack''s refund is recorded');

-- Erasing an account keeps the payment record but not the person.
delete from auth.users where id = pg_temp.u('a1');
set constraints all immediate;  -- run the end-of-statement checks now, as a real erasure's commit would
select is((select user_id from public.payments where reference = pg_temp.ref('a1')), null, 'payments outlive the account, without the person');

-- Members can't read the tables or confirm payments themselves.
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok($$ select * from public.payments $$, '42501', null, 'members can''t read payments');
select throws_ok($$ select public.apply_payment('x', 1, 'NGN', 1, 'k') $$, '42501', null, 'members can''t confirm payments');

select * from finish();
rollback;
