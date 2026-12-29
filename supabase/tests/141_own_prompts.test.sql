-- Own prompts: one of a member's 3 prompts can be a question they wrote (10-80 characters).
begin;
select plan(9);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000141' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
select pg_temp.u(n), initcap(n), '1995-01-01', 'woman', '{men}', 'lagos', 'onboarding' from unnest(array['a1','b1']) n;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.listed(n int) returns int language sql as $$
  select id from public.prompts where active and city_scope is null order by id offset n limit 1 $$;
create or replace function pg_temp.answers(own text, own2 text default null) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('own_question', own, 'answer', 'Mine'),
    case when own2 is null then jsonb_build_object('prompt_id', pg_temp.listed(0), 'answer', 'Two')
         else jsonb_build_object('own_question', own2, 'answer', 'Two') end,
    jsonb_build_object('prompt_id', pg_temp.listed(1), 'answer', 'Three')) $$;

select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok($$ select public.save_prompt_answers(pg_temp.answers('What''s your go-to Lagos hangout?')) $$, 'one own question, two from the list');
select is((select pr.text from public.prompt_answers a join public.prompts pr on pr.id = a.prompt_id where a.user_id = auth.uid() and a.position = 1),
  'What''s your go-to Lagos hangout?', 'it shows like any prompt');
select ok((select not pr.active and pr.owner = auth.uid() from public.prompt_answers a join public.prompts pr on pr.id = a.prompt_id where a.user_id = auth.uid() and a.position = 1),
  'it belongs to her and is never offered to others');
select throws_ok($$ select public.save_prompt_answers(pg_temp.answers('Question one is mine?', 'Question two is mine too?')) $$, '23514', null, 'only one own question');
select throws_ok($$ select public.save_prompt_answers(pg_temp.answers('Too short')) $$, '23514', null, 'at least 10 characters');
select throws_ok(format($$ select public.save_prompt_answers(pg_temp.answers(%L)) $$, repeat('x', 81)), '23514', null, 'at most 80');
select lives_ok($$ select public.save_prompt_answers(pg_temp.answers('Best place for small chops?')) $$, 'changing it');
select is((select count(*)::int from public.prompts where owner = auth.uid()), 1, 'her old own question is cleared away');
reset role;
select pg_temp.as_user(pg_temp.u('b1'));
select lives_ok($$ select public.save_prompt_answers(pg_temp.answers('Best place for small chops?')) $$, 'someone else can write the same question');
reset role;

select * from finish();
rollback;
