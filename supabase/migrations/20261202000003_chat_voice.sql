-- Phase 4, task 4: voice notes in chats. A private bucket; the server checks and uploads each
-- note; only the two people in a live chat can hear it (each file must belong to a message
-- they can read, so an expired, blocked or erased chat takes its voice notes with it).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-voice', 'chat-voice', false, 1258291, array['audio/webm', 'audio/ogg', 'audio/mp4'])
on conflict (id) do nothing;

create policy "chat members hear voice notes" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'chat-voice'
    and exists (
      select 1 from public.messages m
       where m.voice_path = storage.objects.name
         and public.chat_visible(m.match_id, auth.uid())
    )
  );
