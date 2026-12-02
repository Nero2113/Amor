-- Phase 6A, task 3: spot suggestions for a date. Ranked by a fair trip for both people (the longer
-- trip, plus a penalty for an uneven one), with spots of a kind both people love first and kinds
-- either person can't stand left out. Trips use the neighbourhood travel table, as the deck does.

-- Lower is better. An unknown trip counts as 240 minutes, so those spots come last.
create or replace function public.spot_score(mine int, theirs int, shared boolean, one boolean, traffic boolean)
returns numeric language sql immutable as $$
  select greatest(coalesce(mine, 240), coalesce(theirs, 240))
       + case when traffic then 1.0 else 0.5 end * abs(coalesce(mine, 240) - coalesce(theirs, 240))
       - case when shared then 25 when one then 8 else 0 end
$$;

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
  traffic boolean;
begin
  select case when m.user_a = me then m.user_b else m.user_a end into other
    from public.matches m where m.id = p_match and me in (m.user_a, m.user_b);
  if other is null or not public.chat_visible(p_match, me) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  select p.area_id into my_area from public.profiles p where p.id = me;
  select p.area_id into their_area from public.profiles p where p.id = other;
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
