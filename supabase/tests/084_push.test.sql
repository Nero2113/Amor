-- Web push (Phase 4, task 7): each member manages only their own devices; the send log and
-- "who's viewing which chat" are for the server.
begin;
select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000084a1', 'ada@test.amor'), ('00000000-0000-0000-0000-0000000084b2', 'bayo@test.amor');
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values
  ('00000000-0000-0000-0000-0000000084b2', 'https://push.example/bayo', 'k', 'a');
insert into public.push_log (user_id, kind, payload) values ('00000000-0000-0000-0000-0000000084b2', 'match', '{}');
create or replace function pg_temp.as_user(uid text) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000084a1');
select lives_ok($$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (auth.uid(), 'https://push.example/ada', 'k', 'a')$$,
  'Ada saves her phone');
select is((select array_agg(endpoint) from public.push_subscriptions), array['https://push.example/ada'], 'and sees only her own devices');
select throws_ok($$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ('00000000-0000-0000-0000-0000000084b2', 'https://push.example/x', 'k', 'a')$$,
  '42501', null, 'she can''t add one for someone else');
select is((select count(*) from public.push_log), 0::bigint, 'members can''t read the push log');
select lives_ok($$select public.viewing_chat(null)$$, 'she can say which chat she has open (none)');
reset role;
select set_config('amor.now', now()::text, true);
select pg_temp.as_user('00000000-0000-0000-0000-0000000084a1');
select lives_ok($$delete from public.push_subscriptions where endpoint = 'https://push.example/ada'$$, 'and remove her device');
reset role;
select is((select count(*) from public.push_subscriptions where user_id = '00000000-0000-0000-0000-0000000084b2'), 1::bigint,
  'Bayo''s device is untouched');

select * from finish();
rollback;
