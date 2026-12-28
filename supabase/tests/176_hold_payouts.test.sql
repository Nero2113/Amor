-- Organiser money is held until after the event (Task 10): event-ticket payments are no longer split; 24 hours after an
-- event that wasn't cancelled ends, Amor sends the organiser the sum of organiser_kobo of its paid payments by Paystack
-- Transfer, once per event (reference amor_payout_<event id>). Payments that arrive after that are refunded. Failed or
-- reversed transfers are retried up to 3 times, then shown to staff. Plus: the door-tries purge, and consent to
-- sensitive data records both policy versions.
begin;
select plan(82);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0176-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
end $$;
create or replace function pg_temp.at(t text) returns void language sql as $$ select set_config('amor.now', t, true) $$;
create temp table v (k text primary key, val text);
grant select, insert, update on v to authenticated, anon, service_role;
create or replace function pg_temp.v(key text) returns text language sql as $$ select val from v where k = key $$;

insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['o1','o2','o3','o4','a1','b1','c1','e1','m1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
    from unnest(array['o1','o2','o3','o4','a1','b1','c1','e1','m1']) n;
insert into public.organisers (user_id, name, organisation, phone, link, status) select pg_temp.u(n), 'Tobi ' || n, 'Vibes ' || n,
  '08031234567', 'https://vibes.example/' || n, 'approved' from unnest(array['o1','o2','o3','o4']) n;
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');

-- An event with one ticket type (₦10,000, 9 places), straight into the tables.
create or replace function pg_temp.event(k text, org text, starts timestamptz) returns void language plpgsql as $$
declare e uuid; t uuid;
begin
  insert into public.events (organiser, name, venue, area_id, starts_at, ends_at, link, code)
  values (pg_temp.u(org), 'Night ' || k, 'Bature Brewery', pg_temp.area('Victoria Island'), starts, starts + interval '4 hours',
          'https://vibes.example/' || k, upper(substr(translate(md5(k), '01io', '2345'), 1, 6)))
  returning id into e;
  insert into v values ('ev:' || k, e);
  insert into public.event_ticket_types (event_id, name, price_kobo, places) values (e, 'Standard', 1000000, 9) returning id into t;
  insert into v values ('type:' || k, t);
end $$;
create or replace function pg_temp.ev(k text) returns uuid language sql as $$ select pg_temp.v('ev:' || k)::uuid $$;
-- A member's checkout and Paystack's confirmation (the amount Amor asked for).
create or replace function pg_temp.buy(w text, ev text) returns void language plpgsql as $$
begin
  perform pg_temp.as_user(pg_temp.u(split_part(w, ':', 1)));
  insert into v select w, reference from public.start_event_checkout(pg_temp.v('type:' || ev)::uuid);
  reset role;
end $$;
create or replace function pg_temp.pay(w text) returns text language sql as $$
  select public.apply_payment(pg_temp.v(w), (select amount_kobo from public.payments where reference = pg_temp.v(w)), 'NGN', 1000,
    'charge.success:' || w)
$$;
create or replace function pg_temp.pstatus(w text) returns text language sql as $$
  select status from public.payments where reference = pg_temp.v(w)
$$;
create or replace function pg_temp.release() returns table (event_id uuid, amount_kobo int, reference text, recipient text, attempts int)
language sql as $$
  select r.event_id, r.amount_kobo, r.reference, r.recipient, r.attempts from public.release_event_payouts() r order by r.event_id
$$;
create or replace function pg_temp.payout(ev text) returns public.event_payouts language sql as $$
  select * from public.event_payouts where event_id = pg_temp.ev(ev)
$$;

-- Payout details: a Paystack transfer recipient, saved by the server.
set local role service_role;
select lives_ok($$ select public.save_payout_recipient(pg_temp.u('o1'), 'RCP_o1', 'Test Bank', 'TEST ACCOUNT', '6789') $$,
  'the server saves an organiser''s transfer recipient');
select throws_ok($$ select public.save_payout_recipient(pg_temp.u('o3'), 'ACCT_o3', 'Test Bank', 'TEST ACCOUNT', '6789') $$,
  '23514', null, 'only a recipient code is a recipient');
select throws_ok($$ select public.save_payout_recipient(pg_temp.u('o3'), 'RCP_o3', 'Test Bank', 'TEST ACCOUNT', '0123456789') $$,
  null, null, 'never the whole account number');
select throws_ok($$ select public.save_payout_recipient(pg_temp.u('a1'), 'RCP_a1', 'Test Bank', 'TEST ACCOUNT', '6789') $$,
  '42501', null, 'approved organisers only');
-- o2 set up payouts before this change: a subaccount only.
select public.save_payouts(pg_temp.u('o2'), 'ACCT_o2', 'Old Bank', 'OLD ACCOUNT', '1111');
reset role;
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok($$ select public.save_payout_recipient(pg_temp.u('o1'), 'RCP_mine', 'Test Bank', 'TEST ACCOUNT', '6789') $$,
  '42501', null, 'organisers can''t save it themselves');
reset role;

select ok(public.payouts_ready(pg_temp.u('o1')), 'with a recipient, an organiser can sell');
select ok(not public.payouts_ready(pg_temp.u('o2')), 'with only a subaccount, they must confirm their bank account first');
select pg_temp.as_user(pg_temp.u('o1'));
select results_eq($$ select * from public.my_payout_account() $$,
  $$ values ('Test Bank'::text, 'TEST ACCOUNT'::text, '6789'::text, true) $$, 'the organiser sees their account, confirmed');
select pg_temp.as_user(pg_temp.u('o2'));
select results_eq($$ select * from public.my_payout_account() $$,
  $$ values ('Old Bank'::text, 'OLD ACCOUNT'::text, '1111'::text, false) $$, 'an old account shows as needing confirmation');
select is((select count(*)::int from public.my_payouts()), 1, 'my_payouts still answers as before (existing pages)');
select pg_temp.as_user(pg_temp.u('a1'));
select is_empty($$ select * from public.my_payout_account() $$, 'never anyone else''s');
select pg_temp.as_user(pg_temp.u('d1'));
select results_eq($$ select user_id from public.admin_payouts_ready() $$, $$ values (pg_temp.u('o1')) $$,
  'staff see only organisers who can be paid as ready');
reset role;

-- An old-style organiser's event can't sell until they confirm.
select pg_temp.event('old', 'o2', '2027-01-10 19:00+01');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select * from public.start_event_checkout(%L) $$, pg_temp.v('type:old')), 'P0002', null,
  'not on sale until the organiser confirms their bank account');
reset role;

-- Checkout: no split, amounts unchanged.
insert into v values ('amt', public.checkout_amount(1000000));
select pg_temp.event('ev1', 'o1', '2027-01-10 19:00+01');   -- ends 23:00, paid out from 2027-01-11 23:00
select pg_temp.as_user(pg_temp.u('a1'));
select results_eq(format($$ select price_kobo, amount_kobo, subaccount, amor_charge_kobo from public.start_event_checkout(%L) $$,
  pg_temp.v('type:ev1')), $$ values (1000000, pg_temp.v('amt')::int, null::text, null::int) $$,
  'checkout no longer asks Paystack to split: the whole amount goes to Amor');
reset role;
insert into v select 'a1', reference from public.payments where user_id = pg_temp.u('a1') and status = 'initiated';
select results_eq($$ select organiser_kobo, amor_kobo, subaccount, event_id from public.payments where reference = pg_temp.v('a1') $$,
  $$ values (900000, 100000, null::text, pg_temp.ev('ev1')) $$, 'the organiser''s 90%% is still recorded, for paying out later');
select is(pg_temp.pay('a1'), 'issued', 'and the ticket is issued as before');

-- Pay for me: no split either.
select pg_temp.as_user(pg_temp.u('b1'));
insert into v select 'req', public.create_pay_request('event', pg_temp.v('type:ev1')::uuid, null, null);
select pg_temp.as_anon();
select results_eq($$ select price_kobo, amount_kobo, subaccount, amor_charge_kobo
                      from public.start_pay_request_checkout(pg_temp.v('req'), 'payer@example.com') $$,
  $$ values (1000000, pg_temp.v('amt')::int, null::text, null::int) $$, 'nor does a Pay for me payment');
reset role;
insert into v select 'b1', reference from public.payments where user_id = pg_temp.u('b1') and status = 'initiated';
select is((select subaccount from public.payments where reference = pg_temp.v('b1')), null, 'its payment has no subaccount');
select is(pg_temp.pay('b1'), 'issued', 'the payer''s payment issues the member''s ticket');
-- An old pay request held with a subaccount (before this change): paying it no longer splits.
update public.pay_requests set subaccount = 'ACCT_o1' where token = pg_temp.v('req');
select is((select subaccount from public.pay_requests where token = pg_temp.v('req')), 'ACCT_o1', '(an old request)');

-- c1 pays, then their payment is refunded before the release (as after a change of date they asked about).
select pg_temp.buy('c1', 'ev1');
select is(pg_temp.pay('c1'), 'issued', 'c1 buys too');
update public.payments set status = 'refunded' where reference = pg_temp.v('c1');
-- A split payment from before this change: the organiser already has their share.
insert into public.payments (reference, user_id, kind, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, organiser_kobo,
                             amor_kobo, subaccount, status, created_at, event_id)
values ('amor_' || repeat('a', 32), pg_temp.u('m1'), 'event_ticket', 'Night ev1', 'Standard', 1000000, 0, 1000000, 900000, 100000,
        'ACCT_o1', 'paid', '2026-12-20 12:00+01', pg_temp.ev('ev1'));
-- e1 starts paying but Paystack only confirms after the release.
select pg_temp.buy('e1', 'ev1');

-- What the organiser sees before the release.
select pg_temp.as_user(pg_temp.u('o1'));
select results_eq($$ select event_id, held_kobo, status, release_at, paid_at from public.my_event_payouts() $$,
  $$ values (pg_temp.ev('ev1'), 1800000, 'held'::text, '2027-01-11 23:00+01'::timestamptz, null::timestamptz) $$,
  'Studio: ₦18,000 held (two paid tickets; not the refunded or the split one) until 24 hours after the end');
select pg_temp.as_user(pg_temp.u('o2'));
select is_empty($$ select * from public.my_event_payouts() $$, 'nothing held for another organiser');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select * from public.release_event_payouts() $$, '42501', null, 'members can''t release payouts');
select throws_ok($$ select public.mark_payout('amor_payout_x', 'sent', 1, null) $$, '42501', null, 'or mark them');
reset role;

-- Release timing.
select pg_temp.at('2027-01-11 22:59+01');
select is_empty($$ select * from pg_temp.release() $$, 'not before 24 hours after the end');
select pg_temp.at('2027-01-11 23:00+01');
select results_eq($$ select * from pg_temp.release() $$,
  $$ values (pg_temp.ev('ev1'), 1800000, 'amor_payout_' || pg_temp.ev('ev1'), 'RCP_o1'::text, 1) $$,
  '24 hours after the end: one transfer of the organiser''s share to their recipient');
select results_eq($$ select status, amount_kobo, organiser, event_name, organisation from public.event_payouts $$,
  $$ values ('pending'::text, 1800000, pg_temp.u('o1'), 'Night ev1'::text, 'Vibes o1'::text) $$,
  'recorded as pending, with the event''s and organisation''s names');
select is_empty($$ select * from pg_temp.release() $$, 'asking again releases nothing more');
select is((select count(*)::int from public.event_payouts), 1, 'one payout per event, ever');
select throws_ok(format($$ insert into public.event_payouts (event_id, organiser, event_name, amount_kobo, reference, recipient)
                           values (%L, %L, 'x', 1, 'amor_payout_' || gen_random_uuid(), 'RCP_o1') $$, pg_temp.ev('ev1'), pg_temp.u('o1')),
  '23505', null, 'the table itself refuses a second');

-- A payment that arrives after the release is refunded.
select is(pg_temp.pay('e1'), 'late_refund', 'a payment confirmed after the release is refunded');
select is(pg_temp.pstatus('e1'), 'refund_pending', 'queued for the refund');
select is((pg_temp.payout('ev1')).amount_kobo, 1800000, 'and the payout is unchanged');

-- Paystack's answers.
select is(public.mark_payout('amor_payout_' || pg_temp.ev('ev1'), 'pending', 1800000, 'TRF_1'), 'ok', 'Paystack took it');
select is((pg_temp.payout('ev1')).transfer_code, 'TRF_1', 'its transfer code is kept');
select is(public.mark_payout('amor_payout_' || pg_temp.ev('ev1'), 'sent', 1700000, 'TRF_1'), 'mismatch',
  'a success for another amount isn''t trusted');
select is((pg_temp.payout('ev1')).status, 'pending', 'so nothing changes');
select is(public.mark_payout('amor_payout_' || repeat('0', 36), 'sent', 1800000, null), 'unknown', 'an unknown reference does nothing');
select pg_temp.at('2027-01-11 23:20+01');
select is(public.mark_payout('amor_payout_' || pg_temp.ev('ev1'), 'sent', 1800000, 'TRF_1'), 'ok', 'Paystack says it''s sent');
select results_eq($$ select status, sent_at from public.event_payouts $$,
  $$ values ('sent'::text, '2027-01-11 23:20+01'::timestamptz) $$, 'sent, with the date');
select is(public.mark_payout('amor_payout_' || pg_temp.ev('ev1'), 'failed', null, null), 'ignored',
  'a late failure never undoes a success');
select pg_temp.as_user(pg_temp.u('o1'));
select results_eq($$ select status, paid_at from public.my_event_payouts() $$,
  $$ values ('sent'::text, '2027-01-11 23:20+01'::timestamptz) $$, 'Studio: paid out, with the date');
reset role;

-- Cancelled events are never paid out: everyone was refunded.
select pg_temp.at('2026-12-28 12:00+01');
select pg_temp.event('ev2', 'o1', '2027-01-12 19:00+01');
select pg_temp.buy('a1:2', 'ev2');
select is(pg_temp.pay('a1:2'), 'issued', 'a ticket to the second event');
update public.events set status = 'cancelled' where id = pg_temp.ev('ev2');
select is(pg_temp.pstatus('a1:2'), 'refund_pending', 'cancelling refunds it');
select pg_temp.at('2027-01-14 12:00+01');
select is_empty($$ select * from pg_temp.release() $$, 'a cancelled event is never paid out');

-- An organiser who can't be paid yet: the money waits until they confirm their bank account.
select pg_temp.at('2026-12-28 12:00+01');
set local role service_role;
select public.save_payout_recipient(pg_temp.u('o3'), 'RCP_o3', 'Test Bank', 'TEST ACCOUNT', '2222');
reset role;
select pg_temp.event('ev3', 'o3', '2027-01-10 19:00+01');
select pg_temp.buy('a1:3', 'ev3');
select is(pg_temp.pay('a1:3'), 'issued', 'a ticket to o3''s event');
update public.profiles set status = 'banned' where id = pg_temp.u('o3');
select pg_temp.at('2027-01-12 00:00+01');
select is_empty($$ select * from pg_temp.release() $$, 'not while the organiser is banned');
select pg_temp.as_user(pg_temp.u('d1'));
select results_eq($$ select event_name, amount_kobo, status, reason from public.admin_payout_problems() $$,
  $$ values ('Night ev3'::text, 900000, 'waiting'::text, 'blocked'::text) $$,
  'staff see money that is due but waiting, and why');
reset role;
update public.organisers set status = 'removed' where user_id = pg_temp.u('o3');
select pg_temp.as_user(pg_temp.u('d1'));
select is((select reason from public.admin_payout_problems()), 'not_approved', 'a removed organiser too');
reset role;
update public.organisers set status = 'approved' where user_id = pg_temp.u('o3');
update public.profiles set status = 'active' where id = pg_temp.u('o3');

-- Failed and reversed transfers: retried with the same reference, at most 3 times, an hour apart; then staff look.
select results_eq($$ select reference, amount_kobo, attempts from pg_temp.release() $$,
  $$ values ('amor_payout_' || pg_temp.ev('ev3'), 900000, 1) $$, 'once they can be paid, it goes');
select is(public.mark_payout('amor_payout_' || pg_temp.ev('ev3'), 'failed', null, null,
  'Insufficient balance (account 0123456789)'), 'ok', 'the transfer fails');
select is((pg_temp.payout('ev3')).failure, 'Insufficient balance (account …)', 'Paystack''s reason is kept, never an account number');
select pg_temp.as_user(pg_temp.u('o3'));
select is((select status from public.my_event_payouts()), 'failed', 'Studio shows it failed');
reset role;
select pg_temp.at('2027-01-12 00:30+01');
select is_empty($$ select * from pg_temp.release() $$, 'not retried straight away');
-- The organiser fixes their account meanwhile.
set local role service_role;
select public.save_payout_recipient(pg_temp.u('o3'), 'RCP_o3new', 'Other Bank', 'TEST ACCOUNT', '3333');
reset role;
select pg_temp.at('2027-01-12 01:00+01');
select results_eq($$ select reference, amount_kobo, attempts, recipient from pg_temp.release() $$,
  $$ values ('amor_payout_' || pg_temp.ev('ev3'), 900000, 2, 'RCP_o3new'::text) $$,
  'an hour later: the same transfer again, same reference, to the account as it is now');
select is((pg_temp.payout('ev3')).status, 'pending', 'pending again');
select is(public.mark_payout('amor_payout_' || pg_temp.ev('ev3'), 'reversed', null, null), 'ok', 'this time it''s reversed');
select pg_temp.at('2027-01-12 02:00+01');
select results_eq($$ select attempts from pg_temp.release() $$, $$ values (3) $$, 'a reversed transfer is retried too');
select is(public.mark_payout('amor_payout_' || pg_temp.ev('ev3'), 'failed', null, null, 'Recipient account is invalid'), 'ok',
  'and fails a third time');
select pg_temp.at('2027-01-13 02:00+01');
select is_empty($$ select * from pg_temp.release() $$, 'three tries, then no more');
select pg_temp.as_user(pg_temp.u('d1'));
select results_eq($$ select event_name, organisation, amount_kobo, status, attempts, failure from public.admin_payout_problems() $$,
  $$ values ('Night ev3'::text, 'Vibes o3'::text, 900000, 'failed'::text, 3, 'Recipient account is invalid'::text) $$,
  'staff see the failed payout and Paystack''s reason');
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok($$ select * from public.admin_payout_problems() $$, '42501', null, 'organisers don''t');
reset role;
select is(public.mark_payout('amor_payout_' || pg_temp.ev('ev3'), 'sent', 900000, 'TRF_3'), 'ok',
  'if Paystack later says it went after all, it''s sent');

-- Transfers with no answer from Paystack are checked after 15 minutes.
select pg_temp.at('2026-12-28 12:00+01');
select pg_temp.event('ev4', 'o1', '2027-01-15 19:00+01');
select pg_temp.buy('a1:4', 'ev4');
select is(pg_temp.pay('a1:4'), 'issued', 'a ticket to a fourth event');
select pg_temp.at('2027-01-17 00:00+01');
select is((select count(*)::int from pg_temp.release()), 1, 'released');
select pg_temp.at('2027-01-17 00:14+01');
select is_empty($$ select * from public.payouts_to_check() $$, 'not checked straight away');
select pg_temp.at('2027-01-17 00:15+01');
select results_eq($$ select reference, amount_kobo, recipient from public.payouts_to_check() $$,
  $$ values ('amor_payout_' || pg_temp.ev('ev4'), 900000, 'RCP_o1'::text) $$, 'after 15 minutes, asked about');
select is(public.mark_payout('amor_payout_' || pg_temp.ev('ev4'), 'pending', 900000, 'TRF_4'), 'ok', 'still on its way');
select is_empty($$ select * from public.payouts_to_check() $$, 'checked again 15 minutes after that');

-- An ended event can't be cancelled (it took place: nothing to refund, and the money is the organiser's); during the
-- event it still can.
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok(format($$ select public.organiser_cancel_event(%L) $$, pg_temp.ev('ev4')), 'P0001', null,
  'an organiser can''t cancel an event that has ended');
reset role;
select is((select status from public.events where id = pg_temp.ev('ev4')), 'live', 'it stays live');
select pg_temp.event('ev5', 'o1', '2027-01-16 23:00+01');
select pg_temp.as_user(pg_temp.u('o1'));
select lives_ok(format($$ select public.organiser_cancel_event(%L) $$, pg_temp.ev('ev5')), 'during the event, they still can');
reset role;

-- An organiser erases their account with money not yet paid out: staff see it, stuck; the ledger outlives them.
select pg_temp.at('2026-12-28 12:00+01');
set local role service_role;
select public.save_payout_recipient(pg_temp.u('o4'), 'RCP_o4', 'Test Bank', 'TEST ACCOUNT', '4444');
reset role;
select pg_temp.event('ev6', 'o4', '2027-01-16 19:00+01');
select pg_temp.buy('a1:6', 'ev6');
select is(pg_temp.pay('a1:6'), 'issued', 'a ticket to o4''s event');
select pg_temp.at('2027-01-17 00:15+01');
delete from auth.users where id = pg_temp.u('o4');
select results_eq($$ select event_id, organiser, event_name, organisation, amount_kobo, status from public.event_payouts
                     where reference = 'amor_payout_' || pg_temp.ev('ev6') $$,
  $$ values (null::uuid, null::uuid, 'Night ev6'::text, 'Vibes o4'::text, 900000, 'stuck'::text) $$,
  'their ended event''s money is kept as a stuck payout, with the names');
select pg_temp.as_user(pg_temp.u('d1'));
select results_eq($$ select event_name, organisation, status, reason from public.admin_payout_problems() $$,
  $$ values ('Night ev6'::text, 'Vibes o4'::text, 'stuck'::text, 'erased'::text) $$, 'staff see it, to settle by hand');
reset role;
select is_empty($$ select * from pg_temp.release() $$, 'and it''s never sent');
delete from auth.users where id = pg_temp.u('o1');
select results_eq($$ select event_id, organiser, event_name, status from public.event_payouts
                     where reference = 'amor_payout_' || pg_temp.ev('ev1') $$,
  $$ values (null::uuid, null::uuid, 'Night ev1'::text, 'sent'::text) $$, 'a sent payout''s record stays when the organiser goes');

-- Door tries are kept a day; the job purges them.
insert into public.door_tries (user_id, at) values (pg_temp.u('a1'), '2027-01-15 00:00+01'), (pg_temp.u('a1'), '2027-01-16 12:00+01');
set local role service_role;
select is(public.purge_door_tries(), 1, 'the purge deletes tries older than a day');
reset role;
select is((select count(*)::int from public.door_tries where user_id = pg_temp.u('a1')), 1, 'and keeps the rest');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select public.purge_door_tries() $$, '42501', null, 'only the job purges');
reset role;

-- Consent to sensitive data records both policy versions.
insert into public.consents (user_id, terms_version, privacy_version) values (pg_temp.u('m1'), '2026-11-01', '2026-11-01');
select pg_temp.as_user(pg_temp.u('m1'));
select public.give_sensitive_consent('2026-12-29', '2026-12-30');
reset role;
select results_eq($$ select terms_version, privacy_version from public.consents where user_id = pg_temp.u('m1') $$,
  $$ values ('2026-12-30'::text, '2026-12-29'::text) $$, 'answering the ask records the terms version too');

select * from finish();
rollback;
