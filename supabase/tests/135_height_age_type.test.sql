-- Tester fixes: exact height (feet and inches) in About me; height and age ranges in My Type.
-- Age is a soft preference now: it never hides anyone from the deck, it only counts toward "Your type".
begin;
select plan(17);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000135' || n)::uuid $$;
insert into auth.users (id, email) values (pg_temp.u('a1'), 'ada@test.amor'), (pg_temp.u('b2'), 'bayo@test.amor'), (pg_temp.u('c3'), 'chidi@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  (pg_temp.u('a1'), 'Ada', public.lagos_today() - interval '26 years', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('b2'), 'Bayo', public.lagos_today() - interval '29 years 2 days', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('c3'), 'Chidi', public.lagos_today() - interval '41 years 2 days', 'man', '{women}', 'lagos', 'active');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- About me: an exact height in inches, 4'6" (54) to 7'0" (84).
select pg_temp.as_user(pg_temp.u('b2'));
select lives_ok($$select public.save_traits('{"height_in":71,"build":"athletic","personality":["funny"]}')$$, 'Bayo saves 5''11"');
select throws_ok($$select public.save_traits('{"height_in":53}')$$, '23514', null, 'not shorter than 4''6"');
select throws_ok($$select public.save_traits('{"height_in":85}')$$, '23514', null, 'not taller than 7''0"');
reset role;
select pg_temp.as_user(pg_temp.u('c3'));
select public.save_traits('{"height_in":66}');
reset role;
select pg_temp.as_user(pg_temp.u('a1'));
select is((select height from public.public_traits(pg_temp.u('b2'))), '5''11"', 'others see it in feet and inches');
select is((select height from public.public_traits(pg_temp.u('c3'))), '5''6"', '5''6"');

-- My Type: height and age ranges (either end may be open).
select lives_ok($$select public.save_my_type('{"height_min_in":69,"age_min":25,"age_max":32}')$$, 'Ada saves tall-ish, 25 to 32');
select throws_ok($$select public.save_my_type('{"age_min":17}')$$, '23514', null, 'ages start at 18');
select throws_ok($$select public.save_my_type('{"age_min":35,"age_max":30}')$$, '23514', null, 'min is not above max');
select throws_ok($$select public.save_my_type('{"height_min_in":75,"height_max_in":70}')$$, '23514', null, 'height min is not above max');
reset role;
select ok(public.fits_type(pg_temp.u('a1'), pg_temp.u('b2')), 'Bayo (5''11", 29) fits');
select ok(not public.fits_type(pg_temp.u('a1'), pg_temp.u('c3')), 'Chidi (5''6", 41) does not');
update public.my_type set height_min_in = null where user_id = pg_temp.u('a1');
select ok(not public.fits_type(pg_temp.u('a1'), pg_temp.u('c3')), 'age alone still counts toward the type');
update public.my_type set age_max = null where user_id = pg_temp.u('a1');
select ok(public.fits_type(pg_temp.u('a1'), pg_temp.u('c3')), 'an open top end fits anyone older');

-- Soft preference: someone outside the age range still comes up in Discover.
insert into public.discovery_prefs (user_id, age_min, age_max) values (pg_temp.u('a1'), 25, 30);
select ok(public.is_deck_candidate(pg_temp.u('a1'), pg_temp.u('c3')), 'age never hides anyone from the deck');

-- Old band answers were converted (checked on the conversion function the migration used).
select is(public.band_to_inches('h170_180'), 69, 'a 170–180 cm band becomes 5''9"');
select is(public.band_range_inches(array['h180_190', 'h190_plus']), int4range(71, 84, '[]'), 'type bands become one range');

-- The old columns are gone, so nothing reads a stale band.
select hasnt_column('public', 'profile_traits', 'height', 'About me has no height band any more');

select * from finish();
rollback;
