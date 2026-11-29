-- Settings (Phase 2, task 9 ⭐): pause, delete with 14-day undo, erasure, what's kept.
begin;
select plan(25);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ada@test.amor'),
  ('00000000-0000-0000-0000-0000000000b2', 'bayo@test.amor'),
  ('00000000-0000-0000-0000-0000000000c3', 'chi@test.amor'),
  ('00000000-0000-0000-0000-0000000000d4', 'dayo@test.amor');
update public.app_settings set require_verification = false;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bayo', '1995-05-05', 'man', '{women}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000c3', 'Chi', '1996-06-06', 'woman', '{men}', 'lagos', 'active'),
  ('00000000-0000-0000-0000-0000000000d4', 'Dayo', '1994-04-04', 'man', '{women}', 'lagos', 'banned');
insert into public.prompt_answers (user_id, position, prompt_id, answer) values
  ('00000000-0000-0000-0000-0000000000a1', 1, 1, 'Suya in Yaba.');
insert into public.identity_verifications (user_id, method, id_hash, status) values
  ('00000000-0000-0000-0000-0000000000a1', 'nin', 'hash-ada', 'passed'),
  ('00000000-0000-0000-0000-0000000000d4', 'nin', 'hash-dayo', 'passed');

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
-- How many of the others Bayo can see.
create or replace function pg_temp.bayo_sees(uid uuid) returns boolean language plpgsql as $$
declare n int;
begin
  perform pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
  select count(*) into n from public.profiles where id = uid;
  reset role;
  return n = 1;
end $$;
select set_config('amor.now', '2026-12-01 12:00:00+01', true);

-- ---------- Pause ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$update public.profiles set status = 'paused' where id = auth.uid()$$, 'a member pauses their profile');
reset role;
select is(pg_temp.bayo_sees('00000000-0000-0000-0000-0000000000a1'), false, 'a paused member is hidden straight away');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, 'and comes back');
reset role;
select is(pg_temp.bayo_sees('00000000-0000-0000-0000-0000000000a1'), true, 'visible again after resuming');

-- ---------- Delete: hidden now, the clock is the server's ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok(
  $$update public.profiles set status = 'pending_deletion', deletion_requested_at = '2020-01-01' where id = auth.uid()$$,
  'a member asks to delete their account');
reset role;
select is((select deletion_requested_at from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  '2026-12-01 12:00:00+01'::timestamptz, 'the deletion date is the server''s clock (it can''t be backdated)');
select is(pg_temp.bayo_sees('00000000-0000-0000-0000-0000000000a1'), false, 'someone deleting their account is hidden straight away');
select throws_ok(
  $$select public.register_verification('00000000-0000-0000-0000-0000000000c3', 'hash-ada', 'nin', 'passed', 0.9)$$,
  'P0001', 'this NIN is already linked to an Amor account',
  'during the 14 days, the NIN can''t open another account');

-- ---------- Undo returns them to how they were ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, 'undo within 14 days');
reset role;
select is((select deletion_requested_at from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  null, 'undo clears the deletion date');
select is(pg_temp.bayo_sees('00000000-0000-0000-0000-0000000000a1'), true, 'and they''re visible again');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update public.profiles set status = 'paused' where id = auth.uid();
update public.profiles set status = 'pending_deletion' where id = auth.uid();
select throws_ok($$update public.profiles set status = 'active' where id = auth.uid()$$, '23514', null,
  'a paused member who undoes deletion goes back to paused, not straight to visible');
select lives_ok($$update public.profiles set status = 'paused' where id = auth.uid()$$, 'undo back to paused');
select throws_ok($$update public.profiles set deletion_requested_at = '2020-01-01' where id = auth.uid()$$, '23514', null,
  'a member can''t set a deletion date without asking to delete');
reset role;

-- ---------- Not someone else's account, and no sneaking in ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000b2');
update public.profiles set status = 'pending_deletion' where id = '00000000-0000-0000-0000-0000000000c3';
reset role;
select is((select status from public.profiles where id = '00000000-0000-0000-0000-0000000000c3'), 'active',
  'nobody can pause or delete someone else''s account');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d4');
select throws_ok($$update public.profiles set status = 'pending_deletion' where id = auth.uid()$$, null, null,
  'a banned member can''t change their status (no escaping a ban)');
reset role;

-- ---------- Erasure after 14 days ----------
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
update public.profiles set status = 'pending_deletion' where id = auth.uid(); -- asked at 2026-12-01 12:00
reset role;
select set_config('amor.now', '2026-12-15 11:59:00+01', true);
select is((select count(*) from public.accounts_due_for_erasure()), 0::bigint, 'not erased before 14 days have passed');
select set_config('amor.now', '2026-12-15 12:01:00+01', true);
select is((select array_agg(id) from public.accounts_due_for_erasure()),
  array['00000000-0000-0000-0000-0000000000a1']::uuid[], 'due for erasure once 14 days have passed');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select throws_ok($$select * from public.accounts_due_for_erasure()$$, '42501', null, 'members can''t list accounts due for erasure');
select throws_ok($$select public.erase_account('00000000-0000-0000-0000-0000000000c3')$$, '42501', null, 'members can''t erase accounts');
reset role;

select lives_ok($$select public.erase_account('00000000-0000-0000-0000-0000000000a1')$$, 'the erasure job erases the account');
select is((select count(*) from auth.users where id = '00000000-0000-0000-0000-0000000000a1')
        + (select count(*) from public.profiles where id = '00000000-0000-0000-0000-0000000000a1')
        + (select count(*) from public.prompt_answers where user_id = '00000000-0000-0000-0000-0000000000a1'),
  0::bigint, 'their login, profile and answers are gone');
select is((select count(*) from public.identity_verifications where id_hash = 'hash-ada')
        + (select count(*) from public.banned_identities where id_hash = 'hash-ada'),
  0::bigint, 'their NIN hash is gone (they weren''t banned), so the NIN can be used again');

select lives_ok($$select public.erase_account('00000000-0000-0000-0000-0000000000d4')$$, 'a banned account can be erased too');
select is((select count(*) from public.banned_identities where id_hash = 'hash-dayo'), 1::bigint,
  'but a banned person''s NIN hash is kept, so they can''t come back');

select * from finish();
rollback;
