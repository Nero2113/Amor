-- Event posters and trailers: organisers upload, staff approve first, members see only approved media
-- of live events; media goes 30 days after the event, or at once when it's cancelled (Studio spec 6, 8).
begin;
select plan(17);

select set_config('amor.now', '2026-12-11 18:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000157' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','b2','c1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  values (pg_temp.u('a1'), 'Ada', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active');
insert into public.organisers (user_id, name, organisation, phone, link, status) values
  (pg_temp.u('b1'), 'Tobi', 'Lagos Vibes', '08031234567', 'https://lagosvibes.example', 'approved'),
  (pg_temp.u('b2'), 'Kemi', 'Brunch Club', '08031234568', 'https://brunch.example', 'approved');
insert into public.staff (user_id, role) values (pg_temp.u('c1'), 'moderator');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.ev(s text, e text) returns jsonb language sql as $$
  select jsonb_build_object('name', 'Games Night', 'venue', 'Bature', 'area_id', pg_temp.area('Victoria Island'),
    'starts_at', s, 'ends_at', e, 'link', 'https://x.example')
$$;
create temp table ids (k text, id uuid);
grant select, insert on ids to authenticated;

select pg_temp.as_user(pg_temp.u('b1'));
insert into ids select 'e1', public.organiser_save_event(null, pg_temp.ev('2026-12-12 19:00+01', '2026-12-12 23:00+01'));
insert into ids select 'e2', public.organiser_save_event(null, pg_temp.ev('2026-12-13 19:00+01', '2026-12-13 23:00+01'));
create or replace function pg_temp.e(k text) returns uuid language sql as $$ select id from ids where ids.k = $1 $$;
create or replace function pg_temp.p(n text) returns text language sql as $$ select pg_temp.u('b1')::text || '/' || n $$;

select is(public.organiser_set_media(pg_temp.e('e1'), 'poster', pg_temp.p('p1.webp')), null, 'a first poster replaces nothing');
select throws_ok(format($$ select public.organiser_set_media(%L, 'poster', %L) $$, pg_temp.e('e1'), pg_temp.u('b2')::text || '/x.webp'),
  '42501', null, 'only files in your own folder');
select throws_ok(format($$ select public.organiser_set_media(%L, 'banner', %L) $$, pg_temp.e('e1'), pg_temp.p('x.webp')),
  '23514', null, 'posters and trailers only');
select is((select status from public.organiser_media() where kind = 'poster'), 'waiting', 'it waits for a check');

select pg_temp.as_user(pg_temp.u('b2'));
select throws_ok(format($$ select public.organiser_set_media(%L, 'poster', %L) $$, pg_temp.e('e1'), pg_temp.u('b2')::text || '/x.webp'),
  'P0002', null, 'not on someone else''s event');
select is((select count(*)::int from public.organiser_media()), 0, 'and they don''t see its media');

select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.event_media_paths(array[pg_temp.e('e1')])), 0, 'members don''t see it while it waits');
select throws_ok($$ select * from public.admin_media_queue() $$, '42501', null, 'members can''t see the queue');

select pg_temp.as_user(pg_temp.u('c1'));
select is((select count(*)::int from public.admin_media_queue()), 1, 'staff see it waiting');
select throws_ok(format($$ select public.admin_decide_media(%L, false, '  ') $$, (select id from public.admin_media_queue() limit 1)),
  '23514', null, 'declining needs a reason');
select is((select organiser from public.admin_decide_media((select id from public.admin_media_queue() limit 1), true, null)),
  pg_temp.u('b1'), 'approving says whose it was (for the push)');

select pg_temp.as_user(pg_temp.u('a1'));
select is((select storage_path from public.event_media_paths(array[pg_temp.e('e1')])), pg_temp.p('p1.webp'), 'members see it once approved');

select pg_temp.as_user(pg_temp.u('b1'));
select is(public.organiser_set_media(pg_temp.e('e1'), 'poster', pg_temp.p('p2.webp')), pg_temp.p('p1.webp'), 'a new poster hands back the old file to delete');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.event_media_paths(array[pg_temp.e('e1')])), 0, 'and the new one waits again: the old stops showing at once');

select pg_temp.as_user(pg_temp.u('b1'));
select public.organiser_set_media(pg_temp.e('e2'), 'trailer', pg_temp.p('t1.mp4'));
select public.organiser_cancel_event(pg_temp.e('e2'));
reset role;
select is(array(select public.expired_event_media() order by 1), array[pg_temp.p('t1.mp4')], 'a cancelled event''s media goes at once');
select set_config('amor.now', '2027-01-11 22:00:00+01', true);  -- e1 ended 29 days 23 hours ago
select is((select count(*)::int from public.expired_event_media()), 0, 'kept for 30 days after the event');
select set_config('amor.now', '2027-01-12 00:00:00+01', true);
select is(array(select public.expired_event_media()), array[pg_temp.p('p2.webp')], 'then it goes');

select * from finish();
rollback;
