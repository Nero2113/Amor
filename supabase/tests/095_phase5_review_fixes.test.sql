-- Phase 5 final review fixes: no answer-guessing by re-saving; picks that Super Like you aren't hidden.
begin;
select plan(8);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-02 09:00:00+01', true);
create or replace function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000095' || lpad(n::text, 2, '0'))::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(g), 'f' || g || '@test.amor' from generate_series(1, 4) g;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u(1), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u(2), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u(3), 'Chidi', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u(4), 'Dayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Yaba'), 'active');
create or replace function pg_temp.answers(letters text) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('question_id', q.id, 'answer', substr(letters, q.position, 1)))
    from public.values_questions q
$$;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- Re-saving to read off someone's answers from the % is limited: 3 changes a Lagos day.
select pg_temp.as_user(pg_temp.u(1));
select public.save_values(pg_temp.answers('CABAB'));
select public.save_values(pg_temp.answers('BABAB'));
select public.save_values(pg_temp.answers('AABAB'));
select throws_ok($$ select public.save_values(pg_temp.answers('DABAB')) $$, 'P0001', null,
  'a 4th change of values in one day is refused');
select public.save_my_type('{"builds": ["slim"]}');
select public.save_my_type('{"builds": ["athletic"]}');
select public.save_my_type('{"builds": ["curvy"]}');
select throws_ok($$ select public.save_my_type('{"builds": ["big"]}') $$, 'P0001', null,
  'a 4th change of My Type in one day is refused');
select set_config('amor.now', '2026-12-03 09:00:00+01', true);
select lives_ok($$ select public.save_values(pg_temp.answers('CABAB')) $$, 'the next day it works again');
select throws_ok($$ select public.my_compat(pg_temp.u(2)) $$, '42883', null,
  'there is no % lookup by id for members (only cards in your deck carry one)');

-- A pick who Super Likes you (or likes you with a note) after today's picks were chosen.
select public.save_values(pg_temp.answers('CABAB'));
reset role;
insert into public.values_answers (user_id, question_id, answer)
  select g.id, q.id, substr('CABAB', q.position, 1) from public.values_questions q,
  (values (pg_temp.u(2)), (pg_temp.u(3))) g(id);
select pg_temp.as_user(pg_temp.u(1));
select ok(exists (select 1 from public.my_top_picks() where id = pg_temp.u(2)), 'Bayo is one of Ada''s picks');
select pg_temp.as_user(pg_temp.u(2));
select public.super_like_user(pg_temp.u(1), 'You look kind');
select pg_temp.as_user(pg_temp.u(3));
select public.like_user(pg_temp.u(1), 'Hello!');
select pg_temp.as_user(pg_temp.u(1));
select is((select array_agg(first_name) from (select first_name from public.discover_deck(2)) d),
  array['Bayo', 'Chidi'], 'a pick who then Super Likes you goes to the top of the deck, then a note-like');
select ok((select super_liked and note = 'You look kind' from public.discover_deck(1)), 'with the sticker and note');
select ok(not exists (select 1 from public.my_top_picks() where id in (pg_temp.u(2), pg_temp.u(3))),
  'and leaves the board, so it isn''t shown twice');
reset role;

select * from finish();
rollback;
