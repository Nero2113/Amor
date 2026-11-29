-- Task 6: member photos.
-- Files live in a private bucket, one folder per member ("{user id}/..."). The server
-- re-encodes every upload to WebP with all metadata removed, so only WebP is accepted.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/webp'])
on conflict (id) do nothing;

create policy "members upload into their own photo folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "members delete their own photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "members see their own photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Active members see the photos of profiles they're allowed to see (same rule as the table).
create policy "members see visible people's photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos'
    and public.can_see_people(auth.uid())
    and exists (
      select 1 from public.photos p
      where p.storage_path = storage.objects.name and public.is_visible_profile(p.user_id)
    )
  );

-- A photo record can only point at a file in its owner's folder.
alter table public.photos
  add constraint photos_path_own check (storage_path like user_id::text || '/%');

create or replace function public.check_profile_onboarding() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.area_id is not null
     and not exists (select 1 from public.areas a where a.id = new.area_id and a.city_id = new.city_id) then
    raise exception 'area must be in the chosen city' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' and current_user in ('authenticated', 'anon') and new.status <> 'onboarding' then
    raise exception 'new profiles start in onboarding' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and old.status = 'onboarding' and new.status = 'active' then
    if not exists (select 1 from public.consents c where c.user_id = new.id) then
      raise exception 'agree to the Terms and Privacy policy before finishing onboarding'
        using errcode = '23514';
    end if;
    if (select count(*) from public.prompt_answers p where p.user_id = new.id) < 3 then
      raise exception 'answer 3 prompts before finishing onboarding' using errcode = '23514';
    end if;
    if (select count(*) from public.photos p where p.user_id = new.id) < 2 then
      raise exception 'add at least 2 photos before finishing onboarding' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.check_profile_onboarding() from public, anon, authenticated;

-- Each photo keeps the frame (position 1-6) it was put in; frame 1 is the main photo.
-- Both functions run as the caller (row security applies) and only touch the caller's photos.

-- Swap a photo with whatever is in frame 1 (one statement, so no two photos share a frame).
create or replace function public.make_main_photo(photo_id uuid) returns void
language sql security invoker set search_path = public as $$
  update public.photos p
     set position = case when p.id = photo_id then 1 else t.position end
    from (select position from public.photos where id = photo_id and user_id = auth.uid()) t
   where p.user_id = auth.uid() and (p.id = photo_id or p.position = 1);
$$;

-- Remove a photo (its frame becomes empty) and return the file path for the app to delete.
create or replace function public.remove_photo(photo_id uuid) returns text
language sql security invoker set search_path = public as $$
  delete from public.photos where id = photo_id and user_id = auth.uid() returning storage_path;
$$;
revoke execute on function public.make_main_photo(uuid), public.remove_photo(uuid) from public, anon;
grant execute on function public.make_main_photo(uuid), public.remove_photo(uuid) to authenticated;
