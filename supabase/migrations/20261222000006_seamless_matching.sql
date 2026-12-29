-- Seamless matching (owner, 2026-12-22).
-- 1. Everyone who already liked you comes first in your deck, newest first (notes and Super Likes
--    first of all, as before). Plain likes carry no label, so Amor Plus's "see who likes you" still
--    means something; but one swipe right is now an instant match.
-- 2. Softer dealbreakers: a clash no longer hides someone. They come last in the deck (and can be
--    liked); dealbreaker_lowered() tells Discover how many people your dealbreakers moved down.

create or replace function public.is_deck_candidate(viewer uuid, target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles v
    join public.profiles t on t.id = target
    where v.id = viewer
      and viewer <> target
      and public.can_see_people(viewer)
      and public.is_visible_profile(target)
      and t.city_id = v.city_id
      and (case t.gender when 'man' then 'men' else 'women' end) = any (v.interested_in)
      and (case v.gender when 'man' then 'men' else 'women' end) = any (t.interested_in)
      and not exists (select 1 from public.swipes s
                       where s.from_id = viewer and s.to_id = target and s.rewound_at is null)
      and not exists (select 1 from public.matches m
                       where m.user_a = least(viewer, target) and m.user_b = greatest(viewer, target))
  )
$$;

drop function public.deck_rows(uuid, uuid);
create function public.deck_rows(viewer uuid, p_only uuid default null)
returns table (
  id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric,
  prompt_question text, prompt_answer text,
  compat int, your_type boolean, super_liked boolean,
  liked_at timestamptz, shuffle int,
  liked_me boolean, clash boolean
)
language sql stable security definer set search_path = public as $$
  with me as (
    select p.id, p.area_id, p.city_id from public.profiles p where p.id = viewer
  ),
  cards as (
    select c.*, me.id as viewer_id,
      public.trip_minutes(me.area_id, c.area_id) as trip,
      l.note as liked_note, coalesce(l.created_at, any_like.created_at) as liked_at,
      coalesce(l.super, false) as super_liked, any_like.created_at is not null as liked_me,
      public.dealbreaker_clash(me.id, c.id) as clash,
      public.compatibility(me.id, c.id) as compat,
      public.fits_type(me.id, c.id) as your_type
    from me join public.profiles c on c.city_id = me.city_id
    left join lateral (
      select s.note, s.created_at, s.super from public.swipes s
       where s.from_id = c.id and s.to_id = me.id and s.kind = 'like' and s.rewound_at is null
         and (s.super or s.note is not null)
    ) l on true
    left join lateral (
      select s.created_at from public.swipes s
       where s.from_id = c.id and s.to_id = me.id and s.kind = 'like' and s.rewound_at is null
    ) any_like on true
    where (p_only is null or c.id = p_only) and public.is_deck_candidate(me.id, c.id)
  )
  select c.id, c.first_name,
    extract(year from age(public.lagos_today(), c.dob))::int,
    a.name, c.trip, c.verification_status = 'verified', c.liked_note,
    ph.storage_path, ph.width, ph.height, ph.crop_x, ph.crop_y, ph.crop_zoom,
    pr.text, pa.answer,
    c.compat, c.your_type, c.super_liked,
    c.liked_at, public.shuffle_minutes(md5(c.id::text || c.viewer_id::text || public.lagos_today()::text)),
    c.liked_me, c.clash
  from cards c
  left join public.areas a on a.id = c.area_id
  left join public.photos ph on ph.user_id = c.id and ph.position = 1
  left join public.prompt_answers pa on pa.user_id = c.id and pa.position = 1
  left join public.prompts pr on pr.id = pa.prompt_id
$$;
revoke execute on function public.deck_rows(uuid, uuid) from public, anon, authenticated;

create or replace function public.discover_deck(p_limit int default 20, p_only uuid default null)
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
        d.clash,                     -- a dealbreaker clash comes last, whatever else
        d.super_liked desc,
        (d.note is not null) desc,
        d.liked_me desc,             -- everyone who liked you comes first (no label)
        d.liked_at desc nulls last,
        public.is_boosted(d.id) desc,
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

create or replace function public.dealbreaker_lowered() returns int
language sql stable security definer set search_path = public as $$
  -- Light on purpose (Discover asks on every visit): no photos, compatibility or ordering.
  select count(*)::int
    from public.profiles me
    join public.profiles c on c.city_id = me.city_id and c.id <> me.id
   where me.id = auth.uid()
     and public.dealbreaker_clash(me.id, c.id)
     and public.is_deck_candidate(me.id, c.id)
$$;
revoke execute on function public.dealbreaker_lowered() from public, anon;
grant execute on function public.dealbreaker_lowered() to authenticated;
