-- Phase 6C addition (owner, 2026-12-07): a short and a long description, and up to 6 pictures per mixer.
-- Pictures live in a private bucket with no member access: the server signs short links after
-- mixer_photos() confirms the member may see the mixer. Uploads are processed (WebP, metadata removed) first.

alter table public.mixers add column short_description text
  check (short_description is null or char_length(short_description) <= 120);
alter table public.mixers drop constraint mixers_description_check;
alter table public.mixers add constraint mixers_description_check check (description is null or char_length(description) <= 2000);

create table public.mixer_photos (
  id uuid primary key default gen_random_uuid(),
  mixer_id uuid not null references public.mixers (id) on delete cascade,
  storage_path text not null unique,
  width int not null check (width > 0),
  height int not null check (height > 0),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index mixer_photos_mixer on public.mixer_photos (mixer_id, position);
alter table public.mixer_photos enable row level security;
revoke all on public.mixer_photos from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mixer-photos', 'mixer-photos', false, 5242880, array['image/webp'])
on conflict (id) do nothing;

create or replace function public.admin_add_mixer_photo(p_mixer uuid, p_path text, p_width int, p_height int) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); id_ uuid;
begin
  if p_path is null or p_path !~ ('^' || p_mixer::text || '/[0-9a-f-]+\.webp$') and p_path !~ ('^' || p_mixer::text || '/[0-9]+\.webp$') then
    raise exception 'pictures go in the mixer''s own folder' using errcode = '23514';
  end if;
  if not exists (select 1 from public.mixers where id = p_mixer) then raise exception 'no such mixer' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtext('mixer_photos:' || p_mixer::text));
  if (select count(*) from public.mixer_photos where mixer_id = p_mixer) >= 6 then
    raise exception 'at most 6 pictures' using errcode = 'P0001';
  end if;
  insert into public.mixer_photos (mixer_id, storage_path, width, height, position, created_at)
  values (p_mixer, p_path, p_width, p_height,
          coalesce((select max(position) + 1 from public.mixer_photos where mixer_id = p_mixer), 1), public.app_now())
  returning id into id_;
  insert into public.mixer_log (mixer_id, actor, action, at) values (p_mixer, me, 'picture added', public.app_now());
  return id_;
end $$;

create or replace function public.admin_remove_mixer_photo(p_photo uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin(); path_ text; mid uuid;
begin
  delete from public.mixer_photos where id = p_photo returning storage_path, mixer_id into path_, mid;
  if path_ is null then raise exception 'no such picture' using errcode = 'P0002'; end if;
  insert into public.mixer_log (mixer_id, actor, action, at) values (mid, me, 'picture removed', public.app_now());
  return path_;
end $$;

-- p_ids must be exactly the mixer's pictures, in the new order (the first is the cover).
create or replace function public.admin_order_mixer_photos(p_mixer uuid, p_ids uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin();
  if (select array_agg(id order by id) from public.mixer_photos where mixer_id = p_mixer)
     is distinct from (select array_agg(x order by x) from unnest(p_ids) x) then
    raise exception 'that isn''t this mixer''s pictures' using errcode = 'P0002';
  end if;
  update public.mixer_photos ph set position = o.n
    from unnest(p_ids) with ordinality as o(id, n) where ph.id = o.id;
end $$;

-- Members (who can see people, for a live mixer in their city) and admins: the pictures, cover first.
create or replace function public.mixer_photos(p_mixer uuid)
returns table (id uuid, storage_path text, width int, height int)
language sql stable security definer set search_path = public as $$
  select ph.id, ph.storage_path, ph.width, ph.height
    from public.mixer_photos ph
    join public.mixers m on m.id = ph.mixer_id
   where ph.mixer_id = p_mixer
     and (exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role = 'admin')
          or (public.can_see_people(auth.uid()) and m.status = 'live' and m.ends_at > public.app_now()
              and exists (select 1 from public.areas a join public.profiles me on me.id = auth.uid()
                           where a.id = m.area_id and a.city_id = me.city_id)))
   order by ph.position, ph.created_at
$$;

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
     or not exists (select 1 from public.areas a where a.id = (p ->> 'area_id')::int and a.city_id = 'lagos')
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

drop function public.mixers_on();
create function public.mixers_on()
returns table (id uuid, name text, venue text, area_name text, starts_at timestamptz, ends_at timestamptz, from_kobo int,
               short_description text, description text, cover_path text)
language sql stable security definer set search_path = public as $$
  select m.id, m.name, m.venue, a.name, m.starts_at, m.ends_at,
         (select min(c.price_kobo) from public.mixer_classes c where c.mixer_id = m.id and not c.archived),
         m.short_description, m.description,
         (select ph.storage_path from public.mixer_photos ph where ph.mixer_id = m.id order by ph.position, ph.created_at limit 1)
  from public.mixers m
  join public.areas a on a.id = m.area_id
  join public.profiles me on me.id = auth.uid()
  where public.can_see_people(auth.uid())
    and m.status = 'live' and m.ends_at > public.app_now() and a.city_id = me.city_id
  order by m.starts_at, m.id
$$;

create or replace function public.admin_mixer(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return (
    select jsonb_build_object('id', m.id, 'name', m.name, 'venue', m.venue, 'area_id', m.area_id,
      'starts_at', m.starts_at, 'ends_at', m.ends_at, 'description', m.description, 'short_description', m.short_description,
      'status', m.status,
      'photos', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'path', ph.storage_path, 'width', ph.width, 'height', ph.height)
        order by ph.position, ph.created_at) from public.mixer_photos ph where ph.mixer_id = m.id), '[]'::jsonb),
      'classes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'price_kobo', c.price_kobo,
          'places', c.places, 'places_men', c.places_men, 'places_women', c.places_women, 'perks', to_jsonb(c.perks),
          'vip_see', c.vip_see, 'vip_sit', c.vip_sit,
          'sold', (select count(*) from public.tickets t where t.class_id = c.id and t.status in ('paid', 'refunded', 'removed')))
        order by c.position) from public.mixer_classes c where c.mixer_id = m.id and not c.archived), '[]'::jsonb))
    from public.mixers m where m.id = p_id
  );
end $$;

revoke execute on function public.admin_add_mixer_photo(uuid, text, int, int), public.admin_remove_mixer_photo(uuid),
  public.admin_order_mixer_photos(uuid, uuid[]), public.mixer_photos(uuid), public.mixers_on() from public, anon;
grant execute on function public.admin_add_mixer_photo(uuid, text, int, int), public.admin_remove_mixer_photo(uuid),
  public.admin_order_mixer_photos(uuid, uuid[]), public.mixer_photos(uuid), public.mixers_on() to authenticated;
