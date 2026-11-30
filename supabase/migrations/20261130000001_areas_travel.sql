-- Phase 3, task 1: Lagos neighbourhoods with centre points, and travel times between them.
-- Behind the scenes only: the deck shows people close to you more often (owner, 2026-11-30).
-- Centre points are approximate; no member's location is ever stored.
alter table public.areas
  add column lat numeric(8, 5),
  add column lng numeric(8, 5),
  add column side text check (side in ('island', 'mainland'));

-- Existing areas keep their ids and names (members already chose them); new ones are added.
with places (name, lat, lng, side) as (values
  ('Ajah', 6.46800, 3.57000, 'island'), ('Apapa', 6.44800, 3.36000, 'mainland'),
  ('Festac', 6.46500, 3.28200, 'mainland'), ('Gbagada', 6.55600, 3.38900, 'mainland'),
  ('Ikeja', 6.60100, 3.35100, 'mainland'), ('Ikeja GRA', 6.58000, 3.35800, 'mainland'),
  ('Ikorodu', 6.62000, 3.50800, 'mainland'), ('Ikoyi', 6.45300, 3.43500, 'island'),
  ('Ilupeju', 6.55300, 3.35700, 'mainland'), ('Isolo', 6.53300, 3.32200, 'mainland'),
  ('Lekki Phase 1', 6.44700, 3.47300, 'island'), ('Lekki (Chevron–Ajah)', 6.44500, 3.54000, 'island'),
  ('Magodo', 6.61600, 3.38300, 'mainland'), ('Maryland', 6.57100, 3.36700, 'mainland'),
  ('Ogba', 6.62700, 3.33800, 'mainland'), ('Ojodu-Berger', 6.63500, 3.36700, 'mainland'),
  ('Ojota', 6.58500, 3.38100, 'mainland'), ('Oshodi', 6.55500, 3.34300, 'mainland'),
  ('Surulere', 6.50000, 3.35400, 'mainland'), ('Victoria Island', 6.42800, 3.42200, 'island'),
  ('Yaba', 6.50900, 3.37900, 'mainland'),
  ('Mainland (other)', 6.56000, 3.34000, 'mainland'), ('Island (other)', 6.44000, 3.48000, 'island'),
  -- Island
  ('Lagos Island', 6.45500, 3.39000, 'island'), ('Obalende', 6.44800, 3.40200, 'island'),
  ('Oniru', 6.43300, 3.45000, 'island'), ('Ikate', 6.43300, 3.49700, 'island'),
  ('Agungi', 6.44400, 3.51300, 'island'), ('Osapa London', 6.44200, 3.52400, 'island'),
  ('VGC', 6.46000, 3.55300, 'island'), ('Badore', 6.49700, 3.59000, 'island'),
  ('Sangotedo', 6.46500, 3.63000, 'island'), ('Awoyaya', 6.46800, 3.68000, 'island'),
  ('Ibeju-Lekki', 6.44000, 3.90000, 'island'), ('Eko Atlantic', 6.40500, 3.41000, 'island'),
  -- Mainland
  ('Ebute Metta', 6.48750, 3.37700, 'mainland'), ('Akoka', 6.51900, 3.38900, 'mainland'),
  ('Bariga', 6.53800, 3.38600, 'mainland'), ('Shomolu', 6.54000, 3.37500, 'mainland'),
  ('Palmgrove', 6.54500, 3.37000, 'mainland'), ('Mushin', 6.53300, 3.35100, 'mainland'),
  ('Anthony Village', 6.55800, 3.37400, 'mainland'), ('Ogudu', 6.57500, 3.39500, 'mainland'),
  ('Ketu', 6.59700, 3.38800, 'mainland'), ('Mile 12', 6.60700, 3.39800, 'mainland'),
  ('Omole', 6.63300, 3.35500, 'mainland'), ('Agege', 6.61800, 3.31200, 'mainland'),
  ('Iju-Ishaga', 6.64000, 3.29000, 'mainland'), ('Ejigbo', 6.55000, 3.29600, 'mainland'),
  ('Ikotun', 6.55200, 3.26800, 'mainland'), ('Egbeda', 6.59000, 3.28500, 'mainland'),
  ('Idimu', 6.58600, 3.25000, 'mainland'), ('Ipaja', 6.61300, 3.26400, 'mainland'),
  ('Amuwo-Odofin', 6.46500, 3.30000, 'mainland'), ('Satellite Town', 6.45300, 3.25600, 'mainland'),
  ('Ojo', 6.46500, 3.18000, 'mainland'), ('Ajegunle', 6.45700, 3.33500, 'mainland')
)
insert into public.areas (city_id, name, lat, lng, side)
select 'lagos', name, lat, lng, side from places
on conflict (city_id, name) do update set lat = excluded.lat, lng = excluded.lng, side = excluded.side;

-- Travel times between area centres, in minutes. An estimate (owner-approved approach,
-- 2026-11-30): straight-line km × 1.4 for roads, at 22 km/h, plus 15 minutes when crossing
-- between the Island and the Mainland; at least 5 minutes between different areas.
-- Routed times can replace these rows later without other changes.
create table public.area_travel (
  from_area int not null references public.areas (id) on delete cascade,
  to_area int not null references public.areas (id) on delete cascade,
  minutes int not null check (minutes >= 0),
  primary key (from_area, to_area)
);
alter table public.area_travel enable row level security;
create policy "everyone signed in can read travel times" on public.area_travel
  for select to authenticated using (true);

insert into public.area_travel (from_area, to_area, minutes)
select a.id, b.id,
  case when a.id = b.id then 0 else greatest(5, round(
    6371 * 2 * asin(sqrt(
      power(sin(radians((b.lat - a.lat)::float8) / 2), 2)
      + cos(radians(a.lat::float8)) * cos(radians(b.lat::float8))
        * power(sin(radians((b.lng - a.lng)::float8) / 2), 2)))
    * 1.4 / 22 * 60
    + case when a.side <> b.side then 15 else 0 end)::int) end
from public.areas a join public.areas b on a.city_id = b.city_id
where a.lat is not null and b.lat is not null;

-- Minutes between two areas: 0 for the same area, null if either is unknown.
create or replace function public.trip_minutes(a int, b int) returns int
language sql stable set search_path = public as $$
  select case when a is null or b is null then null when a = b then 0
    else (select minutes from public.area_travel where from_area = a and to_area = b) end
$$;
