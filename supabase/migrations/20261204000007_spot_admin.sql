-- Phase 6A, task 8: venue admin (add, edit, hide spots; every change logged) and members' "Closed
-- or wrong?" flags. Hiding a spot: proposals there lapse (the proposer is told); set dates stay,
-- marked "may have changed" (both people are told once).

create table public.spot_flags (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references public.spots (id) on delete cascade,
  reporter uuid references public.profiles (id) on delete set null,
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null
);
create unique index spot_flags_one_open on public.spot_flags (spot_id, reporter) where resolved_at is null;
create table public.spot_changes (
  id bigint generated always as identity primary key,
  spot_id uuid not null references public.spots (id) on delete cascade,
  actor uuid references auth.users (id) on delete set null, -- staff may have no dating profile
  action text not null check (action in ('add', 'edit', 'hide', 'show')),
  before jsonb,
  after jsonb,
  reason text check (reason is null or char_length(reason) <= 300),
  at timestamptz not null default now()
);
alter table public.spot_flags enable row level security;   -- functions only
alter table public.spot_changes enable row level security;

create or replace function public.require_spot_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_manage_spots(auth.uid()) then
    raise exception 'venue admins only' using errcode = '42501';
  end if;
end $$;

-- Add (p_spot null) or edit a spot. Fields: name, kind, address, area_id, lat, lng, price_band, vibes.
create or replace function public.admin_save_spot(p_spot uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  old jsonb;
  id_ uuid := p_spot;
begin
  perform public.require_spot_admin();
  if p_spot is null then
    insert into public.spots (name, kind, address, area_id, lat, lng, price_band, vibes, source, created_at, updated_at)
    values (btrim(p ->> 'name'), p ->> 'kind', nullif(btrim(p ->> 'address'), ''), (p ->> 'area_id')::int,
            (p ->> 'lat')::numeric, (p ->> 'lng')::numeric, (p ->> 'price_band')::int,
            coalesce(array(select jsonb_array_elements_text(p -> 'vibes')), '{}'), 'admin', public.app_now(), public.app_now())
    returning id into id_;
    insert into public.spot_changes (spot_id, actor, action, after, at)
    select id_, auth.uid(), 'add', to_jsonb(s), public.app_now() from public.spots s where s.id = id_;
  else
    select to_jsonb(s) into old from public.spots s where s.id = p_spot;
    if old is null then raise exception 'no such spot' using errcode = 'P0002'; end if;
    update public.spots set
      name = btrim(coalesce(p ->> 'name', name)),
      kind = coalesce(p ->> 'kind', kind),
      address = case when p ? 'address' then nullif(btrim(p ->> 'address'), '') else address end,
      area_id = coalesce((p ->> 'area_id')::int, area_id),
      lat = coalesce((p ->> 'lat')::numeric, lat),
      lng = coalesce((p ->> 'lng')::numeric, lng),
      price_band = case when p ? 'price_band' then (p ->> 'price_band')::int else price_band end,
      vibes = case when p ? 'vibes' then coalesce(array(select jsonb_array_elements_text(p -> 'vibes')), '{}') else vibes end,
      updated_at = public.app_now()
    where id = p_spot;
    insert into public.spot_changes (spot_id, actor, action, before, after, at)
    select p_spot, auth.uid(), 'edit', old, to_jsonb(s), public.app_now() from public.spots s where s.id = p_spot;
  end if;
  return id_;
end $$;

-- Hide or show a spot. Hiding returns who to tell: 'lapsed' (the proposer of a proposal there) and
-- 'changed' (both people of a set date there that hasn't ended).
create or replace function public.admin_set_spot_active(p_spot uuid, p_active boolean, p_reason text)
returns table (plan_id uuid, user_id uuid, change text)
language plpgsql security definer set search_path = public as $$
declare old jsonb;
begin
  perform public.require_spot_admin();
  select to_jsonb(s) into old from public.spots s where s.id = p_spot;
  if old is null then raise exception 'no such spot' using errcode = 'P0002'; end if;
  update public.spots set active = p_active, updated_at = public.app_now() where id = p_spot;
  insert into public.spot_changes (spot_id, actor, action, before, after, reason, at)
  select p_spot, auth.uid(), case when p_active then 'show' else 'hide' end, old, to_jsonb(s),
         nullif(btrim(p_reason), ''), public.app_now()
    from public.spots s where s.id = p_spot;
  if p_active then return; end if;
  return query
  with lapsed as (
    update public.date_plans d set status = 'lapsed', decided_at = public.app_now()
     where d.spot_id = p_spot and d.status = 'proposed'
    returning d.id, d.proposer
  ),
  changed as (
    update public.date_plans d set spot_changed = true
     where d.spot_id = p_spot and d.status = 'set' and d.ends_at > public.app_now() and not d.spot_changed
    returning d.id, d.match_id
  )
  select l.id, l.proposer, 'lapsed'::text from lapsed l
  union all
  select c.id, u.id, 'changed'::text from changed c
    join public.matches m on m.id = c.match_id
    cross join lateral (values (m.user_a), (m.user_b)) u(id);
end $$;

create or replace function public.admin_spots(p_query text, p_kind text, p_active boolean, p_offset int)
returns table (id uuid, name text, kind text, address text, area_name text, area_id int, lat numeric, lng numeric,
               active boolean, source text, open_flags int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_spot_admin();
  return query
  select s.id, s.name, s.kind, s.address, a.name, s.area_id, s.lat, s.lng, s.active, s.source,
    (select count(*)::int from public.spot_flags f where f.spot_id = s.id and f.resolved_at is null)
  from public.spots s join public.areas a on a.id = s.area_id
  where (p_query is null or btrim(p_query) = '' or position(lower(btrim(p_query)) in lower(s.name)) > 0)
    and (p_kind is null or s.kind = p_kind)
    and (p_active is null or s.active = p_active)
  order by s.name, s.id
  limit 50 offset greatest(0, coalesce(p_offset, 0));
end $$;

create or replace function public.admin_spot_flags()
returns table (id uuid, spot_id uuid, spot_name text, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_spot_admin();
  return query
  select f.id, f.spot_id, s.name, f.note, f.created_at
    from public.spot_flags f join public.spots s on s.id = f.spot_id
   where f.resolved_at is null
   order by f.created_at, f.id;
end $$;

create or replace function public.admin_resolve_flag(p_flag uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_spot_admin();
  update public.spot_flags set resolved_at = public.app_now(), resolved_by = auth.uid()
   where id = p_flag and resolved_at is null;
end $$;

-- Members: "Closed or wrong?" (one open flag per member per spot).
create or replace function public.flag_spot(p_spot uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.can_see_people(auth.uid())
     or not exists (select 1 from public.spots where id = p_spot) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  if char_length(coalesce(p_note, '')) > 300 then raise exception 'note too long' using errcode = '23514'; end if;
  insert into public.spot_flags (spot_id, reporter, note, created_at)
  values (p_spot, auth.uid(), nullif(btrim(p_note), ''), public.app_now());
end $$;

revoke execute on function public.require_spot_admin() from public, anon, authenticated;
revoke execute on function public.admin_save_spot(uuid, jsonb), public.admin_set_spot_active(uuid, boolean, text),
  public.admin_spots(text, text, boolean, int), public.admin_spot_flags(), public.admin_resolve_flag(uuid),
  public.flag_spot(uuid, text) from public, anon;
grant execute on function public.admin_save_spot(uuid, jsonb), public.admin_set_spot_active(uuid, boolean, text),
  public.admin_spots(text, text, boolean, int), public.admin_spot_flags(), public.admin_resolve_flag(uuid),
  public.flag_spot(uuid, text) to authenticated;
