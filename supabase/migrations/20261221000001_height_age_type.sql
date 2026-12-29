-- Tester fixes (2026-12-21 spec, items 7 and 9).
-- 1. About me: an exact height in inches (4'6" = 54 to 7'0" = 84) set with a slider, shown as 5'11".
-- 2. My Type: a height range and an age range (either end open) instead of height bands.
-- 3. Age is a soft preference: it no longer hides anyone from Discover; it counts toward "Your type"
--    (which moves people up the deck). Saved Discover age filters are copied into My Type.

-- Conversions for the old band answers (kept: the migration test checks them).
create or replace function public.band_to_inches(band text) returns int
language sql immutable as $$
  select case band when 'h_under160' then 61 when 'h160_170' then 65 when 'h170_180' then 69
                   when 'h180_190' then 73 when 'h190_plus' then 76 end
$$;
create or replace function public.band_range_inches(bands text[]) returns int4range
language sql immutable as $$
  select case when cardinality(bands) = 0 then null else int4range(
    min(case b when 'h_under160' then 54 when 'h160_170' then 63 when 'h170_180' then 67
               when 'h180_190' then 71 else 75 end),
    max(case b when 'h_under160' then 62 when 'h160_170' then 66 when 'h170_180' then 70
               when 'h180_190' then 74 else 84 end), '[]') end
  from unnest(bands) b
$$;

alter table public.profile_traits
  add column height_in int check (height_in between 54 and 84);
update public.profile_traits set height_in = public.band_to_inches(height) where height is not null;
alter table public.profile_traits drop column height;

alter table public.my_type
  add column height_min_in int check (height_min_in between 54 and 84),
  add column height_max_in int check (height_max_in between 54 and 84),
  add column age_min int check (age_min between 18 and 99),
  add column age_max int check (age_max between 18 and 99),
  add constraint my_type_height_order check (height_min_in is null or height_max_in is null or height_min_in <= height_max_in),
  add constraint my_type_age_order check (age_min is null or age_max is null or age_min <= age_max);
update public.my_type m
   set height_min_in = lower(r), height_max_in = upper(r) - 1
  from (select user_id, public.band_range_inches(heights) r from public.my_type) x
 where x.user_id = m.user_id and x.r is not null;
-- Open ends stay open: the old lowest/highest band covered everyone below/above.
update public.my_type set height_min_in = null where height_min_in = 54;
update public.my_type set height_max_in = null where height_max_in = 84;
alter table public.my_type drop column heights;

insert into public.my_type (user_id, age_min, age_max)
select d.user_id, nullif(d.age_min, 18), nullif(d.age_max, 99)
  from public.discovery_prefs d
  join public.profiles p on p.id = d.user_id
 where d.age_min <> 18 or d.age_max <> 99
on conflict (user_id) do update set age_min = excluded.age_min, age_max = excluded.age_max;

-- What others see: height as 5'11", style, personality (never build).
create or replace function public.public_traits(pid uuid)
returns table (height text, style text, personality text[])
language sql stable security definer set search_path = public as $$
  select case when t.height_in is not null then format('%s''%s"', t.height_in / 12, t.height_in % 12) end,
         t.style, t.personality
    from public.profile_traits t
   where t.user_id = pid and public.can_view_person(pid)
$$;

create or replace function public.save_traits(t jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.profile_traits (user_id, height_in, build, style, personality)
  values (me, (t ->> 'height_in')::int, nullif(t ->> 'build', ''), nullif(t ->> 'style', ''),
          coalesce(array(select jsonb_array_elements_text(t -> 'personality')), '{}'))
  on conflict (user_id) do update set height_in = excluded.height_in, build = excluded.build,
    style = excluded.style, personality = excluded.personality;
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
  insert into public.my_type (user_id, height_min_in, height_max_in, age_min, age_max,
                              builds, styles, personalities, loves)
  values (me, (t ->> 'height_min_in')::int, (t ->> 'height_max_in')::int,
    (t ->> 'age_min')::int, (t ->> 'age_max')::int,
    coalesce(array(select jsonb_array_elements_text(t -> 'builds')), '{}'),
    coalesce(array(select jsonb_array_elements_text(t -> 'styles')), '{}'),
    coalesce(array(select jsonb_array_elements_text(t -> 'personalities')), '{}'),
    arr)
  on conflict (user_id) do update set height_min_in = excluded.height_min_in,
    height_max_in = excluded.height_max_in, age_min = excluded.age_min, age_max = excluded.age_max,
    builds = excluded.builds, styles = excluded.styles, personalities = excluded.personalities,
    loves = excluded.loves;
end $$;

-- Does `target` fit `viewer`'s type? False with no type; every filled category must match.
create or replace function public.fits_type(viewer uuid, target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select (m.height_min_in is not null or m.height_max_in is not null
            or m.age_min is not null or m.age_max is not null
            or cardinality(m.builds) + cardinality(m.styles)
               + cardinality(m.personalities) + cardinality(m.loves) > 0)
       and (m.height_min_in is null or t.height_in >= m.height_min_in)
       and (m.height_max_in is null or t.height_in <= m.height_max_in)
       and (m.age_min is null or extract(year from age(public.lagos_today(), p.dob)) >= m.age_min)
       and (m.age_max is null or extract(year from age(public.lagos_today(), p.dob)) <= m.age_max)
       and (cardinality(m.builds) = 0 or t.build = any (m.builds))
       and (cardinality(m.styles) = 0 or t.style = any (m.styles))
       and (cardinality(m.personalities) = 0 or coalesce(t.personality && m.personalities, false))
       and (cardinality(m.loves) = 0 or exists (
             select 1 from public.profile_tastes pt
              where pt.user_id = target and pt.kind = 'love' and pt.taste_id = any (m.loves)))
      from public.my_type m
      join public.profiles p on p.id = target
      left join public.profile_traits t on t.user_id = target
     where m.user_id = viewer), false)
$$;

-- The deck's one rule, without the age filter (age is now a soft preference in My Type).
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
      and not public.dealbreaker_clash(viewer, target)
      and not exists (select 1 from public.matches m
                       where m.user_a = least(viewer, target) and m.user_b = greatest(viewer, target))
  )
$$;

revoke execute on function public.band_to_inches(text), public.band_range_inches(text[]) from public, anon, authenticated;
