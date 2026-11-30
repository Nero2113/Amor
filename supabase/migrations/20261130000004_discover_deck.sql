-- Phase 3, task 5: the deck. Who appears is is_deck_candidate (one rule for the deck and for
-- liking). Order: people who liked you WITH a note first (newest), then everyone else with
-- people close to you coming up more often: trip minutes plus a shuffle of 0-30 minutes that
-- is stable for the day and different for each viewer. Plain likes aren't marked or reordered.
-- p_only returns just that person's card (e.g. after a rewind), by the same rules.
create or replace function public.discover_deck(p_limit int default 20, p_only uuid default null)
returns table (
  id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric,
  prompt_question text, prompt_answer text
)
language sql stable security definer set search_path = public as $$
  with me as (
    select p.id, p.area_id, p.city_id from public.profiles p where p.id = auth.uid()
  ),
  cards as (
    select c.*, me.id as viewer,
      public.trip_minutes(me.area_id, c.area_id) as trip,
      (select s.note from public.swipes s
        where s.from_id = c.id and s.to_id = me.id and s.kind = 'like'
          and s.rewound_at is null and s.note is not null) as liked_note,
      (select s.created_at from public.swipes s
        where s.from_id = c.id and s.to_id = me.id and s.kind = 'like'
          and s.rewound_at is null and s.note is not null) as liked_at
    from me join public.profiles c on c.city_id = me.city_id
    where (p_only is null or c.id = p_only) and public.is_deck_candidate(me.id, c.id)
  )
  select c.id, c.first_name,
    extract(year from age(public.lagos_today(), c.dob))::int,
    a.name, c.trip, c.verification_status = 'verified', c.liked_note,
    ph.storage_path, ph.width, ph.height, ph.crop_x, ph.crop_y, ph.crop_zoom,
    pr.text, pa.answer
  from cards c
  left join public.areas a on a.id = c.area_id
  left join public.photos ph on ph.user_id = c.id and ph.position = 1
  left join public.prompt_answers pa on pa.user_id = c.id and pa.position = 1
  left join public.prompts pr on pr.id = pa.prompt_id
  order by
    (c.liked_note is not null) desc,
    c.liked_at desc nulls last,
    coalesce(c.trip, 120)
      + abs(('x' || substr(md5(c.id::text || c.viewer::text || public.lagos_today()::text), 1, 8))::bit(32)::int) % 31,
    c.id
  limit greatest(1, least(p_limit, 100))
$$;
revoke execute on function public.discover_deck(int, uuid) from public, anon;
grant execute on function public.discover_deck(int, uuid) to authenticated;
