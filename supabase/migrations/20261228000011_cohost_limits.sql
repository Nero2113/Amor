-- Co-hosts edit an organiser's events but can't move them: changing the date, time or venue opens the 48-hour refund
-- window for every ticket holder, on the organiser's money. organiser_save_event is otherwise as in
-- 20261228000007_door_team.sql.

create or replace function public.organiser_save_event(p_event uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  s timestamptz := (p ->> 'starts_at')::timestamptz;
  e timestamptz := (p ->> 'ends_at')::timestamptz;
  cat text := coalesce(nullif(p ->> 'category', ''), 'other');
  price int := (p ->> 'price_naira')::int;
  dress text := nullif(btrim(coalesce(p ->> 'dress_code', '')), '');
  amin int := (p ->> 'age_min')::int;
  amax int := (p ->> 'age_max')::int;
  cap int := (p ->> 'capacity')::int;
  id_ uuid := p_event;
  was public.events;
begin
  -- Creating is for approved organisers; editing also for their co-hosts.
  if p_event is null or not public.can_run_event(p_event, me, 'edit') then perform public.require_organiser(); end if;
  if coalesce(char_length(btrim(p ->> 'name')), 0) not between 1 and 80
     or coalesce(char_length(btrim(p ->> 'venue')), 0) not between 1 and 80
     or not exists (select 1 from public.areas a where a.id = (p ->> 'area_id')::int and a.city_id <> 'elsewhere')
     or s is null or e is null or s <= public.app_now() or s > public.app_now() + interval '90 days'
     or e <= s or e > s + interval '18 hours'
     or coalesce(p ->> 'link', '') !~ '^https://' or char_length(p ->> 'link') > 300
     or char_length(coalesce(p ->> 'description', '')) > 1000
     or cat not in ('party', 'games', 'brunch', 'talk', 'speed_dating', 'outdoors', 'other')
     or price not between 0 and 1000000
     or char_length(dress) > 60
     or amin not between 18 and 99 or amax not between 18 and 99 or amin > amax
     or cap not between 1 and 10000 then
    raise exception 'check the event details' using errcode = '23514';
  end if;
  if p_event is null then
    insert into public.events (organiser, name, venue, area_id, starts_at, ends_at, link, description, code,
                               category, price_naira, dress_code, age_min, age_max, capacity, created_at, updated_at)
    values (me, btrim(p ->> 'name'), btrim(p ->> 'venue'), (p ->> 'area_id')::int, s, e, btrim(p ->> 'link'),
            nullif(btrim(p ->> 'description'), ''), public.new_event_code(),
            cat, price, dress, amin, amax, cap, public.app_now(), public.app_now())
    returning id into id_;
  else
    -- Locked, so a co-host's save can't undo a move the organiser is making at the same moment.
    select * into was from public.events where id = p_event and public.can_run_event(id, me, 'edit') for update;
    if found and was.organiser is distinct from me
       and (was.starts_at, was.ends_at, was.venue, was.area_id)
           is distinct from (s, e, btrim(p ->> 'venue'), (p ->> 'area_id')::int) then
      raise exception 'only the organiser can change the date, time or venue' using errcode = '42501';
    end if;
    update public.events set name = btrim(p ->> 'name'), venue = btrim(p ->> 'venue'), area_id = (p ->> 'area_id')::int,
      starts_at = s, ends_at = e, link = btrim(p ->> 'link'), description = nullif(btrim(p ->> 'description'), ''),
      category = cat, price_naira = price, dress_code = dress, age_min = amin, age_max = amax, capacity = cap,
      updated_at = public.app_now()
     where id = p_event and public.can_run_event(id, me, 'edit') and status = 'live'
       and starts_at - interval '1 hour' > public.app_now();
    if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  end if;
  return id_;
end $$;
