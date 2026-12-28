-- Organiser tickets: ticket types, promo codes, checkout, issuing, refunds (organiser task 2). Since
-- 20261228000014_hold_payouts.sql payments aren't split: Amor holds the money and pays the organiser after the event.
begin;
select plan(74);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0165-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['o1','o2','o3','o4','a1','b1','c1','c2','e1','f1','g1','h1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
    from unnest(array['o1','a1','b1','c1','c2','e1','f1','g1','h1']) n;
insert into public.organisers (user_id, name, organisation, phone, link, status) select pg_temp.u(n), 'Tobi ' || n, 'Vibes ' || n,
  '08031234567', 'https://vibes.example/' || n, 'approved' from unnest(array['o1','o2','o3','o4']) n;
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
select public.save_payout_recipient(pg_temp.u(n), 'RCP_' || n, 'Test Bank', 'TEST ACCOUNT', '6789') from unnest(array['o1','o3','o4']) n;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table v (k text primary key, val text);
grant select, insert, update on v to authenticated;
create or replace function pg_temp.v(key text) returns text language sql as $$ select val from v where k = key $$;
create or replace function pg_temp.ev(extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', 'Games Night', 'venue', 'Bature Brewery', 'area_id', pg_temp.area('Victoria Island'),
    'starts_at', '2027-01-10 19:00+01', 'ends_at', '2027-01-10 23:00+01', 'link', 'https://vibes.example/g') || extra
$$;
create or replace function pg_temp.std(extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', 'Standard', 'price_kobo', 1000000, 'early_price_kobo', 800000,
    'early_until', '2027-01-01 00:00+01', 'places', 5, 'perks', 'A welcome drink') || extra
$$;
create or replace function pg_temp.vip(extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', 'VIP', 'price_kobo', 2500000, 'places', 1) || extra
$$;
create or replace function pg_temp.type(n text) returns uuid language sql as $$ select pg_temp.v('type:' || n)::uuid $$;
-- Paystack's confirmation, as the webhook passes it on (amount defaults to what Amor asked for).
create or replace function pg_temp.pay(w text, k text, amount int default null) returns text language sql as $$
  select public.apply_payment(pg_temp.v(w), coalesce(amount, (select amount_kobo from public.payments where reference = pg_temp.v(w))),
    'NGN', 1000, k)
$$;
create or replace function pg_temp.buy(w text, t text, promo text default null) returns void language sql as $$
  insert into v select w, reference from public.start_event_checkout(pg_temp.type(t), promo)
$$;
create or replace function pg_temp.pstatus(w text) returns text language sql as $$
  select status from public.payments where reference = pg_temp.v(w)
$$;

-- Ticket types: paid tickets need payouts; the rules on names, prices, places and early-bird.
select pg_temp.as_user(pg_temp.u('o1'));
insert into v select 'ev1', public.organiser_save_event(null, pg_temp.ev());
select pg_temp.as_user(pg_temp.u('o2'));
insert into v select 'ev2', public.organiser_save_event(null, pg_temp.ev('{"name": "Brunch"}'));
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.vip())) $$, pg_temp.v('ev2')),
  'P0001', null, 'paid tickets need payouts set up');
select lives_ok(format($$ select public.save_promos(%L, '[{"code": "OTHER50", "percent_off": 50}]') $$, pg_temp.v('ev2')),
  'an organiser saves promo codes for their own event');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.vip())) $$, pg_temp.v('ev1')),
  '42501', null, 'members can''t set ticket types');
select throws_ok(format($$ select public.save_promos(%L, '[{"code": "FREE90", "percent_off": 90}]') $$, pg_temp.v('ev1')),
  '42501', null, 'or promo codes');
select pg_temp.as_user(pg_temp.u('o2'));
select throws_ok(format($$ select public.save_ticket_types(%L, '[]') $$, pg_temp.v('ev1')), '42501', null, 'nor other organisers');
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.vip(), pg_temp.vip(), pg_temp.vip(),
  pg_temp.vip(), pg_temp.vip(), pg_temp.vip())) $$, pg_temp.v('ev1')), '23514', null, 'at most 5 ticket types');
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.vip('{"price_kobo": 49900}'))) $$,
  pg_temp.v('ev1')), '23514', null, 'at least ₦500');
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.vip('{"price_kobo": 100000100}'))) $$,
  pg_temp.v('ev1')), '23514', null, 'at most ₦1,000,000');
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.std('{"early_price_kobo": 1000000}'))) $$,
  pg_temp.v('ev1')), '23514', null, 'early-bird must be lower than the price');
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.std('{"early_until": "2027-01-11 00:00+01"}'))) $$,
  pg_temp.v('ev1')), '23514', null, 'early-bird ends before the start');
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.vip(jsonb_build_object('name', repeat('x', 41))))) $$,
  pg_temp.v('ev1')), '23514', null, 'names at most 40 characters');
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.vip(jsonb_build_object('perks', repeat('x', 121))))) $$,
  pg_temp.v('ev1')), '23514', null, 'perks at most 120 characters');
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.vip('{"places": 10001}'))) $$,
  pg_temp.v('ev1')), '23514', null, 'places at most 10,000');
select lives_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(pg_temp.std(), pg_temp.vip())) $$, pg_temp.v('ev1')),
  'an organiser with payouts sets up paid tickets');
reset role;
insert into v select 'type:' || name, id from public.event_ticket_types where event_id = pg_temp.v('ev1')::uuid;
select pg_temp.as_user(pg_temp.u('o1'));

-- Promo codes.
select throws_ok(format($$ select public.save_promos(%L, '[{"code": "AB", "percent_off": 10}]') $$, pg_temp.v('ev1')),
  '23514', null, 'codes are 4–16 letters or numbers');
select throws_ok(format($$ select public.save_promos(%L, '[{"code": "HALFOFF", "percent_off": 95}]') $$, pg_temp.v('ev1')),
  '23514', null, '5–90%% off');
select throws_ok(format($$ select public.save_promos(%L, (select jsonb_agg(jsonb_build_object('code', 'CODE' || i, 'percent_off', 10))
  from generate_series(1, 21) i)) $$, pg_temp.v('ev1')), '23514', null, 'at most 20 codes an event');
select lives_ok(format($$ select public.save_promos(%L, '[{"code": "love20", "percent_off": 20, "max_uses": 1},
  {"code": "OLD10", "percent_off": 10, "ends_at": "2026-12-27 00:00+01"}, {"code": "FLASH50", "percent_off": 50, "max_uses": 1}]') $$,
  pg_temp.v('ev1')), 'promo codes save');
reset role;
select is((select code from public.event_promos where event_id = pg_temp.v('ev1')::uuid and percent_off = 20), 'LOVE20',
  'codes are kept in capitals');

-- What members see: the early-bird price before it ends, places left.
select pg_temp.as_user(pg_temp.u('a1'));
select results_eq(format($$ select name, price_kobo, places_left from public.event_ticket_options(%L) $$, pg_temp.v('ev1')),
  $$ values ('Standard'::text, 800000, 5), ('VIP'::text, 2500000, 1) $$, 'types with the current price and places left');
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok(format($$ select * from public.start_event_checkout(%L) $$, pg_temp.type('VIP')), 'P0001', null,
  'organisers can''t buy tickets to their own event');
select pg_temp.as_user(pg_temp.u('a1'));

-- Checkout: a 15-minute hold and the payment Amor expects, split with the organiser.
select pg_temp.buy('a1', 'Standard');
reset role;
select results_eq($$ select price_kobo, fee_kobo, amount_kobo, organiser_kobo, amor_kobo, subaccount, kind, mixer_name, class_name, status
  from public.payments where reference = pg_temp.v('a1') $$,
  $$ values (800000, public.checkout_amount(800000) - 800000, public.checkout_amount(800000), 720000, 80000, null::text,
     'event_ticket'::text, 'Games Night'::text, 'Standard'::text, 'initiated'::text) $$,
  'the payment: early-bird price plus the fee; the organiser gets 90%%');
select is((select held_until from public.event_tickets t join public.payments p on p.event_ticket_id = t.id where p.reference = pg_temp.v('a1')),
  '2026-12-28 12:15:00+01'::timestamptz, 'the place is held for 15 minutes');
select pg_temp.as_user(pg_temp.u('h1'));
select results_eq(format($$ select price_kobo, amount_kobo, subaccount, amor_charge_kobo from public.start_event_checkout(%L) $$, pg_temp.type('VIP')),
  $$ values (2500000, public.checkout_amount(2500000), null::text, null::int) $$,
  'checkout asks for no split: the whole amount goes to Amor, which pays the organiser after the event');
reset role;
select ok(exists (select 1 from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()
  and objid::bigint = (hashtext('event_type:' || pg_temp.type('VIP')) & 4294967295::bigint)), 'checkout takes the ticket type''s lock');
select pg_temp.as_user(pg_temp.u('h1'));
select public.release_hold((select reference from public.my_purchases() where status = 'initiated'));
select is((select count(*)::int from public.my_event_tickets()), 0, 'giving up frees the place at once');
reset role;
select is(pg_temp.pay('a1', 'charge.success:a1'), 'issued', 'Paystack''s confirmation issues the ticket');
select is(pg_temp.pay('a1', 'reconcile:a1'), 'duplicate', 'exactly once');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select status || ' ' || type_name || ' ' || (qr_token is not null) from public.my_event_tickets()), 'paid Standard true',
  'the member sees their ticket and its QR');
select throws_ok(format($$ select * from public.start_event_checkout(%L) $$, pg_temp.type('VIP')), 'P0001', null, 'one ticket per member per event');
select ok((select bool_or(mixer_name = 'Games Night' and status = 'paid') from public.my_purchases()), 'it shows in their purchases');

-- Promo codes at checkout.
select pg_temp.as_user(pg_temp.u('b1'));
select pg_temp.buy('b1', 'Standard', ' love20 ');
reset role;
select results_eq($$ select price_kobo, organiser_kobo, amor_kobo from public.payments where reference = pg_temp.v('b1') $$,
  $$ values (640000, 576000, 64000) $$, '20%% off comes off the price before Amor''s 10%%');
select is((select uses from public.event_promos where code = 'LOVE20'), 1, 'and counts a use');
select pg_temp.as_user(pg_temp.u('c1'));
select throws_ok(format($$ select * from public.start_event_checkout(%L, 'LOVE20') $$, pg_temp.type('Standard')), 'P0003', null,
  'a used-up code is refused');
select throws_ok(format($$ select * from public.start_event_checkout(%L, 'OLD10') $$, pg_temp.type('Standard')), 'P0003', null,
  'an ended code is refused');
select throws_ok(format($$ select * from public.start_event_checkout(%L, 'OTHER50') $$, pg_temp.type('Standard')), 'P0003', null,
  'another event''s code is refused');
select throws_ok(format($$ select * from public.start_event_checkout(%L, 'NOPE') $$, pg_temp.type('Standard')), 'P0003', null,
  'an unknown code is refused');
select is((select count(*)::int from public.my_event_tickets()), 0, 'and nothing is held');
reset role;
select is(pg_temp.pay('b1', 'charge.success:b1'), 'issued', 'the discounted ticket is issued');

-- Review Focus 3: a promo's last use. Chidi's hold lapses, Chuka takes the code, Chidi's late payment is refunded.
select pg_temp.as_user(pg_temp.u('c1'));
select pg_temp.buy('c1', 'Standard', 'FLASH50');
select pg_temp.as_user(pg_temp.u('c2'));
select throws_ok(format($$ select * from public.start_event_checkout(%L, 'FLASH50') $$, pg_temp.type('Standard')), 'P0003', null,
  'a code with one use left goes to one checkout');
select set_config('amor.now', '2026-12-28 12:16:00+01', true);
select pg_temp.buy('c2', 'Standard', 'FLASH50');
reset role;
select is(pg_temp.pay('c2', 'charge.success:c2'), 'issued', 'after a hold lapses, the code can be used again');
select is(pg_temp.pay('c1', 'charge.success:c1'), 'late_refund', 'a late payment never takes a code past its limit');
select is((select count(*)::int from public.event_tickets where promo_id = (select id from public.event_promos where code = 'FLASH50')
  and status = 'paid'), 1, 'the code was used once');

-- Review Focus 2: the last place. Emeka's hold lapses, Femi takes the place, Emeka's late payment is refunded.
select pg_temp.as_user(pg_temp.u('e1'));
select pg_temp.buy('e1', 'VIP');
select pg_temp.as_user(pg_temp.u('f1'));
select throws_ok(format($$ select * from public.start_event_checkout(%L) $$, pg_temp.type('VIP')), 'P0002', null,
  'a held last place can''t be bought twice');
select set_config('amor.now', '2026-12-28 12:32:00+01', true);
select pg_temp.buy('f1', 'VIP');
reset role;
select is(pg_temp.pay('f1', 'charge.success:f1'), 'issued', 'the second buyer gets the place');
select is(pg_temp.pay('e1', 'charge.success:e1'), 'late_refund', 'the first, paying late, is refunded');
select is(pg_temp.pstatus('e1'), 'refund_pending', 'its refund is queued');
select is((select count(*)::int from public.event_tickets where type_id = pg_temp.type('VIP') and status = 'paid'), 1, 'one VIP, not two');

-- Review Focus 5: the wrong amount → no ticket.
select pg_temp.as_user(pg_temp.u('g1'));
select pg_temp.buy('g1', 'Standard');
reset role;
select is(pg_temp.pay('g1', 'charge.success:g1', 1), 'mismatch', 'an amount that isn''t what checkout saved → mismatch');
select is((select t.status from public.event_tickets t join public.payments p on p.event_ticket_id = t.id where p.reference = pg_temp.v('g1')),
  'held', 'and no ticket');

-- After the early-bird ends, the full price.
select set_config('amor.now', '2027-01-02 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('h1'));
select is((select price_kobo from public.event_ticket_options(pg_temp.v('ev1')::uuid) where name = 'Standard'), 1000000,
  'the full price after the early-bird ends');

-- Sold types are locked.
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok(format($$ select public.save_ticket_types(%L, (select jsonb_agg(x) from (select jsonb_build_object('id', pg_temp.type('Standard'))
  || pg_temp.std('{"price_kobo": 1200000}') x union all select jsonb_build_object('id', pg_temp.type('VIP')) || pg_temp.vip()) s)) $$,
  pg_temp.v('ev1')), 'P0001', null, 'a sold type''s price can''t change');
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(jsonb_build_object('id', pg_temp.type('Standard')) || pg_temp.std())) $$,
  pg_temp.v('ev1')), 'P0001', null, 'a sold type can''t be removed');
select throws_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(jsonb_build_object('id', pg_temp.type('Standard')) || pg_temp.std('{"places": 1}'),
  jsonb_build_object('id', pg_temp.type('VIP')) || pg_temp.vip())) $$, pg_temp.v('ev1')), 'P0001', null, 'places never below what''s sold');

-- A venue change: holders may ask for their money back within 48 hours, not after.
select lives_ok(format($$ select public.organiser_save_event(%L, pg_temp.ev('{"venue": "Hard Rock Cafe"}')) $$, pg_temp.v('ev1')),
  'the organiser moves the venue');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select change_refund_until from public.my_event_tickets()), '2027-01-04 12:00:00+01'::timestamptz, 'holders get 48 hours');
select lives_ok($$ select public.request_event_change_refund((select ticket_id from public.my_event_tickets())) $$, 'within 48 hours');
reset role;
select is(pg_temp.pstatus('a1'), 'refund_pending', 'the refund is queued');
select set_config('amor.now', '2027-01-04 12:01:00+01', true);
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok($$ select public.request_event_change_refund((select ticket_id from public.my_event_tickets())) $$, 'P0001', null, 'not after');

-- Privacy: nobody reads the tables; organisers never see who bought.
select throws_ok($$ select * from public.event_tickets $$, '42501', null, 'members can''t read tickets');
select is((select count(*)::int from public.my_event_tickets()), 1, 'members see only their own ticket');
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok($$ select * from public.event_tickets $$, '42501', null, 'organisers can''t read buyers');
select throws_ok($$ select * from public.payments $$, '42501', null, 'or payments');
select is((select count(*)::int from public.my_event_tickets()), 0, 'and have no way to list them');
select throws_ok($$ select * from public.event_promos $$, '42501', null, 'tables are read through functions only');
reset role;
select throws_ok(format($$ set local role anon; select * from public.start_event_checkout(%L) $$, pg_temp.type('VIP')), '42501', null,
  'signed-out visitors can''t buy');

-- Cancelling refunds everyone who paid.
select pg_temp.as_user(pg_temp.u('o1'));
select public.organiser_cancel_event(pg_temp.v('ev1')::uuid);
reset role;
select ok((select array_agg(reference) from public.refunds_due()) @> array[pg_temp.v('b1'), pg_temp.v('c2'), pg_temp.v('f1')],
  'cancelling queues a refund for every paid ticket');
select is((select count(*)::int from public.event_tickets where event_id = pg_temp.v('ev1')::uuid and status = 'paid'), 0, 'no ticket stays paid');

-- Review Focus 1: an organiser removed, or an account erased, with tickets sold.
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('o3'));
insert into v select 'ev3', public.organiser_save_event(null, pg_temp.ev());
select public.save_ticket_types(pg_temp.v('ev3')::uuid, jsonb_build_array(pg_temp.vip()));
select pg_temp.as_user(pg_temp.u('o4'));
insert into v select 'ev4', public.organiser_save_event(null, pg_temp.ev());
select public.save_ticket_types(pg_temp.v('ev4')::uuid, jsonb_build_array(pg_temp.vip()));
reset role;
insert into v select 'type:ev' || (case when event_id = pg_temp.v('ev3')::uuid then '3' else '4' end), id
  from public.event_ticket_types where event_id in (pg_temp.v('ev3')::uuid, pg_temp.v('ev4')::uuid);
select pg_temp.as_user(pg_temp.u('h1'));
insert into v select 'h1-3', reference from public.start_event_checkout(pg_temp.type('ev3'));
insert into v select 'h1-4', reference from public.start_event_checkout(pg_temp.type('ev4'));
reset role;
select pg_temp.pay('h1-3', 'charge.success:h1-3'), pg_temp.pay('h1-4', 'charge.success:h1-4');
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_remove_organiser(pg_temp.u('o3'), 'Fake events');
reset role;
select is((select status from public.events where id = pg_temp.v('ev3')::uuid), 'cancelled', 'removing an organiser cancels their events');
select is(pg_temp.pstatus('h1-3'), 'refund_pending', 'and refunds the tickets');
delete from auth.users where id = pg_temp.u('o4');
set constraints all immediate;
select is(pg_temp.pstatus('h1-4'), 'refund_pending', 'erasing an organiser''s account refunds their upcoming events'' tickets');

-- Cancelling an event that has already ended refunds nothing: it took place.
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('o1'));
insert into v select 'ev5', public.organiser_save_event(null, pg_temp.ev('{"name": "Past Night"}'));
select public.save_ticket_types(pg_temp.v('ev5')::uuid, jsonb_build_array(pg_temp.vip()));
reset role;
insert into v select 'type:ev5', id from public.event_ticket_types where event_id = pg_temp.v('ev5')::uuid;
select pg_temp.as_user(pg_temp.u('h1'));
insert into v select 'h1-5', reference from public.start_event_checkout(pg_temp.type('ev5'));
reset role;
select pg_temp.pay('h1-5', 'charge.success:h1-5');
select set_config('amor.now', '2027-01-11 09:00:00+01', true);
select pg_temp.as_user(pg_temp.u('o1'));
-- Since 20261228000014 the organiser can't cancel an ended event at all; the trigger still refunds nothing if it is.
select throws_ok(format($$ select public.organiser_cancel_event(%L) $$, pg_temp.v('ev5')), 'P0001', null,
  'an organiser can''t cancel an event that has ended');
reset role;
update public.events set status = 'cancelled' where id = pg_temp.v('ev5')::uuid;
select is((select t.status from public.event_tickets t join public.payments p on p.event_ticket_id = t.id where p.reference = pg_temp.v('h1-5')),
  'paid', 'cancelling after the end leaves tickets paid');
select is(pg_temp.pstatus('h1-5'), 'paid', 'and queues no refund');

select * from finish();
rollback;
