-- Amor Plus revamp (owner, 2026-12-22; docs/superpowers/specs/2026-12-22-amor-plus-revamp-design.md):
-- ₦20,000 a month; unlimited likes and rewinds, 10 Top Picks (15 on Fridays) and read ticks move into Plus.
-- Free: 50 likes, 1 rewind, 5 picks, delivered ticks. Safety stays free.

create or replace function public.plus_price() returns int language sql immutable as $$ select 2000000 $$;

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
    -- 50 a day free (anti-bot); no limit with Amor Plus (2026-12-22).
    if used > 50 and not public.is_plus(me) then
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

create or replace function public.rewind_pass() returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  back uuid;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  -- 1 a day free; unlimited with Amor Plus (2026-12-22).
  if not public.is_plus(me)
     and coalesce((select rewinds from public.daily_usage where user_id = me and day = public.lagos_today()), 0) >= 1 then
    raise exception 'no rewinds left today' using errcode = 'P0001';
  end if;
  select to_id into back from public.swipes
   where from_id = me and kind = 'pass' and rewound_at is null
     and (created_at at time zone 'Africa/Lagos')::date = public.lagos_today()
   order by created_at desc, seq desc limit 1;
  if back is null then raise exception 'nothing to rewind' using errcode = 'P0003'; end if;
  update public.swipes set rewound_at = public.app_now() where from_id = me and to_id = back;
  insert into public.daily_usage (user_id, day, rewinds) values (me, public.lagos_today(), 1)
  on conflict (user_id, day) do update set rewinds = daily_usage.rewinds + 1;
  return back;
end $$;

create or replace function public.my_top_picks()
returns table (
  id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric,
  prompt_question text, prompt_answer text,
  compat int, why text[], your_type boolean, super_liked boolean
)
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  today date := public.lagos_today();
  want int;
  have int;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  -- Two first visits at the same moment choose once.
  perform pg_advisory_xact_lock(hashtextextended('top_picks' || me::text, 0));
  -- 5 a day free; with Amor Plus 10, and 15 on Friday date night (2026-12-22). Chosen once a day,
  -- on the first visit: people who join later stay in the deck (a small pool mustn't empty into
  -- Top Picks). Someone who joins Plus mid-day gets the bigger set from tomorrow.
  want := case when not public.is_plus(me) then 5
               when extract(isodow from today) = 5 then 15 else 10 end;
  have := (select count(*) from public.top_picks tp where tp.viewer = me and tp.day = today);
  if have = 0 then
    insert into public.top_picks (viewer, day, target, position)
    select me, today, d.id, have + row_number() over (order by coalesce(d.compat, -1) desc, d.minutes nulls last, d.shuffle, d.id)
    from public.deck_rows(me) d
    where not d.super_liked and d.note is null and not d.clash
      and not exists (select 1 from public.top_picks tp where tp.viewer = me and tp.day = today and tp.target = d.id)
    order by coalesce(d.compat, -1) desc, d.minutes nulls last, d.shuffle, d.id
    limit want - have;
  end if;
  -- Each pick looked up on its own (still available, not swiped since, and not since moved to
  -- the top of the deck by a Super Like or note), in the chosen order.
  return query
  select d.id, d.first_name, d.age, d.area_name, d.minutes, d.verified, d.note,
    d.main_photo_path, d.photo_width, d.photo_height, d.crop_x, d.crop_y, d.crop_zoom,
    d.prompt_question, d.prompt_answer, d.compat,
    case when d.compat is null then '{}'::text[] else public.compat_why(me, d.id) end,
    d.your_type, d.super_liked
  from public.top_picks tp cross join lateral public.deck_rows(me, tp.target) d
  where tp.viewer = me and tp.day = today and not d.super_liked and d.note is null
  order by tp.position;
end $$;

create or replace function public.mark_chat(p_match uuid, p_read boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  both_on boolean;
begin
  if me is null or not public.chat_visible(p_match, me) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  -- Read ticks: both people's switch on, and the one who sent (the other person) has Amor Plus
  -- (2026-12-22). Without Plus they see delivered ticks only.
  select bool_and(p.read_receipts) and bool_or(p.id <> me and public.is_plus(p.id)) into both_on
    from public.matches m join public.profiles p on p.id in (m.user_a, m.user_b) where m.id = p_match;
  insert into public.chat_reads (match_id, user_id, delivered_up_to, read_up_to)
  values (p_match, me, public.app_now(), case when p_read and both_on then public.app_now() end)
  on conflict (match_id, user_id) do update set
    delivered_up_to = excluded.delivered_up_to,
    read_up_to = case when not both_on then null
                      when p_read then excluded.read_up_to
                      else chat_reads.read_up_to end;
  -- Opening the chat counts as seeing the match: Discover never announces it afterwards.
  update public.matches
     set seen_by_a = seen_by_a or user_a = me,
         seen_by_b = seen_by_b or user_b = me
   where id = p_match;
end $$;
