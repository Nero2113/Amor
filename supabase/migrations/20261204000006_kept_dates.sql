-- Phase 6A, task 7: a set date whose chat has ended (you blocked or reported them) stays visible to
-- you, read-only, until a day after it ends, on the Chats tab (the chat itself is gone).
create or replace function public.my_kept_dates() returns table (match_id uuid)
language sql stable security definer set search_path = public as $$
  select d.match_id from public.date_plans d
   where d.status = 'set' and d.ends_at > public.app_now() - interval '24 hours'
     and public.plan_visible(d.id, auth.uid())
     and not public.chat_visible(d.match_id, auth.uid())
   order by d.ends_at
$$;
revoke execute on function public.my_kept_dates() from public, anon;
grant execute on function public.my_kept_dates() to authenticated;
