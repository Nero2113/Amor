-- Phase 4, task 9: moderation. Staff (moderators and admins) see reports, act on them
-- (warn, suspend 1/3/7/30 days, ban, dismiss) with a logged reason, and decide appeals; a
-- different staff member must decide a ban's appeal. Nobody handles a report they filed, about
-- themselves, or about one of their matches.

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('moderator', 'admin')),
  added_at timestamptz not null default now()
);
alter table public.staff enable row level security; -- no member policies

create or replace function public.is_staff(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null and exists (select 1 from public.staff where user_id = uid)
$$;
revoke execute on function public.is_staff(uuid) from public, anon;
grant execute on function public.is_staff(uuid) to authenticated, service_role;

alter table public.profiles
  add column suspended_until timestamptz,
  add column warning text check (warning is null or char_length(warning) <= 500);

-- Members can't change their own suspension or warning.
create or replace function public.protect_moderation_columns() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.suspended_until is distinct from old.suspended_until or new.warning is distinct from old.warning) then
    raise exception 'set by moderators' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_protect_moderation before update on public.profiles
  for each row execute function public.protect_moderation_columns();

create table public.banned_emails (
  email text primary key check (email = lower(email)),
  banned_at timestamptz not null default now(),
  reason text not null
);
alter table public.banned_emails enable row level security; -- server only

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references public.reports (id) on delete set null,
  target uuid not null, -- kept after erasure
  staff_id uuid,
  action text not null check (action in ('warn', 'suspend', 'ban', 'dismiss', 'lift')),
  days int check (days is null or days in (1, 3, 7, 30)),
  reason text not null check (char_length(btrim(reason)) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.moderation_actions enable row level security;

create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  ban_action_id uuid not null unique references public.moderation_actions (id) on delete cascade,
  member uuid not null,
  body text not null check (char_length(btrim(body)) between 20 and 2000),
  status text not null default 'open' check (status in ('open', 'upheld', 'lifted')),
  created_at timestamptz not null default now(),
  decided_by uuid,
  decided_at timestamptz,
  decision_reason text
);
alter table public.appeals enable row level security;

-- Staff read reports, copied chats, actions and appeals (everything else goes through functions).
create policy "staff read reports" on public.reports for select to authenticated using (public.is_staff(auth.uid()));
create policy "staff read report chats" on public.report_context for select to authenticated using (public.is_staff(auth.uid()));
create policy "staff read actions" on public.moderation_actions for select to authenticated using (public.is_staff(auth.uid()));
create policy "staff read appeals" on public.appeals for select to authenticated using (public.is_staff(auth.uid()));
create policy "staff hear reported voice notes" on storage.objects for select to authenticated
  using (bucket_id = 'reports' and public.is_staff(auth.uid()));

-- Suspended people are hidden and can't see anyone, like banned ones, until it ends.
create or replace function public.can_see_people(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles p
    join public.cities c on c.id = p.city_id and c.active,
    public.app_settings s
    where p.id = uid
      and p.status = 'active'
      and (p.suspended_until is null or p.suspended_until <= public.app_now())
      and (not s.require_verification or p.verification_status = 'verified')
  )
$$;
create or replace function public.is_visible_profile(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles p
    join public.cities c on c.id = p.city_id and c.active,
    public.app_settings s
    where p.id = pid
      and p.status = 'active'
      and (p.suspended_until is null or p.suspended_until <= public.app_now())
      and (not s.require_verification or p.verification_status = 'verified')
  ) and not public.blocked_either_way(auth.uid(), pid)
$$;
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
      and (p.id is null or (p.status in ('active', 'paused', 'pending_deletion')
                            and (p.suspended_until is null or p.suspended_until <= public.app_now())))
      and not public.blocked_either_way(viewer, p.id)
  )
$$;

-- Raise 42501 unless the caller is staff.
create or replace function public.require_staff() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(auth.uid()) then raise exception 'staff only' using errcode = '42501'; end if;
  return auth.uid();
end $$;

-- Raise P0003 if this staff member is too close to the report (filed it, is in it, or is
-- matched with the reported member).
create or replace function public.require_independent(staff uuid, p_report uuid) returns public.reports
language plpgsql stable security definer set search_path = public as $$
declare r public.reports;
begin
  select * into r from public.reports where id = p_report;
  if r.id is null then raise exception 'no such report' using errcode = 'P0002'; end if;
  if r.reporter = staff or r.reported = staff or exists (
       select 1 from public.matches m
        where m.user_a = least(staff, r.reported) and m.user_b = greatest(staff, r.reported)) then
    raise exception 'someone else must handle this one' using errcode = 'P0003';
  end if;
  return r;
end $$;

create or replace function public.mod_queue()
returns table (report_id uuid, reported_id uuid, reported_name text, reason text, urgent boolean,
               created_at timestamptz, due_at timestamptz, overdue boolean, earlier_reports int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_staff();
  return query
  select r.id, r.reported, coalesce(p.first_name, 'Deleted member'), r.reason, r.urgent, r.created_at,
         r.created_at + case when r.urgent then interval '1 hour' else interval '24 hours' end,
         public.app_now() > r.created_at + case when r.urgent then interval '1 hour' else interval '24 hours' end,
         (select count(*)::int from public.reports o where o.reported = r.reported and o.id <> r.id)
  from public.reports r
  left join public.profiles p on p.id = r.reported
  where r.status = 'open'
  order by r.urgent desc, r.created_at;
end $$;

create or replace function public.mod_report(p_report uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := public.require_staff();
  r public.reports := public.require_independent(me, p_report);
begin
  return jsonb_build_object(
    'report', to_jsonb(r) - 'reporter',
    'reported', (select jsonb_build_object('id', p.id, 'name', p.first_name, 'status', p.status,
                        'suspended_until', p.suspended_until)
                   from public.profiles p where p.id = r.reported),
    'context', coalesce((select jsonb_agg(to_jsonb(c) order by c.position) from public.report_context c
                          where c.report_id = r.id), '[]'),
    'history', coalesce((select jsonb_agg(jsonb_build_object('action', a.action, 'days', a.days,
                          'reason', a.reason, 'at', a.created_at) order by a.created_at desc)
                          from public.moderation_actions a where a.target = r.reported), '[]'),
    'earlier_reports', (select count(*) from public.reports o where o.reported = r.reported and o.id <> r.id)
  );
end $$;

create or replace function public.mod_act(p_report uuid, p_action text, p_reason text, p_days int default null)
returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_staff();
  r public.reports := public.require_independent(me, p_report);
begin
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

-- What a member sees about their own standing.
create or replace function public.my_moderation_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'banned', p.status = 'banned',
    'suspended_until', case when p.suspended_until > public.app_now() then p.suspended_until end,
    'warning', p.warning,
    'can_appeal', p.status = 'banned' and exists (
      select 1 from public.moderation_actions a
       where a.target = p.id and a.action = 'ban'
         and a.created_at = (select max(b.created_at) from public.moderation_actions b where b.target = p.id and b.action = 'ban')
         and not exists (select 1 from public.appeals x where x.ban_action_id = a.id)),
    'appealed', p.status = 'banned' and exists (
      select 1 from public.appeals x join public.moderation_actions a on a.id = x.ban_action_id
       where a.target = p.id and x.status = 'open'))
  from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.ack_warning() returns void
language sql security definer set search_path = public as $$
  update public.profiles set warning = null where id = auth.uid()
$$;

-- One written appeal per ban.
create or replace function public.appeal_ban(body text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  ban uuid;
begin
  select a.id into ban from public.moderation_actions a
    join public.profiles p on p.id = a.target and p.status = 'banned'
   where a.target = me and a.action = 'ban' order by a.created_at desc limit 1;
  if ban is null then raise exception 'not banned' using errcode = 'P0002'; end if;
  insert into public.appeals (ban_action_id, member, body) values (ban, me, btrim(body));
end $$;

create or replace function public.mod_appeals()
returns table (appeal_id uuid, member_id uuid, member_name text, body text, ban_reason text,
               banned_at timestamptz, mine boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.require_staff();
begin
  return query
  select x.id, x.member, coalesce(p.first_name, 'Deleted member'), x.body, a.reason, a.created_at,
         a.staff_id = me, x.created_at
  from public.appeals x
  join public.moderation_actions a on a.id = x.ban_action_id
  left join public.profiles p on p.id = x.member
  where x.status = 'open'
  order by x.created_at;
end $$;

create or replace function public.mod_decide_appeal(p_appeal uuid, p_decision text, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_staff();
  x public.appeals;
  banned_by uuid;
begin
  select * into x from public.appeals where id = p_appeal and status = 'open';
  if x.id is null then raise exception 'no open appeal' using errcode = 'P0002'; end if;
  select staff_id into banned_by from public.moderation_actions where id = x.ban_action_id;
  if banned_by = me then raise exception 'a different moderator decides appeals' using errcode = 'P0003'; end if;
  if p_decision not in ('upheld', 'lifted') then raise exception 'uphold or lift' using errcode = '23514'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'give a reason' using errcode = '23514'; end if;
  update public.appeals set status = p_decision, decided_by = me, decided_at = public.app_now(),
                            decision_reason = btrim(p_reason)
   where id = x.id;
  if p_decision = 'lifted' then
    update public.profiles set status = 'active' where id = x.member and status = 'banned';
    delete from public.banned_emails where email = (select lower(email) from auth.users where id = x.member);
    delete from public.banned_identities where id_hash in (
      select v.id_hash from public.identity_verifications v where v.user_id = x.member);
    insert into public.moderation_actions (target, staff_id, action, reason)
    values (x.member, me, 'lift', btrim(p_reason));
  end if;
end $$;

revoke execute on function public.require_staff(), public.require_independent(uuid, uuid)
  from public, anon, authenticated;
revoke execute on function public.mod_queue(), public.mod_report(uuid), public.mod_act(uuid, text, text, int),
  public.my_moderation_state(), public.ack_warning(), public.appeal_ban(text), public.mod_appeals(),
  public.mod_decide_appeal(uuid, text, text) from public, anon;
grant execute on function public.mod_queue(), public.mod_report(uuid), public.mod_act(uuid, text, text, int),
  public.my_moderation_state(), public.ack_warning(), public.appeal_ban(text), public.mod_appeals(),
  public.mod_decide_appeal(uuid, text, text) to authenticated;
revoke execute on function public.protect_moderation_columns() from public, anon, authenticated;
