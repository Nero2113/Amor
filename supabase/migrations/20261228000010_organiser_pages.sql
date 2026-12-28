-- Organiser features, task 8: organiser pages (/o/<slug>) and following. Members see an approved organiser's
-- organisation name, upcoming events (their city, as What's on), the last 10 past ones (name and date) and, from 10,
-- how many follow. Never the organiser's own name, phone, link, email or user id. Publishing a new event queues a
-- push for each follower in that city whose Mixers (mixers and events) switch is on; the mixers job sends it.

alter table public.organisers add column slug text unique
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 40);

-- Set from the organisation name the moment an organiser is approved, however that happens, and never changed.
create function public.set_organiser_slug() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  base text;
  s text;
  n int := 1;
begin
  if tg_op = 'UPDATE' and old.slug is not null then
    new.slug := old.slug;
    return new;
  end if;
  new.slug := null;
  if new.status <> 'approved' then return new; end if;
  -- Accents and under-dots are dropped (Ọlá -> ola); anything else that isn't a letter or number is a hyphen.
  base := lower(regexp_replace(normalize(new.organisation, NFD), '[\u0300-\u036f]', '', 'g'));
  base := btrim(left(btrim(regexp_replace(base, '[^a-z0-9]+', '-', 'g'), '-'), 40), '-');
  if base = '' then base := 'organiser'; end if;
  perform pg_advisory_xact_lock(hashtext('organiser_slug'));
  s := base;
  while exists (select 1 from public.organisers o where o.slug = s) loop
    n := n + 1;
    s := rtrim(left(base, 39 - char_length(n::text)), '-') || '-' || n;
  end loop;
  new.slug := s;
  return new;
end $$;
revoke execute on function public.set_organiser_slug() from public, anon, authenticated;
create trigger organisers_slug before insert or update on public.organisers
  for each row execute function public.set_organiser_slug();

-- Organisers approved before this: oldest first, so they keep the plain name.
do $$
declare r record;
begin
  for r in select user_id from public.organisers where status = 'approved' order by decided_at, applied_at, user_id loop
    update public.organisers set status = status where user_id = r.user_id;
  end loop;
end $$;

create table public.organiser_follows (
  organiser uuid not null references public.organisers (user_id) on delete cascade,
  member uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_pushed_at timestamptz,     -- at most one new-event push per organiser a day
  primary key (organiser, member)
);
create index organiser_follows_member on public.organiser_follows (member);
create table public.organiser_pushes (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (event_id, user_id)
);
create index events_organiser on public.events (organiser, starts_at);
alter table public.organiser_follows enable row level security;   -- functions only
alter table public.organiser_pushes enable row level security;
revoke all on public.organiser_follows, public.organiser_pushes from anon, authenticated;

alter table public.push_log drop constraint push_log_kind_check;
alter table public.push_log add constraint push_log_kind_check
  check (kind in ('match', 'message', 'expiry', 'urgent_report', 'date', 'date_checkin', 'date_night', 'mixer_ticket',
                  'mixer_offer', 'mixer_offer_reminder', 'mixer_sit', 'mixer_sit_yes', 'mixer_changed', 'mixer_cancelled', 'mixer_day',
                  'plus_started', 'plus_renewed', 'plus_failed', 'plus_lapsed', 'plus_heads_up', 'plus_reminder',
                  'city_open', 'city_move', 'organiser_decision', 'event_media', 'pay_request', 'organiser_event'));

-- A new live event: queue a push for each follower who would find it on What's on.
create function public.queue_organiser_pushes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.organiser_pushes (event_id, user_id)
  select new.id, f.member
    from public.organiser_follows f
    join public.organisers o on o.user_id = f.organiser and o.status = 'approved'
    join public.profiles p on p.id = f.member
    join public.areas a on a.id = new.area_id and a.city_id = p.city_id
    left join public.notification_prefs np on np.user_id = f.member
   where f.organiser = new.organiser and coalesce(np.mixers, true) and public.can_see_people(f.member);
  return new;
end $$;
revoke execute on function public.queue_organiser_pushes() from public, anon, authenticated;
create trigger events_tell_followers after insert on public.events
  for each row when (new.status = 'live') execute function public.queue_organiser_pushes();

-- Service role (the mixers job, every 5 minutes): take everything queued. Each follower gets at most one push per
-- organiser in 24 hours, naming the soonest event of the batch; the rest of the batch, anything inside the 24 hours,
-- cancelled or ended events, removed organisers and people who have since unfollowed are dropped.
create function public.organiser_pushes_due()
returns table (user_id uuid, event_id uuid, event_name text, organisation text)
language sql security definer set search_path = public as $$
  -- "where true": the API refuses a delete with no where.
  with taken as (delete from public.organiser_pushes q where true returning q.event_id, q.user_id),
  soonest as (
    select distinct on (e.organiser, t.user_id) e.organiser, t.user_id, e.id as event_id, e.name, o.organisation
      from taken t
      join public.events e on e.id = t.event_id and e.status = 'live' and e.ends_at > public.app_now()
      join public.organisers o on o.user_id = e.organiser and o.status = 'approved'
     order by e.organiser, t.user_id, e.starts_at, e.id
  ),
  sent as (
    update public.organiser_follows f set last_pushed_at = public.app_now()
      from soonest s
     where f.organiser = s.organiser and f.member = s.user_id
       and (f.last_pushed_at is null or f.last_pushed_at <= public.app_now() - interval '24 hours')
    returning f.organiser, f.member
  )
  select s.user_id, s.event_id, s.name, s.organisation
    from soonest s join sent on sent.organiser = s.organiser and sent.member = s.user_id
$$;

-- The page: null (not found) unless the organiser is approved and you're a member who can see people.
create function public.organiser_page(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'slug', o.slug,
    'organisation', o.organisation,
    'mine', o.user_id = auth.uid(),
    'following', exists (select 1 from public.organiser_follows f where f.organiser = o.user_id and f.member = auth.uid()),
    'followers', (select case when count(*) >= 10 then count(*) end from public.organiser_follows f where f.organiser = o.user_id),
    'upcoming', coalesce((select jsonb_agg(to_jsonb(w) order by w.starts_at, w.id)
                            from public.whats_on() w join public.events e on e.id = w.id
                           where e.organiser = o.user_id), '[]'::jsonb),
    'past', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'starts_at', x.starts_at) order by x.starts_at desc)
                        from (select e.name, e.starts_at from public.events e
                               where e.organiser = o.user_id and e.status = 'live' and e.ends_at <= public.app_now()
                               order by e.starts_at desc limit 10) x), '[]'::jsonb))
  from public.organisers o
  where o.slug = p_slug and o.status = 'approved' and public.can_see_people(auth.uid())
$$;

-- The organiser page behind an event's "By …" line (null: no link).
create function public.event_organiser_slug(p_event uuid) returns text
language sql stable security definer set search_path = public as $$
  select o.slug from public.events e join public.organisers o on o.user_id = e.organiser and o.status = 'approved'
   where e.id = p_event and public.can_see_people(auth.uid())
$$;

create function public.follow_organiser(p_slug text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  who uuid;
begin
  if me is null or not public.can_see_people(me) then raise exception 'not available' using errcode = '42501'; end if;
  select user_id into who from public.organisers where slug = p_slug and status = 'approved';
  if who is null then raise exception 'no such organiser' using errcode = 'P0002'; end if;
  if who = me then raise exception 'that''s you' using errcode = 'P0001'; end if;
  insert into public.organiser_follows (organiser, member, created_at) values (who, me, public.app_now())
  on conflict do nothing;
end $$;

create function public.unfollow_organiser(p_slug text) returns void
language sql security definer set search_path = public as $$
  delete from public.organiser_follows f using public.organisers o
   where o.slug = p_slug and f.organiser = o.user_id and f.member = auth.uid()
$$;

revoke execute on function public.organiser_page(text), public.event_organiser_slug(uuid), public.follow_organiser(text),
  public.unfollow_organiser(text) from public, anon;
grant execute on function public.organiser_page(text), public.event_organiser_slug(uuid), public.follow_organiser(text),
  public.unfollow_organiser(text) to authenticated;
revoke execute on function public.organiser_pushes_due() from public, anon, authenticated;
grant execute on function public.organiser_pushes_due() to service_role;
