-- Phase 5, task 1: values questions, compatibility % and dealbreakers (CONTENT_DRAFTS.md §3).
-- compatibility = Σ fit × weight / Σ weight over the questions both people answered, rounded to
-- a whole %. A fit of 0 on a question either person marked as a dealbreaker keeps them apart.

create table public.values_questions (
  id int primary key,
  slug text not null unique,
  position int not null unique,
  text text not null,
  weight int not null check (weight > 0)
);
create table public.values_options (
  question_id int not null references public.values_questions (id) on delete cascade,
  key text not null check (key ~ '^[A-E]$'),
  label text not null,
  position int not null,
  primary key (question_id, key)
);
create table public.values_fit (
  question_id int not null,
  a text not null,
  b text not null,
  fit numeric not null check (fit between 0 and 1),
  primary key (question_id, a, b),
  foreign key (question_id, a) references public.values_options (question_id, key),
  foreign key (question_id, b) references public.values_options (question_id, key)
);
insert into public.values_questions (id, slug, position, text, weight) values
  (1, 'faith', 1, 'How important is shared faith to you?', 25),
  (2, 'kids', 2, 'Do you want children?', 25),
  (3, 'relocation', 3, 'Would you relocate (japa) or move cities for the right person or opportunity?', 15),
  (4, 'career', 4, 'How do you see work and family balance?', 15),
  (5, 'family', 5, 'How involved should extended family be in our relationship?', 20);
insert into public.values_options (question_id, key, label, position) values
  (1, 'A', 'Christian, faith is central', 1),
  (1, 'B', 'Muslim, faith is central', 2),
  (1, 'C', 'Religious but flexible', 3),
  (1, 'D', 'Spiritual / Traditional', 4),
  (1, 'E', 'Not religious', 5),
  (2, 'A', 'Yes, definitely', 1),
  (2, 'B', 'Maybe / open', 2),
  (2, 'C', 'No', 3),
  (2, 'D', 'I have kids and want more', 4),
  (2, 'E', 'I have kids, don''t want more', 5),
  (3, 'A', 'Planning to japa', 1),
  (3, 'B', 'Open to moving', 2),
  (3, 'C', 'Staying in Nigeria', 3),
  (3, 'D', 'Staying in my city', 4),
  (4, 'A', 'Both partners build careers', 1),
  (4, 'B', 'One focuses on home when kids come', 2),
  (4, 'C', 'Flexible, we decide together', 3),
  (5, 'A', 'Very, family approval matters', 1),
  (5, 'B', 'Involved but we decide', 2),
  (5, 'C', 'Mostly private between us', 3);
insert into public.values_fit (question_id, a, b, fit) values
  (1, 'A', 'A', 1),
  (1, 'A', 'B', 0),
  (1, 'A', 'C', 0.5),
  (1, 'A', 'D', 0),
  (1, 'A', 'E', 0),
  (1, 'B', 'A', 0),
  (1, 'B', 'B', 1),
  (1, 'B', 'C', 0.5),
  (1, 'B', 'D', 0),
  (1, 'B', 'E', 0),
  (1, 'C', 'A', 0.5),
  (1, 'C', 'B', 0.5),
  (1, 'C', 'C', 1),
  (1, 'C', 'D', 0.5),
  (1, 'C', 'E', 0.5),
  (1, 'D', 'A', 0),
  (1, 'D', 'B', 0),
  (1, 'D', 'C', 0.5),
  (1, 'D', 'D', 1),
  (1, 'D', 'E', 0.5),
  (1, 'E', 'A', 0),
  (1, 'E', 'B', 0),
  (1, 'E', 'C', 0.5),
  (1, 'E', 'D', 0.5),
  (1, 'E', 'E', 1),
  (2, 'A', 'A', 1),
  (2, 'A', 'B', 0.5),
  (2, 'A', 'C', 0),
  (2, 'A', 'D', 1),
  (2, 'A', 'E', 0),
  (2, 'B', 'A', 0.5),
  (2, 'B', 'B', 1),
  (2, 'B', 'C', 0.5),
  (2, 'B', 'D', 0.5),
  (2, 'B', 'E', 0.5),
  (2, 'C', 'A', 0),
  (2, 'C', 'B', 0.5),
  (2, 'C', 'C', 1),
  (2, 'C', 'D', 0),
  (2, 'C', 'E', 1),
  (2, 'D', 'A', 1),
  (2, 'D', 'B', 0.5),
  (2, 'D', 'C', 0),
  (2, 'D', 'D', 1),
  (2, 'D', 'E', 0),
  (2, 'E', 'A', 0),
  (2, 'E', 'B', 0.5),
  (2, 'E', 'C', 1),
  (2, 'E', 'D', 0),
  (2, 'E', 'E', 1),
  (3, 'A', 'A', 1),
  (3, 'A', 'B', 0.5),
  (3, 'A', 'C', 0),
  (3, 'A', 'D', 0),
  (3, 'B', 'A', 0.5),
  (3, 'B', 'B', 1),
  (3, 'B', 'C', 0.5),
  (3, 'B', 'D', 0.5),
  (3, 'C', 'A', 0),
  (3, 'C', 'B', 0.5),
  (3, 'C', 'C', 1),
  (3, 'C', 'D', 0.5),
  (3, 'D', 'A', 0),
  (3, 'D', 'B', 0.5),
  (3, 'D', 'C', 0.5),
  (3, 'D', 'D', 1),
  (4, 'A', 'A', 1),
  (4, 'A', 'B', 0),
  (4, 'A', 'C', 0.5),
  (4, 'B', 'A', 0),
  (4, 'B', 'B', 1),
  (4, 'B', 'C', 0.5),
  (4, 'C', 'A', 0.5),
  (4, 'C', 'B', 0.5),
  (4, 'C', 'C', 1),
  (5, 'A', 'A', 1),
  (5, 'A', 'B', 0.5),
  (5, 'A', 'C', 0),
  (5, 'B', 'A', 0.5),
  (5, 'B', 'B', 1),
  (5, 'B', 'C', 0.5),
  (5, 'C', 'A', 0),
  (5, 'C', 'B', 0.5),
  (5, 'C', 'C', 1);
alter table public.values_questions enable row level security;
alter table public.values_options enable row level security;
alter table public.values_fit enable row level security;
create policy "members read the questions" on public.values_questions for select to authenticated using (true);
create policy "members read the answers" on public.values_options for select to authenticated using (true);
revoke insert, update, delete on public.values_questions, public.values_options, public.values_fit from anon, authenticated;

create table public.values_answers (
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id int not null,
  answer text not null,
  dealbreaker boolean not null default false,
  primary key (user_id, question_id),
  foreign key (question_id, answer) references public.values_options (question_id, key)
);
alter table public.values_answers enable row level security;
create policy "own answers" on public.values_answers for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.values_answers from anon, authenticated;

-- All five at once, or nothing changes.
create or replace function public.save_values(answers jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if jsonb_typeof(answers) <> 'array'
     or (select count(distinct (x ->> 'question_id')::int) from jsonb_array_elements(answers) x) <> 5
     or jsonb_array_length(answers) <> 5
     or exists (select 1 from jsonb_array_elements(answers) x
                 where not exists (select 1 from public.values_options o
                                    where o.question_id = (x ->> 'question_id')::int and o.key = x ->> 'answer')) then
    raise exception 'answer the 5 questions' using errcode = '23514';
  end if;
  delete from public.values_answers where user_id = me;
  insert into public.values_answers (user_id, question_id, answer, dealbreaker)
  select me, (x ->> 'question_id')::int, x ->> 'answer', coalesce((x ->> 'dealbreaker')::boolean, false)
    from jsonb_array_elements(answers) x;
end $$;

create or replace function public.compatibility(p1 uuid, p2 uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when sum(q.weight) > 0
              then round(sum(f.fit * q.weight) / sum(q.weight) * 100)::int end
    from public.values_answers x
    join public.values_answers y on y.question_id = x.question_id and y.user_id = p2
    join public.values_questions q on q.id = x.question_id
    join public.values_fit f on f.question_id = x.question_id and f.a = x.answer and f.b = y.answer
   where x.user_id = p1
$$;

-- Up to two questions where they fit perfectly (never faith; never differences).
create or replace function public.compat_why(p1 uuid, p2 uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select array_agg(slug order by position) from (
    select q.slug, q.position
      from public.values_answers x
      join public.values_answers y on y.question_id = x.question_id and y.user_id = p2
      join public.values_questions q on q.id = x.question_id and q.slug <> 'faith'
      join public.values_fit f on f.question_id = x.question_id and f.a = x.answer and f.b = y.answer and f.fit = 1
     where x.user_id = p1
     order by q.position limit 2) t), '{}')
$$;

create or replace function public.dealbreaker_clash(p1 uuid, p2 uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.values_answers x
      join public.values_answers y on y.question_id = x.question_id and y.user_id = p2
      join public.values_fit f on f.question_id = x.question_id and f.a = x.answer and f.b = y.answer
     where x.user_id = p1 and f.fit = 0 and (x.dealbreaker or y.dealbreaker))
$$;

-- A member's own % (and why) with someone they can see.
create or replace function public.my_compat(target uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is not null and (target = auth.uid() or public.is_visible_profile(target))
              then jsonb_build_object('percent', public.compatibility(auth.uid(), target),
                                      'why', to_jsonb(public.compat_why(auth.uid(), target))) end
$$;

revoke execute on function public.compatibility(uuid, uuid), public.compat_why(uuid, uuid),
  public.dealbreaker_clash(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.save_values(jsonb), public.my_compat(uuid) from public, anon;
grant execute on function public.save_values(jsonb), public.my_compat(uuid) to authenticated;

-- Dealbreakers in the one rule for the deck, likes and passes.
create or replace function public.is_deck_candidate(viewer uuid, target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles v
    join public.profiles t on t.id = target
    left join public.discovery_prefs dp on dp.user_id = v.id
    where v.id = viewer
      and viewer <> target
      and public.can_see_people(viewer)
      and public.is_visible_profile(target)
      and t.city_id = v.city_id
      and (case t.gender when 'man' then 'men' else 'women' end) = any (v.interested_in)
      and (case v.gender when 'man' then 'men' else 'women' end) = any (t.interested_in)
      and extract(year from age(public.lagos_today(), t.dob))
          between coalesce(dp.age_min, 18) and coalesce(dp.age_max, 99)
      and not exists (select 1 from public.swipes s
                       where s.from_id = viewer and s.to_id = target and s.rewound_at is null)
      and not public.dealbreaker_clash(viewer, target)
      and not exists (select 1 from public.matches m
                       where m.user_a = least(viewer, target) and m.user_b = greatest(viewer, target))
  )
$$;

-- Finishing onboarding needs the five values answers too (un-pausing never does).
create or replace function public.check_profile_onboarding() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.area_id is not null
     and not exists (select 1 from public.areas a where a.id = new.area_id and a.city_id = new.city_id) then
    raise exception 'area must be in the chosen city' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' and current_user in ('authenticated', 'anon') and new.status <> 'onboarding' then
    raise exception 'new profiles start in onboarding' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and old.status = 'onboarding' and new.status = 'active' then
    if not exists (select 1 from public.consents c where c.user_id = new.id) then
      raise exception 'agree to the Terms and Privacy policy before finishing onboarding'
        using errcode = '23514';
    end if;
    if (select count(*) from public.prompt_answers p where p.user_id = new.id) < 3 then
      raise exception 'answer 3 prompts before finishing onboarding' using errcode = '23514';
    end if;
    if (select count(*) from public.photos p where p.user_id = new.id) < 2 then
      raise exception 'add at least 2 photos before finishing onboarding' using errcode = '23514';
    end if;
    if not exists (select 1 from public.photos p where p.user_id = new.id and p.position = 1) then
      raise exception 'put a photo in frame 1 (your main photo) before finishing onboarding'
        using errcode = '23514';
    end if;
    if (select count(*) from public.profile_tastes t where t.user_id = new.id and t.kind = 'love') < 3 then
      raise exception 'pick at least 3 things you love before finishing onboarding' using errcode = '23514';
    end if;
    if (select count(*) from public.values_answers v where v.user_id = new.id) < 5 then
      raise exception 'answer the 5 values questions before finishing onboarding' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
