-- Tester fixes, item 6: loves and can't-stands young people actually have, each with a side.
begin;
select plan(9);

update public.app_settings set require_verification = false;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000137001', 'ada@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
values ('00000000-0000-0000-0000-000000137001', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'onboarding');
create or replace function pg_temp.as_ada() returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-000000137001', 'role', 'authenticated')::text, true);
end $$;

select ok((select count(*) from public.tastes where active) >= 70, 'a fuller list');
select is((select side from public.tastes where id = 'ghosting'), 'hate', 'ghosting is a can''t-stand');
select is((select side from public.tastes where id = 'detty-december'), 'love', 'Detty December is a love');
select is((select side from public.tastes where id = 'late-nights'), 'both', 'late nights can go either way');
select ok((select count(*) from public.tastes where id in ('jollof','traffic','hiking','pepper-soup')) = 4,
  'every old item is still there (people''s picks and date spots keep working)');

select pg_temp.as_ada();
select lives_ok($$select public.save_tastes(array['jollof','detty-december','late-nights'], array['ghosting'])$$,
  'loves from the love side, can''t-stands from the hate side');
select throws_ok($$select public.save_tastes(array['jollof','suya','ghosting'], array[]::text[])$$, '23514', null,
  'ghosting can''t be a love');
select throws_ok($$select public.save_tastes(array['jollof','suya','amapiano'], array['detty-december'])$$, '23514', null,
  'Detty December can''t be a can''t-stand');
reset role;

-- Someone who already had "smoking" as a love (it used to be either) can still save without changing it.
delete from public.profile_tastes where user_id = '00000000-0000-0000-0000-000000137001';
insert into public.profile_tastes (user_id, taste_id, kind) values ('00000000-0000-0000-0000-000000137001', 'smoking', 'love');
select pg_temp.as_ada();
select lives_ok($$select public.save_tastes(array['jollof','suya','smoking'], array[]::text[])$$,
  'an existing pick keeps working even after its side changed');
reset role;

select * from finish();
rollback;
