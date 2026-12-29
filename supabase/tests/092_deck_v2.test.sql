-- The deck with compatibility, My Type and Super Likes (Phase 5, task 4 ⭐).
begin;
select plan(11);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000092' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','b2','b3','b4','b5','b6']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Match', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b2'), 'Clash', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b3'), 'Type', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b4'), 'Noter', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ajah'), 'active'),
  (pg_temp.u('b5'), 'Super', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Ajah'), 'active'),
  (pg_temp.u('b6'), 'Quiet', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active');
create or replace function pg_temp.answer(who text, letters text) returns void language sql as $$
  insert into public.values_answers (user_id, question_id, answer)
  select pg_temp.u(who), q.id, substr(letters, q.position, 1) from public.values_questions q
$$;
select pg_temp.answer('a1', 'CABAB');
select pg_temp.answer('b1', 'CABAB');  -- 100%
select pg_temp.answer('b2', 'EEDBC');  -- low
insert into public.profile_traits (user_id, height_in) values (pg_temp.u('b3'), 73);
insert into public.my_type (user_id, height_min_in, height_max_in) values (pg_temp.u('a1'), 71, 74);
-- Noter liked Ada with a note; Super super-liked her.
insert into public.swipes (from_id, to_id, kind, note) values (pg_temp.u('b4'), pg_temp.u('a1'), 'like', 'Hi!');
insert into public.swipes (from_id, to_id, kind, super) values (pg_temp.u('b5'), pg_temp.u('a1'), 'like', true);
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- The scoring rule (lower = earlier).
select is(public.deck_score(10, 5, false, 50), 15::numeric, 'neutral: trip + shuffle');
select is(public.deck_score(10, 5, true, 50), -5::numeric, 'your type moves someone 20 minutes earlier');
select is(public.deck_score(10, 5, false, 100), 5::numeric, '100% compatible: 10 minutes earlier');
select is(public.deck_score(10, 5, false, 0), 25::numeric, '0%: 10 minutes later');
select is(public.deck_score(null, 5, false, null), 125::numeric, 'no trip or % known: 120 + shuffle, neutral %');

select pg_temp.as_user(pg_temp.u('a1'));
select is((select array_agg(first_name) from (select first_name from public.discover_deck(2)) d), array['Super', 'Noter'],
  'Super Likes first, then likes with a note (even from far away)');
select is((select array[compat::text, array_to_string(why, ',')] from public.discover_deck(100) where id = pg_temp.u('b1')),
  array['100', 'kids,relocation'], 'a card carries its % and why');
select ok((select compat is null from public.discover_deck(100) where id = pg_temp.u('b6')), 'no answers in common: no %');
select ok((select your_type from public.discover_deck(100) where id = pg_temp.u('b3')), 'a type fit is marked');
select ok((select super_liked from public.discover_deck(100) where id = pg_temp.u('b5')), 'a Super Like is marked');
-- The rest follow the scoring rule (checked as the owner, still as Ada).
reset role;
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.u('a1'))::text, true);
select ok((
  with d as (select id, row_number() over () as pos from public.discover_deck(100)),
  s as (select d.id, d.pos, public.deck_score(public.trip_minutes(pg_temp.area('Yaba'), p.area_id),
           public.shuffle_minutes(md5(d.id::text || pg_temp.u('a1')::text || public.lagos_today()::text)),
           public.fits_type(pg_temp.u('a1'), d.id), public.compatibility(pg_temp.u('a1'), d.id)) as score
          from d join public.profiles p on p.id = d.id where d.pos > 2)
  select bool_and(a.score <= b.score) from s a join s b on b.pos = a.pos + 1), 'everyone else is in deck_score order');
reset role;

select * from finish();
rollback;
