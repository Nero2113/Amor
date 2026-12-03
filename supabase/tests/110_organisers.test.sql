-- Organisers apply; admins approve or decline; every decision is logged (Phase 6B, task 1).
begin;
select plan(11);

create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000110' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1','d1']) n;
insert into public.staff (user_id, role) values (pg_temp.u('c1'), 'moderator'), (pg_temp.u('d1'), 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.app(link text) returns jsonb language sql as $$
  select jsonb_build_object('name', 'Tobi', 'organisation', 'Lagos Vibes', 'phone', '08031234567', 'link', link, 'note', 'Monthly party')
$$;

-- a1 has no dating profile: organising doesn't need one.
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok($$ select public.apply_organiser(pg_temp.app('https://instagram.com/lagosvibes')) $$, 'anyone signed in can apply');
select throws_ok($$ select public.apply_organiser(pg_temp.app('https://instagram.com/lagosvibes')) $$, 'P0001', null, 'once at a time');
select pg_temp.as_user(pg_temp.u('b1'));
select throws_ok($$ select public.apply_organiser(pg_temp.app('http://insecure.example')) $$, '23514', null, 'links must be https');
select is((select count(*)::int from public.organisers), 0, 'nobody reads the applications directly');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select status from public.my_organiser()), 'pending', 'the applicant sees their status');
select pg_temp.as_user(pg_temp.u('c1'));
select throws_ok(format($$ select public.admin_decide_organiser(%L, true, 'ok') $$, pg_temp.u('a1')), '42501', null, 'moderators don''t approve organisers');
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_decide_organiser(pg_temp.u('a1'), true, null);
select pg_temp.as_user(pg_temp.u('a1'));
select is((select status from public.my_organiser()), 'approved', 'an admin approves');
select pg_temp.as_user(pg_temp.u('b1'));
select public.apply_organiser(pg_temp.app('https://lagosvibes.example'));
select pg_temp.as_user(pg_temp.u('d1'));
select throws_ok(format($$ select public.admin_decide_organiser(%L, false, '') $$, pg_temp.u('b1')), '23514', null, 'declining needs a reason');
select public.admin_decide_organiser(pg_temp.u('b1'), false, 'We could not verify this organiser');
select pg_temp.as_user(pg_temp.u('b1'));
select lives_ok($$ select public.apply_organiser(pg_temp.app('https://lagosvibes.example')) $$, 'a declined person may apply again');
reset role;
select is((select count(*)::int from public.organiser_log), 2, 'every decision is logged');
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_remove_organiser(pg_temp.u('a1'), 'Fake events');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ select public.apply_organiser(pg_temp.app('https://lagosvibes.example')) $$, 'P0001', null,
  'a removed organiser can''t apply again (the owner would not see why they were removed)');

select * from finish();
rollback;
