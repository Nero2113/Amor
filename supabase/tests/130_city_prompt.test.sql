-- Phase 7B, task 9: each city has its own "perfect Saturday" prompt; existing answers are untouched.
begin;
select plan(5);

select is((select city_scope from public.prompts where text = 'My perfect Lagos Saturday looks like…'), 'lagos',
  'the Lagos Saturday prompt is for Lagos members');
select is((select city_scope from public.prompts where text = 'My perfect Abuja Saturday looks like…'), 'abuja',
  'Abuja has its own');
select is((select city_scope from public.prompts where text = 'My perfect Port Harcourt Saturday looks like…'), 'port-harcourt',
  'so does Port Harcourt');
select is((select count(*)::int from public.prompts where city_scope is not null), 3, 'only those three are city prompts');
select ok((select bool_and(active) from public.prompts where city_scope is not null), 'all of them are offered');

select * from finish();
rollback;
