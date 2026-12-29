-- Organisers are told the decision once (approved, declined, removed): 2026-12-22 Studio spec.
begin;
select plan(7);

create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000155' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','d1']) n;
insert into public.staff (user_id, role) values (pg_temp.u('d1'), 'admin');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.app() returns jsonb language sql as $$
  select jsonb_build_object('name', 'Tobi', 'organisation', 'Lagos Vibes', 'phone', '08031234567', 'link', 'https://x.example', 'note', '')
$$;

select pg_temp.as_user(pg_temp.u('a1'));
select public.apply_organiser(pg_temp.app());
select is((select notice_unseen from public.my_organiser()), false, 'nothing to tell while pending');
select pg_temp.as_user(pg_temp.u('d1'));
select public.admin_decide_organiser(pg_temp.u('a1'), true, null);
select pg_temp.as_user(pg_temp.u('a1'));
select is((select notice_unseen from public.my_organiser()), true, 'the approval is news');
select isnt((select decided_at from public.my_organiser()), null, 'with when it was decided');
select public.seen_organiser_notice();
select is((select notice_unseen from public.my_organiser()), false, '"Got it" hides it');
select pg_temp.as_user(pg_temp.u('d1'));
select set_config('amor.now', (now() + interval '1 minute')::text, true);
select public.admin_remove_organiser(pg_temp.u('a1'), 'Fake events');
select pg_temp.as_user(pg_temp.u('a1'));
select is((select notice_unseen from public.my_organiser()), true, 'a later removal is news again');
select is((select reason from public.my_organiser()), 'Fake events', 'with the reason');
select pg_temp.as_user(pg_temp.u('b1'));
select is((select count(*)::int from public.my_organiser()), 0, 'nobody else sees it');

select * from finish();
rollback;
