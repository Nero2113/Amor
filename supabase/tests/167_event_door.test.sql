-- Door scanning (organiser task 6): the organiser and their team scan ticket QRs; a scan is a check-in; only paid
-- tickets, only in the check-in window, and only so many wrong codes an hour.
begin;
select plan(59);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0167-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
-- co is a co-host and dr is on the door (neither has a profile); g1-g6 hold tickets; a1 is a stranger.
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['o1','o2','co','dr','a1','g1','g2','g3','g4','g5','g6']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
    from unnest(array['o1','a1','g1','g2','g3','g4','g5','g6']) n;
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
grant select on v to authenticated;
create or replace function pg_temp.v(key text) returns text language sql as $$ select val from v where k = key $$;
create or replace function pg_temp.event(n text, org text) returns void language plpgsql as $$
declare e uuid; k uuid;
begin
  insert into public.events (organiser, name, venue, area_id, starts_at, ends_at, link, code)
  values (pg_temp.u(org), n, 'Bature Brewery', pg_temp.area('Victoria Island'), '2027-01-10 19:00+01', '2027-01-10 23:00+01',
          'https://vibes.example/g', public.new_event_code()) returning id into e;
  insert into public.event_ticket_types (event_id, name, price_kobo, places) values (e, 'VIP', 500000, 50) returning id into k;
  insert into v values (n, e::text), (n || ' type', k::text), (n || ' code', (select code from public.events where id = e));
end $$;
select pg_temp.event('ev1', 'o1');
select pg_temp.event('ev2', 'o2');
create or replace function pg_temp.ticket(who text, ev text, st text) returns void language plpgsql as $$
declare t text;
begin
  insert into public.event_tickets (event_id, type_id, user_id, status, held_until)
  values (pg_temp.v(ev)::uuid, pg_temp.v(ev || ' type')::uuid, pg_temp.u(who), st,
          case when st = 'held' then '2027-01-11 12:00+01'::timestamptz end)
  returning qr_token into t;
  insert into v values (who || ' ' || ev, t);
end $$;
select pg_temp.ticket('g1', 'ev1', 'paid');
select pg_temp.ticket('g2', 'ev1', 'paid');
select pg_temp.ticket('g3', 'ev1', 'held');
select pg_temp.ticket('g4', 'ev1', 'refunded');
select pg_temp.ticket('g5', 'ev1', 'removed');
select pg_temp.ticket('g6', 'ev1', 'paid');
select pg_temp.ticket('g1', 'ev2', 'paid');
create or replace function pg_temp.scan(tok text, ev text default 'ev1') returns text language sql as $$
  select concat_ws('|', s.result, s.first_name, s.ticket_name)
    from public.scan_event_ticket(pg_temp.v(ev)::uuid, coalesce(pg_temp.v(tok), tok)) s
$$;

-- The window: from an hour before the start to an hour after the end.
select set_config('amor.now', '2027-01-10 17:59:59+01', true);
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.scan('g1 ev1'), 'not_open', 'not before an hour ahead of the start');
select results_eq(format($$ select name from public.event_door(%L) $$, pg_temp.v('ev1')), $$ values ('ev1') $$,
  'the team sees the door page''s event');
reset role;
select is_empty($$ select * from public.checkins where event_id = pg_temp.v('ev1')::uuid $$, 'no check-in yet');
select set_config('amor.now', '2027-01-10 18:00:00+01', true);

-- The door scans.
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.scan('g1 ev1'), 'ok|G1|VIP', 'the door lets a paid ticket in, with the first name');
select is(pg_temp.scan('g1 ev1'), 'already|G1|VIP', 'a ticket scans once');
select is(pg_temp.scan('  ' || upper(pg_temp.v('g2 ev1')) || ' '), 'ok|G2|VIP', 'typed with spaces or capitals');
reset role;
select results_eq($$ select scanned_at, scanned_by from public.event_tickets where qr_token = pg_temp.v('g1 ev1') $$,
  $$ values ('2027-01-10 18:00:00+01'::timestamptz, pg_temp.u('dr')) $$, 'when and who');
select is((select count(*)::int from public.checkins where event_id = pg_temp.v('ev1')::uuid), 2, 'a scan is a check-in');

-- Only paid tickets; another event's ticket names no one.
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.scan('g3 ev1'), 'unknown', 'a held ticket');
select is(pg_temp.scan('g4 ev1'), 'unknown', 'a refunded ticket');
select is(pg_temp.scan('g5 ev1'), 'unknown', 'a removed ticket');
select is(pg_temp.scan('nonsense'), 'unknown', 'a made-up code');
select is(pg_temp.scan('g1 ev2'), 'wrong_event', 'another event''s ticket');

-- Someone already checked in by code scans without a fuss.
select pg_temp.as_user(pg_temp.u('g6'));
select is((select result from public.check_in(pg_temp.v('ev1 code'))), 'ok', 'checked in with the code');
select pg_temp.as_user(pg_temp.u('o1'));
select is(pg_temp.scan('g6 ev1'), 'ok|G6|VIP', 'the organiser scans them too');
select pg_temp.as_user(pg_temp.u('co'));
select is(pg_temp.scan('g6 ev1'), 'already|G6|VIP', 'and so can a co-host');
reset role;
select is((select count(*)::int from public.checkins where event_id = pg_temp.v('ev1')::uuid), 3, 'one check-in each');

-- Nobody else.
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select pg_temp.scan('g1 ev1') $$, '42501', null, 'strangers can''t scan');
select is_empty(format($$ select * from public.event_door(%L) $$, pg_temp.v('ev1')), 'or see the door');
select pg_temp.as_user(pg_temp.u('g1'));
select throws_ok($$ select pg_temp.scan('g1 ev1') $$, '42501', null, 'nor the holder');
select pg_temp.as_user(pg_temp.u('dr'));
select throws_ok($$ select pg_temp.scan('g1 ev2', 'ev2') $$, '42501', null, 'the door of one organiser only');
select throws_ok($$ select * from public.door_tries $$, '42501', null, 'the tries table is closed');
select set_config('role', 'anon', true);
select throws_ok($$ select public.scan_event_ticket(gen_random_uuid(), 'x') $$, '42501', null, 'signed out, nothing');
reset role;

-- A helper who is removed or blocked can't scan.
delete from public.organiser_team where member = pg_temp.u('co');
select pg_temp.as_user(pg_temp.u('co'));
select throws_ok($$ select pg_temp.scan('g2 ev1') $$, '42501', null, 'removed mid-event: no more scanning');
reset role;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
values (pg_temp.u('dr'), 'Dr', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'banned');
select pg_temp.as_user(pg_temp.u('dr'));
select throws_ok($$ select pg_temp.scan('g2 ev1') $$, '42501', null, 'a banned helper can''t scan');
reset role;
update public.profiles set status = 'active' where id = pg_temp.u('dr');

-- "You were both at": after the event, two people scanned in.
select set_config('amor.now', '2027-01-11 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('g1'));
select is(public.both_at(pg_temp.u('g2')), 'ev1', 'scanned people were both there');

-- Ten wrong codes in an hour pause that scanner, not the others.
reset role;
select set_config('amor.now', '2027-01-10 20:00:00+01', true);
delete from public.door_tries;
select pg_temp.as_user(pg_temp.u('dr'));
select is((select count(*)::int from generate_series(1, 9) i where pg_temp.scan('guess' || i) = 'unknown'), 9, 'nine wrong');
select is(pg_temp.scan('g2 ev1'), 'already|G2|VIP', 'still scanning');
select is(pg_temp.scan('g1 ev2'), 'wrong_event', 'another event''s real ticket isn''t a guess');
select is(pg_temp.scan('guess10'), 'unknown', 'ten');
select is(pg_temp.scan('g2 ev1'), 'paused', 'paused, even for a good code');
select pg_temp.as_user(pg_temp.u('o1'));
select is(pg_temp.scan('g2 ev1'), 'already|G2|VIP', 'the others carry on');
reset role;
select set_config('amor.now', '2027-01-10 21:00:01+01', true);
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.scan('g2 ev1'), 'already|G2|VIP', 'back after an hour');

-- The end of the window; the team still sees the event while it's open.
reset role;
select set_config('amor.now', '2027-01-11 00:00:00+01', true);
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.scan('g2 ev1'), 'already|G2|VIP', 'open until an hour after the end');
select is((select jsonb_array_length(events) from public.my_teams()), 1, 'and still listed for the team');
reset role;
select set_config('amor.now', '2027-01-11 00:00:01+01', true);
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.scan('g2 ev1'), 'not_open', 'closed after that');
select is((select jsonb_array_length(events) from public.my_teams()), 0, 'and off the team''s list');

-- Banned and suspended holders are turned away: no name, not marked scanned, no check-in (as at Amor's mixers).
reset role;
select set_config('amor.now', '2027-01-10 20:00:00+01', true);
delete from public.door_tries;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['b1','s1','s2','h1','h2','h3','ad']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
    from unnest(array['b1','s1','s2','h1','h2','h3']) n;
select pg_temp.ticket(n, 'ev1', 'paid') from unnest(array['b1','s1','s2','h1','h2']) n;
select pg_temp.ticket('h3', 'ev1', 'held');
update public.profiles set status = 'banned' where id = pg_temp.u('b1');
update public.profiles set suspended_until = '2027-02-01' where id = pg_temp.u('s1');
update public.profiles set suspended_until = '2027-01-01' where id = pg_temp.u('s2');
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.scan('b1 ev1'), 'refused', 'a banned holder is turned away, unnamed');
select is(pg_temp.scan('s1 ev1'), 'refused', 'and a suspended one');
select is(pg_temp.scan('s2 ev1'), 'ok|S2|VIP', 'a suspension that has ended is over');
reset role;
select is_empty($$ select 1 from public.event_tickets where user_id in (pg_temp.u('b1'), pg_temp.u('s1')) and scanned_at is not null $$,
  'their tickets aren''t marked scanned');
select is_empty($$ select 1 from public.checkins where user_id in (pg_temp.u('b1'), pg_temp.u('s1')) $$, 'and no check-in');
select is_empty($$ select 1 from public.door_tries $$, 'a refusal isn''t a wrong code');

-- The 8-character code printed under the QR: this event's tickets only.
create or replace function pg_temp.set_token(who text, ev text, head text) returns void language plpgsql as $$
begin
  update public.event_tickets set qr_token = head || substr(md5(who || ev), 1, 32) || substr(md5(ev || who), 1, 24)
   where user_id = pg_temp.u(who) and event_id = pg_temp.v(ev)::uuid;
end $$;
select pg_temp.set_token('h1', 'ev1', 'abcd1234');
select pg_temp.set_token('h2', 'ev1', 'deadbeef');
select pg_temp.set_token('h3', 'ev1', 'deadbeef');
select pg_temp.set_token('b1', 'ev1', '0000bad1');
select pg_temp.set_token('g1', 'ev2', 'feedc0de');
select pg_temp.set_token('g4', 'ev1', 'cafe0004');
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.scan(' ABCD 1234 '), 'ok|H1|VIP', 'the printed code lets them in');
select is(pg_temp.scan('abcd1234'), 'already|H1|VIP', 'once');
select is(pg_temp.scan('0000 BAD1'), 'refused', 'a banned holder''s printed code too');
select is(pg_temp.scan('DEAD BEEF'), 'unknown', 'two tickets starting alike: neither');
select is(pg_temp.scan('FEED C0DE'), 'unknown', 'another event''s printed code');
select is(pg_temp.scan('CAFE 0004'), 'unknown', 'a refunded ticket''s printed code');
select is(pg_temp.scan('abcd123'), 'unknown', 'seven characters aren''t enough');
select is(pg_temp.scan('abcd12345'), 'unknown', 'nor nine a code');
reset role;
select is((select count(*)::int from public.door_tries), 5, 'each a wrong try');

-- Old tries are cleared out as new ones come in.
insert into public.door_tries (user_id, at) values (pg_temp.u('co'), '2027-01-09 19:00+01');
select pg_temp.as_user(pg_temp.u('dr'));
select is(pg_temp.scan('nope'), 'unknown', 'another wrong one');
reset role;
select is_empty($$ select 1 from public.door_tries where at < '2027-01-09 20:00+01' $$, 'tries over a day old are pruned');

-- Amor's mixer door reads the printed code too.
insert into public.staff (user_id, role) values (pg_temp.u('ad'), 'admin');
do $$
declare m uuid; c uuid; n text;
begin
  insert into public.mixers (name, venue, area_id, starts_at, ends_at, general_sale_at)
  values ('Mixer', 'Venue', pg_temp.area('Yaba'), '2027-01-10 19:00+01', '2027-01-10 23:00+01', '2026-12-01') returning id into m;
  insert into public.mixer_classes (mixer_id, name, price_kobo, places) values (m, 'Std', 500000, 50) returning id into c;
  foreach n in array array['h1','h2','h3','b1'] loop
    insert into public.tickets (mixer_id, class_id, user_id, status, qr_token)
    values (m, c, pg_temp.u(n), 'paid',
            case n when 'h1' then 'abcd1234' when 'b1' then '0000bad1' else 'deadbeef' end || md5(n) || substr(md5(n), 1, 24));
  end loop;
  insert into v values ('mx', m::text);
end $$;
create or replace function pg_temp.mscan(tok text) returns text language sql as $$
  select concat_ws('|', s.result, s.first_name, s.class_name) from public.admin_scan(pg_temp.v('mx')::uuid, tok) s
$$;
select pg_temp.as_user(pg_temp.u('ad'));
select is(pg_temp.mscan('ABCD 1234'), 'ok|H1|Std', 'the mixer door takes the printed code');
select is(pg_temp.mscan('abcd1234' || md5('h1') || substr(md5('h1'), 1, 24)), 'used|H1|Std', 'and still the full one');
select is(pg_temp.mscan('dead beef'), 'wrong', 'two alike: neither');
select is(pg_temp.mscan('0000 bad1'), 'refused', 'refused as before');

-- A cancelled event has no door.
reset role;
select set_config('amor.now', '2027-01-10 20:00:00+01', true);
update public.events set status = 'cancelled' where id = pg_temp.v('ev1')::uuid;
select pg_temp.as_user(pg_temp.u('o1'));
select is(pg_temp.scan('g2 ev1'), 'not_open', 'cancelled: nobody scans in');

select * from finish();
rollback;
