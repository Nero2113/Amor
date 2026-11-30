-- Phase 4 final review fixes.

-- 1. A suspended or banned member can't read, list or send chats (the viewer's own standing).
create or replace function public.chat_visible(p_match uuid, viewer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
    join public.profiles v on v.id = viewer
    left join public.profiles p
      on p.id = case when m.user_a = viewer then m.user_b else m.user_a end
    where m.id = p_match
      and viewer in (m.user_a, m.user_b)
      and v.status <> 'banned'
      and (v.suspended_until is null or v.suspended_until <= public.app_now())
      and m.expired_at is null
      and (m.first_message_at is not null or m.created_at > public.app_now() - interval '72 hours')
      and (p.id is null or (p.status in ('active', 'paused', 'pending_deletion')
                            and (p.suspended_until is null or p.suspended_until <= public.app_now())))
      and not public.blocked_either_way(viewer, p.id)
  )
$$;

-- 4. Members ask only about themselves: no "did X block Y", "is X staff", "can X see this chat".
create or replace function public.can_read_chat(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.chat_visible(p_match, auth.uid())
$$;
create or replace function public.i_am_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff(auth.uid())
$$;
revoke execute on function public.can_read_chat(uuid), public.i_am_staff() from public, anon;
grant execute on function public.can_read_chat(uuid), public.i_am_staff() to authenticated;

drop policy "read messages in my live chats" on public.messages;
create policy "read messages in my live chats" on public.messages for select to authenticated
  using (public.can_read_chat(match_id));
drop policy "chat members hear voice notes" on storage.objects;
create policy "chat members hear voice notes" on storage.objects for select to authenticated
  using (bucket_id = 'chat-voice'
         and exists (select 1 from public.messages m where m.voice_path = storage.objects.name
                       and public.can_read_chat(m.match_id)));

-- 2. Staff read reports only through mod_report (which applies the independence rule).
drop policy "staff read reports" on public.reports;
drop policy "staff read report chats" on public.report_context;
drop policy "staff hear reported voice notes" on storage.objects;
drop policy "staff read actions" on public.moderation_actions;
drop policy "staff read appeals" on public.appeals;
create policy "staff read actions" on public.moderation_actions for select to authenticated using (public.i_am_staff());
create policy "staff read appeals" on public.appeals for select to authenticated using (public.i_am_staff());

revoke execute on function public.chat_visible(uuid, uuid), public.blocked_either_way(uuid, uuid),
  public.is_staff(uuid) from authenticated;

-- …and why a match ended (a block or ban) isn't readable either.
revoke select on public.matches from authenticated;
grant select (id, user_a, user_b, created_at, seen_by_a, seen_by_b, first_message_at) on public.matches to authenticated;

-- 3. A handled report can't be acted on again.
create or replace function public.require_open(p_report uuid) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if exists (select 1 from public.reports where id = p_report and status <> 'open') then
    raise exception 'already handled' using errcode = 'P0004';
  end if;
end $$;
revoke execute on function public.require_open(uuid) from public, anon, authenticated;

create or replace function public.mod_act(p_report uuid, p_action text, p_reason text, p_days int default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_staff();
  r public.reports := public.require_independent(me, p_report);
begin
  perform public.require_open(p_report);
  if coalesce(btrim(p_reason), '') = '' then raise exception 'give a reason' using errcode = '23514'; end if;
  if p_action not in ('warn', 'suspend', 'ban', 'dismiss') then raise exception 'unknown action' using errcode = '23514'; end if;
  if p_action = 'suspend' and (p_days is null or p_days not in (1, 3, 7, 30)) then
    raise exception 'suspend for 1, 3, 7 or 30 days' using errcode = '23514';
  end if;
  if p_action = 'warn' then
    update public.profiles set warning = btrim(p_reason) where id = r.reported;
  elsif p_action = 'suspend' then
    update public.profiles set suspended_until = public.app_now() + make_interval(days => p_days) where id = r.reported;
  elsif p_action = 'ban' then
    update public.profiles set status = 'banned', suspended_until = null where id = r.reported;
    insert into public.banned_emails (email, reason)
      select lower(u.email), 'banned' from auth.users u where u.id = r.reported and u.email is not null
    on conflict (email) do nothing;
    insert into public.banned_identities (id_hash, reason)
      select distinct v.id_hash, 'banned' from public.identity_verifications v where v.user_id = r.reported
    on conflict (id_hash) do nothing;
    update public.matches set expired_at = coalesce(expired_at, public.app_now())
     where r.reported in (user_a, user_b);
  end if;
  insert into public.moderation_actions (report_id, target, staff_id, action, days, reason)
  values (r.id, r.reported, me, p_action, case when p_action = 'suspend' then p_days end, btrim(p_reason));
  update public.reports
     set status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end,
         handled_by = me, handled_at = public.app_now()
   where id = r.id;
end $$;

-- 5. Reports can't be flooded, and banned or suspended members can't report.
create or replace function public.report_user(target uuid, reason text, note text default null,
  message_id uuid default null, also_block boolean default true) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r uuid;
  m uuid;
  pivot timestamptz;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if reason not in ('scam', 'harassment', 'explicit', 'fake', 'underage', 'danger', 'other') then
    raise exception 'unknown reason' using errcode = '23514';
  end if;
  if char_length(coalesce(note, '')) > 500 then raise exception 'note too long' using errcode = '23514'; end if;
  -- Banned or suspended members can't report; you can't report yourself or nobody.
  if exists (select 1 from public.profiles p where p.id = me
              and (p.status = 'banned' or p.suspended_until > public.app_now()))
     or target = me or not exists (select 1 from public.profiles where id = target) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  -- One open report per person (a repeat adds nothing; null means "already reported").
  if exists (select 1 from public.reports x where x.reporter = me and x.reported = target and x.status = 'open') then
    if also_block then perform public.block_user(target); end if;
    return null;
  end if;
  -- At most 10 reports a day (Lagos), so a script can't flood moderators.
  if (select count(*) from public.reports x where x.reporter = me
       and (x.created_at at time zone 'Africa/Lagos')::date = public.lagos_today()) >= 10 then
    raise exception 'too many reports today' using errcode = 'P0001';
  end if;
  select id into m from public.matches where user_a = least(me, target) and user_b = greatest(me, target);
  insert into public.reports (reporter, reported, reason, note, message_id, match_id, created_at)
  values (me, target, reason, nullif(btrim(note), ''), message_id, m, public.app_now())
  returning id into r;
  if m is not null then
    select x.created_at into pivot from public.messages x where x.id = message_id and x.match_id = m;
    insert into public.report_context (report_id, position, sender_label, kind, body, voice_source,
                                       voice_seconds, flags, sent_at)
    select r, row_number() over (order by c.created_at), case when c.sender = me then 'reporter' else 'reported' end,
           c.kind, c.body, c.voice_path, c.voice_seconds, c.flags, c.created_at
    from (
      (select * from public.messages where match_id = m and pivot is not null and created_at <= pivot
        order by created_at desc limit 20)
      union all
      (select * from public.messages where match_id = m and pivot is not null and created_at > pivot
        order by created_at limit 10)
      union all
      (select * from public.messages where match_id = m and pivot is null
        order by created_at desc limit 30)
    ) c;
  end if;
  if also_block then perform public.block_user(target); end if;
  return r;
end $$;
