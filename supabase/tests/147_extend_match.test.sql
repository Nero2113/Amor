-- Extend a match (Amor Plus, 2026-12-22): once per match, 24 more hours on the 72-hour clock while
-- nobody has written yet.
begin;
select plan(10);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-22 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000147' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
select pg_temp.u(n), initcap(n), '1995-01-01', case when n in ('a1','c1') then 'woman' else 'man' end,
       case when n in ('a1','c1') then '{men}'::text[] else '{women}'::text[] end, 'lagos', 'active'
  from unnest(array['a1','b1','c1','d1']) n;
insert into public.plus_memberships (user_id, ends_at) values (pg_temp.u('a1'), '2027-01-22 12:00+01');
-- Match 1: Ada (Plus) and Bayo, made 70 hours ago. Match 2: Chi (free) and Dayo, 70 hours ago.
insert into public.matches (id, user_a, user_b, created_at) values
  ('00000000-0000-0000-0000-000000147f01', least(pg_temp.u('a1'), pg_temp.u('b1')), greatest(pg_temp.u('a1'), pg_temp.u('b1')), '2026-12-19 14:00+01'),
  ('00000000-0000-0000-0000-000000147f02', least(pg_temp.u('c1'), pg_temp.u('d1')), greatest(pg_temp.u('c1'), pg_temp.u('d1')), '2026-12-19 14:00+01');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('c1'));
select throws_ok($$ select public.extend_match('00000000-0000-0000-0000-000000147f02') $$, '42501', null, 'extending needs Amor Plus');
reset role;
select pg_temp.as_user(pg_temp.u('a1'));
select is(public.extend_match('00000000-0000-0000-0000-000000147f01'), '2026-12-23 14:00+01'::timestamptz, 'Plus adds 24 hours');
select throws_ok($$ select public.extend_match('00000000-0000-0000-0000-000000147f01') $$, 'P0001', null, 'once per match');
select is((select expires_at from public.my_chats() where match_id = '00000000-0000-0000-0000-000000147f01'),
  '2026-12-23 14:00+01'::timestamptz, 'the chat list shows the new deadline');
reset role;

-- 74 hours after matching: the extended match is still open, the other has expired.
select set_config('amor.now', '2026-12-22 16:00:00+01', true);
select is(public.expire_matches(), 1, 'the expiry job ends only the match that wasn''t extended');
select is(public.chat_visible('00000000-0000-0000-0000-000000147f01', pg_temp.u('b1')), true, 'both can still chat in the extended match');
select is((select count(*)::int from public.matches_needing_warning() where match_id = '00000000-0000-0000-0000-000000147f01'), 0,
  'no reminder yet: 22 hours are left');
select set_config('amor.now', '2026-12-23 04:00:00+01', true);   -- 10 hours left
select is((select count(*)::int from public.matches_needing_warning() where match_id = '00000000-0000-0000-0000-000000147f01'), 2,
  'the 12-hours-left warning counts from the new deadline');
-- 97 hours: the extra day is over too.
select set_config('amor.now', '2026-12-23 15:00:00+01', true);
select is(public.expire_matches(), 1, 'after the extra 24 hours it ends like any other');
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok($$ select public.extend_match('00000000-0000-0000-0000-000000147f01') $$, null, null, 'an ended match can''t be extended');
reset role;

select * from finish();
rollback;
