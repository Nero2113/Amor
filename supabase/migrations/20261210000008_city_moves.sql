-- Phase 7B, task 7: moving city goes through support (owner, 2026-12-09). Once onboarded, members can't
-- change their own city or area; they ask, staff approve or decline. The one exception: someone on the
-- "Somewhere else" list joins an Amor city (once) when theirs arrives. A move keeps matches, chats, tickets
-- and Plus; likes, passes and picks from the old city simply stop applying (the deck only shows your city).

create or replace function public.protect_profile_city() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') and old.status <> 'onboarding'
     and (new.city_id is distinct from old.city_id or new.area_id is distinct from old.area_id)
     and not (old.city_id = 'elsewhere' and new.city_id <> 'elsewhere' and new.area_id is not null) then
    raise exception 'ask us to move your city' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_protect_city before update of city_id, area_id on public.profiles
  for each row execute function public.protect_profile_city();

create table public.city_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  from_city text not null references public.cities (id),
  from_area int references public.areas (id),
  to_city text not null references public.cities (id),
  to_area int not null references public.areas (id),
  note text check (note is null or char_length(note) <= 200),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  reason text check (reason is null or reason in ('not_confirmed', 'too_soon', 'other')),
  decided_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index city_moves_one_open on public.city_moves (user_id) where status = 'pending';
create index city_moves_pending on public.city_moves (created_at) where status = 'pending';
alter table public.city_moves enable row level security;
revoke all on public.city_moves from anon, authenticated;

-- Members: ask to move to an area in another Amor city (open or not). One open request at a time.
create or replace function public.request_city_move(p_city text, p_area int, p_note text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
  id uuid;
begin
  select * into me from public.profiles where profiles.id = auth.uid();
  if me.id is null or me.status not in ('active', 'paused') then
    raise exception 'can''t ask to move' using errcode = '42501';
  end if;
  if p_city is null or p_city = 'elsewhere' or p_city = me.city_id
     or not exists (select 1 from public.areas a where a.id = p_area and a.city_id = p_city) then
    raise exception 'choose an area in another Amor city' using errcode = '23514';
  end if;
  insert into public.city_moves (user_id, from_city, from_area, to_city, to_area, note)
  values (me.id, me.city_id, me.area_id, p_city, p_area, nullif(btrim(coalesce(p_note, '')), ''))
  returning city_moves.id into id;
  return id;
end $$;

create or replace function public.cancel_city_move(p_id uuid) returns boolean
language sql security definer set search_path = public as $$
  with x as (
    update public.city_moves set status = 'cancelled', decided_at = public.app_now()
     where id = p_id and user_id = auth.uid() and status = 'pending'
    returning 1)
  select exists (select 1 from x)
$$;

-- Members: their latest request and its answer.
create or replace function public.my_city_move()
returns table (id uuid, to_city text, to_city_name text, to_area_name text, status text, reason text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.to_city, c.name, a.name, m.status, m.reason, m.created_at
    from public.city_moves m join public.cities c on c.id = m.to_city join public.areas a on a.id = m.to_area
   where m.user_id = auth.uid()
   order by m.created_at desc
   limit 1
$$;

-- Staff: open requests, oldest first, with what helps decide (and what to mention: Plus, tickets).
create or replace function public.admin_city_moves()
returns table (id uuid, user_id uuid, first_name text, from_city text, from_area_name text, to_city text,
               to_area_name text, note text, created_at timestamptz, account_age_days int, past_moves int,
               has_plus boolean, upcoming_tickets int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_staff();
  return query
  select m.id, m.user_id, p.first_name, m.from_city, fa.name, m.to_city, ta.name, m.note, m.created_at,
    (public.app_now()::date - p.created_at::date)::int,
    (select count(*)::int from public.city_moves o where o.user_id = m.user_id and o.status = 'approved'),
    public.is_plus(m.user_id),
    (select count(*)::int from public.tickets t join public.mixers x on x.id = t.mixer_id
      where t.user_id = m.user_id and t.status = 'paid' and x.ends_at > public.app_now())
  from public.city_moves m
  join public.profiles p on p.id = m.user_id
  left join public.areas fa on fa.id = m.from_area
  join public.areas ta on ta.id = m.to_area
  where m.status = 'pending'
  order by m.created_at, m.id;
end $$;

-- Staff: approve (the member moves) or decline with a listed reason. False unless the request is still open.
create or replace function public.admin_decide_move(p_id uuid, p_approve boolean, p_reason text) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_staff();
  m public.city_moves;
begin
  if not p_approve and (p_reason is null or p_reason not in ('not_confirmed', 'too_soon', 'other')) then
    raise exception 'choose a reason' using errcode = '23514';
  end if;
  select * into m from public.city_moves where id = p_id for update;
  if m.id is null or m.status <> 'pending' then return false; end if;
  if p_approve then
    -- As the database owner, so the members-can't-move rule doesn't apply.
    update public.profiles set city_id = m.to_city, area_id = m.to_area where id = m.user_id;
  end if;
  update public.city_moves
     set status = case when p_approve then 'approved' else 'declined' end,
         reason = case when p_approve then null else p_reason end,
         decided_by = me, decided_at = public.app_now()
   where id = p_id;
  return true;
end $$;

revoke execute on function public.request_city_move(text, int, text), public.cancel_city_move(uuid),
  public.my_city_move(), public.admin_city_moves(), public.admin_decide_move(uuid, boolean, text) from public, anon;
grant execute on function public.request_city_move(text, int, text), public.cancel_city_move(uuid),
  public.my_city_move(), public.admin_city_moves(), public.admin_decide_move(uuid, boolean, text) to authenticated;
