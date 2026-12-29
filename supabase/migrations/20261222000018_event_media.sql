-- Organiser Studio spec (2026-12-22), goals 5, 6 and 8: an event's custom poster and trailer.
-- Files live in the private `event-media` bucket under the organiser's own folder; the server uploads
-- them (after cleaning) and hands out short-lived links. Each new or replaced file waits for staff;
-- members see only approved media of live events in their city. Media goes 30 days after the event,
-- at once when it's cancelled, and with the account.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-media', 'event-media', false, 41943040, array['image/webp', 'video/mp4', 'video/quicktime'])
on conflict (id) do nothing;

create table public.event_media (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  kind text not null check (kind in ('poster', 'trailer')),
  storage_path text not null check (char_length(storage_path) <= 200),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'declined')),
  reason text check (reason is null or char_length(reason) <= 300),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, kind)
);
alter table public.event_media enable row level security;  -- functions only

alter table public.event_log drop constraint event_log_action_check,
  add constraint event_log_action_check
    check (action in ('new_code', 'cancel', 'remove_checkins', 'media_approve', 'media_decline'));

-- An organiser sets (or replaces) a poster or trailer on their own live event. Returns the old file
-- for the server to delete, or null.
create function public.organiser_set_media(p_event uuid, p_kind text, p_path text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_organiser();
  old text;
begin
  if p_kind not in ('poster', 'trailer') then raise exception 'poster or trailer' using errcode = '23514'; end if;
  if p_path is null or p_path not like me::text || '/%' or p_path like '%..%' or p_path like me::text || '/incoming/%' then
    raise exception 'not your file' using errcode = '42501';
  end if;
  perform 1 from public.events where id = p_event and organiser = me and status = 'live' and ends_at > public.app_now();
  if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  select storage_path into old from public.event_media where event_id = p_event and kind = p_kind for update;
  insert into public.event_media (event_id, kind, storage_path, status, created_at)
  values (p_event, p_kind, p_path, 'waiting', public.app_now())
  on conflict (event_id, kind) do update
    set storage_path = excluded.storage_path, status = 'waiting', reason = null, decided_by = null,
        decided_at = null, created_at = excluded.created_at;
  return old;
end $$;

-- An organiser takes a poster or trailer off. Returns the file to delete.
create function public.organiser_remove_media(p_event uuid, p_kind text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_organiser();
  old text;
begin
  delete from public.event_media m using public.events e
   where m.event_id = p_event and m.kind = p_kind and e.id = m.event_id and e.organiser = me
  returning m.storage_path into old;
  return old;
end $$;

-- All media on the organiser's own events, with the state of each check.
create function public.organiser_media()
returns table (id uuid, event_id uuid, kind text, status text, reason text, storage_path text)
language sql stable security definer set search_path = public as $$
  select m.id, m.event_id, m.kind, m.status, m.reason, m.storage_path
    from public.event_media m join public.events e on e.id = m.event_id
   where e.organiser = auth.uid()
$$;

-- Staff: media waiting for a check on events that haven't ended, oldest first.
create function public.admin_media_queue()
returns table (id uuid, event_id uuid, event_name text, organisation text, kind text, storage_path text,
               starts_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_staff();
  return query
  select m.id, e.id, e.name, o.organisation, m.kind, m.storage_path, e.starts_at, m.created_at
    from public.event_media m
    join public.events e on e.id = m.event_id
    join public.organisers o on o.user_id = e.organiser
   where m.status = 'waiting' and e.status = 'live' and e.ends_at > public.app_now()
   order by m.created_at;
end $$;

-- Staff approve or decline (with a reason). Says whose it was, for the push.
create function public.admin_decide_media(p_id uuid, p_approve boolean, p_reason text)
returns table (organiser uuid, event_name text, kind text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := public.require_staff();
  m public.event_media;
begin
  if not p_approve and coalesce(char_length(btrim(p_reason)), 0) = 0 then
    raise exception 'declining needs a reason' using errcode = '23514';
  end if;
  update public.event_media
     set status = case when p_approve then 'approved' else 'declined' end,
         reason = case when p_approve then null else btrim(p_reason) end,
         decided_by = me, decided_at = public.app_now()
   where id = p_id and status = 'waiting'
  returning * into m;
  if not found then raise exception 'nothing waiting' using errcode = 'P0002'; end if;
  insert into public.event_log (event_id, actor, action, reason, at)
  values (m.event_id, me, case when p_approve then 'media_approve' else 'media_decline' end,
          case when p_approve then m.kind else m.kind || ': ' || btrim(p_reason) end, public.app_now());
  return query select e.organiser, e.name, m.kind from public.events e where e.id = m.event_id;
end $$;

-- Members: approved media for events they can see on What's on.
create function public.event_media_paths(p_ids uuid[])
returns table (event_id uuid, kind text, storage_path text)
language sql stable security definer set search_path = public as $$
  select m.event_id, m.kind, m.storage_path
    from public.event_media m
   where m.status = 'approved' and m.event_id = any(p_ids)
     and m.event_id in (select w.id from public.whats_on() w)
$$;

-- Daily job (and right after a cancel): forget media of cancelled events and of events that ended
-- more than 30 days ago; returns the files to delete from storage.
create function public.expired_event_media() returns setof text
language sql security definer set search_path = public as $$
  delete from public.event_media m using public.events e
   where e.id = m.event_id and (e.status = 'cancelled' or e.ends_at < public.app_now() - interval '30 days')
  returning m.storage_path
$$;

revoke execute on function public.organiser_set_media(uuid, text, text), public.organiser_remove_media(uuid, text),
  public.organiser_media(), public.admin_media_queue(), public.admin_decide_media(uuid, boolean, text),
  public.event_media_paths(uuid[]), public.expired_event_media() from public, anon, authenticated;
grant execute on function public.organiser_set_media(uuid, text, text), public.organiser_remove_media(uuid, text),
  public.organiser_media(), public.admin_media_queue(), public.admin_decide_media(uuid, boolean, text),
  public.event_media_paths(uuid[]) to authenticated;
grant execute on function public.expired_event_media() to service_role;
