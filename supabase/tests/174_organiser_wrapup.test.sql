-- Organiser task 9: staff see whether an organiser has set up payouts (never the bank details), and the job claims
-- new-event pushes at most 500 at a time, so none are lost to the API's row cap.
begin;
select plan(11);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-28 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0174-' || substr(md5(n), 1, 12))::uuid $$;
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['o1','o2','ad','mo']) n;
insert into auth.users (id, email) select pg_temp.u('f' || i), 'f' || i || '@test.amor' from generate_series(1, 511) i;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status)
  select pg_temp.u('f' || i), 'F', '1996-01-01', 'woman', '{men}', 'lagos',
         (select id from public.areas where city_id = 'lagos' and name = 'Yaba'), 'active'
    from generate_series(1, 511) i;
insert into public.staff (user_id, role) values (pg_temp.u('ad'), 'admin'), (pg_temp.u('mo'), 'moderator');
insert into public.organisers (user_id, name, organisation, phone, link, status)
  select pg_temp.u(n), 'T', 'Vibes ' || n, '08031234567', 'https://x.example', 'approved' from unnest(array['o1','o2']) n;
insert into public.organiser_payouts (user_id, recipient_code, bank_name, account_name, last4)
  values (pg_temp.u('o1'), 'RCP_test1', 'Test Bank', 'TOBI TEST', '6789');

select pg_temp.as_user(pg_temp.u('ad'));
select results_eq($$ select * from public.admin_payouts_ready() $$, $$ select pg_temp.u('o1') $$,
                  'admins see who has set up payouts: ids only');
select pg_temp.as_user(pg_temp.u('mo'));
select throws_ok($$ select * from public.admin_payouts_ready() $$, '42501', null, 'not moderators');
select pg_temp.as_user(pg_temp.u('o1'));
select throws_ok($$ select * from public.admin_payouts_ready() $$, '42501', null, 'nor organisers');
select set_config('role', 'anon', true);
select throws_ok($$ select * from public.admin_payouts_ready() $$, '42501', null, 'nor anyone signed out');
reset role;

-- 511 followers, 10 of them pushed within the day; two events, so two queued rows each.
insert into public.organiser_follows (organiser, member, last_pushed_at)
  select pg_temp.u('o1'), pg_temp.u('f' || i), case when i <= 10 then public.app_now() end from generate_series(1, 511) i;
insert into public.events (organiser, name, venue, area_id, starts_at, ends_at, link, code, status)
  select pg_temp.u('o1'), n, 'Bature', (select min(id) from public.areas where city_id = 'lagos'), s, s + interval '4 hours',
         'https://x.example/g', public.new_event_code(), 'live'
    from (values ('Later', '2027-01-20 19:00+01'::timestamptz), ('Soonest', '2027-01-10 19:00+01')) v (n, s);
select is((select count(*)::int from public.organiser_pushes), 1022, 'queued');

select set_config('role', 'service_role', true);
create temp table first as select * from public.organiser_pushes_due();
select is((select count(*)::int from first), 500, 'at most 500 at a time; rows that will never send don''t take a place');
select results_eq($$ select distinct event_name from first $$, $$ values ('Soonest'::text) $$, 'naming the soonest');
reset role;
select is((select count(*)::int from public.organiser_pushes), 2, 'only the unclaimed follower is left, both rows');
select set_config('role', 'service_role', true);
create temp table second as select * from public.organiser_pushes_due();
select is((select count(*)::int from second), 1, 'then the rest');
select is((select count(*)::int from second s join first f using (user_id)), 0, 'nobody twice');
select is((select count(*)::int from public.organiser_pushes_due()), 0, 'once only');
reset role;

select * from finish();
rollback;
