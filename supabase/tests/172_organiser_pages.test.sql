-- Organiser pages (organiser task 8): /o/<slug> for approved organisers, following, and the push when an organiser
-- publishes a new event. Never the organiser's own name, phone, link, email or user id.
begin;
select plan(49);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0172-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.area(c text, n text) returns int language sql as $$ select id from public.areas where city_id = c and name = n $$;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- o1, o2 organisers (same organisation name), o3 pending; g1-g12 members (g3 in Abuja, g4 Mixers switch off,
-- g5 paused); na has no profile; ad is an admin.
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['o1','o2','o3','na','ad','g1','g2','g3','g4','g5','g6','g7','g8','g9','g10','g11','g12']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('lagos', 'Yaba'), 'active'
    from unnest(array['o1','g1','g2','g4','g5','g6','g7','g8','g9','g10','g11','g12']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u('g3'), 'G3', '1996-01-01', 'woman', '{men}', 'abuja', (select min(id) from public.areas where city_id = 'abuja'), 'active';
update public.cities set active = true where id = 'abuja';
insert into public.staff (user_id, role) values (pg_temp.u('ad'), 'admin');

-- Slugs: set on approval, never changed after.
insert into public.organisers (user_id, name, organisation, phone, link, status)
  select pg_temp.u(n), 'Tobi ' || n, 'Ọlá''s Vibes & Friends!', '08031234567', 'https://vibes.example/' || n, 'pending'
    from unnest(array['o1','o2','o3']) n;
select is((select count(*)::int from public.organisers where slug is not null and user_id in (pg_temp.u('o1'), pg_temp.u('o2'))), 0,
          'no slug while pending');
select pg_temp.as_user(pg_temp.u('ad'));
select public.admin_decide_organiser(pg_temp.u('o1'), true, null);
select public.admin_decide_organiser(pg_temp.u('o2'), true, null);
reset role;
select is((select slug from public.organisers where user_id = pg_temp.u('o1')), 'ola-s-vibes-friends', 'slug from the organisation name');
select is((select slug from public.organisers where user_id = pg_temp.u('o2')), 'ola-s-vibes-friends-2', 'a second one gets -2');
update public.organisers set organisation = 'Renamed', slug = 'renamed' where user_id = pg_temp.u('o1');
select is((select slug from public.organisers where user_id = pg_temp.u('o1')), 'ola-s-vibes-friends', 'a slug never changes');
update public.organisers set organisation = 'Ọlá''s Vibes & Friends!' where user_id = pg_temp.u('o1');
insert into public.organisers (user_id, name, organisation, phone, link, status)
  values (pg_temp.u('g12'), 'T', repeat('Very Long Name ', 5), '08031234567', 'https://x.example', 'approved'),
         (pg_temp.u('g11'), 'T', '!!!', '08031234567', 'https://x.example', 'approved');
select ok((select slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 40 from public.organisers where user_id = pg_temp.u('g12')),
          'at most 40 characters, no trailing hyphen');
select is((select slug from public.organisers where user_id = pg_temp.u('g11')), 'organiser', 'a name with no letters still gets a slug');

create temp table v (k text primary key, val text);
grant select, insert on v to authenticated;
create or replace function pg_temp.event(o text, n text, starts timestamptz, st text default 'live', c text default 'lagos') returns void language plpgsql as $$
declare e uuid;
begin
  insert into public.events (organiser, name, venue, area_id, starts_at, ends_at, link, code, status)
  values (pg_temp.u(o), n, 'Bature Brewery', (select min(id) from public.areas where city_id = c), starts, starts + interval '4 hours',
          'https://vibes.example/g', public.new_event_code(), st) returning id into e;
  insert into v values (n, e::text);
end $$;
-- Past events (no followers yet): 11 ended live ones and a cancelled one.
select pg_temp.event('o1', 'past' || i, '2026-11-01 19:00+01'::timestamptz + i * interval '1 day') from generate_series(1, 11) i;
select pg_temp.event('o1', 'past-cancelled', '2026-12-01 19:00+01', 'cancelled');

create or replace function pg_temp.pg(slug text default 'ola-s-vibes-friends') returns jsonb language sql as $$
  select public.organiser_page(slug)
$$;

-- Following.
select pg_temp.as_user(pg_temp.u('g1'));
select lives_ok($$ select public.follow_organiser('ola-s-vibes-friends') $$, 'a member follows');
select lives_ok($$ select public.follow_organiser('ola-s-vibes-friends') $$, 'twice is fine');
select is((pg_temp.pg() ->> 'following')::boolean, true, 'the page says I follow');
select is(pg_temp.pg() ->> 'followers', null, 'no count under 10');
select lives_ok($$ select public.unfollow_organiser('ola-s-vibes-friends') $$, 'and unfollows');
select is((pg_temp.pg() ->> 'following')::boolean, false, 'no longer following');
select throws_ok($$ select public.follow_organiser('nobody') $$, 'P0002', null, 'no such organiser');
select throws_ok($$ select * from public.organiser_follows $$, '42501', null, 'the follows table is closed');
select throws_ok($$ select * from public.organiser_pushes $$, '42501', null, 'the push queue is closed');
select throws_ok($$ select * from public.organiser_pushes_due() $$, '42501', null, 'members can''t claim pushes');
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok($$ select public.follow_organiser('ola-s-vibes-friends') $$, 'P0001', null, 'not yourself');
select is((pg_temp.pg() ->> 'mine')::boolean, true, 'my own page says so');
select pg_temp.as_user(pg_temp.u('na'));
select throws_ok($$ select public.follow_organiser('ola-s-vibes-friends') $$, '42501', null, 'no profile, no following');
select is(pg_temp.pg(), null, 'nor the page');
select set_config('role', 'anon', true);
select throws_ok($$ select public.organiser_page('ola-s-vibes-friends') $$, '42501', null, 'signed out: no page');
reset role;

-- Follower count from 10.
do $$ begin
  for i in 1..9 loop
    perform pg_temp.as_user(pg_temp.u('g' || i)); perform public.follow_organiser('ola-s-vibes-friends');
  end loop;
end $$;
select is(pg_temp.pg() ->> 'followers', null, '9 followers: no count');
select pg_temp.as_user(pg_temp.u('g10'));
select public.follow_organiser('ola-s-vibes-friends');
select is(pg_temp.pg() ->> 'followers', '10', '10 followers: shown');
reset role;

-- A new event: one push per follower in the event's city with the Mixers switch on.
insert into public.notification_prefs (user_id, mixers) values (pg_temp.u('g4'), false)
  on conflict (user_id) do update set mixers = false;
update public.profiles set status = 'paused' where id = pg_temp.u('g5');
update public.profiles set status = 'banned' where id = pg_temp.u('g6');
select pg_temp.event('o1', 'Beach Party', '2027-01-10 19:00+01');
select results_eq($$ select user_id from public.organiser_pushes order by 1 $$,
  $$ select pg_temp.u(n) from unnest(array['g1','g2','g7','g8','g9','g10']) n order by 1 $$,
  'followers in the city with the switch on (not g3 in Abuja, g4 switched off, g5 paused, g6 banned)');
select pg_temp.event('o1', 'Gone', '2027-01-11 19:00+01', 'cancelled');
select is((select count(*)::int from public.organiser_pushes where event_id = (select val::uuid from v where k = 'Gone')), 0,
          'nothing for an event that isn''t live');
update public.events set name = 'Beach Party!' where id = (select val::uuid from v where k = 'Beach Party');
select is((select count(*)::int from public.organiser_pushes), 6, 'editing queues nothing more');
select set_config('role', 'service_role', true);
create temp table due as select * from public.organiser_pushes_due();
select is((select count(*)::int from due), 6, 'the job claims them');
select results_eq($$ select distinct event_name, organisation from due $$,
  $$ values ('Beach Party!'::text, 'Ọlá''s Vibes & Friends!'::text) $$, 'with the event and organisation');
select is((select count(*)::int from public.organiser_pushes_due()), 0, 'once only');
reset role;

-- Upcoming (the member's city, What's on's fields) and the last 10 past (name and date only).
select pg_temp.event('o1', 'Abuja Night', '2027-01-12 19:00+01', 'live', 'abuja');
select pg_temp.as_user(pg_temp.u('g1'));
select is((select array_agg(x ->> 'name') from jsonb_array_elements(pg_temp.pg() -> 'upcoming') x), array['Beach Party!'],
          'upcoming: live, in my city');
select ok((pg_temp.pg() -> 'upcoming' -> 0) ?& array['venue', 'area_name', 'starts_at', 'ends_at', 'can_check_in', 'category', 'price_naira'],
          'with What''s on''s fields');
select is(jsonb_array_length(pg_temp.pg() -> 'past'), 10, 'the last 10 past events');
select is(pg_temp.pg() -> 'past' -> 0 ->> 'name', 'past11', 'newest first, cancelled ones left out');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.pg() -> 'past' -> 0) k), array['name', 'starts_at'],
          'past: name and date only');
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.pg()) k),
          array['followers', 'following', 'mine', 'organisation', 'past', 'slug', 'upcoming'], 'nothing else');
select ok(pg_temp.pg()::text !~ ('Tobi|08031234567|vibes\.example/o1|test\.amor|' || pg_temp.u('o1')), 'never who the organiser is');
select is(public.event_organiser_slug((select val::uuid from v where k = 'Beach Party')), 'ola-s-vibes-friends', 'an event''s organiser page');
select is(pg_temp.pg('organiser-unknown'), null, 'unknown slug');
reset role;

-- At most one push per organiser and follower in 24 hours, naming the soonest event of the batch.
select set_config('role', 'service_role', true);
select count(*) as cleared from public.organiser_pushes_due() \gset
reset role;
select set_config('amor.now', '2026-12-30 12:00:00+01', true);
select pg_temp.event('o1', 'Third', '2027-01-23 19:00+01');
select pg_temp.event('o1', 'Soonest', '2027-01-09 19:00+01');
select pg_temp.event('o1', 'Second', '2027-01-16 19:00+01');
select set_config('role', 'service_role', true);
create temp table batch as select * from public.organiser_pushes_due();
select results_eq($$ select count(*)::int, count(distinct user_id)::int, min(event_name), max(event_name) from batch $$,
  $$ values (6, 6, 'Soonest'::text, 'Soonest'::text) $$, 'three events together: one push each, naming the soonest');
reset role;
select is((select count(*)::int from public.organiser_pushes), 0, 'the rest aren''t left queued');
select set_config('amor.now', '2026-12-31 11:00:00+01', true);
select pg_temp.event('o1', 'Too soon', '2027-01-24 19:00+01');
select set_config('role', 'service_role', true);
select is((select count(*)::int from public.organiser_pushes_due()), 0, 'nothing more within 24 hours');
reset role;
select is((select count(*)::int from public.organiser_pushes), 0, 'and it isn''t kept for later');
select set_config('amor.now', '2026-12-31 13:00:00+01', true);
select pg_temp.event('o1', 'A day later', '2027-01-25 19:00+01');
select set_config('role', 'service_role', true);
select is((select count(*)::int from public.organiser_pushes_due() where event_name = 'A day later'), 6,
          '25 hours on, a new event is a new push');
reset role;
select set_config('amor.now', '2027-01-01 14:00:00+01', true);
select pg_temp.event('o1', 'Never sent', '2027-01-26 19:00+01');
select is((select count(*)::int from public.organiser_pushes), 6, 'queued');

-- Removed, declined and pending organisers have no page.
select pg_temp.as_user(pg_temp.u('ad'));
select public.admin_decide_organiser(pg_temp.u('o3'), false, 'no');
select public.admin_remove_organiser(pg_temp.u('o1'), 'gone');
select set_config('role', 'service_role', true);
select is((select count(*)::int from public.organiser_pushes_due()), 0, 'a queued push is dropped once the organiser is removed');
select pg_temp.as_user(pg_temp.u('g1'));
select is(pg_temp.pg(), null, 'removed: no page');
select is(public.event_organiser_slug((select val::uuid from v where k = 'Beach Party')), null, 'and no link to it');
select throws_ok($$ select public.follow_organiser('ola-s-vibes-friends') $$, 'P0002', null, 'and no following');
select lives_ok($$ select public.unfollow_organiser('ola-s-vibes-friends') $$, 'unfollowing still works');

select * from finish();
rollback;
