-- Phase 5, task 5: Super Like. One free a Lagos day, on its own counter (not one of the 50
-- likes), so Amor Plus (Phase 7) can raise it. Saved as a like with super = true, so a like back
-- matches exactly as for a plain like, and the receiver's deck puts it at the very top.

alter table public.daily_usage add column super_likes int not null default 0;

create or replace function public.super_like_user(target uuid, note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  used int;
  match uuid;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if note is not null and char_length(btrim(note)) not between 1 and 140 then
    raise exception 'a note is 1 to 140 characters' using errcode = '23514';
  end if;
  -- Same pair lock as like_user: a Super Like and a like back at the same moment take turns.
  perform pg_advisory_xact_lock(hashtextextended(least(me, target)::text || greatest(me, target)::text, 0));
  -- A decision on the card: someone already liked (or not in your deck) can't be Super Liked.
  if not public.is_deck_candidate(me, target) or exists (
       select 1 from public.swipes where from_id = me and to_id = target and kind = 'like' and rewound_at is null) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  insert into public.daily_usage (user_id, day, super_likes) values (me, public.lagos_today(), 1)
  on conflict (user_id, day) do update set super_likes = daily_usage.super_likes + 1
  returning super_likes into used;
  if used > 1 then
    raise exception 'daily super like limit reached' using errcode = 'P0001';
  end if;
  insert into public.swipes (from_id, to_id, kind, note, super, created_at)
  values (me, target, 'like', nullif(btrim(note), ''), true, public.app_now())
  on conflict (from_id, to_id) do update
    set kind = 'like', note = excluded.note, super = true, created_at = excluded.created_at,
        rewound_at = null, seq = nextval('public.swipes_seq');
  if public.is_visible_profile(target) and exists (select 1 from public.swipes
              where from_id = target and to_id = me and kind = 'like' and rewound_at is null) then
    insert into public.matches (user_a, user_b, created_at)
    values (least(me, target), greatest(me, target), public.app_now())
    on conflict (user_a, user_b) do nothing;
    select id into match from public.matches where user_a = least(me, target) and user_b = greatest(me, target);
  end if;
  return jsonb_build_object('matched', match is not null, 'match_id', match);
end $$;

revoke execute on function public.super_like_user(uuid, text) from public, anon;
grant execute on function public.super_like_user(uuid, text) to authenticated;
