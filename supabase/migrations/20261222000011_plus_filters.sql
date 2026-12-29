-- Extra Discover filters (Amor Plus, owner 2026-12-22): verified only, a height range, has a voice
-- intro or video clip, close values (compatibility 70%+). Saved with the member's discovery prefs and
-- applied only while they have Plus (kept for when they come back). Age and area stay free.

alter table public.discovery_prefs
  add column verified_only boolean not null default false,
  add column height_min_in int check (height_min_in between 54 and 84),
  add column height_max_in int check (height_max_in between 54 and 84),
  add column has_media boolean not null default false,
  add column close_values boolean not null default false,
  add constraint plus_height_order check (height_min_in is null or height_max_in is null or height_min_in <= height_max_in);

create or replace function public.passes_plus_filters(viewer uuid, target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when not public.is_plus(viewer) then true
    else coalesce((
      select (not f.verified_only or t.verification_status = 'verified')
         and (f.height_min_in is null or coalesce(tr.height_in >= f.height_min_in, false))
         and (f.height_max_in is null or coalesce(tr.height_in <= f.height_max_in, false))
         and (not f.has_media
              or exists (select 1 from public.voice_intros v where v.user_id = target)
              or exists (select 1 from public.photos ph where ph.user_id = target and ph.kind = 'video'))
         and (not f.close_values or coalesce(public.compatibility(viewer, target), 0) >= 70)
        from public.discovery_prefs f
        join public.profiles t on t.id = target
        left join public.profile_traits tr on tr.user_id = target
       where f.user_id = viewer), true)
  end
$$;
revoke execute on function public.passes_plus_filters(uuid, uuid) from public, anon, authenticated;

create or replace function public.deck_rows(viewer uuid, p_only uuid default null)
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
    left join public.discovery_prefs pf on pf.user_id = me.id and public.is_plus(me.id)
      and (pf.verified_only or pf.height_min_in is not null or pf.height_max_in is not null or pf.has_media or pf.close_values)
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
      -- Amor Plus filters (2026-12-22), looked up once per call; a card asked for by id (rewind)
      -- always comes back.
      and (p_only is not null or pf.user_id is null or (
            (not pf.verified_only or c.verification_status = 'verified')
        and (pf.height_min_in is null or coalesce((select tr.height_in >= pf.height_min_in from public.profile_traits tr where tr.user_id = c.id), false))
        and (pf.height_max_in is null or coalesce((select tr.height_in <= pf.height_max_in from public.profile_traits tr where tr.user_id = c.id), false))
        and (not pf.has_media
             or exists (select 1 from public.voice_intros v where v.user_id = c.id)
             or exists (select 1 from public.photos ph where ph.user_id = c.id and ph.kind = 'video'))
        and (not pf.close_values or coalesce(public.compatibility(me.id, c.id), 0) >= 70)))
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

create or replace function public.save_plus_filters(p_verified boolean, p_height_min int, p_height_max int,
  p_has_media boolean, p_close_values boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not public.is_plus(me) then raise exception 'these filters are Amor Plus' using errcode = '42501'; end if;
  insert into public.discovery_prefs (user_id, verified_only, height_min_in, height_max_in, has_media, close_values)
  values (me, coalesce(p_verified, false), p_height_min, p_height_max, coalesce(p_has_media, false), coalesce(p_close_values, false))
  on conflict (user_id) do update set verified_only = excluded.verified_only, height_min_in = excluded.height_min_in,
    height_max_in = excluded.height_max_in, has_media = excluded.has_media, close_values = excluded.close_values;
end $$;

create or replace function public.my_plus_filters()
returns table (verified_only boolean, height_min_in int, height_max_in int, has_media boolean, close_values boolean)
language sql stable security definer set search_path = public as $$
  select coalesce(f.verified_only, false), f.height_min_in, f.height_max_in, coalesce(f.has_media, false), coalesce(f.close_values, false)
    from (select 1) one left join public.discovery_prefs f on f.user_id = auth.uid()
$$;
revoke execute on function public.save_plus_filters(boolean, int, int, boolean, boolean), public.my_plus_filters() from public, anon;
grant execute on function public.save_plus_filters(boolean, int, int, boolean, boolean), public.my_plus_filters() to authenticated;
