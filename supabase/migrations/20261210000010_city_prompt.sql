-- Phase 7B, task 9: a "perfect Saturday" prompt for each city. The Lagos one is offered to Lagos members only,
-- and Abuja and Port Harcourt members get their own. Answers already given are untouched.
alter table public.prompts add column city_scope text references public.cities (id);
update public.prompts set city_scope = 'lagos' where text = 'My perfect Lagos Saturday looks like…';
insert into public.prompts (text, city_scope) values
  ('My perfect Abuja Saturday looks like…', 'abuja'),
  ('My perfect Port Harcourt Saturday looks like…', 'port-harcourt')
on conflict (text) do nothing;
