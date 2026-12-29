-- Door team (organiser task 5): organisers add existing Amor accounts as door or co-host; who can scan, edit and see
-- stats; adding by email never says whether an account exists; 10 per organiser; leaving; Pay for me.
begin;
select plan(59);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0166-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['o1','o2','co','dr','a1','x1']) n;
insert into auth.users (id, email) select pg_temp.u('m' || i), 'm' || i || '@test.amor' from generate_series(1, 10) i;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
    from unnest(array['o1','co','dr','a1']) n;
insert into public.organisers (user_id, name, organisation, phone, link, status) select pg_temp.u(n), 'Tobi ' || n, 'Vibes ' || n,
  '08031234567', 'https://vibes.example/' || n, 'approved' from unnest(array['o1','o2']) n;
select public.save_payout_recipient(pg_temp.u('o1'), 'RCP_o1', 'Test Bank', 'TEST ACCOUNT', '6789');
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
-- As the database owner: what each person may do with an event.
create or replace function pg_temp.can(who text, ev text) returns text language sql as $$
  select concat_ws(',', case when public.can_run_event(pg_temp.v(ev)::uuid, pg_temp.u(who), 'scan') then 'scan' end,
    case when public.can_run_event(pg_temp.v(ev)::uuid, pg_temp.u(who), 'edit') then 'edit' end,
    case when public.can_run_event(pg_temp.v(ev)::uuid, pg_temp.u(who), 'stats') then 'stats' end)
$$;

select pg_temp.as_user(pg_temp.u('o1'));
insert into v select 'ev1', public.organiser_save_event(null, pg_temp.ev());
select public.save_ticket_types(pg_temp.v('ev1')::uuid, '[{"name": "Standard", "price_kobo": 500000, "places": 50}]');
insert into v select 'type', (public.organiser_ticket_setup(pg_temp.v('ev1')::uuid) -> 'types' -> 0 ->> 'id');
select pg_temp.as_user(pg_temp.u('o2'));
insert into v select 'ev2', public.organiser_save_event(null, pg_temp.ev('{"name": "Brunch"}'));

-- Adding: organisers only; the same answer whether or not the email has an account.
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select public.add_team_member('dr@test.amor', 'door') $$, '42501', null, 'members can''t add a team');
select throws_ok($$ select * from public.organiser_team_list() $$, '42501', null, 'or list one');
select throws_ok($$ select * from public.organiser_team $$, '42501', null, 'the table is closed');
select throws_ok(format($$ select public.can_run_event(%L, %L, 'scan') $$, pg_temp.v('ev1'), pg_temp.u('a1')),
  '42501', null, 'and the permission helper is internal');
select pg_temp.as_user(pg_temp.u('o1'));
select is((select public.add_team_member('nobody@test.amor', 'door')::text), '', 'an unknown email gets the usual answer');
select is_empty($$ select * from public.organiser_team_list() $$, 'and nothing is added');
select is((select public.add_team_member('o1@test.amor', 'door')::text), '', 'your own email gets the usual answer');
select is_empty($$ select * from public.organiser_team_list() $$, 'and you''re not on your own team');
select throws_ok($$ select public.add_team_member('dr@test.amor', 'boss') $$, '23514', null, 'door or co-host only');
select throws_ok($$ select public.add_team_member('not an email', 'door') $$, '23514', null, 'a real-looking email');
select is((select public.add_team_member('  DR@Test.Amor ', 'door')::text), '', 'an account is added, whatever the case');
select public.add_team_member('co@test.amor', 'door');
select public.add_team_member('co@test.amor', 'cohost');
select results_eq($$ select email, role from public.organiser_team_list() order by email $$,
  $$ values ('co@test.amor', 'cohost'), ('dr@test.amor', 'door') $$, 'adding again changes the role');

-- Who can do what.
reset role;
select is(pg_temp.can('o1', 'ev1'), 'scan,edit,stats', 'the organiser can do everything');
select is(pg_temp.can('co', 'ev1'), 'scan,edit,stats', 'so can a co-host');
select is(pg_temp.can('dr', 'ev1'), 'scan', 'the door only scans');
select is(pg_temp.can('a1', 'ev1'), '', 'anyone else, nothing');
select is(pg_temp.can('co', 'ev2'), '', 'a co-host of one organiser has nothing on another''s');
select is(public.can_run_event(pg_temp.v('ev1')::uuid, pg_temp.u('o1'), 'pay'), false, 'an unknown need is refused');
select is(public.can_run_event(pg_temp.v('ev1')::uuid, null, 'scan'), false, 'and nobody');

-- What a member of the team sees.
select pg_temp.as_user(pg_temp.u('dr'));
select results_eq($$ select organisation, role, jsonb_array_length(events), events -> 0 ->> 'name' from public.my_teams() $$,
  $$ values ('Vibes o1', 'door', 1, 'Games Night') $$, 'the team and its coming events');
select ok((select not (events -> 0 ? 'code') from public.my_teams()), 'never the check-in code');
select pg_temp.as_user(pg_temp.u('a1'));
select is_empty($$ select * from public.my_teams() $$, 'no teams for anyone else');

-- Editing: co-hosts can, the door can't.
select pg_temp.as_user(pg_temp.u('dr'));
select throws_ok(format($$ select public.organiser_save_event(%L, pg_temp.ev()) $$, pg_temp.v('ev1')),
  '42501', null, 'the door can''t edit');
select throws_ok(format($$ select public.organiser_cancel_event(%L) $$, pg_temp.v('ev1')), '42501', null, 'or cancel');
select throws_ok(format($$ select public.organiser_new_code(%L) $$, pg_temp.v('ev1')), '42501', null, 'or change the code');
select throws_ok(format($$ select public.save_ticket_types(%L, '[]') $$, pg_temp.v('ev1')), '42501', null, 'or the tickets');
select throws_ok(format($$ select public.save_promos(%L, '[]') $$, pg_temp.v('ev1')), '42501', null, 'or promo codes');
select throws_ok(format($$ select public.organiser_ticket_setup(%L) $$, pg_temp.v('ev1')), '42501', null, 'or see them');
select pg_temp.as_user(pg_temp.u('co'));
select lives_ok(format($$ select public.organiser_save_event(%L, pg_temp.ev('{"name": "Games Night II"}')) $$, pg_temp.v('ev1')),
  'a co-host edits the event');
select lives_ok(format($$ select public.save_promos(%L, '[{"code": "LAGOS20", "percent_off": 20}]') $$, pg_temp.v('ev1')),
  'its promo codes');
select lives_ok(format($$ select public.save_ticket_types(%L, jsonb_build_array(jsonb_build_object('id', %L,
  'name', 'Standard', 'price_kobo', 500000, 'places', 60))) $$, pg_temp.v('ev1'), pg_temp.v('type')), 'its tickets');
select lives_ok(format($$ select public.organiser_ticket_setup(%L) $$, pg_temp.v('ev1')), 'and sees the setup');
select lives_ok(format($$ select public.organiser_new_code(%L) $$, pg_temp.v('ev1')), 'and changes the code');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev()) $$, '42501', null,
  'but can''t create events in the organiser''s name');
select throws_ok(format($$ select public.organiser_cancel_event(%L) $$, pg_temp.v('ev1')), '42501', null,
  'a co-host can''t cancel');
select results_eq($$ select events -> 0 ->> 'category', (events -> 0 ->> 'area_id')::int, events -> 0 ->> 'link' from public.my_teams() $$,
  $$ values ('other', pg_temp.area('Victoria Island'), 'https://vibes.example/g') $$, 'my_teams has what the event editor needs');
select throws_ok(format($$ select public.organiser_save_event(%L, pg_temp.ev()) $$, pg_temp.v('ev2')),
  '42501', null, 'or touch another organiser''s');

-- Pay for me is refused for anyone who helps run the event, door included.
select pg_temp.as_user(pg_temp.u('dr'));
select throws_ok(format($$ select public.create_pay_request('event', %L) $$, pg_temp.v('type')),
  'P0001', 'your own event', 'the door can''t ask someone to pay');
select pg_temp.as_user(pg_temp.u('co'));
select throws_ok(format($$ select public.create_pay_request('event', %L) $$, pg_temp.v('type')),
  'P0001', 'your own event', 'nor a co-host');
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok(format($$ select public.create_pay_request('event', %L) $$, pg_temp.v('type')), 'anyone else still can');
-- Joining the team after making a request: it can't then be sent to a match.
reset role;
insert into v select 'req', id from public.pay_requests where requester = pg_temp.u('a1');
insert into public.matches (user_a, user_b) values (least(pg_temp.u('a1'), pg_temp.u('dr')), greatest(pg_temp.u('a1'), pg_temp.u('dr')));
insert into v select 'match', id from public.matches where pg_temp.u('a1') in (user_a, user_b);
select pg_temp.as_user(pg_temp.u('o1'));
select public.add_team_member('a1@test.amor', 'door');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok(format($$ select public.send_pay_request(%L, %L) $$, pg_temp.v('req'), pg_temp.v('match')),
  'P0001', 'your own event', 'nor send one made before joining');
select lives_ok($$ select public.leave_team(pg_temp.u('o1')) $$, 'people can leave');
select is_empty($$ select * from public.my_teams() $$, 'and it''s gone');
select throws_ok($$ select public.leave_team(pg_temp.u('o1')) $$, 'P0002', null, 'once');

-- A banned or suspended helper can do nothing; the access comes back when the suspension ends.
reset role;
update public.profiles set suspended_until = '2027-01-01 00:00+01' where id = pg_temp.u('co');
select is(pg_temp.can('co', 'ev1'), '', 'a suspended helper has no access');
select pg_temp.as_user(pg_temp.u('co'));
select is_empty($$ select * from public.my_teams() $$, 'and no team listed');
reset role;
update public.profiles set suspended_until = '2026-12-01 00:00+01' where id = pg_temp.u('co');
select is(pg_temp.can('co', 'ev1'), 'scan,edit,stats', 'until the suspension ends');
update public.profiles set status = 'banned', suspended_until = null where id = pg_temp.u('co');
select is(pg_temp.can('co', 'ev1'), '', 'a banned helper has no access');
update public.profiles set status = 'active' where id = pg_temp.u('co');

-- Removed: access goes at once.
select pg_temp.as_user(pg_temp.u('o2'));
select throws_ok($$ select public.remove_team_member(pg_temp.u('co')) $$, 'P0002', null, 'only from your own team');
select pg_temp.as_user(pg_temp.u('o1'));
select lives_ok($$ select public.remove_team_member(pg_temp.u('co')) $$, 'the organiser removes a co-host');
select pg_temp.as_user(pg_temp.u('co'));
select throws_ok(format($$ select public.organiser_save_event(%L, pg_temp.ev()) $$, pg_temp.v('ev1')),
  '42501', null, 'who can''t edit any more');
reset role;
select is(pg_temp.can('co', 'ev1'), '', 'or scan');

-- At most 10.
select pg_temp.as_user(pg_temp.u('o1'));
select public.add_team_member('m' || i || '@test.amor', 'door') from generate_series(1, 9) i;
select is((select count(*)::int from public.organiser_team_list()), 10, '10 people');
select throws_ok($$ select public.add_team_member('m10@test.amor', 'door') $$, 'P0001', null, 'not an eleventh');
select throws_ok($$ select public.add_team_member('nobody@test.amor', 'door') $$, 'P0001', null,
  'and an unknown email hears the same');
select lives_ok($$ select public.add_team_member('m1@test.amor', 'cohost') $$, 'a role can still change');

-- The organiser is removed: their team can do nothing.
reset role;
update public.organisers set status = 'removed', reason = 'test' where user_id = pg_temp.u('o1');
select is(pg_temp.can('m1', 'ev1'), '', 'nothing once the organiser is removed');
select pg_temp.as_user(pg_temp.u('dr'));
select is_empty($$ select * from public.my_teams() $$, 'and the team is no longer listed');

reset role;
delete from auth.users where id = pg_temp.u('dr');
select is((select count(*)::int from public.organiser_team where member = pg_temp.u('dr')), 0, 'erasing an account leaves no team row');

select * from finish();
rollback;
