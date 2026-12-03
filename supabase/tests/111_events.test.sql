-- Events, codes and check-ins; "You were both at…" (Phase 6B, task 2 ⭐).
begin;
select plan(26);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-11 18:00:00+01', true);  -- a Friday, 6pm Lagos
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000111' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','a2','a3','a4','b1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
  from unnest(array['a1','a2','a3','a4','b1']) n;
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
insert into public.organisers (user_id, name, organisation, phone, link, status) values
  (pg_temp.u('b1'), 'Tobi', 'Lagos Vibes', '08031234567', 'https://lagosvibes.example', 'approved');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.ev(s text, e text, link text default 'https://lagosvibes.example/dec') returns jsonb language sql as $$
  select jsonb_build_object('name', 'Afrobeats Night', 'venue', 'Hard Rock Lagos', 'area_id', pg_temp.area('Victoria Island'),
    'starts_at', s, 'ends_at', e, 'link', link, 'description', 'Dance all night')
$$;

-- Organisers create events with a readable code.
select pg_temp.as_user(pg_temp.u('b1'));
create temp table ev as select public.organiser_save_event(null, pg_temp.ev('2026-12-11 20:00+01', '2026-12-11 23:00+01')) as id;
grant select on ev to authenticated;
select isnt((select id from ev), null, 'an approved organiser creates an event');
reset role;
create temp table code as select e.code from public.events e where e.id = (select id from ev);
grant select, update on code to authenticated;
select matches((select code from code), '^[A-HJ-NP-Z2-9]{6}$', 'its code is 6 easy-to-read characters');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('2026-12-12 20:00+01', '2026-12-12 23:00+01')) $$, '42501', null, 'members can''t create events');
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('2026-12-12 20:00+01', '2026-12-12 23:00+01', 'http://x.example')) $$, '23514', null, 'links must be https');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('2026-12-12 08:00+01', '2026-12-13 03:00+01')) $$, '23514', null, 'at most 18 hours');
select throws_ok($$ select public.organiser_save_event(null, pg_temp.ev('2027-03-12 20:00+01', '2027-03-12 23:00+01')) $$, '23514', null, 'starting within 90 days');

-- What's on
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array[organiser, can_check_in::text] from public.whats_on() where id = (select id from ev)), array['Lagos Vibes', 'false'],
  'members see it in What''s on, with its organiser');

-- Checking in: from an hour before to an hour after.
select set_config('amor.now', '2026-12-11 18:59:00+01', true);
select is((select result from public.check_in((select code from code))), 'wrong', 'not more than an hour early (it looks like a wrong code)');
select set_config('amor.now', '2026-12-11 19:01:00+01', true);
select is((select array[result, name] from public.check_in(lower(' ' || (select code from code) || ' '))), array['ok', 'Afrobeats Night'], 'checking in (any case, spaces ok)');
select is((select result from public.check_in((select code from code))), 'ok', 'checking in again changes nothing');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select result from public.check_in((select code from code))), 'own', 'organisers can''t check in to their own event');
select pg_temp.as_user(pg_temp.u('a3'));
select count(*) from generate_series(1, 10) g, lateral public.check_in('WRONG' || g);
select is((select result from public.check_in((select code from code))), 'paused', 'after 10 wrong codes in an hour, a pause');
select pg_temp.as_user(pg_temp.u('a2'));
select is((select result from public.check_in((select code from code))), 'ok', 'another member checks in');

-- Organisers see the count only after the event.
select set_config('amor.now', '2026-12-11 21:00:00+01', true);
select pg_temp.as_user(pg_temp.u('b1'));
select is((select checkins from public.organiser_events() where id = (select id from ev)), null, 'no count during the event');
select set_config('amor.now', '2026-12-11 23:30:00+01', true);
select is((select checkins from public.organiser_events() where id = (select id from ev)), 2, 'the count after it ends');

-- A new code: the old one stops at once.
select public.organiser_new_code((select id from ev));
reset role;
create temp table oldcode as select code from code;
grant select on oldcode to authenticated;
update code set code = (select e.code from public.events e where e.id = (select id from ev));
select pg_temp.as_user(pg_temp.u('a4'));
select is((select result from public.check_in((select code from oldcode))), 'wrong', 'a replaced code stops working');
select pg_temp.as_user(pg_temp.u('a3'));
select is((select result from public.check_in((select code from code))), 'ok', 'the new code works');

select set_config('amor.now', '2026-12-12 00:01:00+01', true);
select pg_temp.as_user(pg_temp.u('a4'));
select is((select result from public.check_in((select code from code))), 'wrong', 'not more than an hour after the end');

-- You were both at…
select set_config('amor.now', '2026-12-12 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('a1'));
select is(public.both_at(pg_temp.u('a2')), 'Afrobeats Night', 'two people who both checked in see where');
select is(public.both_at(pg_temp.u('a4')), null, 'not with someone who didn''t check in');
select set_config('amor.now', '2026-12-26 00:00:00+01', true);
select is(public.both_at(pg_temp.u('a2')), null, 'only for 14 days');
select set_config('amor.now', '2026-12-12 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_remove_checkins((select id from ev), 'The code was posted online');
select pg_temp.as_user(pg_temp.u('a1'));
select is(public.both_at(pg_temp.u('a2')), null, 'removed check-ins remove the sticker');

-- An event that has started (or ended) can't be moved: its code would work again and its stickers change.
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok(format($$ select public.organiser_save_event(%L, pg_temp.ev('2026-12-19 20:00+01', '2026-12-19 23:00+01')) $$, (select id from ev)),
  'P0002', null, 'an event that has ended can''t be moved or renamed');

-- Cancelling; removing an organiser cancels their upcoming events.
select pg_temp.as_user(pg_temp.u('b1'));
create temp table ev2 as select public.organiser_save_event(null, pg_temp.ev('2026-12-18 20:00+01', '2026-12-18 23:00+01')) as id;
grant select on ev2 to authenticated;
select lives_ok(format($$ select public.organiser_save_event(%L, pg_temp.ev('2026-12-18 21:00+01', '2026-12-18 23:30+01')) $$, (select id from ev2)),
  'an upcoming event can still be edited');
select set_config('amor.now', '2026-12-18 20:30:00+01', true);
select throws_ok(format($$ select public.organiser_save_event(%L, pg_temp.ev('2026-12-18 22:00+01', '2026-12-19 01:00+01')) $$, (select id from ev2)),
  'P0002', null, 'no edits once check-in has opened');
select set_config('amor.now', '2026-12-12 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_remove_organiser(pg_temp.u('b1'), 'Fake events');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.whats_on() where id = (select id from ev2)), 0, 'a removed organiser''s events leave What''s on');

select * from finish();
rollback;
