-- Chat & dates revamp: every step of a date plan appears in the chat for both people, live
-- (as a 'date' message, which travels over the chat's existing live connection).
begin;
select plan(12);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-04 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000139' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Lekki Phase 1'), 'active');
insert into public.matches (id, user_a, user_b, created_at) values (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'), '2026-12-04 10:00+01');
insert into public.spots (id, name, kind, address, area_id, lat, lng, source) values
  (pg_temp.u('aa'), 'Terra Kulture', 'gallery', '1376 Tiamiyu Savage St', pg_temp.area('Victoria Island'), 6.43, 3.42, 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.t(s text, e text) returns jsonb language sql as $$ select jsonb_build_object('starts_at', s, 'ends_at', e) $$;
create or replace function pg_temp.cards() returns table (sender uuid, event text, body text) language sql as $$
  select sender, date_event, body from public.messages where match_id = pg_temp.u('f1') and kind = 'date' order by created_at
$$;

select pg_temp.as_user(pg_temp.u('a1'));
select public.propose_date(pg_temp.u('f1'), pg_temp.u('aa'), jsonb_build_array(
  pg_temp.t('2026-12-05 14:00+01', '2026-12-05 16:00+01'), pg_temp.t('2026-12-05 18:00+01', '2026-12-05 20:00+01')));
reset role;
select is((select count(*)::int from pg_temp.cards()), 1, 'suggesting a date posts a card in the chat');
select is((select array[sender::text, event] from pg_temp.cards() limit 1), array[pg_temp.u('a1')::text, 'proposed'], 'from the person who suggested it');
select ok((select body from pg_temp.cards() limit 1) like '%Terra Kulture%', 'naming the spot (for the chat list and notifications)');
select is((select date_plan_id from public.messages where kind = 'date' limit 1), (select id from public.date_plans where match_id = pg_temp.u('f1')), 'linked to its plan');

-- Bayo sees the card (same rules as any message) and picks a time.
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from public.messages where kind = 'date'), 1, 'the other person can read it');
select public.pick_date_time((select id from public.my_date_plan(pg_temp.u('f1'))), 2);
reset role;
select is((select array_agg(event) from pg_temp.cards()), array['proposed', 'set'], 'picking a time posts a "set" card');
select is((select sender from pg_temp.cards() where event = 'set'), pg_temp.u('b1'), 'from the person who picked');
select ok((select body from pg_temp.cards() where event = 'set') like '%6:00pm%', 'with the chosen time, Lagos time');

-- Cancelling posts a card too.
select pg_temp.as_user(pg_temp.u('a1'));
select public.cancel_date((select id from public.my_date_plan(pg_temp.u('f1'))));
reset role;
select is((select array_agg(event) from pg_temp.cards()), array['proposed', 'set', 'cancelled'], 'cancelling posts a card');
select is((select sender from pg_temp.cards() where event = 'cancelled'), pg_temp.u('a1'), 'from the person who cancelled');

-- Members can't fake date cards themselves.
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok($$ insert into public.messages (match_id, sender, kind, body, date_event)
                    values ('00000000-0000-0000-0000-0000000139f1', '00000000-0000-0000-0000-0000000139b1', 'date', 'fake', 'set') $$,
  '42501', null, 'nobody can write a date card directly');
reset role;
select throws_ok($$ insert into public.messages (match_id, sender, kind, body) values ('00000000-0000-0000-0000-0000000139f1', '00000000-0000-0000-0000-0000000139a1', 'date', 'no plan') $$,
  '23514', null, 'a date card always belongs to a plan');

select * from finish();
rollback;
