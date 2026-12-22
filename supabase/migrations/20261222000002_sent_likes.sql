-- Chat & dates revamp spec §2: "Sent" in the Likes tab. Everyone you've liked who hasn't matched
-- with you yet, newest first, with your note or ⭐. Free for everyone. Only people you may still
-- see: not paused, hidden, banned or blocked either way.
create or replace function public.my_sent_likes()
returns table (id uuid, first_name text, age int, area_name text, note text, super_liked boolean,
               main_photo_path text, photo_width int, photo_height int, crop_x numeric, crop_y numeric,
               crop_zoom numeric, liked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.first_name, extract(year from age(public.lagos_today(), p.dob))::int, a.name,
         s.note, coalesce(s.super, false),
         ph.storage_path, ph.width, ph.height, ph.crop_x, ph.crop_y, ph.crop_zoom, s.created_at
    from public.swipes s
    join public.profiles p on p.id = s.to_id
    left join public.areas a on a.id = p.area_id
    left join public.photos ph on ph.user_id = p.id and ph.position = 1
   where s.from_id = auth.uid() and s.kind = 'like' and s.rewound_at is null
     and public.can_see_people(auth.uid()) and public.is_visible_profile(p.id)
     and not exists (select 1 from public.matches m
                      where m.user_a = least(s.from_id, s.to_id) and m.user_b = greatest(s.from_id, s.to_id))
     and not exists (select 1 from public.blocks b
                      where (b.blocker = s.from_id and b.blocked = s.to_id) or (b.blocker = s.to_id and b.blocked = s.from_id))
   order by s.created_at desc, p.id
$$;
revoke execute on function public.my_sent_likes() from public, anon;
grant execute on function public.my_sent_likes() to authenticated;
