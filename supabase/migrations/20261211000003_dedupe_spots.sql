-- Launch prep: the Overture import had a few places twice (same name, same neighbourhood, within about 150 m,
-- different Overture ids). Keep one of each: the one already used by a date plan, else the first by id.
delete from public.spots s
 using public.spots k
 where s.source = 'overture' and k.source = 'overture'
   and s.area_id = k.area_id and lower(btrim(s.name)) = lower(btrim(k.name))
   and abs(s.lat - k.lat) < 0.0014 and abs(s.lng - k.lng) < 0.0014
   and s.id > k.id
   and not exists (select 1 from public.date_plans d where d.spot_id = s.id)
   and not exists (select 1 from public.spot_flags f where f.spot_id = s.id);
