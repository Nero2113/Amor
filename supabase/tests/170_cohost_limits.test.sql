-- A co-host edits an organiser's event but can't move it: date, time and venue changes open the 48-hour refund window
-- on the organiser's money, so only the organiser makes them.
begin;
select plan(10);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0170-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['o1','co']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'
    from unnest(array['o1','co']) n;
insert into public.organisers (user_id, name, organisation, phone, link, status)
  values (pg_temp.u('o1'), 'Tobi', 'Vibes', '08031234567', 'https://vibes.example/o', 'approved');
insert into public.organiser_team (organiser, member, role) values (pg_temp.u('o1'), pg_temp.u('co'), 'cohost');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table v (k text primary key, val text);
grant select, insert, update on v to authenticated;
create or replace function pg_temp.id() returns uuid language sql as $$ select val::uuid from v where k = 'ev' $$;
create or replace function pg_temp.ev(extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', 'Games Night', 'venue', 'Bature Brewery', 'area_id', pg_temp.area('Victoria Island'),
    'starts_at', '2027-01-10 19:00+01', 'ends_at', '2027-01-10 23:00+01', 'link', 'https://vibes.example/g') || extra
$$;
create or replace function pg_temp.save(extra jsonb) returns text language sql as $$
  select format('select public.organiser_save_event(%L, pg_temp.ev(%L))', pg_temp.id(), extra)
$$;
create or replace function pg_temp.kept() returns text language sql security definer as $$
  select concat_ws('|', name, venue, area_id = pg_temp.area('Victoria Island'), starts_at = '2027-01-10 19:00+01',
    ends_at = '2027-01-10 23:00+01') from public.events where id = pg_temp.id()
$$;

select pg_temp.as_user(pg_temp.u('o1'));
insert into v select 'ev', public.organiser_save_event(null, pg_temp.ev());

select pg_temp.as_user(pg_temp.u('co'));
select lives_ok(pg_temp.save('{"name": "Games Night II", "venue": "  Bature Brewery ", "description": "Bring friends"}'),
  'a co-host changes the name and description');
select throws_ok(pg_temp.save('{"starts_at": "2027-01-11 19:00+01", "ends_at": "2027-01-11 23:00+01"}'),
  '42501', 'only the organiser can change the date, time or venue', 'not the date');
select throws_ok(pg_temp.save('{"starts_at": "2027-01-10 20:00+01"}'),
  '42501', 'only the organiser can change the date, time or venue', 'not the start time');
select throws_ok(pg_temp.save('{"ends_at": "2027-01-11 00:00+01"}'),
  '42501', 'only the organiser can change the date, time or venue', 'not the length');
select throws_ok(pg_temp.save('{"venue": "Another Place"}'),
  '42501', 'only the organiser can change the date, time or venue', 'not the venue');
select throws_ok(pg_temp.save(jsonb_build_object('area_id', pg_temp.area('Yaba'))),
  '42501', 'only the organiser can change the date, time or venue', 'not the area');
select is(pg_temp.kept(), 'Games Night II|Bature Brewery|t|t|t', 'and nothing changed');

select pg_temp.as_user(pg_temp.u('o1'));
select lives_ok(pg_temp.save('{"starts_at": "2027-01-11 20:00+01", "ends_at": "2027-01-12 01:00+01"}'),
  'the organiser changes the date, time and length');
select lives_ok(pg_temp.save(jsonb_build_object('venue', 'Another Place', 'area_id', pg_temp.area('Yaba'))),
  'and the venue and area');
reset role;
select results_eq($$ select venue, area_id, starts_at from public.events where id = pg_temp.id() $$,
  $$ values ('Another Place', pg_temp.area('Yaba'), '2027-01-10 19:00+01'::timestamptz) $$, 'which are saved');
select * from finish();
rollback;
