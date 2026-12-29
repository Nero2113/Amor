-- Chat & dates revamp spec §1: one of a member's 3 prompts can be a question they wrote themselves.
-- It's stored as a prompt that belongs to them (`owner`) and is never offered to anyone else
-- (`active = false`), so everything that shows prompts keeps working unchanged.

alter table public.prompts add column owner uuid references public.profiles (id) on delete cascade;
alter table public.prompts drop constraint prompts_text_key;
create unique index prompts_listed_text on public.prompts (text) where owner is null;
alter table public.prompts add constraint prompts_own_question
  check (owner is null or (not active and city_scope is null and char_length(btrim(text)) between 10 and 80));

create or replace function public.save_prompt_answers(answers jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  own_count int;
  a record;
  pid int;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if jsonb_typeof(answers) <> 'array' or jsonb_array_length(answers) <> 3 then
    raise exception 'answer 3 prompts' using errcode = '23514';
  end if;
  select count(*) into own_count from jsonb_array_elements(answers) x where x ? 'own_question';
  if own_count > 1 then raise exception 'only one of your own questions' using errcode = '23514'; end if;
  if exists (select 1 from jsonb_array_elements(answers) x
              where x ? 'prompt_id' and not exists (
                select 1 from public.prompts p where p.id = (x ->> 'prompt_id')::int and (p.owner is null or p.owner = me))) then
    raise exception 'pick prompts from the list' using errcode = '23514';
  end if;

  delete from public.prompt_answers where user_id = me;
  delete from public.prompts where owner = me;
  for a in select x.value as v, x.ordinality as n from jsonb_array_elements(answers) with ordinality x loop
    if a.v ? 'own_question' then
      insert into public.prompts (text, active, owner) values (btrim(a.v ->> 'own_question'), false, me)
      returning id into pid;
    else
      pid := (a.v ->> 'prompt_id')::int;
    end if;
    insert into public.prompt_answers (user_id, position, prompt_id, answer)
    values (me, a.n::smallint, pid, a.v ->> 'answer');
  end loop;
end $$;
revoke execute on function public.save_prompt_answers(jsonb) from public, anon;
grant execute on function public.save_prompt_answers(jsonb) to authenticated;
