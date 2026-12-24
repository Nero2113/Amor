-- Extend a match (Amor Plus, owner 2026-12-22): once per match, a Plus member adds 24 hours to the
-- 72-hour clock while nobody has written yet. Every 72-hour check counts from created_at + extra_time.

alter table public.matches
  add column extra_time interval not null default '0',
  add column extended_by uuid references public.profiles (id) on delete set null;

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
      and (m.first_message_at is not null or m.created_at + m.extra_time > public.app_now() - interval '72 hours')
      and (p.id is null or (p.status in ('active', 'paused', 'pending_deletion')
                            and (p.suspended_until is null or p.suspended_until <= public.app_now())))
      and not public.blocked_either_way(viewer, p.id)
  )
$$;

create or replace function public.expire_matches() returns int
language sql security definer set search_path = public as $$
  with done as (
    update public.matches set expired_at = public.app_now()
     where expired_at is null and first_message_at is null
       and created_at + extra_time <= public.app_now() - interval '72 hours'
    returning 1
  )
  select count(*)::int from done
$$;

create or replace function public.matches_needing_warning()
returns table (match_id uuid, user_id uuid, other_name text, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, u.uid, o.first_name, m.created_at + m.extra_time + interval '72 hours'
  from public.matches m
  cross join lateral (values (m.user_a, m.user_b), (m.user_b, m.user_a)) as u(uid, other)
  join public.profiles o on o.id = u.other
  where m.expired_at is null and m.first_message_at is null
    and u.uid is not null
    and m.created_at + m.extra_time > public.app_now() - interval '72 hours'
    and m.created_at + m.extra_time <= public.app_now() - interval '60 hours'
    and not exists (select 1 from public.expiry_warnings_sent w where w.match_id = m.id and w.user_id = u.uid)
    and public.chat_visible(m.id, u.uid)
$$;

create or replace function public.my_chats()
returns table (match_id uuid, person_id uuid, first_name text, last_kind text, last_body text,
               last_at timestamptz, expires_at timestamptz, deleted boolean, last_deleted boolean)
language sql stable security definer set search_path = public as $$
  select m.id, p.id, p.first_name, l.kind, l.body, coalesce(l.created_at, m.created_at),
    case when m.first_message_at is null then m.created_at + m.extra_time + interval '72 hours' end,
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

create or replace function public.extend_match(p_match uuid) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  m public.matches;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not public.chat_visible(p_match, me) then raise exception 'not available' using errcode = 'P0002'; end if;
  if not public.is_plus(me) then raise exception 'extending a match is Amor Plus' using errcode = '42501'; end if;
  select * into m from public.matches where id = p_match for update;
  if m.first_message_at is not null then raise exception 'you''re already chatting' using errcode = 'P0001'; end if;
  if m.extra_time > interval '0' then raise exception 'this match was already extended' using errcode = 'P0001'; end if;
  update public.matches set extra_time = interval '24 hours', extended_by = me where id = p_match
  returning * into m;
  -- The 12-hours-left reminder can come again, from the new deadline.
  delete from public.expiry_warnings_sent where match_id = p_match;
  return m.created_at + m.extra_time + interval '72 hours';
end $$;
revoke execute on function public.extend_match(uuid) from public, anon;
grant execute on function public.extend_match(uuid) to authenticated;
