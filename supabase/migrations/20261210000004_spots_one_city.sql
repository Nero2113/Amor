-- Phase 7B, task 2: Plan a Date stays in one city. Spots come only from the city both people live in;
-- when a match spans two cities (after a move) there are no suggestions, and the sheet says why.

-- True only for a participant of the match whose two people live in different cities.
create or replace function public.plan_date_cities_differ(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select pa.city_id <> pb.city_id
    from public.matches m
    join public.profiles pa on pa.id = m.user_a
    join public.profiles pb on pb.id = m.user_b
    where m.id = p_match and auth.uid() in (m.user_a, m.user_b)
  ), false)
$$;
revoke execute on function public.plan_date_cities_differ(uuid) from public, anon;
grant execute on function public.plan_date_cities_differ(uuid) to authenticated;

create or replace function public.suggest_spots(p_match uuid, p_limit int default 10, p_offset int default 0,
                                                 p_query text default null)
returns table (id uuid, name text, kind text, address text, area_name text, lat numeric, lng numeric,
               my_minutes int, their_minutes int, reason text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  other uuid;
  my_area int;
  their_area int;
  my_city text;
  their_city text;
  traffic boolean;
begin
  select case when m.user_a = me then m.user_b else m.user_a end into other
    from public.matches m where m.id = p_match and me in (m.user_a, m.user_b);
  if other is null or not public.chat_visible(p_match, me) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  select p.area_id, p.city_id into my_area, my_city from public.profiles p where p.id = me;
  select p.area_id, p.city_id into their_area, their_city from public.profiles p where p.id = other;
  if my_city is distinct from their_city then
    return;  -- different cities: nowhere fair to suggest (plan_date_cities_differ says why)
  end if;
  traffic := exists (select 1 from public.profile_tastes pt
                      where pt.user_id in (me, other) and pt.taste_id = 'traffic' and pt.kind = 'hate');
  return query
  with loves as (
    select pt.user_id, pt.taste_id from public.profile_tastes pt
     where pt.user_id in (me, other) and pt.kind = 'love'
  ),
  avoid as (
    select distinct ak.kind from public.taste_avoid_kinds ak
      join public.profile_tastes pt on pt.taste_id = ak.taste_id and pt.kind = 'hate'
     where pt.user_id in (me, other)
  ),
  scored as (
    select s.id, s.name, s.kind, s.address, a.name as area_name, s.lat, s.lng,
      public.trip_minutes(my_area, s.area_id) as mine,
      public.trip_minutes(their_area, s.area_id) as theirs,
      (select tk.taste_id from public.taste_spot_kinds tk join public.tastes t on t.id = tk.taste_id
        where tk.kind = s.kind
          and exists (select 1 from loves l where l.user_id = me and l.taste_id = tk.taste_id)
          and exists (select 1 from loves l where l.user_id = other and l.taste_id = tk.taste_id)
        order by t.position limit 1) as shared,
      exists (select 1 from public.taste_spot_kinds tk join loves l on l.taste_id = tk.taste_id
               where tk.kind = s.kind) as one
    from public.spots s
    join public.areas a on a.id = s.area_id
    where s.active
      and a.city_id = my_city
      and s.kind not in (select kind from avoid)
      and (p_query is null or btrim(p_query) = '' or position(lower(btrim(p_query)) in lower(s.name)) > 0)
  )
  select sc.id, sc.name, sc.kind, sc.address, sc.area_name, sc.lat, sc.lng, sc.mine, sc.theirs, sc.shared
  from scored sc
  order by public.spot_score(sc.mine, sc.theirs, sc.shared is not null, sc.one, traffic), sc.id
  limit greatest(1, least(coalesce(p_limit, 10), 50)) offset greatest(0, coalesce(p_offset, 0));
end $$;
revoke execute on function public.suggest_spots(uuid, int, int, text) from public, anon;
grant execute on function public.suggest_spots(uuid, int, int, text) to authenticated;
