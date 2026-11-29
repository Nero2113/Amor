-- Phase 3 final review: two likes at the same moment.
-- like_user takes a lock on the pair, so simultaneous likes between two people (or a like sent
-- twice) run one after the other: exactly one match, one like counted. A match also needs the
-- other person to still be visible (a retried like can't match someone who has since paused).

create or replace function public.like_user(target uuid, note text default null) returns jsonb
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
  -- One like between a pair at a time: two people liking each other at the same moment, or the
  -- same like sent twice, take turns, so the second sees the first (one match, one count).
  perform pg_advisory_xact_lock(hashtextextended(least(me, target)::text || greatest(me, target)::text, 0));
  -- Already liked: nothing changes and nothing is counted (double taps, retries).
  if not exists (select 1 from public.swipes
                  where from_id = me and to_id = target and kind = 'like' and rewound_at is null) then
    if not public.is_deck_candidate(me, target) then
      raise exception 'not available' using errcode = 'P0002';
    end if;
    insert into public.daily_usage (user_id, day, likes) values (me, public.lagos_today(), 1)
    on conflict (user_id, day) do update set likes = daily_usage.likes + 1
    returning likes into used;
    if used > 50 then
      raise exception 'daily like limit reached' using errcode = 'P0001';
    end if;
    insert into public.swipes (from_id, to_id, kind, note, created_at)
    values (me, target, 'like', nullif(btrim(note), ''), public.app_now())
    on conflict (from_id, to_id) do update
      set kind = 'like', note = excluded.note, created_at = excluded.created_at, rewound_at = null,
          seq = nextval('public.swipes_seq');
  end if;
  -- A like back makes exactly one match (the pair is unique; both orders end up here).
  if public.is_visible_profile(target) and exists (select 1 from public.swipes
              where from_id = target and to_id = me and kind = 'like' and rewound_at is null) then
    insert into public.matches (user_a, user_b, created_at)
    values (least(me, target), greatest(me, target), public.app_now())
    on conflict (user_a, user_b) do nothing;
    select id into match from public.matches where user_a = least(me, target) and user_b = greatest(me, target);
  end if;
  return jsonb_build_object('matched', match is not null, 'match_id', match);
end $$;
