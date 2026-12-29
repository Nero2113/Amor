-- Organiser stats (organiser task 7): page views, tickets sold, earnings, check-ins and matches made. Counts only:
-- never who. The organiser and co-hosts see them; the door and everyone else don't.
begin;
select plan(45);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0171-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
-- co is a co-host and dr is on the door (neither has a profile); g1-g8 are members; o2 is another organiser.
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['o1','o2','co','dr','g1','g2','g3','g4','g5','g6','g7','g8']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
    from unnest(array['o1','o2','g1','g2','g3','g4','g5','g6','g7','g8']) n;
insert into public.organisers (user_id, name, organisation, phone, link, status) select pg_temp.u(n), 'Tobi ' || n, 'Vibes ' || n,
  '08031234567', 'https://vibes.example/' || n, 'approved' from unnest(array['o1','o2']) n;
insert into public.organiser_team (organiser, member, role) values
  (pg_temp.u('o1'), pg_temp.u('co'), 'cohost'), (pg_temp.u('o1'), pg_temp.u('dr'), 'door');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

create temp table v (k text primary key, val text);
grant select, insert on v to authenticated;
create or replace function pg_temp.v(key text) returns text language sql as $$ select val from v where k = key $$;
create or replace function pg_temp.event(n text) returns void language plpgsql as $$
declare e uuid; k uuid;
begin
  insert into public.events (organiser, name, venue, area_id, starts_at, ends_at, link, code)
  values (pg_temp.u('o1'), n, 'Bature Brewery', pg_temp.area('Victoria Island'), '2027-01-10 19:00+01', '2027-01-10 23:00+01',
          'https://vibes.example/g', public.new_event_code()) returning id into e;
  insert into v values (n, e::text);
  insert into public.event_ticket_types (event_id, name, price_kobo, places, position) values (e, 'Regular', 500000, 50, 1) returning id into k;
  insert into v values (n || ' regular', k::text);
  insert into public.event_ticket_types (event_id, name, price_kobo, places, position) values (e, 'VIP', 1000000, 50, 2) returning id into k;
  insert into v values (n || ' vip', k::text);
end $$;
select pg_temp.event('ev1');
select pg_temp.event('ev2');
-- A ticket and its payment, as checkout and apply_payment leave them.
create or replace function pg_temp.sale(who text, ev text, typ text, ticket_status text, pay_status text, kobo int)
returns void language plpgsql as $$
declare t uuid;
begin
  insert into public.event_tickets (event_id, type_id, user_id, status)
  values (pg_temp.v(ev)::uuid, pg_temp.v(ev || ' ' || typ)::uuid, pg_temp.u(who), ticket_status) returning id into t;
  insert into public.payments (reference, user_id, kind, event_ticket_id, event_id, event_type_id, mixer_name, class_name,
                               price_kobo, fee_kobo, amount_kobo, organiser_kobo, amor_kobo, status)
  values ('t171_' || who || ev, pg_temp.u(who), 'event_ticket', t, pg_temp.v(ev)::uuid, pg_temp.v(ev || ' ' || typ)::uuid, ev,
          typ, kobo, 0, kobo, kobo - kobo / 10, kobo / 10, pay_status);
end $$;
create or replace function pg_temp.stats(ev text default 'ev1') returns jsonb language sql as $$
  select public.event_stats(pg_temp.v(ev)::uuid)
$$;
create or replace function pg_temp.view(ev text default 'ev1') returns void language sql as $$
  select public.note_event_view(pg_temp.v(ev)::uuid)
$$;

-- Views: one per member per Lagos day.
select pg_temp.as_user(pg_temp.u('g1'));
select lives_ok($$ select pg_temp.view(); select pg_temp.view() $$, 'a member''s view is noted, twice over');
select pg_temp.as_user(pg_temp.u('g2'));
select pg_temp.view();
select pg_temp.view('ev2');
reset role;
select is((select count(*)::int from public.event_views where event_id = pg_temp.v('ev1')::uuid), 2, 'once per member');
select set_config('amor.now', '2026-12-28 23:30:00+00', true);   -- already the 29th in Lagos
select pg_temp.as_user(pg_temp.u('g1'));
select pg_temp.view();
reset role;
select is((select count(*)::int from public.event_views where event_id = pg_temp.v('ev1')::uuid), 3, 'again the next Lagos day');
select pg_temp.as_user(pg_temp.u('dr'));
select lives_ok($$ select pg_temp.view() $$, 'an account with no profile is ignored');
select lives_ok($$ select public.note_event_view(gen_random_uuid()) $$, 'and so is an event that doesn''t exist');
select pg_temp.as_user(pg_temp.u('g3'));
select throws_ok($$ select * from public.event_views $$, '42501', null, 'the views table is closed');
select set_config('role', 'anon', true);
select throws_ok($$ select public.note_event_view(gen_random_uuid()) $$, '42501', null, 'signed out, no views');
select throws_ok($$ select public.event_stats(gen_random_uuid()) $$, '42501', null, 'nor stats');
reset role;
select is((select count(*)::int from public.event_views where event_id = pg_temp.v('ev1')::uuid), 3, 'nothing else added');

-- The organiser's and their team's own visits don't count.
insert into public.organiser_team (organiser, member, role) values (pg_temp.u('o1'), pg_temp.u('g8'), 'door');
select pg_temp.as_user(pg_temp.u('o1'));
select pg_temp.view();
select pg_temp.as_user(pg_temp.u('g8'));
select pg_temp.view();
reset role;
select is((select count(*)::int from public.event_views where event_id = pg_temp.v('ev1')::uuid), 3,
  'the organiser and their team aren''t counted');

-- Who may see them.
select pg_temp.as_user(pg_temp.u('o1'));
select is(pg_temp.stats() ->> 'views', '3', 'the organiser sees the views');
select is(pg_temp.stats() -> 'types', '[{"name": "Regular", "sold": 0}, {"name": "VIP", "sold": 0}]'::jsonb, 'no sales yet');
select is(pg_temp.stats() ->> 'earnings_kobo', '0', 'nothing earned yet');
select pg_temp.as_user(pg_temp.u('co'));
select is(pg_temp.stats() ->> 'views', '3', 'a co-host sees them');
select pg_temp.as_user(pg_temp.u('dr'));
select throws_ok($$ select pg_temp.stats() $$, '42501', null, 'the door doesn''t');
select pg_temp.as_user(pg_temp.u('o2'));
select throws_ok($$ select pg_temp.stats() $$, '42501', null, 'nor another organiser');
select pg_temp.as_user(pg_temp.u('g1'));
select throws_ok($$ select pg_temp.stats() $$, '42501', null, 'nor a member');
reset role;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
values (pg_temp.u('co'), 'Co', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'banned');
select pg_temp.as_user(pg_temp.u('co'));
select throws_ok($$ select pg_temp.stats() $$, '42501', null, 'nor a banned co-host');

-- Sales and earnings: paid tickets and paid payments only.
reset role;
select pg_temp.sale('g1', 'ev1', 'regular', 'paid', 'paid', 500000);
select pg_temp.sale('g2', 'ev1', 'regular', 'paid', 'paid', 400000);   -- with a promo, or paid for by someone else
select pg_temp.sale('g3', 'ev1', 'vip', 'paid', 'paid', 1000000);
select pg_temp.sale('g4', 'ev1', 'vip', 'refunded', 'refunded', 1000000);
select pg_temp.sale('g5', 'ev1', 'vip', 'refunded', 'refund_pending', 1000000);
select pg_temp.sale('g6', 'ev1', 'regular', 'held', 'initiated', 500000);
select pg_temp.sale('g1', 'ev2', 'vip', 'paid', 'paid', 1000000);
select pg_temp.as_user(pg_temp.u('o1'));
select is(pg_temp.stats() -> 'types', '[{"name": "Regular", "sold": 2}, {"name": "VIP", "sold": 1}]'::jsonb, 'sold per type');
select is(pg_temp.stats() ->> 'earnings_kobo', '1710000', 'the organiser''s 90% of what''s paid and not refunded');

-- Check-ins and matches: four checked in is too few to show matches.
reset role;
insert into public.checkins (event_id, user_id, at)
  select pg_temp.v('ev1')::uuid, pg_temp.u(n), '2027-01-10 19:30+01' from unnest(array['g1','g2','g3','g4']) n;
insert into public.matches (user_a, user_b, created_at)
  select least(pg_temp.u(a), pg_temp.u(b)), greatest(pg_temp.u(a), pg_temp.u(b)), at::timestamptz
    from (values ('g1', 'g2', '2027-01-10 19:00+01'),      -- at the start
                 ('g3', 'g4', '2027-01-17 23:00+01'),      -- 7 days after the end
                 ('g1', 'g3', '2027-01-10 18:59:59+01'),   -- before the start
                 ('g2', 'g4', '2027-01-17 23:00:01+01'),   -- too late
                 ('g1', 'g6', '2027-01-10 20:00+01'),      -- g6 didn't check in
                 ('g7', 'g8', '2027-01-10 20:00+01')) x(a, b, at);   -- neither did these
select set_config('amor.now', '2027-01-10 22:00:00+01', true);
select pg_temp.as_user(pg_temp.u('o1'));
select is(pg_temp.stats() -> 'checkins', 'null'::jsonb, 'check-ins wait for the event to end, as in Studio');
reset role;
insert into public.checkins (event_id, user_id, at) values (pg_temp.v('ev1')::uuid, pg_temp.u('g5'), '2027-01-10 19:30+01');
select pg_temp.as_user(pg_temp.u('o1'));
select is(pg_temp.stats() -> 'matches', 'null'::jsonb, 'and so do matches, five checked in or not');
reset role;
delete from public.checkins where user_id = pg_temp.u('g5');
select set_config('amor.now', '2027-01-18 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('o1'));
select is(pg_temp.stats() ->> 'checkins', '4', 'check-ins');
select is(pg_temp.stats() -> 'matches', 'null'::jsonb, 'no match count under 5 check-ins');
reset role;
insert into public.checkins (event_id, user_id, at) values (pg_temp.v('ev1')::uuid, pg_temp.u('g5'), '2027-01-10 19:30+01');
select pg_temp.as_user(pg_temp.u('o1'));
select is(pg_temp.stats() ->> 'checkins', '5', 'five');
select is(pg_temp.stats() ->> 'matches', '2', 'matches between two who checked in, from the start to a week after');
select is(pg_temp.stats('ev2') -> 'matches', 'null'::jsonb, 'another event counts its own');

-- Counts only.
select results_eq($$ select k from jsonb_object_keys(pg_temp.stats()) k order by 1 $$,
  $$ values ('checkins'), ('earnings_kobo'), ('matches'), ('types'), ('views') $$, 'these numbers and nothing else');
select unalike(pg_temp.stats()::text, '%00000000-0000-0000-0171-%', 'never a member''s id');

-- Co-hosts keep an ended event for 30 days, marked past, for its numbers. The door doesn't.
reset role;
update public.profiles set status = 'active' where id = pg_temp.u('co');
create or replace function pg_temp.mine() returns text language sql as $$
  select coalesce(string_agg((x ->> 'name') || ':' || (x ->> 'past'), ',' order by n), '')
    from public.my_teams() t, jsonb_array_elements(t.events) with ordinality j(x, n)
$$;
select set_config('amor.now', '2027-01-11 00:00:00+01', true);
select pg_temp.as_user(pg_temp.u('co'));
select matches(pg_temp.mine(), '^ev[12]:false,ev[12]:false$', 'not past until the door closes');
select set_config('amor.now', '2027-01-11 00:00:01+01', true);
select matches(pg_temp.mine(), '^ev[12]:true,ev[12]:true$', 'then past, for the co-host');
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.mine(), '', 'and gone for the door');
select set_config('amor.now', '2027-02-09 23:00:00+01', true);
select pg_temp.as_user(pg_temp.u('co'));
select matches(pg_temp.mine(), '^ev[12]:true,ev[12]:true$', 'still there 30 days after the end');
select set_config('amor.now', '2027-02-09 23:00:01+01', true);
select is(pg_temp.mine(), '', 'then gone');

-- A buyer erasing their account takes their ticket, not the organiser's numbers. Through the real checkout and
-- Pay for me.
reset role;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
select public.save_payout_recipient(pg_temp.u('o1'), 'RCP_o1', 'Test Bank', 'TEST ACCOUNT', '6789');
select pg_temp.event('ev3');
select pg_temp.as_user(pg_temp.u('g6'));
insert into v select 'buy', reference from public.start_event_checkout(pg_temp.v('ev3 regular')::uuid);
select pg_temp.as_user(pg_temp.u('g7'));
insert into v select 'token', public.create_pay_request('event', pg_temp.v('ev3 vip')::uuid, null, null);
insert into v select 'payfor', reference from public.start_pay_request_checkout(pg_temp.v('token'), 'payer@example.com');
reset role;
select public.apply_payment(reference, amount_kobo, 'NGN', 1000, 'k171' || reference) from public.payments
 where reference in (pg_temp.v('buy'), pg_temp.v('payfor'));
select is((select count(*)::int from public.payments where event_id = pg_temp.v('ev3')::uuid and status = 'paid'
            and event_type_id in (pg_temp.v('ev3 regular')::uuid, pg_temp.v('ev3 vip')::uuid)), 2,
  'checkout and Pay for me record the event and ticket type on the payment');
select pg_temp.as_user(pg_temp.u('o1'));
insert into v select 'before', (pg_temp.stats('ev3') - 'views')::text;
select is(pg_temp.stats('ev3') ->> 'earnings_kobo', '1350000', '90% of both');
reset role;
-- Only because this test is one transaction: Postgres then rechecks a payment's request link part-way through the
-- erasure. With the rows committed, as they are in use, erasing alone works.
delete from public.pay_requests where requester = pg_temp.u('g7');
delete from auth.users where id in (pg_temp.u('g6'), pg_temp.u('g7'));
select is_empty($$ select 1 from public.event_tickets where event_id = pg_temp.v('ev3')::uuid $$, 'their tickets are gone');
select pg_temp.as_user(pg_temp.u('o1'));
select is((pg_temp.stats('ev3') - 'views')::text, pg_temp.v('before'), 'sold and earnings stay');

-- Cancelling refunds every paid payment, the erased buyers' too: Paystack sends it back to the card that paid.
reset role;
select is((select count(*)::int from public.payments where event_id = pg_temp.v('ev3')::uuid and status = 'paid'), 2,
  'erasing an account refunds nothing by itself');
select pg_temp.as_user(pg_temp.u('g5'));
insert into v select 'stays', reference from public.start_event_checkout(pg_temp.v('ev3 regular')::uuid);
reset role;
select public.apply_payment(pg_temp.v('stays'), (select amount_kobo from public.payments where reference = pg_temp.v('stays')),
  'NGN', 1000, 'k171stays');
select pg_temp.as_user(pg_temp.u('o1'));
select public.organiser_cancel_event(pg_temp.v('ev3')::uuid);
select is(pg_temp.stats('ev3') ->> 'earnings_kobo', '0', 'a cancelled event earns nothing');
select is(pg_temp.stats('ev3') -> 'types', '[{"name": "Regular", "sold": 0}, {"name": "VIP", "sold": 0}]'::jsonb,
  'and has sold nothing');
reset role;
select results_eq($$ select status, count(*)::int from public.payments where event_id = pg_temp.v('ev3')::uuid group by 1 $$,
  $$ values ('refund_pending', 3) $$, 'all three payments are to be refunded');
select is((select count(*)::int from public.refunds_due() d join public.payments p using (reference)
            where p.event_id = pg_temp.v('ev3')::uuid), 3, 'each once');
select is((select status from public.event_tickets where event_id = pg_temp.v('ev3')::uuid and user_id = pg_temp.u('g5')),
  'refunded', 'and the ticket that''s left is marked refunded');

-- The same when the event goes with its organiser's account.
select pg_temp.event('ev4');
select pg_temp.sale('g4', 'ev4', 'regular', 'paid', 'paid', 500000);
delete from auth.users where id = pg_temp.u('g4');
delete from public.events where id = pg_temp.v('ev4')::uuid;
select is((select status from public.payments where reference = 't171_g4ev4'), 'refund_pending',
  'an erased buyer is refunded when the event is deleted');

select * from finish();
rollback;
