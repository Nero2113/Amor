-- Calm matches (2026-12-22): opening the chat counts as seeing the match, so Discover never
-- announces a match you've already seen in Chats.
begin;
select plan(3);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000145' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
select pg_temp.u(n), initcap(n), '1995-01-01', case when n = 'a1' then 'woman' else 'man' end,
       case when n = 'a1' then '{men}'::text[] else '{women}'::text[] end, 'lagos', 'active'
  from unnest(array['a1','b1']) n;
insert into public.matches (id, user_a, user_b)
values ('00000000-0000-0000-0000-000000145999', least(pg_temp.u('a1'), pg_temp.u('b1')), greatest(pg_temp.u('a1'), pg_temp.u('b1')));
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.unseen_matches()), 1, 'a new match is unseen');
select public.mark_chat('00000000-0000-0000-0000-000000145999', true);
select is((select count(*)::int from public.unseen_matches()), 0, 'opening the chat counts as seeing it');
reset role;
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from public.unseen_matches()), 1, 'only for the one who opened it');
reset role;

select * from finish();
rollback;
