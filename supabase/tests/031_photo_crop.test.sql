-- Photo crop (Phase 2, task 6 ⭐): each photo keeps its size and the member's chosen crop.
begin;
select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'chioma@test.amor'),
  ('00000000-0000-0000-0000-0000000000d2', 'dele@test.amor');
update public.app_settings set require_verification = false;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000000c1', 'Chioma', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000d2', 'Dele', '1995-05-05', 'man', '{women}', 'lagos', 'active');
insert into storage.objects (bucket_id, name) values ('photos', '00000000-0000-0000-0000-0000000000c1/a.webp');
insert into public.photos (id, user_id, position, storage_path, width, height) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000c1', 1, '00000000-0000-0000-0000-0000000000c1/a.webp', 1600, 900);

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select is((select array[crop_x, crop_y, crop_zoom]::numeric[] from public.photos where id = '00000000-0000-0000-0000-00000000f001'),
  array[0.5, 0.35, 1]::numeric[], 'a new photo starts centred a little above the middle, not zoomed');
select is((select array[width, height] from public.photos where id = '00000000-0000-0000-0000-00000000f001'),
  array[1600, 900], 'the photo''s size is kept, so frames can place it without loading it first');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000c1');
select lives_ok($$update public.photos set crop_x = 0.2, crop_y = 0.7, crop_zoom = 2.5 where id = '00000000-0000-0000-0000-00000000f001'$$,
  'a member changes the crop of their own photo');
select throws_ok($$update public.photos set crop_x = 1.5 where id = '00000000-0000-0000-0000-00000000f001'$$,
  '23514', null, 'the focus point must be inside the photo');
select throws_ok($$update public.photos set crop_zoom = 0.5 where id = '00000000-0000-0000-0000-00000000f001'$$,
  '23514', null, 'zoom is between 1 and 3');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
update public.photos set crop_x = 0.9 where id = '00000000-0000-0000-0000-00000000f001';
reset role;
select is((select crop_x from public.photos where id = '00000000-0000-0000-0000-00000000f001'), 0.2::numeric,
  'nobody can change someone else''s crop');
select throws_ok($$insert into public.photos (user_id, position, storage_path, width, height) values ('00000000-0000-0000-0000-0000000000c1', 2, '00000000-0000-0000-0000-0000000000c1/b.webp', 0, 900)$$,
  '23514', null, 'a photo''s size must be real');

select * from finish();
rollback;
