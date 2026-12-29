-- Incognito (Amor Plus, 2026-12-22): only people you've liked see you in their deck.
begin;
select plan(7);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-22 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000148' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','a2','b1','b2']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
select pg_temp.u(n), initcap(n), '1995-01-01', case when n like 'a%' then 'woman' else 'man' end,
       case when n like 'a%' then '{men}'::text[] else '{women}'::text[] end, 'lagos', 'active'
  from unnest(array['a1','a2','b1','b2']) n;
insert into public.plus_memberships (user_id, ends_at) values (pg_temp.u('a1'), '2027-01-22 12:00+01');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a2'));
select throws_ok($$ select public.set_incognito(true) $$, '42501', null, 'incognito needs Amor Plus');
reset role;
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok($$ select public.set_incognito(true) $$, 'a Plus member turns incognito on');
select public.like_user(pg_temp.u('b1'));
reset role;
select pg_temp.as_user(pg_temp.u('b1'));
select ok(exists (select 1 from public.discover_deck(100) where id = pg_temp.u('a1')), 'someone she liked still sees her');
reset role;
select pg_temp.as_user(pg_temp.u('b2'));
select ok(not exists (select 1 from public.discover_deck(100) where id = pg_temp.u('a1')), 'everyone else doesn''t');
select ok(exists (select 1 from public.discover_deck(100) where id = pg_temp.u('a2')), 'other women still show');
reset role;
-- Plus ends: incognito stops with it.
select set_config('amor.now', '2027-02-01 12:00:00+01', true);
select pg_temp.as_user(pg_temp.u('b2'));
select ok(exists (select 1 from public.discover_deck(100) where id = pg_temp.u('a1')), 'when Plus ends she shows again');
reset role;
select pg_temp.as_user(pg_temp.u('a1'));
select is((select incognito from public.my_plus_perks()), false, 'and her perks say incognito is off');
reset role;

select * from finish();
rollback;
