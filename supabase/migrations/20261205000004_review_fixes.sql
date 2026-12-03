-- Phase 6B review fixes.
-- 1. An event can't be edited once check-in opens (an hour before the start): moving an ended event
--    would make its old code work again and change the "You were both at…" stickers it produced.
-- 2. A removed organiser can't apply again (the owner would see a fresh application without the
--    removal); the app already hides the form.

create or replace function public.apply_organiser(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if exists (select 1 from public.organisers where user_id = me and status in ('pending', 'approved', 'removed')) then
    raise exception 'already applied' using errcode = 'P0001';
  end if;
  insert into public.organisers (user_id, name, organisation, phone, link, note, status, applied_at)
  values (me, btrim(p ->> 'name'), btrim(p ->> 'organisation'), btrim(p ->> 'phone'), btrim(p ->> 'link'),
          nullif(btrim(p ->> 'note'), ''), 'pending', public.app_now())
  on conflict (user_id) do update set name = excluded.name, organisation = excluded.organisation,
    phone = excluded.phone, link = excluded.link, note = excluded.note, status = 'pending', reason = null,
    decided_by = null, decided_at = null, applied_at = excluded.applied_at;
end $$;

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
     or not exists (select 1 from public.areas a where a.id = (p ->> 'area_id')::int and a.city_id = 'lagos')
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
