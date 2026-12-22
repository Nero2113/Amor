-- Chat revamp (2026-12-22 spec §3), WhatsApp-style: photos and videos, replies, reactions,
-- ✓ / ✓✓ / blue ✓✓ ticks with a read receipts switch, delete for me and delete for everyone.

-- 1. Messages: photo and video kinds, a reply link, and "deleted for everyone".
alter table public.messages
  add column media_path text,
  add column media_width int check (media_width is null or media_width between 1 and 10000),
  add column media_height int check (media_height is null or media_height between 1 and 10000),
  add column media_seconds int check (media_seconds is null or media_seconds between 1 and 30),
  add column reply_to uuid references public.messages (id) on delete set null,
  add column deleted_at timestamptz,
  -- A chat's files live in its own folder.
  add constraint messages_media_in_chat check (media_path is null or media_path like match_id::text || '/%');
alter table public.messages drop constraint messages_kind_check;
alter table public.messages add constraint messages_kind_check
  check (kind in ('text', 'voice', 'date', 'photo', 'video'));
alter table public.messages drop constraint messages_check;
alter table public.messages add constraint messages_check check (
     deleted_at is not null
  or (kind = 'text' and body is not null and voice_path is null and media_path is null and date_plan_id is null)
  or (kind = 'voice' and voice_path is not null and voice_seconds is not null and date_plan_id is null)
  or (kind = 'photo' and media_path is not null and date_plan_id is null)
  or (kind = 'video' and media_path is not null and media_seconds is not null and date_plan_id is null)
  or (kind = 'date' and body is not null and date_plan_id is not null and date_event is not null));

drop function public.send_message(uuid, uuid, text, text, text, int, text[]);
create or replace function public.send_message(
  p_sender uuid, p_match uuid, p_kind text, p_body text default null,
  p_voice_path text default null, p_voice_seconds int default null, p_flags text[] default '{}',
  p_media_path text default null, p_media_width int default null, p_media_height int default null,
  p_media_seconds int default null, p_reply_to uuid default null) returns public.messages
language plpgsql security definer set search_path = public as $$
declare
  r public.messages;
  other uuid;
begin
  if p_kind not in ('text', 'voice', 'photo', 'video') then
    raise exception 'unknown message kind' using errcode = '23514';
  end if;
  select case when m.user_a = p_sender then m.user_b else m.user_a end into other
    from public.matches m where m.id = p_match and p_sender in (m.user_a, m.user_b);
  if other is null or not public.chat_visible(p_match, p_sender) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  if p_reply_to is not null and not exists (
       select 1 from public.messages x where x.id = p_reply_to and x.match_id = p_match) then
    raise exception 'replies stay in their chat' using errcode = '23514';
  end if;
  -- At most 20 messages a minute from one person, so nobody can flood a chat (and the other phone).
  if (select count(*) from public.messages x
       where x.sender = p_sender and x.created_at > public.app_now() - interval '1 minute') >= 20 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  insert into public.messages (match_id, sender, kind, body, voice_path, voice_seconds, flags,
                               media_path, media_width, media_height, media_seconds, reply_to, created_at)
  values (p_match, p_sender, p_kind, nullif(p_body, ''), p_voice_path, p_voice_seconds,
          coalesce(p_flags, '{}'), p_media_path, p_media_width, p_media_height, p_media_seconds,
          p_reply_to, public.app_now())
  returning * into r;
  update public.matches set first_message_at = coalesce(first_message_at, r.created_at) where id = p_match;
  return r;
end $$;
revoke execute on function public.send_message(uuid, uuid, text, text, text, int, text[], text, int, int, int, uuid)
  from public, anon, authenticated;
grant execute on function public.send_message(uuid, uuid, text, text, text, int, text[], text, int, int, int, uuid)
  to service_role;

-- 2. Photos and videos: a private store, one folder per chat; only the two people can open them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media', 'chat-media', false, 26214400, array['image/webp', 'video/mp4', 'video/quicktime'])
on conflict (id) do nothing;
create policy "chat members see chat media" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media'
         and exists (select 1 from public.messages m where m.media_path = storage.objects.name
                       and public.can_read_chat(m.match_id)));

-- 3. Delete for me: hidden only for the person who chose it.
create table public.message_hidden (
  user_id uuid not null references public.profiles (id) on delete cascade,
  message_id uuid not null references public.messages (id) on delete cascade,
  primary key (user_id, message_id)
);
alter table public.message_hidden enable row level security;
create policy "own hidden messages" on public.message_hidden for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.message_hidden from anon, authenticated;

drop policy "read messages in my live chats" on public.messages;
create policy "read messages in my live chats" on public.messages for select to authenticated
  using (public.can_read_chat(match_id)
         and not exists (select 1 from public.message_hidden h where h.message_id = id and h.user_id = auth.uid()));

create or replace function public.hide_message(p_message uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.messages m where m.id = p_message and public.can_read_chat(m.match_id)) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  insert into public.message_hidden (user_id, message_id) values (auth.uid(), p_message) on conflict do nothing;
end $$;

-- 4. Delete for everyone: your own message, within an hour. Returns the file for the server to remove.
create or replace function public.unsend_message(p_message uuid) returns text
language plpgsql security definer set search_path = public as $$
declare m public.messages;
begin
  select * into m from public.messages where id = p_message;
  if m.id is null or not public.can_read_chat(m.match_id) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  if m.sender <> auth.uid() then raise exception 'only your own messages' using errcode = '42501'; end if;
  if m.kind = 'date' then raise exception 'date cards stay' using errcode = '42501'; end if;
  if m.created_at < public.app_now() - interval '1 hour' then
    raise exception 'too late to delete for everyone' using errcode = 'P0001';
  end if;
  update public.messages
     set deleted_at = public.app_now(), body = null, media_path = null, voice_path = null,
         voice_seconds = null, media_seconds = null, media_width = null, media_height = null, flags = '{}'
   where id = p_message;
  delete from public.message_reactions where message_id = p_message;
  return coalesce(m.media_path, m.voice_path);
end $$;

-- 5. Reactions: one per person per message, from the six.
create table public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  match_id uuid not null references public.matches (id) on delete cascade,
  emoji text not null check (emoji in ('❤️', '😂', '😮', '😢', '🙏', '👍')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table public.message_reactions enable row level security;
create policy "chat members see reactions" on public.message_reactions for select to authenticated
  using (public.can_read_chat(match_id));
revoke insert, update, delete on public.message_reactions from anon, authenticated;

create or replace function public.react(p_message uuid, p_emoji text) returns void
language plpgsql security definer set search_path = public as $$
declare m public.messages;
begin
  select * into m from public.messages where id = p_message and deleted_at is null;
  if m.id is null or not public.chat_visible(m.match_id, auth.uid()) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  if p_emoji is null then
    delete from public.message_reactions where message_id = p_message and user_id = auth.uid();
    return;
  end if;
  if p_emoji not in ('❤️', '😂', '😮', '😢', '🙏', '👍') then
    raise exception 'pick one of the six' using errcode = '23514';
  end if;
  insert into public.message_reactions (message_id, user_id, match_id, emoji)
  values (p_message, auth.uid(), m.match_id, p_emoji)
  on conflict (message_id, user_id) do update set emoji = excluded.emoji, created_at = now();
end $$;

-- 6. Ticks. Per chat and person: how far they've received (delivered) and read. Reads are only
--    kept while both people have read receipts on, so switching yours off hides theirs too.
alter table public.profiles add column read_receipts boolean not null default true;
create table public.chat_reads (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  delivered_up_to timestamptz,
  read_up_to timestamptz,
  primary key (match_id, user_id)
);
alter table public.chat_reads enable row level security;
create policy "chat members see ticks" on public.chat_reads for select to authenticated
  using (public.can_read_chat(match_id));
revoke insert, update, delete on public.chat_reads from anon, authenticated;

create or replace function public.mark_chat(p_match uuid, p_read boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  both_on boolean;
begin
  if me is null or not public.chat_visible(p_match, me) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  select bool_and(p.read_receipts) into both_on
    from public.matches m join public.profiles p on p.id in (m.user_a, m.user_b) where m.id = p_match;
  insert into public.chat_reads (match_id, user_id, delivered_up_to, read_up_to)
  values (p_match, me, public.app_now(), case when p_read and both_on then public.app_now() end)
  on conflict (match_id, user_id) do update set
    delivered_up_to = excluded.delivered_up_to,
    read_up_to = case when not both_on then null
                      when p_read then excluded.read_up_to
                      else chat_reads.read_up_to end;
end $$;

create or replace function public.set_read_receipts(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  update public.profiles set read_receipts = p_on where id = me;
  if not p_on then
    update public.chat_reads r set read_up_to = null
      from public.matches m where m.id = r.match_id and me in (m.user_a, m.user_b);
  end if;
end $$;

revoke execute on function public.hide_message(uuid), public.unsend_message(uuid), public.react(uuid, text),
  public.mark_chat(uuid, boolean), public.set_read_receipts(boolean) from public, anon;
grant execute on function public.hide_message(uuid), public.unsend_message(uuid), public.react(uuid, text),
  public.mark_chat(uuid, boolean), public.set_read_receipts(boolean) to authenticated;

-- Live delivery for reactions, ticks and date updates (the publication exists on Supabase only).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.message_reactions, public.chat_reads;
  end if;
end $$;
