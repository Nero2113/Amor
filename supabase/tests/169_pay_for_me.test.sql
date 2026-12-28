-- Pay for me (organiser task 4b): a member holds a ticket for 24 hours (never past the start) and someone else pays
-- for it, through a link anyone can open or a request to one of their matches. The ticket goes to the member.
begin;
select plan(66);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0169-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['o1','r1','r2','r3','r4','m1','m2','w1','s1','f9']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
    from unnest(array['o1','r1','r2','r3','r4','m1','m2','w1','s1','f9']) n;
insert into public.organisers (user_id, name, organisation, phone, link, status)
  values (pg_temp.u('o1'), 'Tobi', 'Vibes', '08031234567', 'https://vibes.example/o1', 'approved');
insert into public.staff (user_id, role) values (pg_temp.u('f9'), 'admin');
select public.save_payouts(pg_temp.u('o1'), 'ACCT_o1', 'Test Bank', 'TEST ACCOUNT', '6789');
-- Matches that have chatted: r1–m1, r4–m2, o1–m1, m1–w1.
insert into public.matches (user_a, user_b, first_message_at)
  select least(pg_temp.u(a), pg_temp.u(b)), greatest(pg_temp.u(a), pg_temp.u(b)), '2026-12-27 12:00+01'
    from (values ('r1', 'm1'), ('r4', 'm2'), ('o1', 'm1'), ('m1', 'w1')) x (a, b);
create or replace function pg_temp.match(a text, b text) returns uuid language sql security definer as $$
  select id from public.matches where user_a = least(pg_temp.u(a), pg_temp.u(b)) and user_b = greatest(pg_temp.u(a), pg_temp.u(b))
$$;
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
create temp table v (k text primary key, val text);
grant select, insert, update on v to authenticated, anon;
create or replace function pg_temp.v(key text) returns text language sql as $$ select val from v where k = key $$;
create or replace function pg_temp.type(n text) returns uuid language sql as $$ select pg_temp.v('type:' || n)::uuid $$;
create or replace function pg_temp.req(w text) returns public.pay_requests language sql security definer as $$
  select * from public.pay_requests where token = pg_temp.v(w)
$$;
-- Paystack's confirmation, as the webhook passes it on.
create or replace function pg_temp.pay(w text, k text) returns text language sql as $$
  select public.apply_payment(pg_temp.v(w), (select amount_kobo from public.payments where reference = pg_temp.v(w)), 'NGN', 1000, k)
$$;
-- A payer on the link page (signed out) starts paying: the reference is kept as w.
create or replace function pg_temp.start(tok text, w text) returns void language sql as $$
  insert into v select w, reference from public.start_pay_request_checkout(pg_temp.v(tok), 'Payer@Example.com ')
$$;

-- An organiser's event (Standard: 2 places, VIP: 1), one starting tonight, and an Amor Mixer.
select pg_temp.as_user(pg_temp.u('o1'));
insert into v select 'ev1', public.organiser_save_event(null, jsonb_build_object('name', 'Games Night', 'venue', 'Bature Brewery',
  'area_id', pg_temp.area('Victoria Island'), 'starts_at', '2027-01-10 19:00+01', 'ends_at', '2027-01-10 23:00+01',
  'link', 'https://vibes.example/g'));
select public.save_ticket_types(pg_temp.v('ev1')::uuid, '[{"name": "Standard", "price_kobo": 1000000, "places": 2},
  {"name": "VIP", "price_kobo": 2500000, "places": 1}]');
insert into v select 'ev2', public.organiser_save_event(null, jsonb_build_object('name', 'Tonight', 'venue', 'Bature Brewery',
  'area_id', pg_temp.area('Victoria Island'), 'starts_at', '2026-12-28 20:00+01', 'ends_at', '2026-12-28 23:00+01',
  'link', 'https://vibes.example/t'));
select public.save_ticket_types(pg_temp.v('ev2')::uuid, '[{"name": "Tonight", "price_kobo": 500000, "places": 10}]');
select pg_temp.as_user(pg_temp.u('f9'));
insert into v select 'mx', public.admin_save_mixer(null, jsonb_build_object('name', 'New Year Mixer', 'venue', 'The Garden Room',
  'area_id', pg_temp.area('Ikoyi'), 'starts_at', '2027-01-09 18:00+01', 'ends_at', '2027-01-09 23:00+01',
  'classes', jsonb_build_array(jsonb_build_object('name', 'Mixer Standard', 'price_kobo', 1500000, 'places', 1, 'perks', '[]'::jsonb))));
reset role;
update public.mixers set general_sale_at = '2026-12-28 00:00+01' where id = pg_temp.v('mx')::uuid;
insert into v select 'type:' || name, id from public.event_ticket_types where event_id in (pg_temp.v('ev1')::uuid, pg_temp.v('ev2')::uuid);
insert into v select 'amt', public.checkout_amount(1000000);
insert into v select 'type:Mixer', id from public.mixer_classes where mixer_id = pg_temp.v('mx')::uuid;

-- A request holds the place for 24 hours.
select pg_temp.as_user(pg_temp.u('r1'));
insert into v select 'r1', public.create_pay_request('event', pg_temp.type('Standard'), null, null);
select matches(pg_temp.v('r1'), '^[0-9a-f]{64}$', 'a request gives a long, unguessable link token');
reset role;
select is((select held_until from public.event_tickets where id = (pg_temp.req('r1')).ticket_id), '2026-12-29 12:00+01'::timestamptz,
  'the place is held for 24 hours');
select is((pg_temp.req('r1')).expires_at, '2026-12-29 12:00+01'::timestamptz, 'and the request lasts as long');
select is((select user_id from public.event_tickets where id = (pg_temp.req('r1')).ticket_id), pg_temp.u('r1'), 'held for the member');
select is((select count(*)::int from public.payments where user_id = pg_temp.u('r1')), 0, 'nothing is owed until someone starts paying');
select is(public.event_type_free(pg_temp.type('Standard')), 1, 'the held place is taken');
select pg_temp.as_user(pg_temp.u('r1'));
select throws_ok(format($$ select public.create_pay_request('event', %L, null, null) $$, pg_temp.type('VIP')), 'P0001', null,
  'one open request per member per event');
select throws_ok(format($$ select * from public.start_event_checkout(%L) $$, pg_temp.type('VIP')), 'P0001', null,
  'and no buying a second ticket meanwhile');
select is((select token from public.my_pay_requests() where target_id = pg_temp.v('ev1')::uuid), pg_temp.v('r1'),
  'the member sees their open request and its link');
insert into v select 'r1-tonight', public.create_pay_request('event', pg_temp.type('Tonight'), null, null);
reset role;
select is((pg_temp.req('r1-tonight')).expires_at, '2026-12-28 20:00+01'::timestamptz, 'never held past the start');

-- The link: anyone, signed out, sees only the event, date, venue, first name, ticket, amounts and status.
select pg_temp.as_anon();
select is((select string_agg(k, ',' order by k) from (select jsonb_object_keys(to_jsonb(x)) k from public.pay_request_view(pg_temp.v('r1')) x) s),
  'amount_kobo,event_name,fee_kobo,first_name,price_kobo,starts_at,status,ticket_name,venue', 'the link shows only what the payer needs');
select results_eq(format($$ select event_name, venue, first_name, ticket_name, price_kobo, amount_kobo, status from public.pay_request_view(%L) $$,
  pg_temp.v('r1')), $$ values ('Games Night'::text, 'Bature Brewery, Victoria Island'::text, 'R1'::text, 'Standard'::text, 1000000,
  pg_temp.v('amt')::int, 'open'::text) $$, 'the event, the member''s first name, the ticket and what it costs');
select is((select count(*)::int from public.pay_request_view(repeat('0', 64))), 0, 'an unknown link shows nothing');
select throws_ok(format($$ select public.create_pay_request('event', %L, null, null) $$, pg_temp.type('VIP')), '42501', null,
  'signed-out visitors can''t make requests');
select throws_ok($$ select * from public.pay_requests $$, '42501', null, 'or read requests');
select throws_ok($$ select * from public.start_pay_request_checkout(pg_temp.v('r1'), 'not an email') $$, '23514', null,
  'paying needs an email for Paystack''s receipt');

-- Two people open the link and both pay: the first gets the member their ticket, the second is refunded.
select pg_temp.start('r1', 'pay1');
select results_eq($$ select price_kobo, amount_kobo, subaccount, amor_charge_kobo from public.start_pay_request_checkout(pg_temp.v('r1'), 'b@example.com') $$,
  $$ values (1000000, pg_temp.v('amt')::int, 'ACCT_o1'::text, 100000 + pg_temp.v('amt')::int - 1000000) $$,
  'the payer pays on Paystack with the organiser''s split');
reset role;
insert into v select 'pay2', reference from public.payments where pay_request_id = (pg_temp.req('r1')).id and reference <> pg_temp.v('pay1');
select results_eq($$ select user_id, event_ticket_id, kind, organiser_kobo, amor_kobo, status from public.payments where reference = pg_temp.v('pay1') $$,
  $$ select pg_temp.u('r1'), (pg_temp.req('r1')).ticket_id, 'event_ticket'::text, 900000, 100000, 'initiated'::text $$,
  'the payment is for the member''s held ticket');
select is((pg_temp.req('r1')).payer_email_hash, public.email_hash('b@example.com'), 'only a hash of the latest payer''s email is kept');
select is((select count(*)::int from public.pay_requests r where to_jsonb(r)::text ilike '%example.com%'), 0, 'never the email itself');
select is(pg_temp.pay('pay1', 'charge.success:pay1'), 'issued', 'Paystack''s confirmation issues the ticket');
select results_eq($$ select user_id, status from public.event_tickets where id = (pg_temp.req('r1')).ticket_id $$,
  $$ values (pg_temp.u('r1'), 'paid'::text) $$, 'to the member, not the payer');
select is((pg_temp.req('r1')).status, 'paid', 'the request is paid');
select is(pg_temp.pay('pay2', 'charge.success:pay2'), 'late_refund', 'a second payment for the same request…');
select is((select status from public.payments where reference = pg_temp.v('pay2')), 'refund_pending', '…is refunded');
select pg_temp.as_anon();
select is((select status from public.pay_request_view(pg_temp.v('r1'))), 'paid', 'the link says it''s paid');
select throws_ok($$ select * from public.start_pay_request_checkout(pg_temp.v('r1'), 'c@example.com') $$, 'P0002', null,
  'and takes no more money');
select pg_temp.as_user(pg_temp.u('r1'));
select is((select status from public.my_event_tickets() where event_id = pg_temp.v('ev1')::uuid), 'paid', 'the member has their ticket');

-- Paying is rate-limited per link; an expired request frees the place.
select pg_temp.as_user(pg_temp.u('r2'));
insert into v select 'r2', public.create_pay_request('event', pg_temp.type('VIP'), null, null);
select pg_temp.as_anon();
select pg_temp.start('r2', 'r2-' || i) from generate_series(1, 5) i;
select throws_ok($$ select * from public.start_pay_request_checkout(pg_temp.v('r2'), 'payer@example.com') $$, 'P0004', null,
  'at most 5 tries at paying a link in 15 minutes');
select set_config('amor.now', '2026-12-28 12:16:00+01', true);
select lives_ok($$ select pg_temp.start('r2', 'r2-6') $$, 'then it can be tried again');
select set_config('amor.now', '2026-12-29 12:01:00+01', true);
select is((select status from public.pay_request_view(pg_temp.v('r2'))), 'expired', 'after 24 hours the request has ended');
select throws_ok($$ select * from public.start_pay_request_checkout(pg_temp.v('r2'), 'payer@example.com') $$, 'P0002', null,
  'and can''t be paid');
reset role;
select is(public.event_type_free(pg_temp.type('VIP')), 1, 'the place is free again');
select pg_temp.as_user(pg_temp.u('r2'));
select lives_ok($$ insert into v select 'r2b', public.create_pay_request('event', pg_temp.type('VIP'), null, null) $$,
  'the member can ask again');

-- Cancelling frees the place, and no payment can land after.
select pg_temp.as_user(pg_temp.u('r3'));
insert into v select 'r3', public.create_pay_request('event', pg_temp.type('Standard'), null, null);
select pg_temp.as_anon();
select pg_temp.start('r3', 'pay3');
select pg_temp.as_user(pg_temp.u('r2'));
select throws_ok($$ select public.cancel_pay_request((pg_temp.req('r3')).id) $$, 'P0002', null, 'only the member can cancel');
select pg_temp.as_user(pg_temp.u('r3'));
select lives_ok($$ select public.cancel_pay_request((pg_temp.req('r3')).id) $$, 'the member cancels');
select is((select count(*)::int from public.my_pay_requests()), 0, 'it''s gone from their requests');
reset role;
select is((pg_temp.req('r3')).status, 'cancelled', 'the request is cancelled');
select is(public.event_type_free(pg_temp.type('Standard')), 1, 'the place is freed');
select is(pg_temp.pay('pay3', 'charge.success:pay3'), 'late_refund', 'a payment already under way is refunded');
select is((select count(*)::int from public.event_tickets where user_id = pg_temp.u('r3') and status = 'paid'), 0, 'no ticket after cancelling');
select pg_temp.as_anon();
select is((select status from public.pay_request_view(pg_temp.v('r3'))), 'cancelled', 'the link says it has ended');

-- Requests to matches: only your matches, at most 3 a week, never for your own event.
select pg_temp.as_user(pg_temp.u('r1'));
select throws_ok($$ select public.create_pay_request('mixer', pg_temp.type('Mixer'), null, pg_temp.match('m1', 'w1')) $$, '42501', null,
  'not to strangers');
insert into v select 'mx1', public.create_pay_request('mixer', pg_temp.type('Mixer'), null, pg_temp.match('r1', 'm1'));
reset role;
select is((select held_until from public.tickets where id = (pg_temp.req('mx1')).ticket_id), '2026-12-30 12:01+01'::timestamptz,
  'Mixers hold for 24 hours too');
select is(public.class_free(pg_temp.type('Mixer'), null), 0, 'the Mixer''s only place is held');
select lives_ok($$ insert into public.push_log (user_id, kind, payload) values (pg_temp.u('m1'), 'pay_request', '{}') $$,
  'pay_request is a push kind');
select pg_temp.as_user(pg_temp.u('m1'));
select results_eq($$ select mine, first_name, event_name, ticket_name, status from public.chat_pay_requests(pg_temp.match('r1', 'm1')) $$,
  $$ values (false, 'R1'::text, 'New Year Mixer'::text, 'Mixer Standard'::text, 'open'::text) $$, 'the match sees the request in the chat');
select is((select token from public.chat_pay_requests(pg_temp.match('r1', 'm1'))), pg_temp.v('mx1'), 'with the link to pay');
select pg_temp.as_user(pg_temp.u('w1'));
select is((select count(*)::int from public.chat_pay_requests(pg_temp.match('r1', 'm1'))), 0, 'nobody else does');
select throws_ok($$ select public.report_pay_request((pg_temp.req('mx1')).id, 'scam', null, false) $$, 'P0002', null,
  'only the person asked can report it');
select pg_temp.as_user(pg_temp.u('r1'));
select is((select mine from public.chat_pay_requests(pg_temp.match('r1', 'm1'))), true, 'the member sees it as theirs');
select public.cancel_pay_request((pg_temp.req('mx1')).id);
insert into v select 'mx2', public.create_pay_request('mixer', pg_temp.type('Mixer'), null, pg_temp.match('r1', 'm1'));
select public.cancel_pay_request((pg_temp.req('mx2')).id);
insert into v select 'mx3', public.create_pay_request('mixer', pg_temp.type('Mixer'), null, null);
select lives_ok($$ select public.send_pay_request((pg_temp.req('mx3')).id, pg_temp.match('r1', 'm1')) $$,
  'a link can be sent to a match afterwards');
select public.cancel_pay_request((pg_temp.req('mx3')).id);
select throws_ok($$ select public.create_pay_request('mixer', pg_temp.type('Mixer'), null, pg_temp.match('r1', 'm1')) $$, 'P0001', null,
  'at most 3 requests to matches a week');
select lives_ok($$ insert into v select 'mx4', public.create_pay_request('mixer', pg_temp.type('Mixer'), null, null) $$,
  'links to share elsewhere aren''t limited');
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok($$ select public.create_pay_request('event', pg_temp.type('Standard'), null, pg_temp.match('o1', 'm1')) $$, 'P0001', null,
  'never for an event you organise');

-- Paying a Mixer request issues the Mixer ticket to the member.
select pg_temp.as_anon();
select pg_temp.start('mx4', 'paymx');
select is((select subaccount from public.start_pay_request_checkout(pg_temp.v('mx4'), 'x@example.com')), null,
  'Mixers are Amor''s own: no split');
reset role;
select is(pg_temp.pay('paymx', 'charge.success:paymx'), 'issued', 'the Mixer payment is confirmed');
select results_eq($$ select user_id, status from public.tickets where id = (pg_temp.req('mx4')).ticket_id $$,
  $$ values (pg_temp.u('r1'), 'paid'::text) $$, 'the Mixer ticket is the member''s');

-- A waitlist offer: the hold lasts until the offer ends, for Pay for me and for buying (one set of hold rules).
reset role;
insert into public.waitlist (mixer_id, class_id, user_id, status, offered_until)
  select pg_temp.v('mx')::uuid, pg_temp.type('Mixer'), pg_temp.u(n), 'offered', '2026-12-29 15:01+01'
    from unnest(array['r2', 'r3']) n;
select pg_temp.as_user(pg_temp.u('r2'));
insert into v select 'offer', public.create_pay_request('mixer', pg_temp.type('Mixer'), null, null);
reset role;
select is((select held_until from public.tickets where id = (pg_temp.req('offer')).ticket_id), '2026-12-29 15:01+01'::timestamptz,
  'a Pay for me hold made from a waitlist offer ends when the offer ends');
select pg_temp.as_user(pg_temp.u('r3'));
insert into v select 'buy-offer', ticket_id from public.start_checkout(pg_temp.type('Mixer'));
reset role;
select is((select held_until from public.tickets where id = pg_temp.v('buy-offer')::uuid), '2026-12-29 15:01+01'::timestamptz,
  'and so does buying from an offer');

-- Blocked or unmatched: the card goes; the link lives on only if it was shared outside.
select pg_temp.as_user(pg_temp.u('m1'));
insert into v select 'm1', public.create_pay_request('event', pg_temp.type('Standard'), null, pg_temp.match('r1', 'm1'));
select pg_temp.as_user(pg_temp.u('r1'));
select ok(public.report_pay_request((pg_temp.req('m1')).id, 'scam', 'Asked me for money', true) is not null,
  'the person asked can report the request (and block)');
reset role;
select results_eq($$ select reported, reason, note like '%Games Night%' from public.reports where reporter = pg_temp.u('r1') $$,
  $$ values (pg_temp.u('m1'), 'scam'::text, true) $$, 'staff see which request it was');
select is((pg_temp.req('m1')).status, 'cancelled', 'a request never shared outside ends with the match');
select is(public.event_type_free(pg_temp.type('Standard')), 1, 'and frees the place');
select pg_temp.as_user(pg_temp.u('r4'));
insert into v select 'r4', public.create_pay_request('event', pg_temp.type('Standard'), null, pg_temp.match('r4', 'm2'));
select public.share_pay_request((pg_temp.req('r4')).id);
select pg_temp.as_user(pg_temp.u('m2'));
select public.block_user(pg_temp.u('r4'));
select is((select count(*)::int from public.chat_pay_requests(pg_temp.match('r4', 'm2'))), 0, 'the card is gone for the match');
reset role;
select results_eq($$ select status, match_id from public.pay_requests where token = pg_temp.v('r4') $$,
  $$ values ('open'::text, null::uuid) $$, 'a shared link still works');

select * from finish();
rollback;
