-- Mixer descriptions and pictures (Phase 6C addition, task 1).
begin;
select plan(18);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-08 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000117' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','a2','c1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('a2'), 'Ama', '1996-01-01', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'paused');
insert into public.staff (user_id, role) values (pg_temp.u('c1'), 'moderator'), (pg_temp.u('d1'), 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table kv (k text primary key, v text);
grant select, insert on kv to authenticated;
create or replace function pg_temp.v(k text) returns text language sql as $$ select v from kv where k = $1 $$;
create or replace function pg_temp.mx(short text, long text) returns jsonb language sql as $$
  select jsonb_build_object('name', 'December Mixer', 'venue', 'The Garden Room', 'area_id', pg_temp.area('Ikoyi'),
    'starts_at', '2026-12-19 18:00+01', 'ends_at', '2026-12-19 23:00+01', 'short_description', short, 'description', long,
    'classes', jsonb_build_array(jsonb_build_object('name', 'Standard', 'price_kobo', 1000000, 'places', 50, 'perks', '[]'::jsonb)))
$$;

-- Descriptions.
select pg_temp.as_user(pg_temp.u('d1'));
insert into kv select 'mx', public.admin_save_mixer(null, pg_temp.mx('Rooftop drinks and good music',
  'Join us on the roof.' || chr(10) || chr(10) || 'Dress code: smart casual.'))::text;
select throws_ok($$ select public.admin_save_mixer(null, pg_temp.mx(repeat('x', 121), 'ok')) $$, '23514', null, 'a short description is at most 120 characters');
select throws_ok($$ select public.admin_save_mixer(null, pg_temp.mx('ok', repeat('x', 2001))) $$, '23514', null, 'a long one at most 2,000');

-- Pictures: up to 6, admins only.
select lives_ok(format($$ select public.admin_add_mixer_photo(%L, %L, 1600, 1200) $$, pg_temp.v('mx'), pg_temp.v('mx') || '/1.webp'), 'an admin adds a picture');
select public.admin_add_mixer_photo(pg_temp.v('mx')::uuid, pg_temp.v('mx') || '/' || n || '.webp', 1600, 1200) from generate_series(2, 6) n;
select throws_ok(format($$ select public.admin_add_mixer_photo(%L, %L, 1600, 1200) $$, pg_temp.v('mx'), pg_temp.v('mx') || '/7.webp'), 'P0001', null, 'at most 6');
select throws_ok(format($$ select public.admin_add_mixer_photo(%L, 'someone-else/1.webp', 1600, 1200) $$, pg_temp.v('mx')), '23514', null,
  'only into the mixer''s own folder');
select pg_temp.as_user(pg_temp.u('c1'));
select throws_ok(format($$ select public.admin_add_mixer_photo(%L, %L, 1600, 1200) $$, pg_temp.v('mx'), pg_temp.v('mx') || '/8.webp'), '42501', null, 'moderators can''t');

-- Members see the short line and the cover in What's on.
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array[short_description, cover_path] from public.mixers_on() where id = pg_temp.v('mx')::uuid),
  array['Rooftop drinks and good music', pg_temp.v('mx') || '/1.webp'], 'What''s on shows the short line and the cover');

-- Reordering changes the cover; a foreign id is refused.
reset role;
insert into kv select 'ids', array_agg(id order by position)::text from public.mixer_photos where mixer_id = pg_temp.v('mx')::uuid;
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_order_mixer_photos(pg_temp.v('mx')::uuid,
  (select array[ids[3], ids[1], ids[2], ids[4], ids[5], ids[6]] from (select pg_temp.v('ids')::uuid[] ids) x));
select pg_temp.as_user(pg_temp.u('a1'));
select is((select cover_path from public.mixers_on() where id = pg_temp.v('mx')::uuid), pg_temp.v('mx') || '/3.webp', 'reordering changes the cover');
select pg_temp.as_user(pg_temp.u('d1'));
select throws_ok(format($$ select public.admin_order_mixer_photos(%L, array[%L::uuid]) $$, pg_temp.v('mx'), pg_temp.u('ff')), 'P0002', null,
  'reordering needs exactly the mixer''s pictures');

-- Removing returns the file to delete.
select is(public.admin_remove_mixer_photo((pg_temp.v('ids')::uuid[])[6]), pg_temp.v('mx') || '/6.webp', 'removing gives back the file to delete');

-- Who sees the pictures.
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(storage_path) from public.mixer_photos(pg_temp.v('mx')::uuid)),
  array[pg_temp.v('mx') || '/3.webp', pg_temp.v('mx') || '/1.webp', pg_temp.v('mx') || '/2.webp', pg_temp.v('mx') || '/4.webp', pg_temp.v('mx') || '/5.webp'],
  'members see the pictures in order');
select pg_temp.as_user(pg_temp.u('a2'));
select is((select count(*)::int from public.mixer_photos(pg_temp.v('mx')::uuid)), 0, 'a paused member gets no picture links');

-- Review Focus: who may manage pictures, foreign ids, other folders, other cities.
reset role;
insert into public.cities (id, name, active) values ('zz', 'Test city', true) on conflict do nothing;
insert into public.areas (city_id, name) values ('zz', 'Test area');
insert into auth.users (id, email) values (pg_temp.u('b1'), 'b1@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  values (pg_temp.u('b1'), 'Bo', '1996-01-01', 'woman', '{men}', 'zz', (select id from public.areas where city_id = 'zz'), 'active');
select pg_temp.as_user(pg_temp.u('d1'));
insert into kv select 'm2', public.admin_save_mixer(null, pg_temp.mx('Second', 'Second mixer'))::text;
insert into kv select 'q1', public.admin_add_mixer_photo(pg_temp.v('m2')::uuid, pg_temp.v('m2') || '/1.webp', 10, 10)::text;
select throws_ok(format($$ select public.admin_order_mixer_photos(%L, (select array_agg(id) from public.mixer_photos(%L)) || %L::uuid) $$,
  pg_temp.v('mx'), pg_temp.v('mx'), pg_temp.v('q1')), 'P0002', null, 'another mixer''s picture can''t be reordered in');
select throws_ok(format($$ select public.admin_add_mixer_photo(%L, %L, 10, 10) $$, pg_temp.v('mx'), pg_temp.v('mx') || '/../x.webp'), '23514', null,
  'no climbing out of the folder');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(storage_path) from public.mixer_photos(pg_temp.v('mx')::uuid))[1], pg_temp.v('mx') || '/3.webp',
  'a refused reorder changes nothing');
select throws_ok(format($$ select public.admin_remove_mixer_photo(%L) $$, pg_temp.v('q1')), '42501', null, 'members can''t remove pictures');
select throws_ok(format($$ select public.admin_order_mixer_photos(%L, array[%L::uuid]) $$, pg_temp.v('m2'), pg_temp.v('q1')), '42501', null,
  'or reorder them');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from public.mixer_photos(pg_temp.v('mx')::uuid)), 0, 'a member in another city gets no picture links');

select * from finish();
rollback;
