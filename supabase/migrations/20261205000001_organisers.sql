-- Phase 6B, task 1: organisers. Anyone signed in (a dating profile isn't needed) applies; the owner
-- and admins approve or decline (with a reason); every decision is logged. Approved organisers put
-- their Lagos events on Amor (task 2). Kept in their own table: an account can be both a member and an
-- organiser, and `staff` allows one role per account.

create table public.organisers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  organisation text not null check (char_length(btrim(organisation)) between 1 and 80),
  phone text not null check (phone ~ '^\+?[0-9 ]{7,20}$'),
  link text not null check (link ~ '^https://' and char_length(link) <= 300),
  note text check (note is null or char_length(note) <= 300),
  status text not null check (status in ('pending', 'approved', 'declined', 'removed')),
  reason text check (reason is null or char_length(reason) <= 300),
  decided_by uuid references auth.users (id) on delete set null,
  applied_at timestamptz not null default now(),
  decided_at timestamptz
);
create table public.organiser_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  actor uuid references auth.users (id) on delete set null,
  action text not null check (action in ('approve', 'decline', 'remove')),
  reason text,
  at timestamptz not null default now()
);
alter table public.organisers enable row level security;     -- functions only
alter table public.organiser_log enable row level security;

create or replace function public.is_organiser(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null and exists (select 1 from public.organisers where user_id = uid and status = 'approved')
$$;

create or replace function public.require_admin() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.staff where user_id = auth.uid() and role = 'admin') then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

create or replace function public.apply_organiser(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if exists (select 1 from public.organisers where user_id = me and status in ('pending', 'approved')) then
    raise exception 'already applied' using errcode = 'P0001';
  end if;
  insert into public.organisers (user_id, name, organisation, phone, link, note, status, applied_at)
  values (me, btrim(p ->> 'name'), btrim(p ->> 'organisation'), btrim(p ->> 'phone'), btrim(p ->> 'link'),
          nullif(btrim(p ->> 'note'), ''), 'pending', public.app_now())
  on conflict (user_id) do update set name = excluded.name, organisation = excluded.organisation,
    phone = excluded.phone, link = excluded.link, note = excluded.note, status = 'pending', reason = null,
    decided_by = null, decided_at = null, applied_at = excluded.applied_at;
end $$;

create or replace function public.my_organiser() returns table (status text, reason text)
language sql stable security definer set search_path = public as $$
  select o.status, o.reason from public.organisers o where o.user_id = auth.uid()
$$;

create or replace function public.admin_organisers(p_status text default null)
returns table (user_id uuid, name text, organisation text, phone text, link text, note text, status text,
               reason text, applied_at timestamptz, decided_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
  select o.user_id, o.name, o.organisation, o.phone, o.link, o.note, o.status, o.reason, o.applied_at, o.decided_at
    from public.organisers o
   where p_status is null or o.status = p_status
   order by (o.status = 'pending') desc, o.applied_at;
end $$;

create or replace function public.admin_decide_organiser(p_user uuid, p_approve boolean, p_reason text)
returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  if not p_approve and coalesce(btrim(p_reason), '') = '' then
    raise exception 'give a reason' using errcode = '23514';
  end if;
  update public.organisers
     set status = case when p_approve then 'approved' else 'declined' end,
         reason = nullif(btrim(p_reason), ''), decided_by = me, decided_at = public.app_now()
   where user_id = p_user and status = 'pending';
  if not found then raise exception 'no pending application' using errcode = 'P0002'; end if;
  insert into public.organiser_log (user_id, actor, action, reason, at)
  values (p_user, me, case when p_approve then 'approve' else 'decline' end, nullif(btrim(p_reason), ''), public.app_now());
end $$;

-- Task 2 extends this to cancel their upcoming events.
create or replace function public.admin_remove_organiser(p_user uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  if coalesce(btrim(p_reason), '') = '' then raise exception 'give a reason' using errcode = '23514'; end if;
  update public.organisers set status = 'removed', reason = btrim(p_reason), decided_by = me, decided_at = public.app_now()
   where user_id = p_user and status = 'approved';
  if not found then raise exception 'not an organiser' using errcode = 'P0002'; end if;
  insert into public.organiser_log (user_id, actor, action, reason, at) values (p_user, me, 'remove', btrim(p_reason), public.app_now());
end $$;

revoke execute on function public.is_organiser(uuid), public.require_admin() from public, anon, authenticated;
revoke execute on function public.apply_organiser(jsonb), public.my_organiser(), public.admin_organisers(text),
  public.admin_decide_organiser(uuid, boolean, text), public.admin_remove_organiser(uuid, text) from public, anon;
grant execute on function public.apply_organiser(jsonb), public.my_organiser(), public.admin_organisers(text),
  public.admin_decide_organiser(uuid, boolean, text), public.admin_remove_organiser(uuid, text) to authenticated;
