-- Add your own loves and can't-stands (owner, 2026-12-27): when something isn't on the list.
begin;
select plan(30);

update public.app_settings set require_verification = false;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000c7a1', 'ada@test.amor'),
  ('00000000-0000-0000-0000-00000000c7b2', 'bayo@test.amor'),
  ('00000000-0000-0000-0000-00000000c7c3', 'staff@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-00000000c7a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-00000000c7b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-00000000c7c3', 'Sade', '1990-01-01', 'woman', '{men}', 'lagos', 'active');
insert into public.staff (user_id, role) values ('00000000-0000-0000-0000-00000000c7c3', 'moderator');
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000c7a1');
-- ---------- Adding ----------
select ok(public.add_custom_taste('Boli', '🍌') ~ '^c-[0-9a-f]{12}$', 'a new item gets its own id');
select is(public.add_custom_taste('  boli  ', '🍌'), (select id from public.tastes where label = 'Boli'),
  'the same thing typed again (any case, extra spaces) is the same item');
select is(public.add_custom_taste('jollof', ''), 'jollof', 'something already on the list gives the list''s item');
select ok(public.add_custom_taste('Ludo', '') is not null, 'Ludo');
select is((select emoji from public.tastes where label = 'Ludo'), '✨', 'no emoji: a sparkle');
select is((select official from public.tastes where label = 'Ludo'), false,
  'members'' own items are not on the main list');
select throws_ok($$select public.add_custom_taste('a', '')$$, '23514', null, 'too short');
select throws_ok($$select public.add_custom_taste('This is far too long for a sticker', '')$$, '23514', null, 'too long');
select throws_ok($$select public.add_custom_taste('<b>hi</b>', '')$$, '23514', null, 'only letters, numbers and simple punctuation');
select throws_ok($$select public.add_custom_taste('Call 08031234567', '')$$, '23514', null, 'no phone numbers');
select throws_ok($$select public.add_custom_taste('dm me @ada', '')$$, '23514', null, 'no handles');
select throws_ok($$select public.add_custom_taste('my site.com', '')$$, '23514', null, 'no links');
select throws_ok($$select public.add_custom_taste('Ashawo', '')$$, '23514', null, 'the word filter');
select throws_ok($$select public.add_custom_taste('Hook ups', '')$$, '23514', null, 'the word filter catches phrases');
select throws_ok($$select public.add_custom_taste('Puzzles', 'ab')$$, '23514', null, 'the emoji must be an emoji');
select lives_ok($$select public.add_custom_taste('Scrabble', '')$$, 'Scrabble');
select lives_ok($$select public.add_custom_taste('Chess', '')$$, 'Chess');
select lives_ok($$select public.add_custom_taste('Sudoku', '')$$, 'Sudoku');
select throws_ok($$select public.add_custom_taste('Crosswords', '')$$, '23514', null, 'at most 5 new items each');

-- ---------- Saving ----------
select lives_ok($$select public.save_tastes(
  array['jollof', public.add_custom_taste('Boli', ''), public.add_custom_taste('Ludo', '')], '{}')$$,
  'two of your own among your loves');
select throws_ok($$select public.save_tastes(
  array['jollof', public.add_custom_taste('Boli', ''), public.add_custom_taste('Ludo', ''),
        public.add_custom_taste('Chess', '')], '{}')$$, '23514', null, 'but not three');
select throws_ok($$insert into public.tastes (id, label, emoji, position) values ('c-000000000000', 'X', 'x', 99)$$,
  '42501', null, 'members can''t write the list directly');

-- Someone else typing the same thing shares the item (so "Loves we share" works).
select pg_temp.as_user('00000000-0000-0000-0000-00000000c7b2');
select is(public.add_custom_taste('BOLI', ''), (select id from public.tastes where label = 'Boli'),
  'another member gets the same item');
select lives_ok($$select public.save_tastes(array['jollof','suya', public.add_custom_taste('Boli', '')], '{}')$$,
  'and can pick it');
select throws_ok($$select public.review_custom_taste((select id from public.tastes where label = 'Ludo'), 'hide')$$,
  '42501', null, 'members can''t review');

-- ---------- Staff ----------
select pg_temp.as_user('00000000-0000-0000-0000-00000000c7c3');
select is((select uses from public.custom_tastes_for_review() where label = 'Boli'), 2::bigint,
  'staff see how many people picked each one, most popular first');
select lives_ok($$select public.review_custom_taste((select id from public.tastes where label = 'Boli'), 'add')$$,
  'staff add a popular one to the main list');
select lives_ok($$select public.review_custom_taste((select id from public.tastes where label = 'Ludo'), 'hide')$$,
  'and hide a bad one');
select set_config('role', 'postgres', true);
select is((select official from public.tastes where label = 'Boli'), true, 'it is now on the main list');
select is((select count(*) from public.profile_tastes p join public.tastes t on t.id = p.taste_id where t.label = 'Ludo'),
  0::bigint, 'a hidden item comes off every profile');
select * from finish();
rollback;
