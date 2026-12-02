-- The blocker's kept date: their chat has ended, so the card shows on the Chats tab (Phase 6A, task 7).
begin;
select plan(3);

update public.app_settings set require_verification = false;
select set_config('amor.now', '2026-12-04 12:00:00+01', true);
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000105' || n)::uuid $$;
create or replace function pg_temp.area(n text) returns int language sql as $$ select id from public.areas where city_id = 'lagos' and name = n $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, area_id, status) values
  (pg_temp.u('a1'), 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', pg_temp.area('Yaba'), 'active'),
  (pg_temp.u('b1'), 'Bayo', '1995-01-01', 'man', '{women}', 'lagos', pg_temp.area('Lekki Phase 1'), 'active');
insert into public.matches (id, user_a, user_b, created_at) values (pg_temp.u('f1'), pg_temp.u('a1'), pg_temp.u('b1'), '2026-12-04 10:00+01');
insert into public.spots (id, name, kind, area_id, lat, lng, source) values
  (pg_temp.u('aa'), 'Terra Kulture', 'gallery', pg_temp.area('Victoria Island'), 6.43, 3.42, 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
select pg_temp.as_user(pg_temp.u('a1'));
select public.propose_date(pg_temp.u('f1'), pg_temp.u('aa'), '[{"starts_at":"2026-12-05 14:00+01","ends_at":"2026-12-05 16:00+01"}]');
select pg_temp.as_user(pg_temp.u('b1'));
select public.pick_date_time((select id from public.my_date_plan(pg_temp.u('f1'))), 1);
select is((select count(*)::int from public.my_kept_dates()), 0, 'while the chat is live, the card is in the chat');
select public.block_user(pg_temp.u('a1'));
select is((select array_agg(match_id) from public.my_kept_dates()), array[pg_temp.u('f1')], 'after blocking, Bayo keeps the date');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select count(*)::int from public.my_kept_dates()), 0, 'the blocked person doesn''t');

select * from finish();
rollback;
