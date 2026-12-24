-- Organiser Studio spec (2026-12-22), goal 5: richer events. A category, price (0 = free), dress code,
-- age range (18+), capacity (shown, not enforced) and a description up to 1,000 characters.
-- Old 7-field saves still work (category Other, nothing else).

alter table public.events
  add column category text not null default 'other'
    check (category in ('party', 'games', 'brunch', 'talk', 'speed_dating', 'outdoors', 'other')),
  add column price_naira int check (price_naira between 0 and 1000000),
  add column dress_code text check (char_length(dress_code) between 1 and 60),
  add column age_min int check (age_min between 18 and 99),
  add column age_max int check (age_max between 18 and 99),
  add column capacity int check (capacity between 1 and 10000),
  add constraint events_ages check (age_min is null or age_max is null or age_min <= age_max),
  drop constraint events_description_check,
  add constraint events_description_check check (description is null or char_length(description) <= 1000);

create or replace function public.organiser_save_event(p_event uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_organiser();
  s timestamptz := (p ->> 'starts_at')::timestamptz;
  e timestamptz := (p ->> 'ends_at')::timestamptz;
  cat text := coalesce(nullif(p ->> 'category', ''), 'other');
  price int := (p ->> 'price_naira')::int;
  dress text := nullif(btrim(coalesce(p ->> 'dress_code', '')), '');
  amin int := (p ->> 'age_min')::int;
  amax int := (p ->> 'age_max')::int;
  cap int := (p ->> 'capacity')::int;
  id_ uuid := p_event;
begin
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
    update public.events set name = btrim(p ->> 'name'), venue = btrim(p ->> 'venue'), area_id = (p ->> 'area_id')::int,
      starts_at = s, ends_at = e, link = btrim(p ->> 'link'), description = nullif(btrim(p ->> 'description'), ''),
      category = cat, price_naira = price, dress_code = dress, age_min = amin, age_max = amax, capacity = cap,
      updated_at = public.app_now()
     where id = p_event and organiser = me and status = 'live'
       and starts_at - interval '1 hour' > public.app_now();
    if not found then raise exception 'not your event' using errcode = 'P0002'; end if;
  end if;
  return id_;
end $$;

drop function public.organiser_events();
create function public.organiser_events()
returns table (id uuid, name text, venue text, area_id int, area_name text, starts_at timestamptz, ends_at timestamptz,
               link text, description text, code text, status text, checkins int,
               category text, price_naira int, dress_code text, age_min int, age_max int, capacity int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare me uuid := public.require_organiser();
begin
  return query
  select e.id, e.name, e.venue, e.area_id, a.name, e.starts_at, e.ends_at, e.link, e.description, e.code, e.status,
    case when e.ends_at <= public.app_now() then (select count(*)::int from public.checkins c where c.event_id = e.id) end,
    e.category, e.price_naira, e.dress_code, e.age_min, e.age_max, e.capacity
  from public.events e join public.areas a on a.id = e.area_id
  where e.organiser = me
  order by e.starts_at desc;
end $$;

drop function public.whats_on();
create function public.whats_on()
returns table (id uuid, name text, venue text, area_name text, starts_at timestamptz, ends_at timestamptz, link text,
               description text, organiser text, can_check_in boolean,
               category text, price_naira int, dress_code text, age_min int, age_max int, capacity int)
language sql stable security definer set search_path = public as $$
  select e.id, e.name, e.venue, a.name, e.starts_at, e.ends_at, e.link, e.description, o.organisation,
    public.app_now() between e.starts_at - interval '1 hour' and e.ends_at + interval '1 hour',
    e.category, e.price_naira, e.dress_code, e.age_min, e.age_max, e.capacity
  from public.events e
  join public.areas a on a.id = e.area_id
  join public.organisers o on o.user_id = e.organiser and o.status = 'approved'
  join public.profiles me on me.id = auth.uid()
  where public.can_see_people(auth.uid())
    and e.status = 'live' and e.ends_at > public.app_now() and a.city_id = me.city_id
  order by e.starts_at, e.id
$$;

revoke execute on function public.organiser_events(), public.whats_on() from public, anon;
grant execute on function public.organiser_events(), public.whats_on() to authenticated;
