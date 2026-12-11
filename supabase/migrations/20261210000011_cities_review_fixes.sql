-- Phase 7B final review fixes.
-- 1. The opening push is claimed before it is sent: mark_city_push_sent now says whether this call claimed it,
--    so two overlapping job runs never send the same push twice.
-- 2. Older lookups follow the one viewing rule (can_view_person): someone in a closed city can't read others'
--    traits, or who asked to sit with them, except their own matches.

drop function public.mark_city_push_sent(text, uuid);
create function public.mark_city_push_sent(p_city text, p_user uuid) returns boolean
language sql security definer set search_path = public as $$
  with x as (
    update public.city_open_pushes set sent_at = public.app_now()
     where city_id = p_city and user_id = p_user and sent_at is null
    returning 1)
  select exists (select 1 from x)
$$;
revoke execute on function public.mark_city_push_sent(text, uuid) from public, anon, authenticated;

create or replace function public.public_traits(pid uuid)
returns table (height text, style text, personality text[])
language sql stable security definer set search_path = public as $$
  select t.height, t.style, t.personality from public.profile_traits t
   where t.user_id = pid and public.can_view_person(pid)
$$;

create or replace function public.sit_requests_for_me(p_mixer uuid)
returns table (request_id uuid, from_user uuid, from_first_name text, from_age int, from_photo_path text, status text)
language sql stable security definer set search_path = public as $$
  select r.id, p.id, p.first_name, extract(year from age(public.lagos_today(), p.dob))::int,
         (select ph.storage_path from public.photos ph where ph.user_id = p.id order by ph.position limit 1), r.status
  from public.sit_requests r
  join public.profiles p on p.id = r.from_user
  where r.mixer_id = p_mixer and r.to_user = auth.uid() and public.can_view_person(p.id)
    and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = p.id)
                                                    or (b.blocker = p.id and b.blocked = auth.uid()))
  order by r.at
$$;
