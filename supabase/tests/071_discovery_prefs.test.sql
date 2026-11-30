-- Discovery preferences (Phase 3, task 3 ⭐): the age range you want to see.
begin;
select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ada@test.amor'),
  ('00000000-0000-0000-0000-0000000000b2', 'bayo@test.amor');
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$insert into public.discovery_prefs (user_id) values (auth.uid())$$, 'a member saves their preferences');
select is((select array[age_min, age_max] from public.discovery_prefs where user_id = auth.uid()), array[18, 99],
  'by default everyone 18 and over is shown');
select lives_ok($$update public.discovery_prefs set age_min = 25, age_max = 35 where user_id = auth.uid()$$,
  'a member narrows the age range');
select throws_ok($$update public.discovery_prefs set age_min = 17 where user_id = auth.uid()$$, '23514', null,
  'the youngest age is 18');
select throws_ok($$update public.discovery_prefs set age_min = 40, age_max = 30 where user_id = auth.uid()$$, '23514', null,
  'the range can''t be upside down');
select throws_ok($$insert into public.discovery_prefs (user_id) values ('00000000-0000-0000-0000-0000000000b2')$$, '42501', null,
  'nobody can set someone else''s preferences');
reset role;
insert into public.discovery_prefs (user_id, age_min) values ('00000000-0000-0000-0000-0000000000b2', 30);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select is((select count(*) from public.discovery_prefs where user_id <> auth.uid()), 0::bigint,
  'nor see them');
reset role;

select * from finish();
rollback;
