-- Prompts in chats: reply to one of the other person's prompts, and the prompt is quoted on your
-- message (both people see what you're answering). Also: the chat list knows when the last
-- message was deleted for everyone, so a deleted photo doesn't still say "📷 Photo".

alter table public.messages
  add column quote_question text check (quote_question is null or char_length(quote_question) <= 120),
  add column quote_answer text check (quote_answer is null or char_length(quote_answer) <= 300),
  add constraint messages_quote_pair check ((quote_question is null) = (quote_answer is null));

drop function public.send_message(uuid, uuid, text, text, text, int, text[], text, int, int, int, uuid);
create or replace function public.send_message(
  p_sender uuid, p_match uuid, p_kind text, p_body text default null,
  p_voice_path text default null, p_voice_seconds int default null, p_flags text[] default '{}',
  p_media_path text default null, p_media_width int default null, p_media_height int default null,
  p_media_seconds int default null, p_reply_to uuid default null,
  p_quote_question text default null, p_quote_answer text default null) returns public.messages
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
  -- A reply to one of the other person's prompts quotes it exactly as they answered it.
  if (p_quote_question is not null or p_quote_answer is not null) and not exists (
       select 1 from public.prompt_answers a join public.prompts pr on pr.id = a.prompt_id
        where a.user_id = other and pr.text = p_quote_question and a.answer = p_quote_answer) then
    raise exception 'quote one of their prompts' using errcode = '23514';
  end if;
  -- At most 20 messages a minute from one person, so nobody can flood a chat (and the other phone).
  if (select count(*) from public.messages x
       where x.sender = p_sender and x.created_at > public.app_now() - interval '1 minute') >= 20 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  insert into public.messages (match_id, sender, kind, body, voice_path, voice_seconds, flags,
                               media_path, media_width, media_height, media_seconds, reply_to,
                               quote_question, quote_answer, created_at)
  values (p_match, p_sender, p_kind, nullif(p_body, ''), p_voice_path, p_voice_seconds,
          coalesce(p_flags, '{}'), p_media_path, p_media_width, p_media_height, p_media_seconds,
          p_reply_to, p_quote_question, p_quote_answer, public.app_now())
  returning * into r;
  update public.matches set first_message_at = coalesce(first_message_at, r.created_at) where id = p_match;
  return r;
end $$;
revoke execute on function public.send_message(uuid, uuid, text, text, text, int, text[], text, int, int, int, uuid, text, text) from public, anon, authenticated;
grant execute on function public.send_message(uuid, uuid, text, text, text, int, text[], text, int, int, int, uuid, text, text) to service_role;

-- Deleting for everyone clears the quote too.
create or replace function public.clear_deleted_quote() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    new.quote_question := null;
    new.quote_answer := null;
  end if;
  return new;
end $$;
create trigger messages_clear_deleted_quote before update of deleted_at on public.messages
  for each row execute function public.clear_deleted_quote();

drop function public.my_chats();
create or replace function public.my_chats()
returns table (match_id uuid, person_id uuid, first_name text, last_kind text, last_body text,
               last_at timestamptz, expires_at timestamptz, deleted boolean, last_deleted boolean)
language sql stable security definer set search_path = public as $$
  select m.id, p.id, p.first_name, l.kind, l.body, coalesce(l.created_at, m.created_at),
    case when m.first_message_at is null then m.created_at + interval '72 hours' end,
    p.id is null, coalesce(l.deleted_at is not null, false)
  from public.matches m
  left join public.profiles p on p.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join lateral (
    select x.kind, x.body, x.created_at, x.deleted_at from public.messages x
     where x.match_id = m.id
       and not exists (select 1 from public.message_hidden h where h.message_id = x.id and h.user_id = auth.uid())
     order by x.created_at desc limit 1
  ) l on true
  where auth.uid() in (m.user_a, m.user_b) and public.chat_visible(m.id, auth.uid())
  order by coalesce(l.created_at, m.created_at) desc
$$;
revoke execute on function public.my_chats() from public, anon;
grant execute on function public.my_chats() to authenticated;
