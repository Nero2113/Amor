-- Phase 5, task 4: the deck shows compatibility %, why, "Your type" and Super Likes, and orders:
-- Super Likes received → likes with a note → everyone else by deck_score (trip + daily shuffle,
-- 20 minutes earlier for a type fit, up to 10 minutes earlier/later for compatibility).

-- A Super Like is a like with super = true (the daily allowance comes in task 5).
alter table public.swipes add column super boolean not null default false;

create or replace function public.deck_score(trip int, shuffle int, your_type boolean, compat int) returns numeric
language sql immutable as $$
  select coalesce(trip, 120) + shuffle - case when your_type then 20 else 0 end
         - (coalesce(compat, 50) - 50) / 5.0
$$;

drop function public.discover_deck(int, uuid);
create function public.discover_deck(p_limit int default 20, p_only uuid default null)
returns table (
  id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric,
  prompt_question text, prompt_answer text,
  compat int, why text[], your_type boolean, super_liked boolean
)
language sql stable security definer set search_path = public as $$
  with me as (
    select p.id, p.area_id, p.city_id from public.profiles p where p.id = auth.uid()
  ),
  cards as (
    select c.*, me.id as viewer,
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
    c.compat, public.compat_why(c.viewer, c.id), c.your_type, c.super_liked
  from cards c
  left join public.areas a on a.id = c.area_id
  left join public.photos ph on ph.user_id = c.id and ph.position = 1
  left join public.prompt_answers pa on pa.user_id = c.id and pa.position = 1
  left join public.prompts pr on pr.id = pa.prompt_id
  order by
    c.super_liked desc,
    (c.liked_note is not null) desc,
    c.liked_at desc nulls last,
    public.deck_score(c.trip,
      public.shuffle_minutes(md5(c.id::text || c.viewer::text || public.lagos_today()::text)),
      c.your_type, c.compat),
    c.id
  limit greatest(1, least(p_limit, 100))
$$;
revoke execute on function public.discover_deck(int, uuid) from public, anon;
grant execute on function public.discover_deck(int, uuid) to authenticated;
