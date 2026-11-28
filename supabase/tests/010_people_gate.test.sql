-- The verification gate and profile safety rules (Phase 2 ⭐).
begin;
select plan(17);

-- Test people (created as the database owner, bypassing RLS).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ada@test.amor'),
  ('00000000-0000-0000-0000-00000000000b', 'bola@test.amor'),
  ('00000000-0000-0000-0000-00000000000c', 'chidi@test.amor'),
  ('00000000-0000-0000-0000-00000000000d', 'dayo@test.amor'),
  ('00000000-0000-0000-0000-00000000000e', 'emeka@test.amor'),
  ('00000000-0000-0000-0000-00000000000f', 'funke@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status, verification_status) values
  ('00000000-0000-0000-0000-00000000000a', 'Ada',   '1998-03-01', 'woman', '{men}',   'lagos', 'active',     'unverified'),
  ('00000000-0000-0000-0000-00000000000b', 'Bola',  '1996-07-12', 'woman', '{men}',   'lagos', 'active',     'verified'),
  ('00000000-0000-0000-0000-00000000000c', 'Chidi', '1995-01-20', 'man',   '{women}', 'lagos', 'active',     'unverified'),
  ('00000000-0000-0000-0000-00000000000d', 'Dayo',  '1994-11-02', 'man',   '{women}', 'lagos', 'paused',     'verified'),
  ('00000000-0000-0000-0000-00000000000e', 'Emeka', '1999-05-05', 'man',   '{women}', 'lagos', 'onboarding', 'unverified'),
  ('00000000-0000-0000-0000-00000000000f', 'Funke', '1997-09-09', 'woman', '{men}',   'lagos', 'active',     'verified');

create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.others_seen() returns bigint language sql as $$
  select count(*) from public.profiles where id <> auth.uid()
$$;

-- ---------- Switch OFF (testing mode) ----------
update public.app_settings set require_verification = false;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select is(pg_temp.others_seen(), 3::bigint, 'switch off: an active member sees the 3 other active people (not paused, not onboarding)');
select is((select count(*) from public.profiles where id = auth.uid()), 1::bigint, 'a member can always read their own profile');
select is((select count(*) from public.profiles where status = 'paused'), 0::bigint, 'paused profiles are hidden from others');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select is(pg_temp.others_seen(), 0::bigint, 'switch off: someone still onboarding sees nobody');
reset role;

-- ---------- Switch ON (verification required) ----------
update public.app_settings set require_verification = true;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select is(pg_temp.others_seen(), 0::bigint, 'switch on: an unverified member sees nobody');
select is((select count(*) from public.profiles where id = auth.uid()), 1::bigint, 'switch on: an unverified member can still read their own profile');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select is(pg_temp.others_seen(), 1::bigint, 'switch on: a verified member sees only other verified active people');
select is((select first_name from public.profiles where id <> auth.uid()), 'Funke', 'switch on: the visible person is the verified one');
reset role;
update public.app_settings set require_verification = false;

-- ---------- Editing rules ----------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update public.profiles set first_name = 'Hacked' where id = '00000000-0000-0000-0000-00000000000c';
reset role;
select is((select first_name from public.profiles where id = '00000000-0000-0000-0000-00000000000c'), 'Chidi', 'nobody can edit someone else''s profile');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select throws_ok(
  $$ update public.profiles set verification_status = 'verified' where id = auth.uid() $$,
  'P0001', 'verification status can only be set by the verification service',
  'members cannot mark themselves verified');
select throws_ok(
  $$ update public.profiles set status = 'active' where id = '00000000-0000-0000-0000-00000000000a' and false; update public.profiles set status = 'banned' where id = auth.uid() $$,
  'P0001', 'members cannot ban or unban accounts',
  'members cannot change ban status');
select lives_ok(
  $$ update public.profiles set first_name = 'Adaeze' where id = auth.uid() $$,
  'members can edit their own profile');
reset role;

-- ---------- Age ----------
select throws_ok(
  format($$ update public.profiles set dob = %L where id = '00000000-0000-0000-0000-00000000000a' $$, (current_date - interval '17 years')::date),
  '23514', 'members must be 18 or older',
  'a date of birth under 18 is refused');
select lives_ok(
  format($$ update public.profiles set dob = %L where id = '00000000-0000-0000-0000-00000000000a' $$, (current_date - interval '18 years')::date),
  'exactly 18 today is allowed');

-- ---------- Identity (ready for Dojah): one NIN, one account; bans stick ----------
select lives_ok(
  $$ select public.register_verification('00000000-0000-0000-0000-00000000000b', 'hash-of-nin-1', 'nin', 'passed', 0.97) $$,
  'a passed verification is recorded');
select throws_ok(
  $$ select public.register_verification('00000000-0000-0000-0000-00000000000c', 'hash-of-nin-1', 'nin', 'passed', 0.95) $$,
  'P0001', 'this NIN is already linked to an Amor account',
  'the same NIN cannot verify a second account');
insert into public.banned_identities (id_hash, reason) values ('hash-of-banned-nin', 'scam');
select throws_ok(
  $$ select public.register_verification('00000000-0000-0000-0000-00000000000c', 'hash-of-banned-nin', 'nin', 'passed', 0.99) $$,
  'P0001', 'this NIN is banned from Amor',
  'a banned NIN cannot verify');

select * from finish();
rollback;
