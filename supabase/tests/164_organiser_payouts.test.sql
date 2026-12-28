-- Organiser payouts: only what Paystack needs us to remember, never the account number.
begin;
select plan(18);

create or replace function pg_temp.u(n text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000164' || n)::uuid $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@test.amor' from unnest(array['a1','a2','b1','c1']) n;
insert into public.organisers (user_id, name, organisation, phone, link, status) values
  (pg_temp.u('a1'), 'Ada', 'Ada Events', '+234 800 000 0000', 'https://example.com/a', 'approved'),
  (pg_temp.u('a2'), 'Obi', 'Obi Events', '+234 800 000 0001', 'https://example.com/o', 'approved'),
  (pg_temp.u('b1'), 'Bola', 'Bola Events', '+234 800 000 0002', 'https://example.com/b', 'pending');
create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.save(uid uuid, code text default 'ACCT_abc', name text default 'TEST ACCOUNT', last4 text default '6789')
returns void language sql as $$ select public.save_payouts(uid, code, 'Test Bank', name, last4) $$;

set local role service_role;
select lives_ok($$ select pg_temp.save(pg_temp.u('a1')) $$, 'the server saves an approved organiser''s payouts');
select throws_ok($$ select pg_temp.save(pg_temp.u('b1')) $$, '42501', null, 'not while the application waits');
select throws_ok($$ select pg_temp.save(pg_temp.u('c1')) $$, '42501', null, 'not for someone who never applied');
select throws_ok($$ select pg_temp.save(pg_temp.u('a2'), last4 => '0123456789') $$, null, null, 'a whole account number is refused as last 4');
select throws_ok($$ select pg_temp.save(pg_temp.u('a2'), name => 'TEST 0123456789') $$, '23514', null, 'nor hidden in the account name');
select throws_ok($$ select pg_temp.save(pg_temp.u('a2'), code => '0123456789') $$, '23514', null, 'nor as the subaccount code');
reset role;

-- Since 20261228000014_hold_payouts.sql a subaccount alone isn't enough: payouts are sent by transfer, to a recipient.
select ok(not public.payouts_ready(pg_temp.u('a1')), 'a subaccount alone no longer makes payouts ready');
select ok(not public.payouts_ready(pg_temp.u('a2')), 'not without them');

select pg_temp.as_user(pg_temp.u('a1'));
select results_eq($$ select * from public.my_payouts() $$,
  $$ values ('Test Bank'::text, 'TEST ACCOUNT'::text, '6789'::text) $$, 'you see your bank, name and last 4');
select throws_ok($$ select pg_temp.save(pg_temp.u('a1'), code => 'ACCT_mine') $$, '42501', null, 'organisers can''t save directly');
select throws_ok($$ select * from public.organiser_payouts $$, '42501', null, 'or read the table');
select throws_ok($$ update public.organiser_payouts set subaccount = 'ACCT_mine' $$, '42501', null, 'or change it');
select pg_temp.as_user(pg_temp.u('a2'));
select is_empty($$ select * from public.my_payouts() $$, 'never another organiser''s');
reset role;
select throws_ok($$ set local role anon; select * from public.my_payouts() $$, '42501', null, 'signed-out visitors get nothing');

set local role service_role;
select lives_ok($$ select pg_temp.save(pg_temp.u('a1'), code => 'ACCT_new', last4 => '1111') $$, 'changing the account replaces it');
reset role;
select is((select subaccount || ' ' || last4 from public.organiser_payouts where user_id = pg_temp.u('a1')), 'ACCT_new 1111', 'one row each');
update public.organisers set status = 'removed' where user_id = pg_temp.u('a1');
select ok(not public.payouts_ready(pg_temp.u('a1')), 'a removed organiser is not ready');
delete from auth.users where id = pg_temp.u('a1');
select is((select count(*)::int from public.organiser_payouts), 0, 'erasing the account erases them');

select * from finish();
rollback;
