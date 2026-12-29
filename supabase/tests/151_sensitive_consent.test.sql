-- Explicit consent for sensitive data (NDPA s.30, owner 2026-12-22): faith answer and who you're
-- interested in. Recorded with the time; members who joined before are asked once.
begin;
select plan(4);

create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000151' || n)::uuid $$;
insert into auth.users (id, email) values (pg_temp.u('a1'), 'a1@test.amor');
insert into public.consents (user_id, terms_version, privacy_version) values (pg_temp.u('a1'), '2026-11-draft', '2026-11-draft');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a1'));
select is(public.needs_sensitive_consent(), true, 'a member who joined before is asked');
select lives_ok($$ select public.give_sensitive_consent('2026-12-22') $$, 'and can agree');
select is(public.needs_sensitive_consent(), false, 'then isn''t asked again');
select is((select privacy_version from public.consents where user_id = auth.uid()), '2026-12-22', 'with the policy version she agreed to');
reset role;

select * from finish();
rollback;
