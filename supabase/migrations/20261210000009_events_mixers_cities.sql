-- Phase 7B, task 8: events and mixers in every Amor city. The organiser and admin editors take an area in any
-- Amor city (open or not: admins can prepare a launch mixer before a city opens). Members already only see
-- their own city's, and only once it's open (whats_on, mixers_on). Same functions as before otherwise.

create or replace function public.organiser_save_event(p_event uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_organiser();
  s timestamptz := (p ->> 'starts_at')::timestamptz;
  e timestamptz := (p ->> 'ends_at')::timestamptz;
  id_ uuid := p_event;
begin
  if coalesce(char_length(btrim(p ->> 'name')), 0) not between 1 and 80
     or coalesce(char_length(btrim(p ->> 'venue')), 0) not between 1 and 80
     or not exists (select 1 from public.areas a where a.id = (p ->> 'area_id')::int and a.city_id <> 'elsewhere')
     or s is null or e is null or s <= public.app_now() or s > public.app_now() + interval '90 days'
     or e <= s or e > s + interval '18 hours'
     or coalesce(p ->> 'link', '') !~ '^https://' or char_length(p ->> 'link') > 300
     or char_length(coalesce(p ->> 'description', '')) > 300 then
    raise exception 'check the event details' using errcode = '23514';
  end if;
  if p_event is null then
    insert into public.events (organiser, name, venue, area_id, starts_at, ends_at, link, description, code, created_at, updated_at)
    values (me, btrim(p ->> 'name'), btrim(p ->> 'venue'), (p ->> 'area_id')::int, s, e, btrim(p ->> 'link'),
            nullif(btrim(p ->> 'description'), ''), public.new_event_code(), public.app_now(), public.app_now())
    returning id into id_;
  else
    update public.events set name = btrim(p ->> 'name'), venue = btrim(p ->> 'venue'), area_id = (p ->> 'area_id')::int,
      starts_at = s, ends_at = e, link = btrim(p ->> 'link'), description = nullif(btrim(p ->> 'description'), ''),
      updated_at = public.app_now()
     where id = p_event and organiser = me and status = 'live'
       and starts_at - interval '1 hour' > public.app_now();
    if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  end if;
  return id_;
end $$;

create or replace function public.admin_save_mixer(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_admin();
  s timestamptz := (p ->> 'starts_at')::timestamptz;
  e timestamptz := (p ->> 'ends_at')::timestamptz;
  id_ uuid := p_id;
  old public.mixers;
  c jsonb;
  keep uuid[] := '{}';
  i int := 0;
  x record;
begin
  if coalesce(char_length(btrim(p ->> 'name')), 0) not between 1 and 80
     or coalesce(char_length(btrim(p ->> 'venue')), 0) not between 1 and 80
     or not exists (select 1 from public.areas a where a.id = (p ->> 'area_id')::int and a.city_id <> 'elsewhere')
     or s is null or e is null or s <= public.app_now() or s > public.app_now() + interval '90 days'
     or e <= s or e > s + interval '18 hours'
     or char_length(coalesce(p ->> 'description', '')) > 2000
     or char_length(coalesce(p ->> 'short_description', '')) > 120
     or jsonb_typeof(p -> 'classes') <> 'array' or jsonb_array_length(p -> 'classes') not between 1 and 5 then
    raise exception 'check the mixer details' using errcode = '23514';
  end if;
  if p_id is null then
    insert into public.mixers (name, venue, area_id, starts_at, ends_at, description, short_description, created_by, created_at, updated_at)
    values (btrim(p ->> 'name'), btrim(p ->> 'venue'), (p ->> 'area_id')::int, s, e,
            nullif(btrim(p ->> 'description'), ''), nullif(btrim(p ->> 'short_description'), ''), me, public.app_now(), public.app_now())
    returning id into id_;
    insert into public.mixer_log (mixer_id, actor, action, at) values (id_, me, 'created', public.app_now());
  else
    select * into old from public.mixers where id = p_id and status = 'live' for update;
    if not found then raise exception 'no such mixer' using errcode = 'P0002'; end if;
    update public.mixers set name = btrim(p ->> 'name'), venue = btrim(p ->> 'venue'), area_id = (p ->> 'area_id')::int,
      starts_at = s, ends_at = e, description = nullif(btrim(p ->> 'description'), ''),
      short_description = nullif(btrim(p ->> 'short_description'), ''), updated_at = public.app_now()
     where id = p_id;
    insert into public.mixer_log (mixer_id, actor, action, at) values (id_, me, 'edited', public.app_now());
    if (old.starts_at, old.ends_at, old.venue, old.area_id) is distinct from (s, e, btrim(p ->> 'venue'), (p ->> 'area_id')::int)
       and exists (select 1 from public.tickets t where t.mixer_id = p_id and t.status = 'paid') then
      update public.mixers set changed_at = public.app_now() where id = p_id;
      update public.tickets set change_refund_until = public.app_now() + interval '48 hours' where mixer_id = p_id and status = 'paid';
      insert into public.mixer_log (mixer_id, actor, action, at) values (id_, me, 'date or venue changed', public.app_now());
    end if;
  end if;
  for c in select * from jsonb_array_elements(p -> 'classes') loop
    i := i + 1;
    begin
      if c ? 'id' and (c ->> 'id') is not null then
        if exists (select 1 from public.mixer_classes k where k.id = (c ->> 'id')::uuid and k.price_kobo <> (c ->> 'price_kobo')::int)
           and exists (select 1 from public.tickets t where t.class_id = (c ->> 'id')::uuid and t.status in ('paid', 'refunded', 'removed')) then
          raise exception 'a sold class''s price can''t change' using errcode = 'P0001';
        end if;
        update public.mixer_classes set name = btrim(c ->> 'name'), price_kobo = (c ->> 'price_kobo')::int,
          places = (c ->> 'places')::int, places_men = (c ->> 'places_men')::int, places_women = (c ->> 'places_women')::int,
          perks = coalesce(array(select btrim(v) from jsonb_array_elements_text(c -> 'perks') v), '{}'),
          vip_see = coalesce((c ->> 'vip_see')::boolean, false), vip_sit = coalesce((c ->> 'vip_sit')::boolean, false),
          position = i
         where id = (c ->> 'id')::uuid and mixer_id = id_ and not archived;
        if not found then raise exception 'no such class' using errcode = 'P0002'; end if;
        keep := keep || (c ->> 'id')::uuid;
      else
        insert into public.mixer_classes (mixer_id, name, price_kobo, places, places_men, places_women, perks, vip_see, vip_sit, position)
        values (id_, btrim(c ->> 'name'), (c ->> 'price_kobo')::int, (c ->> 'places')::int, (c ->> 'places_men')::int,
                (c ->> 'places_women')::int,
                coalesce(array(select btrim(v) from jsonb_array_elements_text(c -> 'perks') v), '{}'),
                coalesce((c ->> 'vip_see')::boolean, false), coalesce((c ->> 'vip_sit')::boolean, false), i)
        returning array_append(keep, id) into keep;
      end if;
    exception when check_violation or not_null_violation or invalid_text_representation then
      raise exception 'check the ticket classes' using errcode = '23514';
    end;
  end loop;
  if exists (select 1 from public.mixer_classes k, unnest(k.perks) perk where k.mixer_id = id_ and char_length(perk) not between 1 and 80) then
    raise exception 'check the ticket classes' using errcode = '23514';
  end if;
  if exists (select 1 from public.tickets t where t.mixer_id = id_ and not (t.class_id = any (keep))
              and (t.status = 'paid' or (t.status = 'held' and t.held_until > public.app_now()))) then
    raise exception 'a class with tickets can''t be removed' using errcode = 'P0001';
  end if;
  update public.waitlist set status = 'done' where mixer_id = id_ and not (class_id = any (keep)) and status in ('waiting', 'offered');
  -- A class anyone ever started paying for is archived (kept for its tickets and receipts), not deleted.
  update public.mixer_classes k set archived = true where k.mixer_id = id_ and not (k.id = any (keep))
    and exists (select 1 from public.tickets t where t.class_id = k.id);
  delete from public.mixer_classes k where k.mixer_id = id_ and not (k.id = any (keep))
    and not exists (select 1 from public.tickets t where t.class_id = k.id);
  for x in select k.id, k.places from public.mixer_classes k where k.mixer_id = id_ and not k.archived loop
    if public.class_free(x.id, case when x.places is null then 'man' end) < 0
       or (x.places is null and public.class_free(x.id, 'woman') < 0) then
      raise exception 'places can''t be fewer than tickets sold or held' using errcode = 'P0001';
    end if;
  end loop;
  return id_;
end $$;
