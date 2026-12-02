-- Phase 6A, task 1: date spots (public places Amor can suggest for a date), what kinds of spot
-- each love points to, and a venue-admin staff role that manages spots but not moderation.

create table public.spots (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  -- Only public places that suit a first date: never hotels, places of worship or homes.
  kind text not null check (kind in ('cafe', 'eatery', 'restaurant', 'grill', 'lounge', 'bar',
                                     'cinema', 'gallery', 'theatre', 'park', 'beach', 'mall')),
  address text check (address is null or char_length(address) <= 200),
  area_id int not null references public.areas (id),
  lat numeric(8, 5) not null check (lat between -90 and 90),
  lng numeric(8, 5) not null check (lng between -180 and 180),
  price_band int check (price_band between 1 and 4),
  vibes text[] not null default '{}',
  source text not null check (source in ('overture', 'admin')),
  source_id text unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index spots_area_idx on public.spots (area_id) where active;
alter table public.spots enable row level security;
-- Members who can see people can read active spots; nobody writes them except through the
-- venue-admin functions (task 8).
create policy "members read active spots" on public.spots for select to authenticated
  using (active and public.can_see_people(auth.uid()));
revoke insert, update, delete on public.spots from anon, authenticated;
revoke select on public.spots from anon;

-- Each love points to kinds of spot (a starting point; easy to reword).
create table public.taste_spot_kinds (
  taste_id text not null references public.tastes (id) on delete cascade,
  kind text not null,
  primary key (taste_id, kind)
);
insert into public.taste_spot_kinds (taste_id, kind) values
  ('jollof', 'restaurant'), ('jollof', 'eatery'), ('pepper-soup', 'restaurant'), ('pepper-soup', 'eatery'),
  ('small-chops', 'restaurant'), ('small-chops', 'eatery'), ('owambe', 'restaurant'), ('owambe', 'eatery'),
  ('suya', 'grill'), ('suya', 'eatery'), ('beach-days', 'beach'),
  ('afrobeats', 'lounge'), ('afrobeats', 'bar'), ('amapiano', 'lounge'), ('amapiano', 'bar'),
  ('dancing', 'lounge'), ('dancing', 'bar'), ('clubbing', 'lounge'), ('clubbing', 'bar'),
  ('late-nights', 'lounge'), ('late-nights', 'bar'), ('karaoke', 'lounge'), ('karaoke', 'bar'),
  ('live-music', 'lounge'), ('live-music', 'bar'), ('live-music', 'theatre'),
  ('nollywood', 'cinema'), ('art', 'gallery'), ('books', 'cafe'), ('brunch', 'cafe'), ('early-mornings', 'cafe'),
  ('comedy-shows', 'theatre'), ('hiking', 'park'), ('dogs', 'park'), ('football', 'bar'), ('fashion', 'mall'),
  ('road-trips', 'beach'), ('road-trips', 'park'), ('gaming', 'mall');
-- Can't-stands steer away from kinds of spot.
create table public.taste_avoid_kinds (
  taste_id text not null references public.tastes (id) on delete cascade,
  kind text not null,
  primary key (taste_id, kind)
);
insert into public.taste_avoid_kinds (taste_id, kind) values
  ('loud-music', 'lounge'), ('loud-music', 'bar'), ('smoking', 'lounge');
alter table public.taste_spot_kinds enable row level security;
alter table public.taste_avoid_kinds enable row level security;
create policy "anyone signed in reads" on public.taste_spot_kinds for select to authenticated using (true);
create policy "anyone signed in reads" on public.taste_avoid_kinds for select to authenticated using (true);

-- Venue admins: a staff role for spots only. Moderation stays with moderators and admins.
alter table public.staff drop constraint staff_role_check;
alter table public.staff add constraint staff_role_check check (role in ('moderator', 'admin', 'venue_admin'));
create or replace function public.is_staff(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null and exists (select 1 from public.staff where user_id = uid and role in ('moderator', 'admin'))
$$;
create or replace function public.can_manage_spots(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null and exists (select 1 from public.staff where user_id = uid and role in ('admin', 'venue_admin'))
$$;
revoke execute on function public.can_manage_spots(uuid) from public, anon;
grant execute on function public.can_manage_spots(uuid) to authenticated, service_role;
