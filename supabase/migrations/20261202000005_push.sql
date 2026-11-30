-- Phase 4, task 7: web push. A member's devices (browser push subscriptions), a log of what
-- was sent (for the server and tests), and which chat each member has open right now (so a
-- message they're already looking at doesn't buzz their phone).
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create policy "own devices: read" on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy "own devices: add" on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy "own devices: remove" on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

create table public.push_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('match', 'message', 'expiry', 'urgent_report')),
  payload jsonb not null default '{}',
  sent_at timestamptz not null default now()
);
create index push_log_user_idx on public.push_log (user_id, sent_at desc);
alter table public.push_log enable row level security; -- server only

create table public.chat_presence (
  user_id uuid primary key references auth.users (id) on delete cascade,
  match_id uuid,
  seen_at timestamptz not null default now()
);
alter table public.chat_presence enable row level security; -- written through viewing_chat

-- The open chat tab says "I'm looking at this chat" every 30 seconds (null when it closes).
create or replace function public.viewing_chat(p_match uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.chat_presence (user_id, match_id, seen_at)
  select auth.uid(), p_match, public.app_now() where auth.uid() is not null
  on conflict (user_id) do update set match_id = excluded.match_id, seen_at = excluded.seen_at
$$;
revoke execute on function public.viewing_chat(uuid) from public, anon;
grant execute on function public.viewing_chat(uuid) to authenticated;

-- Is this member looking at this chat right now (in the last 45 seconds)?
create or replace function public.is_viewing_chat(p_user uuid, p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.chat_presence
                  where user_id = p_user and match_id = p_match
                    and seen_at > public.app_now() - interval '45 seconds')
$$;
revoke execute on function public.is_viewing_chat(uuid, uuid) from public, anon, authenticated;
grant execute on function public.is_viewing_chat(uuid, uuid) to service_role;
