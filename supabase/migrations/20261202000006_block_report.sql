-- Phase 4, task 8: block and report.
-- A block makes two people vanish from each other everywhere, both ways, at once (deck,
-- profiles, photos, voice, picks, matches, chats), and ends their match. Nobody is told.
-- A report keeps its own copy of the chat around it, for moderators only.

create or replace function public.blocked_either_way(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select x is not null and y is not null and exists (
    select 1 from public.blocks b
     where (b.blocker = x and b.blocked = y) or (b.blocker = y and b.blocked = x))
$$;
revoke execute on function public.blocked_either_way(uuid, uuid) from public, anon;
grant execute on function public.blocked_either_way(uuid, uuid) to authenticated, service_role;

-- The one visibility rule (profiles, photos, voice intros, picks, the deck) now honours blocks.
create or replace function public.is_visible_profile(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles p
    join public.cities c on c.id = p.city_id and c.active,
    public.app_settings s
    where p.id = pid
      and p.status = 'active'
      and (not s.require_verification or p.verification_status = 'verified')
  ) and not public.blocked_either_way(auth.uid(), pid)
$$;

-- Chats: hidden as soon as either person blocks the other.
create or replace function public.chat_visible(p_match uuid, viewer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
    left join public.profiles p
      on p.id = case when m.user_a = viewer then m.user_b else m.user_a end
    where m.id = p_match
      and viewer in (m.user_a, m.user_b)
      and m.expired_at is null
      and (m.first_message_at is not null or m.created_at > public.app_now() - interval '72 hours')
      and (p.id is null or p.status in ('active', 'paused', 'pending_deletion'))
      and not public.blocked_either_way(viewer, p.id)
  )
$$;

create or replace function public.block_user(target uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if target = me or not exists (select 1 from public.profiles where id = target) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  insert into public.blocks (blocker, blocked) values (me, target) on conflict do nothing;
  -- The match ends for good (unblocking doesn't bring it back).
  update public.matches set expired_at = coalesce(expired_at, public.app_now())
   where user_a = least(me, target) and user_b = greatest(me, target);
end $$;

create or replace function public.unblock_user(target uuid) returns void
language sql security definer set search_path = public as $$
  delete from public.blocks where blocker = auth.uid() and blocked = target
$$;

create or replace function public.my_blocks()
returns table (person_id uuid, first_name text, blocked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.blocked, p.first_name, b.created_at
    from public.blocks b join public.profiles p on p.id = b.blocked
   where b.blocker = auth.uid()
   order by b.created_at desc
$$;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references public.profiles (id) on delete set null,
  reported uuid not null, -- no foreign key: kept after the member is erased (spec §4)
  reason text not null check (reason in ('scam', 'harassment', 'explicit', 'fake', 'underage', 'danger', 'other')),
  urgent boolean generated always as (reason in ('underage', 'danger')) stored,
  note text check (note is null or char_length(note) <= 500),
  message_id uuid,
  match_id uuid,
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  handled_by uuid,
  handled_at timestamptz
);
create index reports_open_idx on public.reports (status, urgent desc, created_at) where status = 'open';
create index reports_reported_idx on public.reports (reported);

create table public.report_context (
  report_id uuid not null references public.reports (id) on delete cascade,
  position int not null,
  sender_label text not null check (sender_label in ('reporter', 'reported')),
  kind text not null,
  body text,
  voice_source text, -- the live file, copied by the server into the reports bucket
  voice_copy_path text,
  voice_seconds int,
  flags text[] not null default '{}',
  sent_at timestamptz not null,
  primary key (report_id, position)
);
alter table public.reports enable row level security;       -- staff only (task 9)
alter table public.report_context enable row level security;

-- Report someone. With a message: copies the 30 messages around it (20 up to and including it,
-- 10 after); without: the last 30 in your chat with them. Returns the report id.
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
  if target = me or not exists (select 1 from public.profiles where id = target) then
    raise exception 'not available' using errcode = 'P0002';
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

revoke execute on function public.block_user(uuid), public.unblock_user(uuid), public.my_blocks(),
  public.report_user(uuid, text, text, uuid, boolean) from public, anon;
grant execute on function public.block_user(uuid), public.unblock_user(uuid), public.my_blocks(),
  public.report_user(uuid, text, text, uuid, boolean) to authenticated;

-- Copies of reported voice notes (server-written, staff-read from task 9).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 1258291, array['audio/webm', 'audio/ogg', 'audio/mp4'])
on conflict (id) do nothing;
