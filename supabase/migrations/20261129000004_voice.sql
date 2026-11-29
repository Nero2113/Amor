-- Task 7: voice intros. Recordings live in a private bucket, one folder per member
-- ("{user id}/..."). Phones record Opus (WebM / Ogg) or AAC (MP4); the server checks the file's
-- first bytes and the length (up to 30 s) before storing it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice', 'voice', false, 614400, array['audio/webm', 'audio/ogg', 'audio/mp4'])
on conflict (id) do nothing;

create policy "members upload into their own voice folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'voice' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "members delete their own recordings" on storage.objects
  for delete to authenticated
  using (bucket_id = 'voice' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "members hear their own recordings" on storage.objects
  for select to authenticated
  using (bucket_id = 'voice' and (storage.foldername(name))[1] = auth.uid()::text);

-- Active members hear the voice intros of profiles they're allowed to see.
create policy "members hear visible people's voice intros" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'voice'
    and public.can_see_people(auth.uid())
    and exists (
      select 1 from public.voice_intros v
      where v.storage_path = storage.objects.name and public.is_visible_profile(v.user_id)
    )
  );

-- A voice intro record can only point at a file in its owner's folder.
alter table public.voice_intros
  add constraint voice_intros_path_own check (storage_path like user_id::text || '/%');
