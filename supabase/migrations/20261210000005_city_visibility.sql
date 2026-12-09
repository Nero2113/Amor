-- Phase 7B, task 3: matched people always see each other, wherever they live.
-- A closed city (cities.active = false) already hides its members from everyone and everyone from them
-- (can_see_people / is_visible_profile). The one exception: two people with an open chat keep seeing each
-- other's profile, photos, voice, prompts, loves, traits and age after either moves, even into a closed
-- city. Blocks, bans and suspensions still win (chat_visible checks them). Discover, Likes you, Top Picks,
-- events, Date Night and mixers are unchanged: they never list matched people anyway.

-- True when the caller and pid have a chat that is still open between them.
create or replace function public.is_my_match(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and pid is not null and pid <> auth.uid() and exists (
    select 1 from public.matches m
     where ((m.user_a = auth.uid() and m.user_b = pid) or (m.user_b = auth.uid() and m.user_a = pid))
       and public.chat_visible(m.id, auth.uid())
  ) and exists (select 1 from public.profiles p where p.id = pid and p.status in ('active', 'paused'))
$$;

-- The one rule for reading a person's profile content: yourself, people you may see, or your match.
create or replace function public.can_view_person(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select pid = auth.uid()
      or (public.can_see_people(auth.uid()) and public.is_visible_profile(pid))
      or public.is_my_match(pid)
$$;
revoke execute on function public.is_my_match(uuid), public.can_view_person(uuid) from public, anon;
grant execute on function public.is_my_match(uuid), public.can_view_person(uuid) to authenticated;

drop policy "read own profile or visible people" on public.profiles;
create policy "read own profile or visible people" on public.profiles for select to authenticated
  using (public.can_view_person(id));

do $$
declare t text;
begin
  foreach t in array array['prompt_answers', 'photos', 'voice_intros'] loop
    execute format($p$drop policy "visible people's %1$s" on public.%1$I$p$, t);
    execute format($p$create policy "visible people's %1$s" on public.%1$I for select to authenticated
      using (public.can_view_person(user_id))$p$, t);
  end loop;
end $$;

drop policy "own picks, and visible people's" on public.profile_tastes;
create policy "own picks, and visible people's" on public.profile_tastes for select to authenticated
  using (public.can_view_person(user_id));

drop policy "members see visible people's photos" on storage.objects;
create policy "members see visible people's photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos'
    and exists (
      select 1 from public.photos p
      where p.storage_path = storage.objects.name and public.can_view_person(p.user_id)
    )
  );

drop policy "members hear visible people's voice intros" on storage.objects;
create policy "members hear visible people's voice intros" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'voice'
    and exists (
      select 1 from public.voice_intros v
      where v.storage_path = storage.objects.name and public.can_view_person(v.user_id)
    )
  );

create or replace function public.person_age(pid uuid) returns integer
language sql stable security definer set search_path = public as $$
  select extract(year from age((public.app_now() at time zone 'Africa/Lagos')::date, p.dob))::integer
    from public.profiles p
   where p.id = pid and public.can_view_person(pid)
$$;

create or replace function public.public_traits(pid uuid)
returns table (height text, style text, personality text[])
language sql stable security definer set search_path = public as $$
  select t.height, t.style, t.personality from public.profile_traits t
   where t.user_id = pid and (pid = auth.uid() or public.is_visible_profile(pid) or public.is_my_match(pid))
$$;
create or replace function public.both_at(p_other uuid) returns text
language sql stable security definer set search_path = public as $$
  select x.name from (
    select e.name, e.ends_at
      from public.checkins mine
      join public.checkins theirs on theirs.event_id = mine.event_id and theirs.user_id = p_other
      join public.events e on e.id = mine.event_id
     where mine.user_id = auth.uid()
    union all
    select m.name, m.ends_at
      from public.tickets mine
      join public.tickets theirs on theirs.mixer_id = mine.mixer_id and theirs.user_id = p_other
      join public.mixers m on m.id = mine.mixer_id
     where mine.user_id = auth.uid() and mine.scanned_at is not null and theirs.scanned_at is not null
  ) x
  where p_other <> auth.uid() and public.can_view_person(p_other)
    and x.ends_at <= public.app_now() and x.ends_at > public.app_now() - interval '14 days'
  order by x.ends_at desc
  limit 1
$$;
