-- Tester fixes, item 5: fresher prompts. The old general ones are retired (never deleted, so answers
-- people already gave stay on their profiles); the three "perfect Saturday" city prompts stay.
begin;
select plan(7);

select is((select count(*)::int from public.prompts where active and city_scope is null), 32,
  '32 new general prompts are offered');
select ok(not (select active from public.prompts where text = 'My love language is…'), 'old prompts are retired');
select is((select count(*)::int from public.prompts where active and city_scope is not null), 3,
  'the 3 city "perfect Saturday" prompts are still offered');
select ok((select active from public.prompts where text = 'My toxic trait is…'), 'new ones are in');
select ok((select bool_and(char_length(text) between 10 and 80) from public.prompts where active),
  'every prompt is short enough for a card');

-- An answer to a retired prompt still works and still shows its question.
update public.app_settings set require_verification = false;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000136001', 'ada@test.amor');
insert into public.profiles (id, first_name, dob, gender, interested_in, city_id, status)
values ('00000000-0000-0000-0000-000000136001', 'Ada', '1997-02-02', 'woman', '{men}', 'lagos', 'onboarding');
insert into public.prompt_answers (user_id, position, prompt_id, answer)
select '00000000-0000-0000-0000-000000136001', 1, id, 'Quality time' from public.prompts where text = 'My love language is…';
select is((select pr.text from public.prompt_answers a join public.prompts pr on pr.id = a.prompt_id
            where a.user_id = '00000000-0000-0000-0000-000000136001'), 'My love language is…',
  'an existing answer keeps its retired question');
select ok(exists (select 1 from public.prompts where text = 'My love language is…'), 'retired prompts are never deleted');

select * from finish();
rollback;
