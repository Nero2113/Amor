-- Seamless matching (2026-12-22): everyone who liked you comes first in your deck (no label), and a
-- dealbreaker clash moves someone to the end of the deck instead of hiding them.
begin;
select plan(7);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000144' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','b2','b3','b4']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
select pg_temp.u(n), initcap(n), '1995-01-01', case when n = 'a1' then 'woman' else 'man' end,
       case when n = 'a1' then '{men}'::text[] else '{women}'::text[] end, 'lagos', 'active'
  from unnest(array['a1','b1','b2','b3','b4']) n;
create or replace function pg_temp.answer(who text, letters text, deal text default null) returns void language sql as $$
  insert into public.values_answers (user_id, question_id, answer, dealbreaker)
  select pg_temp.u(who), q.id, substr(letters, q.position, 1), coalesce(q.slug = deal, false) from public.values_questions q
$$;
-- Ada: faith central, a dealbreaker. B1 and B2 fit her perfectly; B3 is a plain liker who fits less;
-- B4 clashes on faith.
select pg_temp.answer('a1', 'AABAB', 'faith');
select pg_temp.answer('b1', 'AABAB');
select pg_temp.answer('b2', 'AABAB');
select pg_temp.answer('b3', 'CEDBC');
select pg_temp.answer('b4', 'BABAB');
insert into public.swipes (from_id, to_id, kind, created_at) values
  (pg_temp.u('b3'), pg_temp.u('a1'), 'like', now() - interval '1 hour'),
  (pg_temp.u('b4'), pg_temp.u('a1'), 'like', now() - interval '2 hours');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.order() returns text[] language sql as $$
  select array_agg(first_name) from (select first_name, row_number() over () n from public.discover_deck(100)) d $$;

select pg_temp.as_user(pg_temp.u('a1'));
select is((pg_temp.order())[1], 'B3', 'someone who liked her comes first, even if he fits her less');
select ok(not ((select note is not null or super_liked from public.discover_deck(100) where first_name = 'B3')),
  'with no label (Plus still shows who liked you)');
select is((pg_temp.order())[array_length(pg_temp.order(), 1)], 'B4', 'a dealbreaker clash comes last, even though he liked her');
select is(array_length(pg_temp.order(), 1), 4, 'nobody is hidden');
select is(public.dealbreaker_lowered(), 1, 'Discover can say how many people her dealbreakers moved down');
select is(public.likes_you_count(), 2, 'both likers count');
select lives_ok($$ select public.like_user('00000000-0000-0000-0000-0000000144b3') $$, 'liking him back is an instant match');
reset role;

select * from finish();
rollback;
