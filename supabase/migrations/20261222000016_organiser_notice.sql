-- Organiser Studio spec (2026-12-22), goal 3: tell organisers the decision once.
-- my_organiser() now also says when it was decided and whether the organiser has seen it; "Got it"
-- calls seen_organiser_notice(). A later decision (e.g. a removal) is news again.

alter table public.organisers add column notice_seen_at timestamptz;

drop function public.my_organiser();
create function public.my_organiser()
returns table (status text, reason text, decided_at timestamptz, notice_unseen boolean)
language sql stable security definer set search_path = public as $$
  select o.status, o.reason, o.decided_at,
         o.status in ('approved', 'declined', 'removed')
           and (o.notice_seen_at is null or o.notice_seen_at < o.decided_at)
    from public.organisers o
   where o.user_id = auth.uid()
$$;

create function public.seen_organiser_notice() returns void
language sql security definer set search_path = public as $$
  update public.organisers set notice_seen_at = public.app_now() where user_id = auth.uid()
$$;

revoke execute on function public.my_organiser(), public.seen_organiser_notice() from public, anon;
grant execute on function public.my_organiser(), public.seen_organiser_notice() to authenticated;
