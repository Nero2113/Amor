-- Values questions, compatibility % and dealbreakers (Phase 5, task 1 ⭐).
begin;
select plan(20);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000090' || n)::uuid $$;
insert into auth.users (id, email) values (pg_temp.u('a1'), 'ada@test.amor'), (pg_temp.u('b2'), 'tunde@test.amor'),
  (pg_temp.u('c3'), 'uche@test.amor'), (pg_temp.u('d4'), 'bayo@test.amor'), (pg_temp.u('e5'), 'chidi@test.amor'),
  (pg_temp.u('f6'), 'new@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('b2'), 'Tunde', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('c3'), 'Uche', '1996-06-06', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('d4'), 'Bayo', '1994-04-04', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('e5'), 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('f6'), 'New', '1994-04-04', 'man', '{women}', 'lagos', 'onboarding');
-- Answers as letters in question order: faith, kids, relocation, career, family.
create or replace function pg_temp.answer(who text, letters text, deal text default '') returns void language sql as $$
  insert into public.values_answers (user_id, question_id, answer, dealbreaker)
  select pg_temp.u(who), q.id, substr(letters, q.position, 1), position(q.slug in deal) > 0
    from public.values_questions q where substr(letters, q.position, 1) <> '-'
$$;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- ---------- The content ----------
select is((select array_agg(slug || ':' || weight order by position) from public.values_questions),
  array['faith:25', 'kids:25', 'relocation:15', 'career:15', 'family:20'], 'five questions with the approved weights');
select is((select fit from public.values_fit f join public.values_questions q on q.id = f.question_id
            where q.slug = 'kids' and a = 'A' and b = 'D'), 1::numeric, 'kids: yes and "have kids, want more" fit');

-- ---------- The worked example ----------
select pg_temp.answer('a1', 'CABAB');
select pg_temp.answer('b2', 'AACCA');
select is(public.compatibility(pg_temp.u('a1'), pg_temp.u('b2')), 63, 'Ada and Tunde: 63% (the worked example)');
select is(public.compatibility(pg_temp.u('b2'), pg_temp.u('a1')), 63, 'the same both ways');
select is(public.compat_why(pg_temp.u('a1'), pg_temp.u('b2')), array['kids'], 'they agree on kids (faith is never named)');
select pg_temp.answer('c3', 'CABAB');
select is(public.compatibility(pg_temp.u('a1'), pg_temp.u('c3')), 100, 'identical answers: 100%');
select is(public.compat_why(pg_temp.u('a1'), pg_temp.u('c3')), array['kids', 'relocation'], 'at most two reasons');
-- Only faith and kids answered: (25*0.5 + 25*1) / 50 = 75.
delete from public.values_answers where user_id = pg_temp.u('b2') and question_id in
  (select id from public.values_questions where slug in ('relocation', 'career', 'family'));
select is(public.compatibility(pg_temp.u('a1'), pg_temp.u('b2')), 75, 'only shared questions count');
select is(public.compatibility(pg_temp.u('a1'), pg_temp.u('d4')), null, 'nothing in common: no %');

-- ---------- Dealbreakers ----------
delete from public.values_answers where user_id = pg_temp.u('c3');
select pg_temp.answer('c3', 'AABAB', 'faith');   -- Uche: Christian, faith central, a dealbreaker
select pg_temp.answer('d4', 'BABAB');            -- Bayo: Muslim, faith central (A–B fit 0)
select pg_temp.answer('e5', 'CABAB');            -- Chidi: religious but flexible (A–C fit 0.5)
select pg_temp.as_user(pg_temp.u('c3'));
-- Softer dealbreakers (2026-12-22): a clash comes last in the deck instead of vanishing.
select ok((select pos from (select id, row_number() over () as pos from public.discover_deck(100)) d where id = pg_temp.u('d4'))
        > (select pos from (select id, row_number() over () as pos from public.discover_deck(100)) d where id = pg_temp.u('e5')),
  'a dealbreaker clash comes after a workable answer');
select ok(exists (select 1 from public.discover_deck(100) where id = pg_temp.u('e5')), 'a workable answer still shows');
select lives_ok($$select public.like_user('00000000-0000-0000-0000-0000000090d4')$$, 'and someone who clashes can still be liked');
reset role;
select pg_temp.as_user(pg_temp.u('d4'));
select ok(exists (select 1 from public.discover_deck(100) where id = pg_temp.u('c3')), 'they see her too (she liked them, so she comes first)');
reset role;

-- ---------- Saving and privacy ----------
select pg_temp.as_user(pg_temp.u('f6'));
select throws_ok($$select public.save_values('[{"question_id":1,"answer":"A"}]'::jsonb)$$, '23514', null, 'all five are needed');
select throws_ok($$select public.save_values((select jsonb_agg(jsonb_build_object('question_id', id, 'answer', 'Z')) from public.values_questions))$$,
  '23514', null, 'only the listed answers');
select lives_ok($$select public.save_values((select jsonb_agg(jsonb_build_object('question_id', id, 'answer', 'A', 'dealbreaker', slug = 'kids')) from public.values_questions))$$,
  'five answers save');
reset role;
select pg_temp.as_user(pg_temp.u('d4'));
select is((select count(*) from public.values_answers where user_id <> auth.uid()), 0::bigint, 'nobody reads anyone else''s answers or dealbreakers');
select throws_ok($$select public.compatibility('00000000-0000-0000-0000-0000000090a1', '00000000-0000-0000-0000-0000000090b2')$$,
  '42501', null, 'members can''t compare any two people');
reset role;
select is(public.compatibility(pg_temp.u('d4'), pg_temp.u('e5')), 88, 'their % (faith B–C: 87.5 → 88), shown only on their cards');

-- ---------- Finishing onboarding needs the values ----------
update public.profiles set status = 'paused' where id = pg_temp.u('a1');
delete from public.values_answers where user_id = pg_temp.u('a1');
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, 'un-pausing without values is fine');
reset role;

select * from finish();
rollback;
