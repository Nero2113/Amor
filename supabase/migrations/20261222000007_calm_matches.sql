-- Calm matches (owner, 2026-12-22): "It's a match!" takes over the screen only for the person
-- who completed the match while swiping. Opening the chat counts as seeing the match, so
-- Discover never announces a match you've already seen in Chats.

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
  -- Opening the chat counts as seeing the match: Discover never announces it afterwards.
  update public.matches
     set seen_by_a = seen_by_a or user_a = me,
         seen_by_b = seen_by_b or user_b = me
   where id = p_match;
end $$;
