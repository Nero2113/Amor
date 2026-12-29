-- Phase 7B, task 7: moving city goes through support. Members can't change their own city once onboarded.
begin;
select plan(24);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000128' || n)::uuid $$;
create or replace function pg_temp.area(c text, n text) returns int language sql as $$ select id from public.areas where city_id = c and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1','e1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('lagos', 'Ikeja'), 'active'),
  (pg_temp.u('c1'), 'Chika', '1996-01-01', 'woman', '{men}', 'elsewhere', null, 'active'),
  (pg_temp.u('e1'), 'Efe', '1996-01-01', 'woman', '{men}', 'lagos', null, 'onboarding');
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'moderator');
insert into public.matches (id, user_a, user_b, first_message_at) values (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'), now());
insert into public.messages (match_id, sender, kind, body) values (pg_temp.u('f1'), pg_temp.u('b1'), 'text', 'Hey Ada');
insert into public.mixers (id, name, venue, area_id, starts_at, ends_at) values
  (pg_temp.u('aa'), 'Lagos Mixer', 'The Garden Room', pg_temp.area('lagos', 'Ikoyi'), now() + interval '3 days', now() + interval '3 days 4 hours');
insert into public.mixer_classes (id, mixer_id, name, price_kobo, places) values (pg_temp.u('ab'), pg_temp.u('aa'), 'Standard', 1000000, 50);
insert into public.tickets (mixer_id, class_id, user_id, status, paid_at) values (pg_temp.u('aa'), pg_temp.u('ab'), pg_temp.u('a1'), 'paid', now());
insert into public.plus_memberships (user_id, ends_at) values (pg_temp.u('a1'), now() + interval '20 days');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table kv (k text primary key, v text);
grant select, insert, update on kv to authenticated;

-- Members can't move themselves.
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ update public.profiles set city_id = 'abuja', area_id = pg_temp.area('abuja', 'Wuse') where id = pg_temp.u('a1') $$,
  '42501', null, 'an onboarded member can''t change their own city');
select throws_ok($$ update public.profiles set area_id = pg_temp.area('lagos', 'Ikeja') where id = pg_temp.u('a1') $$,
  '42501', null, 'or area');
select pg_temp.as_user(pg_temp.u('c1'));
select lives_ok($$ update public.profiles set city_id = 'lagos', area_id = pg_temp.area('lagos', 'Yaba') where id = pg_temp.u('c1') $$,
  'someone on the "Somewhere else" list can join an open Amor city once');
select throws_ok($$ update public.profiles set city_id = 'lagos', area_id = pg_temp.area('lagos', 'Ikeja') where id = pg_temp.u('c1') $$,
  '42501', null, 'and not again after that');
select pg_temp.as_user(pg_temp.u('e1'));
select lives_ok($$ update public.profiles set city_id = 'abuja', area_id = pg_temp.area('abuja', 'Jabi') where id = pg_temp.u('e1') $$,
  'during onboarding the city can still change');

-- Requests.
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select public.request_city_move('elsewhere', null, null) $$, '23514', null, 'not to "Somewhere else"');
select throws_ok($$ select public.request_city_move('abuja', pg_temp.area('lagos', 'Ikeja'), null) $$, '23514', null, 'not with an area in another city');
select throws_ok($$ select public.request_city_move('lagos', pg_temp.area('lagos', 'Ikeja'), null) $$, '23514', null, 'not to the city you''re in');
insert into kv values ('req', public.request_city_move('abuja', pg_temp.area('abuja', 'Wuse'), 'Moved for work'));
select throws_ok($$ select public.request_city_move('port-harcourt', pg_temp.area('port-harcourt', 'GRA'), null) $$, '23505', null, 'one open request at a time');
select is((select status from public.my_city_move()), 'pending', 'the member sees it pending');
select pg_temp.as_user(pg_temp.u('b1'));
select ok(not public.cancel_city_move((select v from kv where k = 'req')::uuid), 'someone else can''t cancel it');
select throws_ok($$ select * from public.admin_city_moves() $$, '42501', null, 'members can''t see the moves list');

-- Staff decide.
select pg_temp.as_user(pg_temp.u('d1'));
select is((select row(to_city, has_plus, upcoming_tickets, past_moves)::text from public.admin_city_moves()),
  row('abuja', true, 1, 0)::text, 'staff see the request, with Plus and tickets noted');
select throws_ok($$ select public.admin_decide_move((select v from kv where k = 'req')::uuid, false, 'because') $$, '23514', null,
  'a decline needs one of the listed reasons');
select ok(public.admin_decide_move((select v from kv where k = 'req')::uuid, true, null), 'staff approve');
select ok(not public.admin_decide_move((select v from kv where k = 'req')::uuid, true, null), 'approving twice does nothing');
reset role;
select is((select city_id from public.profiles where id = pg_temp.u('a1')), 'abuja', 'the member is now in Abuja');
select is((select area_id from public.profiles where id = pg_temp.u('a1')), pg_temp.area('abuja', 'Wuse'), 'in Wuse');
select is((select count(*)::int from public.matches where id = pg_temp.u('f1')), 1, 'the match stays');
select is((select count(*)::int from public.messages where match_id = pg_temp.u('f1')), 1, 'the chat stays');
select is((select status from public.tickets where user_id = pg_temp.u('a1')), 'paid', 'the ticket stays');
select is((select count(*)::int from public.plus_memberships where user_id = pg_temp.u('a1')), 1, 'Plus stays');

-- A cancelled request can't be decided; a decline changes nothing.
select pg_temp.as_user(pg_temp.u('b1'));
insert into kv values ('req2', public.request_city_move('port-harcourt', pg_temp.area('port-harcourt', 'GRA'), null));
select ok(public.cancel_city_move((select v from kv where k = 'req2')::uuid), 'the member cancels their own request');
select pg_temp.as_user(pg_temp.u('d1'));
select ok(not public.admin_decide_move((select v from kv where k = 'req2')::uuid, true, null), 'a cancelled request can''t be approved');

select * from finish();
rollback;
