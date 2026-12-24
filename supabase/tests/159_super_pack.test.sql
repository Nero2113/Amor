-- Extra Super Likes (owner, 2026-12-23): ₦5,000 buys 10 more for this Lagos week (Monday to Sunday),
-- for anyone; used after the free daily one (and Plus's 5); unused ones end with the week.
begin;
select plan(13);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-23 12:00:00+01', true);  -- a Wednesday
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000159' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor'
  from unnest(array['a1','b0','b1','b2','b3','b4','b5','b6','b7','b8','b9','c1','c2','c3']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u(n), initcap(n), '1995-01-01', case when n = 'a1' then 'woman' else 'man' end,
         case when n = 'a1' then '{men}'::text[] else '{women}'::text[] end, 'lagos', pg_temp.area('Yaba'), 'active'
  from unnest(array['a1','b0','b1','b2','b3','b4','b5','b6','b7','b8','b9','c1','c2','c3']) n;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create temp table kv (k text primary key, v text);
grant select, insert on kv to authenticated;
create or replace function pg_temp.v(k text) returns text language sql as $$ select v from kv where k = $1 $$;
create or replace function pg_temp.pay(w text, k text) returns text language sql as $$
  select public.apply_payment(pg_temp.v(w), (select amount_kobo from public.payments where reference = pg_temp.v(w)), 'NGN', 1, k, null)
$$;

select pg_temp.as_user(pg_temp.u('a1'));
select public.super_like_user(pg_temp.u('b0'));
select throws_ok(format($$ select public.super_like_user(%L) $$, pg_temp.u('b1')), 'P0001', null, 'a free member has used today''s one');
select is((select extra_left from public.my_super_likes()), 0, 'no extras yet');
insert into kv select 'a1', reference from public.start_super_pack_checkout();
select throws_ok($$ select * from public.start_super_pack_checkout() $$, 'P0001', null, 'one checkout at a time');
reset role;
select is((select array[price_kobo, amount_kobo] from public.payments where reference = pg_temp.v('a1')),
  array[500000, public.checkout_amount(500000)], '₦5,000 plus Paystack''s fee');
select is((select kind from public.payments where reference = pg_temp.v('a1')), 'super_pack', 'recorded as a Super Like pack');
select is(pg_temp.pay('a1', 'charge.success:p1'), 'issued', 'paying adds them');
select is(pg_temp.pay('a1', 'reconcile:p1'), 'duplicate', 'the same payment twice adds nothing');

select pg_temp.as_user(pg_temp.u('a1'));
select is((select extra_left from public.my_super_likes()), 10, '10 extra this week');
select is((select week_ends_at from public.my_super_likes()), '2026-12-27 23:00:00+00'::timestamptz, 'until Sunday midnight in Lagos');
select lives_ok($$ select public.super_like_user(n) from unnest(array[pg_temp.u('b1'), pg_temp.u('b2'), pg_temp.u('b3')]) n $$,
  'the extras are used once the free one is gone');
select is((select extra_left from public.my_super_likes()), 7, 'three used, seven left');

-- A new week: unused extras are gone, the free daily one comes back.
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
select is((select extra_left from public.my_super_likes()), 0, 'extras end with the week');
select public.super_like_user(pg_temp.u('c1'));
select throws_ok(format($$ select public.super_like_user(%L) $$, pg_temp.u('c2')), 'P0001', null, 'then only the free one again');

select * from finish();
rollback;
