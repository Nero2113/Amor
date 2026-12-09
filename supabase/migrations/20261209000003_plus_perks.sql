-- Phase 7A, task 3: Amor Plus perks. "Likes you" (everyone who liked you, by the deck's own rules: filters, blocks,
-- waitlist, not already answered); free members get only the count. 5 Super Likes a week on top of the free one a
-- day, and one 30-minute Boost a week (weeks start Monday 00:00 Lagos). Lapsed Plus loses the perks at once.

create table public.weekly_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week date not null,
  super_likes int not null default 0,
  boosts int not null default 0,
  primary key (user_id, week)
);
create table public.boosts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null
);
create index boosts_live on public.boosts (user_id, ends_at);
alter table public.weekly_usage enable row level security;
alter table public.boosts enable row level security;
revoke all on public.weekly_usage, public.boosts from anon, authenticated;

-- The Monday that starts this Lagos week.
create or replace function public.lagos_week() returns date
language sql stable as $$ select date_trunc('week', public.lagos_today())::date $$;

create or replace function public.is_boosted(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.boosts b where b.user_id = uid and b.starts_at <= public.app_now() and b.ends_at > public.app_now())
$$;

-- People who liked me (any like, not taken back) whom my deck would show me: the deck's own rules.
create or replace function public.likes_you_rows(viewer uuid)
returns table (id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
               main_photo_path text, photo_width int, photo_height int, crop_x numeric, crop_y numeric, crop_zoom numeric,
               prompt_question text, prompt_answer text, compat int, super_liked boolean, liked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.id, d.first_name, d.age, d.area_name, d.minutes, d.verified, d.note,
         d.main_photo_path, d.photo_width, d.photo_height, d.crop_x, d.crop_y, d.crop_zoom,
         d.prompt_question, d.prompt_answer, d.compat, d.super_liked, s.created_at
    from public.deck_rows(viewer) d
    join public.swipes s on s.from_id = d.id and s.to_id = viewer and s.kind = 'like' and s.rewound_at is null
   order by s.created_at desc, d.id
$$;

create or replace function public.likes_you()
returns table (id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
               main_photo_path text, photo_width int, photo_height int, crop_x numeric, crop_y numeric, crop_zoom numeric,
               prompt_question text, prompt_answer text, compat int, super_liked boolean, liked_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_plus(auth.uid()) then
    raise exception 'Amor Plus shows who liked you' using errcode = '42501';
  end if;
  return query select * from public.likes_you_rows(auth.uid());
end $$;

create or replace function public.likes_you_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.likes_you_rows(auth.uid()) where auth.uid() is not null
$$;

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
    -- The free one today is used: Amor Plus adds 5 a week.
    if not public.is_plus(me) then
      raise exception 'daily super like limit reached' using errcode = 'P0001';
    end if;
    insert into public.weekly_usage (user_id, week, super_likes) values (me, public.lagos_week(), 1)
    on conflict (user_id, week) do update set super_likes = weekly_usage.super_likes + 1
    returning super_likes into used;
    if used > 5 then
      raise exception 'weekly super like limit reached' using errcode = 'P0001';
    end if;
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

create or replace function public.boost_me() returns timestamptz
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); used int; ends timestamptz := public.app_now() + interval '30 minutes';
begin
  if me is null or not public.is_plus(me) or not public.can_see_people(me) then
    raise exception 'Boost comes with Amor Plus' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('boost:' || me::text));
  if public.is_boosted(me) then raise exception 'already boosted' using errcode = 'P0001'; end if;
  insert into public.weekly_usage (user_id, week, boosts) values (me, public.lagos_week(), 1)
  on conflict (user_id, week) do update set boosts = weekly_usage.boosts + 1
  returning boosts into used;
  if used > 1 then raise exception 'one Boost a week' using errcode = 'P0001'; end if;
  insert into public.boosts (user_id, starts_at, ends_at) values (me, public.app_now(), ends);
  return ends;
end $$;

create or replace function public.my_plus_perks()
returns table (super_likes_left int, boost_left boolean, boost_ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select case when public.is_plus(auth.uid()) then greatest(0, 5 - coalesce(w.super_likes, 0)) else 0 end,
         public.is_plus(auth.uid()) and coalesce(w.boosts, 0) < 1 and not public.is_boosted(auth.uid()),
         (select max(b.ends_at) from public.boosts b where b.user_id = auth.uid() and b.ends_at > public.app_now())
    from (select 1) one
    left join public.weekly_usage w on w.user_id = auth.uid() and w.week = public.lagos_week()
$$;

drop function public.discover_deck(int, uuid);
create function public.discover_deck(p_limit int default 20, p_only uuid default null)
returns table (
  id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text,
  main_photo_path text, photo_width int, photo_height int,
  crop_x numeric, crop_y numeric, crop_zoom numeric,
  prompt_question text, prompt_answer text,
  compat int, why text[], your_type boolean, super_liked boolean
)
language sql stable security definer set search_path = public as $$
  select d.id, d.first_name, d.age, d.area_name, d.minutes, d.verified, d.note,
    d.main_photo_path, d.photo_width, d.photo_height, d.crop_x, d.crop_y, d.crop_zoom,
    d.prompt_question, d.prompt_answer, d.compat,
    case when d.compat is null then '{}'::text[] else public.compat_why(auth.uid(), d.id) end,
    d.your_type, d.super_liked
  from (
    select d.*, row_number() over (order by
        d.super_liked desc,
        (d.note is not null) desc,
        d.liked_at desc nulls last,
        public.is_boosted(d.id) desc,
        public.deck_score(d.minutes, d.shuffle, d.your_type, d.compat),
        d.id) as pos
    from public.deck_rows(auth.uid(), p_only) d
    -- Today's picks are on the board, not in the deck: unless they've since Super Liked you or
    -- liked you with a note (then they belong at the top of the deck, with sticker and note).
    -- One card asked for by id (rewind) always comes back.
    where p_only is not null or d.super_liked or d.note is not null or not exists (
      select 1 from public.top_picks tp
       where tp.viewer = auth.uid() and tp.day = public.lagos_today() and tp.target = d.id)
    order by pos
    limit greatest(1, least(p_limit, 100))
  ) d
  order by d.pos
$$;

revoke execute on function public.discover_deck(int, uuid) from public, anon;
grant execute on function public.discover_deck(int, uuid) to authenticated;
revoke execute on function public.is_boosted(uuid), public.likes_you_rows(uuid) from public, anon, authenticated;
revoke execute on function public.likes_you(), public.likes_you_count(), public.boost_me(), public.my_plus_perks() from public, anon;
grant execute on function public.likes_you(), public.likes_you_count(), public.boost_me(), public.my_plus_perks() to authenticated;
