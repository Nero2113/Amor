-- Phase 4, task 1: chats. Messages are written only by the server (after its safety checks)
-- through send_message, read by the two people in a live match, and delivered live through
-- Supabase Realtime (which applies the same row security).

-- A match made without a signed-in user (the server, a job) must still get its seen flags.
create or replace function public.mark_maker_seen() returns trigger
language plpgsql as $$
begin
  new.seen_by_a := coalesce(new.seen_by_a, false) or coalesce(auth.uid() = new.user_a, false);
  new.seen_by_b := coalesce(new.seen_by_b, false) or coalesce(auth.uid() = new.user_b, false);
  return new;
end $$;

-- The 72-hour clock, and erased partners: a match outlives an erased member (who becomes
-- "Deleted member") instead of vanishing with them.
alter table public.matches
  add column first_message_at timestamptz,
  add column expired_at timestamptz,
  alter column user_a drop not null,
  alter column user_b drop not null,
  drop constraint matches_user_a_fkey,
  drop constraint matches_user_b_fkey,
  add constraint matches_user_a_fkey foreign key (user_a) references public.profiles (id) on delete set null,
  add constraint matches_user_b_fkey foreign key (user_b) references public.profiles (id) on delete set null;

-- Blocks (used from task 8).
create table public.blocks (
  blocker uuid not null references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
alter table public.blocks enable row level security;
create policy "read own blocks" on public.blocks for select to authenticated using (blocker = auth.uid());

-- Can `viewer` see this match's chat? Not expired (72 hours with no message, or marked), and
-- the other person is still around (or erased: "Deleted member").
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
  )
$$;
revoke execute on function public.chat_visible(uuid, uuid) from public, anon;
grant execute on function public.chat_visible(uuid, uuid) to authenticated, service_role;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  sender uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('text', 'voice')),
  body text check (body is null or char_length(body) between 1 and 1000),
  voice_path text,
  voice_seconds int check (voice_seconds is null or voice_seconds between 1 and 60),
  flags text[] not null default '{}',
  created_at timestamptz not null default now(),
  check ((kind = 'text' and body is not null and voice_path is null)
      or (kind = 'voice' and voice_path is not null and voice_seconds is not null))
);
create index messages_match_time_idx on public.messages (match_id, created_at);
alter table public.messages enable row level security;
create policy "read messages in my live chats" on public.messages for select to authenticated
  using (public.chat_visible(match_id, auth.uid()));
revoke insert, update, delete on public.messages from anon, authenticated;

-- Only the server sends (after checking the text and any voice file). Raises P0002 unless the
-- sender is in this match, it's live, and the other person hasn't been erased.
create or replace function public.send_message(p_sender uuid, p_match uuid, p_kind text, p_body text,
  p_voice_path text, p_voice_seconds int, p_flags text[]) returns public.messages
language plpgsql security definer set search_path = public as $$
declare
  r public.messages;
  other uuid;
begin
  select case when m.user_a = p_sender then m.user_b else m.user_a end into other
    from public.matches m where m.id = p_match and p_sender in (m.user_a, m.user_b);
  if other is null or not public.chat_visible(p_match, p_sender) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  insert into public.messages (match_id, sender, kind, body, voice_path, voice_seconds, flags, created_at)
  values (p_match, p_sender, p_kind, nullif(p_body, ''), p_voice_path, p_voice_seconds,
          coalesce(p_flags, '{}'), public.app_now())
  returning * into r;
  update public.matches set first_message_at = coalesce(first_message_at, r.created_at) where id = p_match;
  return r;
end $$;
revoke execute on function public.send_message(uuid, uuid, text, text, text, int, text[]) from public, anon, authenticated;
grant execute on function public.send_message(uuid, uuid, text, text, text, int, text[]) to service_role;

-- The Chats tab: live chats, newest activity first.
create or replace function public.my_chats()
returns table (match_id uuid, person_id uuid, first_name text, last_kind text, last_body text,
               last_at timestamptz, expires_at timestamptz, deleted boolean)
language sql stable security definer set search_path = public as $$
  select m.id, p.id, p.first_name, l.kind, l.body, coalesce(l.created_at, m.created_at),
    case when m.first_message_at is null then m.created_at + interval '72 hours' end,
    p.id is null
  from public.matches m
  left join public.profiles p on p.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join lateral (
    select x.kind, x.body, x.created_at from public.messages x
     where x.match_id = m.id order by x.created_at desc limit 1
  ) l on true
  where auth.uid() in (m.user_a, m.user_b) and public.chat_visible(m.id, auth.uid())
  order by coalesce(l.created_at, m.created_at) desc
$$;
revoke execute on function public.my_chats() from public, anon;
grant execute on function public.my_chats() to authenticated;

-- Matches and the match moment only show live matches.
create or replace function public.my_matches()
returns table (
  match_id uuid, other_id uuid, first_name text, age int, created_at timestamptz,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric
)
language sql stable security definer set search_path = public as $$
  select m.id, p.id, p.first_name,
    extract(year from age(public.lagos_today(), p.dob))::int, m.created_at,
    ph.storage_path, ph.width, ph.height, ph.crop_x, ph.crop_y, ph.crop_zoom
  from public.matches m
  join public.profiles p on p.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join public.photos ph on ph.user_id = p.id and ph.position = 1
  where auth.uid() in (m.user_a, m.user_b) and p.status in ('active', 'paused')
    and public.chat_visible(m.id, auth.uid())
  order by m.created_at desc
$$;
create or replace function public.unseen_matches()
returns table (match_id uuid, other_id uuid, first_name text)
language sql stable security definer set search_path = public as $$
  select m.id, p.id, p.first_name
  from public.matches m
  join public.profiles p on p.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  where auth.uid() in (m.user_a, m.user_b)
    and not case when m.user_a = auth.uid() then m.seen_by_a else m.seen_by_b end
    and p.status in ('active', 'paused')
    and public.chat_visible(m.id, auth.uid())
  order by m.created_at
$$;

-- Live delivery (the publication exists on Supabase; the local test cluster has none).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
