-- Amor Plus revamp (owner, 2026-12-22): ₦20,000 a month; rewinds, likes, Top Picks and read ticks
-- move into Plus. Free: 1 rewind, 50 likes, 5 picks, delivered ticks only.
begin;
select plan(15);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-22 12:00:00+01', true);   -- a Tuesday
create or replace function pg_temp.u(n int) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-000000146' || lpad(to_hex(n), 3, '0'))::uuid $$;
-- 0: free woman; 1: Plus woman; 2..80: men both can see.
insert into auth.users (id, email) select pg_temp.u(n), 'u' || n || '@test.amor' from generate_series(0, 80) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
  select pg_temp.u(n), 'P' || n, '1995-01-01', case when n < 2 then 'woman' else 'man' end,
         case when n < 2 then '{men}'::text[] else '{women}'::text[] end, 'lagos', 'active'
  from generate_series(0, 80) n;
insert into public.plus_memberships (user_id, ends_at) values (pg_temp.u(1), '2027-01-22 12:00+01');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select is(public.plus_price(), 2000000, 'Amor Plus is ₦20,000 a month');

-- Rewinds: 1 free, unlimited with Plus.
select pg_temp.as_user(pg_temp.u(0));
select public.pass_user(pg_temp.u(n)) from generate_series(2, 4) n;
select lives_ok($$ select public.rewind_pass() $$, 'a free member can rewind once a day');
select throws_ok($$ select public.rewind_pass() $$, 'P0001', null, 'but not twice');
reset role;
select pg_temp.as_user(pg_temp.u(1));
select public.pass_user(pg_temp.u(n)) from generate_series(2, 6) n;
select is((select count(*)::int from (select public.rewind_pass() from generate_series(1, 5)) x), 5, 'Plus rewinds as often as it likes');
reset role;

-- Likes: 50 free, unlimited with Plus.
select pg_temp.as_user(pg_temp.u(0));
select public.like_user(pg_temp.u(n)) from generate_series(5, 54) n;
select throws_ok(format($$ select public.like_user(%L) $$, pg_temp.u(55)), 'P0001', null, 'free: 50 likes a day');
reset role;
select pg_temp.as_user(pg_temp.u(1));
select is((select count(*)::int from (select public.like_user(pg_temp.u(n)) from generate_series(7, 66) n) x), 60, 'Plus: no daily like limit');
reset role;

-- Top Picks: 5 free, 10 with Plus.
delete from public.swipes where from_id in (pg_temp.u(0), pg_temp.u(1));
select pg_temp.as_user(pg_temp.u(0));
select is((select count(*)::int from public.my_top_picks()), 5, 'free: 5 Top Picks a day');
reset role;
select pg_temp.as_user(pg_temp.u(1));
select is((select count(*)::int from public.my_top_picks()), 10, 'Plus: 10 Top Picks a day');
reset role;
-- Picks are chosen once a day: someone who joins later stays in the deck, so a small pool doesn't
-- empty into Top Picks. (Women interested in women: only these three.)
insert into auth.users (id, email) select pg_temp.u(n), 'w' || n || '@test.amor' from generate_series(91, 93) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
  select pg_temp.u(n), 'W' || n, '1995-01-01', 'woman', '{women}', 'lagos', 'active' from generate_series(91, 92) n;
select pg_temp.as_user(pg_temp.u(91));
select is((select count(*)::int from public.my_top_picks()), 1, 'a small pool: one pick today');
reset role;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
  values (pg_temp.u(93), 'W93', '1995-01-01', 'woman', '{women}', 'lagos', 'active');
select pg_temp.as_user(pg_temp.u(91));
select ok(not exists (select 1 from public.my_top_picks() where id = pg_temp.u(93)), 'someone who joins later stays in the deck, not today''s picks');
reset role;
select set_config('amor.now', '2026-12-25 20:00:00+01', true);   -- a Friday
select pg_temp.as_user(pg_temp.u(0));
select is((select count(*)::int from public.my_top_picks()), 5, 'free on a Friday: still 5 (date night extras are Plus)');
reset role;
select pg_temp.as_user(pg_temp.u(1));
select is((select count(*)::int from public.my_top_picks()), 15, 'Plus on a Friday: 15');
reset role;

-- Read ticks: only a Plus sender learns when their message was read.
select set_config('amor.now', '2026-12-22 12:00:00+01', true);
insert into public.matches (id, user_a, user_b) values
  ('00000000-0000-0000-0000-000000146f01', least(pg_temp.u(0), pg_temp.u(2)), greatest(pg_temp.u(0), pg_temp.u(2))),
  ('00000000-0000-0000-0000-000000146f02', least(pg_temp.u(1), pg_temp.u(3)), greatest(pg_temp.u(1), pg_temp.u(3)));
select pg_temp.as_user(pg_temp.u(2));
select public.mark_chat('00000000-0000-0000-0000-000000146f01', true);
reset role;
select pg_temp.as_user(pg_temp.u(3));
select public.mark_chat('00000000-0000-0000-0000-000000146f02', true);
reset role;
select is((select read_up_to from public.chat_reads where match_id = '00000000-0000-0000-0000-000000146f01'), null,
  'a free member sees delivered, not read');
select isnt((select read_up_to from public.chat_reads where match_id = '00000000-0000-0000-0000-000000146f02'), null,
  'a Plus member sees when it was read');
select isnt((select delivered_up_to from public.chat_reads where match_id = '00000000-0000-0000-0000-000000146f01'), null,
  'delivered ticks stay free');

select * from finish();
rollback;
