-- What an attacker tries on an app (owner's video, 2026-12-22): change an ID to read someone else's
-- data, make yourself admin/verified/Plus, edit a price, fake a payment, cheat the new Plus rules.
begin;
select plan(20);

update public.app_settings set require_verification = false;
create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000152' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','b1','c1']) n;
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
select pg_temp.u(n), initcap(n), '1995-01-01', case when n = 'b1' then 'man' else 'woman' end,
       case when n = 'b1' then '{women}'::text[] else '{men}'::text[] end, 'lagos', 'active'
  from unnest(array['a1','b1','c1']) n;
insert into public.matches (id, user_a, user_b) values ('00000000-0000-0000-0000-000000152f01', least(pg_temp.u('b1'), pg_temp.u('c1')), greatest(pg_temp.u('b1'), pg_temp.u('c1')));
insert into public.messages (match_id, sender, kind, body) values ('00000000-0000-0000-0000-000000152f01', pg_temp.u('c1'), 'text', 'private hello');
insert into public.consents (user_id, terms_version, privacy_version) values (pg_temp.u('c1'), 'x', 'x');
insert into public.discovery_prefs (user_id) values (pg_temp.u('c1'));
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user(pg_temp.u('a1'));
-- 2. Change the ID: someone else's chat, consent, prefs, payments, Plus.
select is((select count(*)::int from public.messages where match_id = '00000000-0000-0000-0000-000000152f01'), 0, 'can''t read a chat she isn''t in');
select is((select count(*)::int from public.matches where id = '00000000-0000-0000-0000-000000152f01'), 0, 'can''t see other people''s matches');
select is((select count(*)::int from public.consents where user_id = pg_temp.u('c1')), 0, 'can''t read someone''s consent record');
select is((select count(*)::int from public.discovery_prefs where user_id = pg_temp.u('c1')), 0, 'can''t read someone''s filters');
select throws_ok($$ select count(*) from public.payments $$, '42501', null, 'can''t read the payments table at all (receipts come through a guarded function)');
select throws_ok($$ select public.extend_match('00000000-0000-0000-0000-000000152f01') $$, null, null, 'can''t extend someone else''s match');
-- 6. Admin / verified / Plus at signup.
select throws_ok($$ insert into public.staff (user_id, role) values (auth.uid(), 'admin') $$, null, null, 'can''t make herself staff');
select throws_ok($$ update public.profiles set verification_status = 'verified' where id = auth.uid() $$, null, null, 'can''t mark herself verified');
select throws_ok($$ insert into public.plus_memberships (user_id, ends_at) values (auth.uid(), now() + interval '1 year') $$, null, null, 'can''t give herself Plus');
update public.profiles set first_name = 'Hacked' where id = pg_temp.u('c1');
select is((select first_name from public.profiles where id = pg_temp.u('c1')), 'C1', 'can''t edit someone else''s profile');
reset role;
select pg_temp.as_user(pg_temp.u('b1'));   -- in the match
update public.matches set extra_time = interval '100 days', expired_at = null where id = '00000000-0000-0000-0000-000000152f01';
reset role;
select is((select extra_time from public.matches where id = '00000000-0000-0000-0000-000000152f01'), interval '0', 'even someone in the match can''t stretch its clock directly');
select pg_temp.as_user(pg_temp.u('a1'));
select throws_ok($$ update public.mixers set general_sale_at = now() - interval '1 day' $$, null, null, 'can''t open a mixer''s sale early');
-- 7/8. Edit the price, fake a payment.
select throws_ok($$ insert into public.payments (reference, user_id, kind, price_kobo, fee_kobo, amount_kobo, status) values ('fake', auth.uid(), 'plus', 1, 0, 1, 'paid') $$, null, null, 'can''t write a payment');
select throws_ok($$ select public.apply_payment('fake', 100, 'NGN', 1, 'x', '{}'::jsonb) $$, '42501', null, 'can''t mark a payment as paid');
select throws_ok($$ select public.give_sensitive_consent(repeat('x', 500)) $$, '23514', null, 'junk in a consent version is refused');
-- Plus rules can't be cheated without Plus.
select throws_ok($$ select public.set_incognito(true) $$, '42501', null, 'no incognito without Plus');
select throws_ok($$ select public.save_plus_filters(true, null, null, false, false) $$, '42501', null, 'no Plus filters without Plus');
update public.profiles set incognito = true where id = auth.uid();
reset role;
select pg_temp.as_user(pg_temp.u('b1'));
select ok(exists (select 1 from public.discover_deck(100) where id = pg_temp.u('a1')), 'flipping incognito by hand does nothing without Plus');
reset role;
-- 12. SQL in a text box is just text.
select pg_temp.as_user(pg_temp.u('a1'));
select lives_ok($$ select public.report_user('00000000-0000-0000-0000-0000000152b1', 'other', $q$' OR 1=1; DROP TABLE profiles;--$q$) $$, 'SQL typed into a form is stored as text');
reset role;
select ok(to_regclass('public.profiles') is not null, 'and nothing was dropped');

select * from finish();
rollback;
