-- A banned email can't come back as a new account (Phase 4, task 10).
begin;
select plan(5);

insert into public.banned_emails (email, reason) values ('gone@test.amor', 'banned'), ('still@test.amor', 'banned');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000087a1', 'still@test.amor'),
  ('00000000-0000-0000-0000-0000000087b2', 'Gone@Test.Amor ');
set local role service_role;
select is(public.email_refused('fresh@test.amor'), false, 'an ordinary email signs in');
select is(public.email_refused('still@test.amor'), false, 'a banned member''s own account can still sign in (to see the ban and appeal)');
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000087b2';
set local role service_role;
select is(public.email_refused(' GONE@test.amor'), true, 'once that account is erased, the email can''t sign up again');
reset role;
-- Backstop: even if an account got made, no profile for a banned email.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000087c3', 'gone@test.amor');
select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000087c3', 'role', 'authenticated')::text, true);
select throws_ok($$insert into public.profiles (id, first_name, dob, gender, interested_in, city_id) values
  (auth.uid(), 'Gone', '1990-01-01', 'man', '{women}', 'lagos')$$, '23514', null, 'a banned email can''t make a profile');
reset role;
select set_config('role', 'authenticated', true);
select throws_ok($$select public.email_refused('x')$$, '42501', null, 'members can''t ask about emails (server only)');
reset role;

select * from finish();
rollback;
