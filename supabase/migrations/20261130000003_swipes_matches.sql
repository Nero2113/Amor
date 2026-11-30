-- Phase 3, task 4: likes, passes, rewinds, matches and daily limits.
-- Members never write these tables directly: like_user / pass_user / rewind_pass apply the
-- rules (who you may see, 50 likes and 3 rewinds per Lagos day, exactly one match per pair).

-- Order of swipes, so "most recent" is exact even when two happen in the same instant.
create sequence public.swipes_seq;
create table public.swipes (
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('like', 'pass')),
  note text check (note is null or char_length(note) between 1 and 140),
  created_at timestamptz not null default now(),
  rewound_at timestamptz,
  seq bigint not null default nextval('public.swipes_seq'),
  primary key (from_id, to_id)
);
create index swipes_to_idx on public.swipes (to_id) where kind = 'like' and rewound_at is null;

create table public.daily_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  likes int not null default 0,
  rewinds int not null default 0,
  primary key (user_id, day)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_a < user_b),
  unique (user_a, user_b)
);

alter table public.swipes enable row level security;
alter table public.daily_usage enable row level security;
alter table public.matches enable row level security;
-- Your own swipes only: nobody can see who liked them (that's Amor Plus, Phase 7).
create policy "read own swipes" on public.swipes for select to authenticated using (from_id = auth.uid());
create policy "read own usage" on public.daily_usage for select to authenticated using (user_id = auth.uid());
create policy "read own matches" on public.matches for select to authenticated
  using (auth.uid() in (user_a, user_b));

-- Today in Lagos (limits reset at 00:00 WAT).
create or replace function public.lagos_today() returns date
language sql stable as $$ select (public.app_now() at time zone 'Africa/Lagos')::date $$;

-- Could `target` appear in `viewer`'s deck? One rule for the deck and for liking/passing.
create or replace function public.is_deck_candidate(viewer uuid, target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles v
    join public.profiles t on t.id = target
    left join public.discovery_prefs dp on dp.user_id = v.id
    where v.id = viewer
      and viewer <> target
      and public.can_see_people(viewer)
      and public.is_visible_profile(target)
      and t.city_id = v.city_id
      and (case t.gender when 'man' then 'men' else 'women' end) = any (v.interested_in)
      and (case v.gender when 'man' then 'men' else 'women' end) = any (t.interested_in)
      and extract(year from age(public.lagos_today(), t.dob))
          between coalesce(dp.age_min, 18) and coalesce(dp.age_max, 99)
      and not exists (select 1 from public.swipes s
                       where s.from_id = viewer and s.to_id = target and s.rewound_at is null)
      and not exists (select 1 from public.matches m
                       where m.user_a = least(viewer, target) and m.user_b = greatest(viewer, target))
  )
$$;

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
  if exists (select 1 from public.swipes
              where from_id = target and to_id = me and kind = 'like' and rewound_at is null) then
    insert into public.matches (user_a, user_b, created_at)
    values (least(me, target), greatest(me, target), public.app_now())
    on conflict (user_a, user_b) do nothing;
    select id into match from public.matches where user_a = least(me, target) and user_b = greatest(me, target);
  end if;
  return jsonb_build_object('matched', match is not null, 'match_id', match);
end $$;

create or replace function public.pass_user(target uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if exists (select 1 from public.swipes where from_id = me and to_id = target and rewound_at is null) then
    return; -- already swiped
  end if;
  if not public.is_deck_candidate(me, target) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  insert into public.swipes (from_id, to_id, kind, created_at) values (me, target, 'pass', public.app_now())
  on conflict (from_id, to_id) do update
    set kind = 'pass', note = null, created_at = excluded.created_at, rewound_at = null,
        seq = nextval('public.swipes_seq');
end $$;

-- Undo today's most recent pass (3 a day). Returns who comes back.
create or replace function public.rewind_pass() returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  back uuid;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if coalesce((select rewinds from public.daily_usage where user_id = me and day = public.lagos_today()), 0) >= 3 then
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

revoke execute on function public.is_deck_candidate(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.like_user(uuid, text), public.pass_user(uuid), public.rewind_pass()
  from public, anon;
grant execute on function public.like_user(uuid, text), public.pass_user(uuid), public.rewind_pass()
  to authenticated;
