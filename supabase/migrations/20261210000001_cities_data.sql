-- Phase 7B, task 1: Abuja and Port Harcourt neighbourhoods with approximate centre points, and
-- travel times between them. Both cities stay closed (cities.active = false) until staff open them.
-- Centre points are approximate public map knowledge; no member's location is ever stored.
-- `side` (Island/Mainland) is Lagos-only, so these cities' travel times come from distance alone.
with places (city_id, name, lat, lng) as (values
  ('abuja', 'Maitama', 9.08800, 7.49300), ('abuja', 'Asokoro', 9.04300, 7.52500),
  ('abuja', 'Wuse', 9.07000, 7.48000), ('abuja', 'Wuse 2', 9.07900, 7.47000),
  ('abuja', 'Garki', 9.03000, 7.49000), ('abuja', 'Area 1', 9.04000, 7.47300),
  ('abuja', 'Utako', 9.07000, 7.44000), ('abuja', 'Jabi', 9.07000, 7.42000),
  ('abuja', 'Wuye', 9.05600, 7.44000), ('abuja', 'Gwarinpa', 9.11000, 7.40500),
  ('abuja', 'Katampe', 9.12000, 7.45000), ('abuja', 'Life Camp', 9.08000, 7.40000),
  ('abuja', 'Jahi', 9.09200, 7.44000), ('abuja', 'Kado', 9.08500, 7.42500),
  ('abuja', 'Mabushi', 9.08000, 7.45000), ('abuja', 'Durumi', 9.02000, 7.46000),
  ('abuja', 'Apo', 8.99000, 7.50000), ('abuja', 'Gudu', 9.00500, 7.47500),
  ('abuja', 'Lokogoma', 8.98000, 7.46000), ('abuja', 'Galadimawa', 8.99500, 7.42500),
  ('abuja', 'Lugbe', 8.97500, 7.38000), ('abuja', 'Kubwa', 9.15500, 7.33000),
  ('abuja', 'Dutse', 9.17000, 7.38000), ('abuja', 'Karu', 9.00000, 7.58000),
  ('abuja', 'Nyanya', 9.01500, 7.57000), ('abuja', 'Kuje', 8.88000, 7.23000),
  ('abuja', 'Gwagwalada', 8.94000, 7.08000), ('abuja', 'Abuja (other)', 9.06000, 7.49000),
  ('port-harcourt', 'GRA', 4.81500, 7.00500), ('port-harcourt', 'Old GRA', 4.79000, 7.01000),
  ('port-harcourt', 'D-Line', 4.80000, 7.00000), ('port-harcourt', 'Diobu', 4.79000, 6.99500),
  ('port-harcourt', 'Borokiri', 4.75000, 7.03500), ('port-harcourt', 'Old Port Harcourt Township', 4.76500, 7.02500),
  ('port-harcourt', 'Trans-Amadi', 4.81000, 7.04000), ('port-harcourt', 'Rumuola', 4.83500, 7.00500),
  ('port-harcourt', 'Rumuokoro', 4.87000, 6.99500), ('port-harcourt', 'Rumuomasi', 4.83000, 7.02000),
  ('port-harcourt', 'Rumuibekwe', 4.84000, 7.03500), ('port-harcourt', 'Peter Odili Road', 4.80500, 7.06000),
  ('port-harcourt', 'Woji', 4.82500, 7.05500), ('port-harcourt', 'Elelenwo', 4.84000, 7.07500),
  ('port-harcourt', 'Eliozu', 4.87000, 7.03000), ('port-harcourt', 'Ada George', 4.84000, 6.97500),
  ('port-harcourt', 'Mgbuoba', 4.85000, 6.97000), ('port-harcourt', 'Choba', 4.89500, 6.90500),
  ('port-harcourt', 'Alakahia', 4.89000, 6.93000), ('port-harcourt', 'Rumuodara', 4.87500, 7.05000),
  ('port-harcourt', 'Oyigbo', 4.88000, 7.14000), ('port-harcourt', 'Eleme', 4.79000, 7.12000),
  ('port-harcourt', 'Port Harcourt (other)', 4.81500, 7.02000)
)
insert into public.areas (city_id, name, lat, lng)
select city_id, name, lat, lng from places
on conflict (city_id, name) do update set lat = excluded.lat, lng = excluded.lng;

-- Same estimate as Lagos: straight-line km × 1.4 at 22 km/h, at least 5 minutes between different
-- areas, +15 only when both areas have a side and they differ (never true outside Lagos).
insert into public.area_travel (from_area, to_area, minutes)
select a.id, b.id,
  case when a.id = b.id then 0 else greatest(5, round(
    6371 * 2 * asin(sqrt(
      power(sin(radians((b.lat - a.lat)::float8) / 2), 2)
      + cos(radians(a.lat::float8)) * cos(radians(b.lat::float8))
        * power(sin(radians((b.lng - a.lng)::float8) / 2), 2)))
    * 1.4 / 22 * 60
    + case when a.side is not null and b.side is not null and a.side <> b.side then 15 else 0 end)::int) end
from public.areas a join public.areas b on a.city_id = b.city_id
where a.city_id in ('abuja', 'port-harcourt') and a.lat is not null and b.lat is not null
on conflict do nothing;
