-- Phase 5, task 6: Top Picks. 5 a day (10 on Fridays): the most compatible people you haven't
-- swiped, chosen the first time you open Discover each Lagos day and kept until midnight.
-- The board and the deck never repeat each other: today's picks are left out of the deck.
-- People who Super Liked you or liked you with a note are never picks: they already sit at the
-- top of your deck, with their sticker and note.

create table public.top_picks (
  viewer uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  target uuid not null references public.profiles (id) on delete cascade,
  position int not null,
  primary key (viewer, day, target)
);
alter table public.top_picks enable row level security;
revoke all on public.top_picks from public, anon, authenticated;

-- Every card `viewer` could see today (or just `p_only`), with what the card shows and what
-- ordering needs. Internal: discover_deck and my_top_picks read it.
create function public.deck_rows(viewer uuid, p_only uuid default null)
returns table (
  id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric,
  prompt_question text, prompt_answer text,
  compat int, why text[], your_type boolean, super_liked boolean,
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
    c.compat, public.compat_why(c.viewer_id, c.id), c.your_type, c.super_liked,
    c.liked_at, public.shuffle_minutes(md5(c.id::text || c.viewer_id::text || public.lagos_today()::text))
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
    d.prompt_question, d.prompt_answer, d.compat, d.why, d.your_type, d.super_liked
  from public.deck_rows(auth.uid(), p_only) d
  -- Today's picks are on the board, not in the deck (one card asked for by id still comes back).
  where p_only is not null or not exists (
    select 1 from public.top_picks tp
     where tp.viewer = auth.uid() and tp.day = public.lagos_today() and tp.target = d.id)
  order by
    d.super_liked desc,
    (d.note is not null) desc,
    d.liked_at desc nulls last,
    public.deck_score(d.minutes, d.shuffle, d.your_type, d.compat),
    d.id
  limit greatest(1, least(p_limit, 100))
$$;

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
  -- Still available and not swiped since (deck_rows only has candidates), in the chosen order.
  return query
  select d.id, d.first_name, d.age, d.area_name, d.minutes, d.verified, d.note,
    d.main_photo_path, d.photo_width, d.photo_height, d.crop_x, d.crop_y, d.crop_zoom,
    d.prompt_question, d.prompt_answer, d.compat, d.why, d.your_type, d.super_liked
  from public.top_picks tp join public.deck_rows(me) d on d.id = tp.target
  where tp.viewer = me and tp.day = today
  order by tp.position;
end $$;
revoke execute on function public.my_top_picks() from public, anon;
grant execute on function public.my_top_picks() to authenticated;
