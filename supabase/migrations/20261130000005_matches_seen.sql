-- Phase 3, task 8: "It's a match" and the matches list (the Likes tab).
-- Whoever completes a match sees the moment straight away; the other person sees it the next
-- time they open the app, once.
alter table public.matches
  add column seen_by_a boolean not null default false,
  add column seen_by_b boolean not null default false;

create or replace function public.mark_maker_seen() returns trigger
language plpgsql as $$
begin
  new.seen_by_a := new.seen_by_a or auth.uid() = new.user_a;
  new.seen_by_b := new.seen_by_b or auth.uid() = new.user_b;
  return new;
end $$;
create trigger matches_maker_seen before insert on public.matches
  for each row execute function public.mark_maker_seen();

-- Matches the caller hasn't seen the moment for yet (the other person must still be around).
create or replace function public.unseen_matches()
returns table (match_id uuid, other_id uuid, first_name text)
language sql stable security definer set search_path = public as $$
  select m.id, p.id, p.first_name
  from public.matches m
  join public.profiles p on p.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  where auth.uid() in (m.user_a, m.user_b)
    and not case when m.user_a = auth.uid() then m.seen_by_a else m.seen_by_b end
    and p.status in ('active', 'paused')
  order by m.created_at
$$;

create or replace function public.mark_match_seen(p_match uuid) returns void
language sql security definer set search_path = public as $$
  update public.matches
     set seen_by_a = seen_by_a or user_a = auth.uid(),
         seen_by_b = seen_by_b or user_b = auth.uid()
   where id = p_match and auth.uid() in (user_a, user_b)
$$;

-- The caller's matches, newest first, with what a match card shows.
create or replace function public.my_matches()
returns table (
  match_id uuid, other_id uuid, first_name text, age int, created_at timestamptz,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric
)
language sql stable security definer set search_path = public as $$
  select m.id, p.id, p.first_name,
    extract(year from age(public.lagos_today(), p.dob))::int, m.created_at,
    ph.storage_path, ph.width, ph.height, ph.crop_x, ph.crop_y, ph.crop_zoom
  from public.matches m
  join public.profiles p on p.id = case when m.user_a = auth.uid() then m.user_b else m.user_a end
  left join public.photos ph on ph.user_id = p.id and ph.position = 1
  where auth.uid() in (m.user_a, m.user_b) and p.status in ('active', 'paused')
  order by m.created_at desc
$$;

revoke execute on function public.unseen_matches(), public.mark_match_seen(uuid), public.my_matches()
  from public, anon;
grant execute on function public.unseen_matches(), public.mark_match_seen(uuid), public.my_matches()
  to authenticated;
revoke execute on function public.mark_maker_seen() from public, anon, authenticated;
