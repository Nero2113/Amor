-- Phase 5 final review fixes.
-- 1. Guessing someone's answers by re-saving your own and watching the % (or your type badge)
--    is slowed down: values and My Type can each be changed 3 times a Lagos day, and there is
--    no "% with this id" lookup (only cards in your deck carry a %).
-- 2. A Top Pick who then Super Likes you or likes you with a note moves to the top of the deck
--    (sticker and note shown) and leaves the board.
-- 3. Less repeated work per Discover load: the "why" is worked out only for the cards returned,
--    and today's picks are fetched one by one instead of re-scanning the city.

alter table public.daily_usage
  add column values_saves int not null default 0,
  add column type_saves int not null default 0;

drop function public.my_compat(uuid);

create or replace function public.save_values(answers jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  used int;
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
  insert into public.daily_usage (user_id, day, values_saves) values (me, public.lagos_today(), 1)
  on conflict (user_id, day) do update set values_saves = daily_usage.values_saves + 1
  returning values_saves into used;
  if used > 3 then raise exception 'values changed too often today' using errcode = 'P0001'; end if;
  delete from public.values_answers where user_id = me;
  insert into public.values_answers (user_id, question_id, answer, dealbreaker)
  select me, (x ->> 'question_id')::int, x ->> 'answer', coalesce((x ->> 'dealbreaker')::boolean, false)
    from jsonb_array_elements(answers) x;
end $$;

create or replace function public.save_my_type(t jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
  arr text[];
  used int;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  arr := coalesce(array(select jsonb_array_elements_text(t -> 'loves')), '{}');
  if exists (select 1 from unnest(arr) x where not exists (select 1 from public.tastes where id = x and active)) then
    raise exception 'pick loves from the list' using errcode = '23514';
  end if;
  insert into public.daily_usage (user_id, day, type_saves) values (me, public.lagos_today(), 1)
  on conflict (user_id, day) do update set type_saves = daily_usage.type_saves + 1
  returning type_saves into used;
  if used > 3 then raise exception 'my type changed too often today' using errcode = 'P0001'; end if;
  insert into public.my_type (user_id, heights, builds, styles, personalities, loves)
  values (me,
    coalesce(array(select jsonb_array_elements_text(t -> 'heights')), '{}'),
    coalesce(array(select jsonb_array_elements_text(t -> 'builds')), '{}'),
    coalesce(array(select jsonb_array_elements_text(t -> 'styles')), '{}'),
    coalesce(array(select jsonb_array_elements_text(t -> 'personalities')), '{}'),
    arr)
  on conflict (user_id) do update set heights = excluded.heights, builds = excluded.builds,
    styles = excluded.styles, personalities = excluded.personalities, loves = excluded.loves;
end $$;

-- deck_rows no longer works out the "why" (callers do it for the rows they return).
drop function public.my_top_picks();
drop function public.discover_deck(int, uuid);
drop function public.deck_rows(uuid, uuid);

create function public.deck_rows(viewer uuid, p_only uuid default null)
returns table (
  id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric,
  prompt_question text, prompt_answer text,
  compat int, your_type boolean, super_liked boolean,
  liked_at timestamptz, shuffle int
)
language sql stable security definer set search_path = public as $$
  with me as (
    select p.id, p.area_id, p.city_id from public.profiles p where p.id = viewer
  ),
  cards as (
    select c.*, me.id as viewer_id,
      public.trip_minutes(me.area_id, c.area_id) as trip,
      l.note as liked_note, l.created_at as liked_at, coalesce(l.super, false) as super_liked,
      public.compatibility(me.id, c.id) as compat,
      public.fits_type(me.id, c.id) as your_type
    from me join public.profiles c on c.city_id = me.city_id
    left join lateral (
      select s.note, s.created_at, s.super from public.swipes s
       where s.from_id = c.id and s.to_id = me.id and s.kind = 'like' and s.rewound_at is null
         and (s.super or s.note is not null)
    ) l on true
    where (p_only is null or c.id = p_only) and public.is_deck_candidate(me.id, c.id)
  )
  select c.id, c.first_name,
    extract(year from age(public.lagos_today(), c.dob))::int,
    a.name, c.trip, c.verification_status = 'verified', c.liked_note,
    ph.storage_path, ph.width, ph.height, ph.crop_x, ph.crop_y, ph.crop_zoom,
    pr.text, pa.answer,
    c.compat, c.your_type, c.super_liked,
    c.liked_at, public.shuffle_minutes(md5(c.id::text || c.viewer_id::text || public.lagos_today()::text))
  from cards c
  left join public.areas a on a.id = c.area_id
  left join public.photos ph on ph.user_id = c.id and ph.position = 1
  left join public.prompt_answers pa on pa.user_id = c.id and pa.position = 1
  left join public.prompts pr on pr.id = pa.prompt_id
$$;
revoke execute on function public.deck_rows(uuid, uuid) from public, anon, authenticated;

create function public.discover_deck(p_limit int default 20, p_only uuid default null)
returns table (
  id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric,
  prompt_question text, prompt_answer text,
  compat int, why text[], your_type boolean, super_liked boolean
)
language sql stable security definer set search_path = public as $$
  select d.id, d.first_name, d.age, d.area_name, d.minutes, d.verified, d.note,
    d.main_photo_path, d.photo_width, d.photo_height, d.crop_x, d.crop_y, d.crop_zoom,
    d.prompt_question, d.prompt_answer, d.compat,
    case when d.compat is null then '{}'::text[] else public.compat_why(auth.uid(), d.id) end,
    d.your_type, d.super_liked
  from (
    select d.*, row_number() over (order by
        d.super_liked desc,
        (d.note is not null) desc,
        d.liked_at desc nulls last,
        public.deck_score(d.minutes, d.shuffle, d.your_type, d.compat),
        d.id) as pos
    from public.deck_rows(auth.uid(), p_only) d
    -- Today's picks are on the board, not in the deck: unless they've since Super Liked you or
    -- liked you with a note (then they belong at the top of the deck, with sticker and note).
    -- One card asked for by id (rewind) always comes back.
    where p_only is not null or d.super_liked or d.note is not null or not exists (
      select 1 from public.top_picks tp
       where tp.viewer = auth.uid() and tp.day = public.lagos_today() and tp.target = d.id)
    order by pos
    limit greatest(1, least(p_limit, 100))
  ) d
  order by d.pos
$$;
revoke execute on function public.discover_deck(int, uuid) from public, anon;
grant execute on function public.discover_deck(int, uuid) to authenticated;

create function public.my_top_picks()
returns table (
  id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric,
  prompt_question text, prompt_answer text,
  compat int, why text[], your_type boolean, super_liked boolean
)
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  today date := public.lagos_today();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  -- Two first visits at the same moment choose once.
  perform pg_advisory_xact_lock(hashtextextended('top_picks' || me::text, 0));
  if not exists (select 1 from public.top_picks tp where tp.viewer = me and tp.day = today) then
    insert into public.top_picks (viewer, day, target, position)
    select me, today, d.id,
      row_number() over (order by coalesce(d.compat, -1) desc, d.minutes nulls last, d.shuffle, d.id)
    from public.deck_rows(me) d
    where not d.super_liked and d.note is null
    order by coalesce(d.compat, -1) desc, d.minutes nulls last, d.shuffle, d.id
    limit case when extract(isodow from today) = 5 then 10 else 5 end;
  end if;
  -- Each pick looked up on its own (still available, not swiped since, and not since moved to
  -- the top of the deck by a Super Like or note), in the chosen order.
  return query
  select d.id, d.first_name, d.age, d.area_name, d.minutes, d.verified, d.note,
    d.main_photo_path, d.photo_width, d.photo_height, d.crop_x, d.crop_y, d.crop_zoom,
    d.prompt_question, d.prompt_answer, d.compat,
    case when d.compat is null then '{}'::text[] else public.compat_why(me, d.id) end,
    d.your_type, d.super_liked
  from public.top_picks tp cross join lateral public.deck_rows(me, tp.target) d
  where tp.viewer = me and tp.day = today and not d.super_liked and d.note is null
  order by tp.position;
end $$;
revoke execute on function public.my_top_picks() from public, anon;
grant execute on function public.my_top_picks() to authenticated;
