-- Phase 5, task 3: About me and My Type (CONTENT_DRAFTS.md §4). About me shows height, style and
-- personality on your profile; build is only used for My Type matching and never shown. My Type
-- is private. Someone fits your type when every category you filled in matches.

create or replace function public.trait_list(kind text) returns text[]
language sql immutable as $$
  select case kind
    when 'height' then array['h_under160', 'h160_170', 'h170_180', 'h180_190', 'h190_plus']
    when 'build' then array['slim', 'athletic', 'average', 'curvy', 'big']
    when 'style' then array['corporate', 'casual', 'afro_native', 'streetwear', 'faith_fine']
    when 'personality' then array['calm', 'outgoing', 'ambitious', 'funny', 'romantic', 'homebody',
                                  'adventurous', 'intellectual', 'spiritual', 'family']
  end
$$;

create table public.profile_traits (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  height text check (height is null or height = any (public.trait_list('height'))),
  build text check (build is null or build = any (public.trait_list('build'))),
  style text check (style is null or style = any (public.trait_list('style'))),
  personality text[] not null default '{}'
    check (cardinality(personality) <= 3 and personality <@ public.trait_list('personality'))
);
create table public.my_type (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  heights text[] not null default '{}' check (heights <@ public.trait_list('height')),
  builds text[] not null default '{}' check (builds <@ public.trait_list('build')),
  styles text[] not null default '{}' check (styles <@ public.trait_list('style')),
  personalities text[] not null default '{}' check (personalities <@ public.trait_list('personality')),
  loves text[] not null default '{}'
);
alter table public.profile_traits enable row level security;
alter table public.my_type enable row level security;
create policy "own traits" on public.profile_traits for select to authenticated using (user_id = auth.uid());
create policy "own type" on public.my_type for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.profile_traits, public.my_type from anon, authenticated;

-- What others see: height, style, personality (never build), for people they can see.
create or replace function public.public_traits(pid uuid)
returns table (height text, style text, personality text[])
language sql stable security definer set search_path = public as $$
  select t.height, t.style, t.personality from public.profile_traits t
   where t.user_id = pid and (pid = auth.uid() or public.is_visible_profile(pid))
$$;

create or replace function public.save_traits(t jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.profile_traits (user_id, height, build, style, personality)
  values (me, nullif(t ->> 'height', ''), nullif(t ->> 'build', ''), nullif(t ->> 'style', ''),
          coalesce(array(select jsonb_array_elements_text(t -> 'personality')), '{}'))
  on conflict (user_id) do update set height = excluded.height, build = excluded.build,
    style = excluded.style, personality = excluded.personality;
end $$;

create or replace function public.save_my_type(t jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
  arr text[];
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  arr := coalesce(array(select jsonb_array_elements_text(t -> 'loves')), '{}');
  if exists (select 1 from unnest(arr) x where not exists (select 1 from public.tastes where id = x and active)) then
    raise exception 'pick loves from the list' using errcode = '23514';
  end if;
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

-- Does `target` fit `viewer`'s type? False with no type; every filled category must match.
create or replace function public.fits_type(viewer uuid, target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select (cardinality(m.heights) + cardinality(m.builds) + cardinality(m.styles)
            + cardinality(m.personalities) + cardinality(m.loves)) > 0
       and (cardinality(m.heights) = 0 or t.height = any (m.heights))
       and (cardinality(m.builds) = 0 or t.build = any (m.builds))
       and (cardinality(m.styles) = 0 or t.style = any (m.styles))
       and (cardinality(m.personalities) = 0 or coalesce(t.personality && m.personalities, false))
       and (cardinality(m.loves) = 0 or exists (
             select 1 from public.profile_tastes pt
              where pt.user_id = target and pt.kind = 'love' and pt.taste_id = any (m.loves)))
      from public.my_type m
      left join public.profile_traits t on t.user_id = target
     where m.user_id = viewer), false)
$$;

revoke execute on function public.fits_type(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.save_traits(jsonb), public.save_my_type(jsonb), public.public_traits(uuid) from public, anon;
grant execute on function public.save_traits(jsonb), public.save_my_type(jsonb), public.public_traits(uuid) to authenticated;
