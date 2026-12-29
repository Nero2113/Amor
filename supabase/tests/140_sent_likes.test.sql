-- Sent likes: everyone you've liked who hasn't matched with you yet, newest first (free for everyone).
begin;
select plan(7);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000140' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','b2','b3','b4','b5']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
select pg_temp.u(n), initcap(n), '1995-01-01', case when n = 'a1' then 'woman' else 'man' end,
       case when n = 'a1' then '{men}'::text[] else '{women}'::text[] end, 'lagos', 'active'
  from unnest(array['a1','b1','b2','b3','b4','b5']) n;
-- Ada liked b1 (with a note), b2 (a Super Like), b3 (later matched), b4 (later paused), passed b5.
insert into public.swipes (from_id, to_id, kind, note, super, created_at) values
  (pg_temp.u('a1'), pg_temp.u('b1'), 'like', 'Hi!', false, now() - interval '3 hours'),
  (pg_temp.u('a1'), pg_temp.u('b2'), 'like', null, true, now() - interval '1 hour'),
  (pg_temp.u('a1'), pg_temp.u('b3'), 'like', null, false, now() - interval '2 hours'),
  (pg_temp.u('a1'), pg_temp.u('b4'), 'like', null, false, now() - interval '4 hours'),
  (pg_temp.u('a1'), pg_temp.u('b5'), 'pass', null, false, now());
insert into public.matches (user_a, user_b) values (least(pg_temp.u('a1'), pg_temp.u('b3')), greatest(pg_temp.u('a1'), pg_temp.u('b3')));
update public.profiles set status = 'paused' where id = pg_temp.u('b4');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(first_name) from public.my_sent_likes()), array['B2', 'B1'],
  'people she liked and hasn''t matched with, newest first (not passed, matched or hidden)');
select is((select note from public.my_sent_likes() where first_name = 'B1'), 'Hi!', 'with her note');
select ok((select super_liked from public.my_sent_likes() where first_name = 'B2'), 'and whether it was a Super Like');
select ok((select age from public.my_sent_likes() limit 1) between 18 and 99, 'with their age');
reset role;

-- Blocking either way removes them.
insert into public.blocks (blocker, blocked) values (pg_temp.u('b1'), pg_temp.u('a1'));
select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(first_name) from public.my_sent_likes()), array['B2'], 'someone who blocked her is gone');
reset role;
select pg_temp.as_user(pg_temp.u('b2'));
select is((select count(*)::int from public.my_sent_likes()), 0, 'each person only sees their own');
reset role;
select throws_ok($$ set local role anon; select * from public.my_sent_likes() $$, '42501', null, 'not without signing in');

select * from finish();
rollback;
