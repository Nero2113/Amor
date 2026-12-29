-- Sign-up sources (owner, 2026-12-24): which post or link brought each new member.
begin;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000016201', 'a@src.amor'),
  ('00000000-0000-0000-0000-000000016202', 'b@src.amor'),
  ('00000000-0000-0000-0000-000000016203', 'admin@src.amor');
insert into public.staff (user_id, role) values ('00000000-0000-0000-0000-000000016203', 'admin');
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-000000016201');
select lives_ok($$select public.record_signup_source('tiktok-ep3')$$, 'a member records where they came from');
select lives_ok($$select public.record_signup_source('instagram')$$, 'a second call is ignored, not an error');
select throws_ok($$select public.record_signup_source('<script>')$$, '23514', null, 'only clean tags');
select is(public.my_data_export() ->> 'signup_source', 'tiktok-ep3', 'the tag is in their own data download');
select throws_ok($$select * from public.signup_sources$$, '42501', null, 'members cannot read the table');
select throws_ok($$insert into public.signup_sources (user_id, source) values (auth.uid(), 'x')$$, '42501', null,
  'members cannot write the table directly');
select throws_ok($$select * from public.admin_signup_sources(30)$$, '42501', null, 'members cannot see the summary');
reset role;
select is((select source from public.signup_sources where user_id = '00000000-0000-0000-0000-000000016201'),
  'tiktok-ep3', 'the first tag wins');

select pg_temp.as_user('00000000-0000-0000-0000-000000016202');
select public.record_signup_source('tiktok-ep3');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-000000016203');
select is((select signups from public.admin_signup_sources(30) where source = 'tiktok-ep3'), 2,
  'admins see how many sign-ups each tag brought');
select is((select finished from public.admin_signup_sources(30) where source = 'tiktok-ep3'), 0,
  'and how many have finished their profile');
reset role;

delete from auth.users where id = '00000000-0000-0000-0000-000000016202';
select is((select count(*)::int from public.signup_sources where user_id = '00000000-0000-0000-0000-000000016202'), 0,
  'deleting an account deletes its tag');
select is((select count(*)::int from public.signup_sources), 1, 'the other tag stays');

select * from finish();
rollback;
