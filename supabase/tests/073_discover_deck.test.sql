-- The deck (Phase 3, task 5 ⭐): who appears, and in what order.
begin;
select plan(23);

update public.app_settings set require_verification = false;
create or replace function pg_temp.area(n text) returns int language sql as $$
  select id from public.areas where city_id = 'lagos' and name = n
$$;
create or replace function pg_temp.u(n int) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-0000000020' || lpad(n::text, 2, '0'))::uuid
$$;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
-- Made-up people. 1 = Ada (woman in Yaba, likes men), the viewer.
create or replace function pg_temp.person(n int, name text, gender text, likes text[], area text,
  status text default 'active', dob date default '1995-01-01', city text default 'lagos')
returns void language sql as $$
  insert into auth.users (id, email) values (pg_temp.u(n), lower(name) || n || '@test.amor');
  insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  values (pg_temp.u(n), name, dob, gender, likes, city, pg_temp.area(area), status);
$$;
select pg_temp.person(1, 'Ada', 'woman', '{men}', 'Yaba', dob => '1997-02-02');
-- 10 men in Yaba (her area) and 10 in Ajah (far, across the bridge).
select pg_temp.person(10 + n, 'Near' || n, 'man', '{women}', 'Yaba') from generate_series(0, 9) n;
select pg_temp.person(30 + n, 'Far' || n, 'man', '{women}', 'Ajah') from generate_series(0, 9) n;
-- People who must never appear for Ada.
select pg_temp.person(50, 'Paused', 'man', '{women}', 'Yaba', 'paused');
select pg_temp.person(51, 'Leaving', 'man', '{women}', 'Yaba', 'pending_deletion');
select pg_temp.person(52, 'Banned', 'man', '{women}', 'Yaba', 'banned');
select pg_temp.person(53, 'New', 'man', '{women}', 'Yaba', 'onboarding');
select pg_temp.person(54, 'Ibadan', 'man', '{women}', null, city => 'elsewhere');
select pg_temp.person(55, 'Gbenga', 'man', '{men}', 'Yaba');
select pg_temp.person(56, 'Ifeoma', 'woman', '{men}', 'Yaba');
select pg_temp.person(57, 'Older', 'man', '{women}', 'Yaba', dob => '1980-01-01');
-- A main photo and a first prompt for one person, to check what a card carries.
insert into storage.objects (bucket_id, name) values ('photos', pg_temp.u(10)::text || '/main.webp');
insert into public.photos (user_id, position, storage_path, width, height, crop_x, crop_y, crop_zoom)
values (pg_temp.u(10), 1, pg_temp.u(10)::text || '/main.webp', 1600, 2000, 0.4, 0.3, 1.5);
insert into public.prompt_answers (user_id, position, prompt_id, answer) values (pg_temp.u(10), 1, 1, 'Suya at Yaba.');

create or replace function pg_temp.deck_ids() returns uuid[] language sql as $$
  select coalesce(array_agg(id order by ord), '{}') from (
    select id, row_number() over () ord from public.discover_deck(100)) d
$$;

select pg_temp.as_user(pg_temp.u(1));
select is(cardinality(pg_temp.deck_ids()), 21, 'Ada sees the 20 eligible men, plus Older until she narrows her ages');
select ok(not pg_temp.u(1) = any(pg_temp.deck_ids()), 'never herself');
select ok(not pg_temp.u(50) = any(pg_temp.deck_ids()), 'never someone paused');
select ok(not pg_temp.u(51) = any(pg_temp.deck_ids()), 'never someone deleting their account');
select ok(not pg_temp.u(52) = any(pg_temp.deck_ids()), 'never someone banned');
select ok(not pg_temp.u(53) = any(pg_temp.deck_ids()), 'never someone still onboarding');
select ok(not pg_temp.u(54) = any(pg_temp.deck_ids()), 'never someone on the waitlist (city not open)');
select ok(not pg_temp.u(55) = any(pg_temp.deck_ids()), 'never a man who isn''t interested in women');
select ok(not pg_temp.u(56) = any(pg_temp.deck_ids()), 'never a woman, when Ada likes men');

-- Closeness: people in her area come up more often, but far people still appear.
select cmp_ok((select count(*) from unnest((pg_temp.deck_ids())[1:10]) x where x in (select pg_temp.u(10 + n) from generate_series(0, 9) n)),
  '>=', 8::bigint, 'most of the first 10 are in her area');
select ok(pg_temp.u(35) = any(pg_temp.deck_ids()), 'and someone across the bridge can still appear');
select is((select minutes from public.discover_deck(100) where id = pg_temp.u(10)), 0, 'cards know the trip time (0 = her area)');
select ok((select minutes from public.discover_deck(100) where id = pg_temp.u(30)) >= 45, 'Ajah is a long trip from Yaba');

-- What a card carries.
select is((select array[first_name, area_name, main_photo_path, prompt_answer] from public.discover_deck(100) where id = pg_temp.u(10)),
  array['Near0', 'Yaba', pg_temp.u(10)::text || '/main.webp', 'Suya at Yaba.'], 'name, area, main photo and first prompt');
select is((select array[crop_x, crop_y, crop_zoom] from public.discover_deck(100) where id = pg_temp.u(10)),
  array[0.4, 0.3, 1.5]::numeric[], 'and the photo''s chosen crop');

-- Age range: a soft preference since the tester fixes (My Type), so an old filter hides nobody.
reset role;
insert into public.discovery_prefs (user_id, age_min, age_max) values (pg_temp.u(1), 25, 35);
select pg_temp.as_user(pg_temp.u(1));
select ok(pg_temp.u(57) = any(pg_temp.deck_ids()), 'outside her old age filter: still shown');

-- Swiped and matched people leave the deck; a rewound pass comes back.
select public.pass_user(pg_temp.u(11));
select public.like_user(pg_temp.u(12));
select ok(not (pg_temp.u(11) = any(pg_temp.deck_ids()) or pg_temp.u(12) = any(pg_temp.deck_ids())), 'passed and liked people leave the deck');
select public.rewind_pass();
select ok(pg_temp.u(11) = any(pg_temp.deck_ids()), 'a rewound pass comes back');
select is((select array_agg(id) from public.discover_deck(100, pg_temp.u(11))), array[pg_temp.u(11)], 'one person''s card can be fetched on its own (after a rewind)');
reset role;

-- Someone who liked her WITH a note comes first, note shown; a plain like is not marked.
select pg_temp.as_user(pg_temp.u(39));
select public.like_user(pg_temp.u(1), 'Jollof debate? I say party jollof.');
reset role;
select pg_temp.as_user(pg_temp.u(38));
select public.like_user(pg_temp.u(1));
reset role;
select pg_temp.as_user(pg_temp.u(1));
select is((select array[id::text, note] from public.discover_deck(1)), array[pg_temp.u(39)::text, 'Jollof debate? I say party jollof.'],
  'someone who liked her with a note comes first, with their note (even from far away)');
select is((select note from public.discover_deck(100) where id = pg_temp.u(38)), null, 'a plain like isn''t marked');
reset role;

-- An empty deck is just empty; and nobody on the waitlist sees anyone.
update public.profiles set interested_in = '{women}' where id = pg_temp.u(1);
select pg_temp.as_user(pg_temp.u(1));
select is(cardinality(pg_temp.deck_ids()), 0, 'a deck nobody fits is empty, not an error');
reset role;
select pg_temp.as_user(pg_temp.u(54));
select is(cardinality(pg_temp.deck_ids()), 0, 'someone on the waitlist sees nobody');
reset role;

select * from finish();
rollback;
