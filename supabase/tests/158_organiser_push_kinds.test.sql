-- Organiser notices are recorded like every other push (Studio spec goals 3 and 6).
begin;
select plan(2);
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000015801', 'o@test.amor');
select lives_ok($$ insert into public.push_log (user_id, kind, payload) values ('00000000-0000-0000-0000-000000015801', 'organiser_decision', '{}') $$,
  'the decision on an organiser application is logged');
select lives_ok($$ insert into public.push_log (user_id, kind, payload) values ('00000000-0000-0000-0000-000000015801', 'event_media', '{}') $$,
  'the answer on a poster or trailer is logged');
select * from finish();
rollback;
