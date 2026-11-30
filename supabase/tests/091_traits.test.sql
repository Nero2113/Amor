-- About me and My Type (Phase 5, task 3).
begin;
select plan(14);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000091' || n)::uuid $$;
insert into auth.users (id, email) values (pg_temp.u('a1'), 'ada@test.amor'), (pg_temp.u('b2'), 'bayo@test.amor'), (pg_temp.u('c3'), 'chidi@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  (pg_temp.u('b2'), 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  (pg_temp.u('c3'), 'Chidi', '1994-04-04', 'man', '{women}', 'lagos', 'active');
insert into public.profile_tastes (user_id, taste_id, kind) values (pg_temp.u('b2'), 'football', 'love'), (pg_temp.u('c3'), 'books', 'love');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- Bayo and Chidi fill in About me.
select pg_temp.as_user(pg_temp.u('b2'));
select lives_ok($$select public.save_traits('{"height":"h180_190","build":"athletic","style":"streetwear","personality":["funny","outgoing"]}')$$, 'Bayo saves About me');
select throws_ok($$select public.save_traits('{"height":"h180_190","personality":["funny","calm","romantic","homebody"]}')$$, '23514', null, 'up to 3 personality traits');
select throws_ok($$select public.save_traits('{"height":"giant"}')$$, '23514', null, 'only listed choices');
reset role;
select pg_temp.as_user(pg_temp.u('c3'));
select public.save_traits('{"height":"h160_170","build":"slim","style":"corporate","personality":["calm"]}');
reset role;

-- Ada's type: tall, athletic or slim, funny; loves football.
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok($$select public.save_my_type('{"heights":["h180_190","h190_plus"],"builds":["athletic","slim"],"personalities":["funny"],"loves":["football"]}')$$,
  'Ada saves her type');
select is((select count(*) from public.profile_traits where user_id <> auth.uid()), 0::bigint, 'she can''t read others'' traits directly');
select is((select array[height, style] from public.public_traits(pg_temp.u('b2'))), array['h180_190', 'streetwear'],
  'she sees Bayo''s height and style');
select is((select personality from public.public_traits(pg_temp.u('b2'))), array['funny', 'outgoing'], 'and personality');
select ok((select not (to_jsonb(t) ? 'build') and not (to_jsonb(t)::text like '%athletic%') from public.public_traits(pg_temp.u('b2')) t),
  'never his build');
reset role;
select pg_temp.as_user(pg_temp.u('b2'));
select is((select count(*) from public.my_type), 0::bigint, 'nobody sees Ada''s type');
reset role;

select ok(public.fits_type(pg_temp.u('a1'), pg_temp.u('b2')), 'Bayo fits Ada''s type (every filled category matches)');
select ok(not public.fits_type(pg_temp.u('a1'), pg_temp.u('c3')), 'Chidi doesn''t (height, personality, loves)');
select ok(not public.fits_type(pg_temp.u('b2'), pg_temp.u('a1')), 'nobody fits someone with no type');
-- Empty categories don't count.
update public.my_type set heights = '{}', personalities = '{}', loves = '{}' where user_id = pg_temp.u('a1');
select ok(public.fits_type(pg_temp.u('a1'), pg_temp.u('c3')), 'with only builds chosen, slim Chidi fits');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$select public.fits_type('00000000-0000-0000-0000-0000000091a1', '00000000-0000-0000-0000-0000000091b2')$$, '42501', null,
  'members can''t test who fits whom');
reset role;

select * from finish();
rollback;
