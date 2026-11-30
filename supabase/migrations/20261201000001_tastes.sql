-- Full profile view: loves and can't stand, picked from one fixed list.
-- Members pick 3-5 loves and 0-5 can't-stands (never the same thing in both), only through
-- save_tastes. Others see them under the same rules as photos and prompts.

create table public.tastes (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label text not null,
  emoji text not null,
  position int not null,
  active boolean not null default true
);
alter table public.tastes enable row level security;
create policy "members read the list" on public.tastes for select to authenticated using (true);
revoke insert, update, delete on public.tastes from anon, authenticated;

insert into public.tastes (id, label, emoji, position) values
  ('jollof', 'Jollof', '🍛', 1),
  ('suya', 'Suya', '🍢', 2),
  ('owambe', 'Owambe', '🎉', 3),
  ('afrobeats', 'Afrobeats', '🎶', 4),
  ('amapiano', 'Amapiano', '🪘', 5),
  ('beach-days', 'Beach days', '🏖️', 6),
  ('clubbing', 'Clubbing', '🪩', 7),
  ('karaoke', 'Karaoke', '🎤', 8),
  ('church', 'Church', '⛪', 9),
  ('mosque', 'Mosque', '🕌', 10),
  ('football', 'Football', '⚽', 11),
  ('nollywood', 'Nollywood', '🎬', 12),
  ('gym', 'Gym', '🏋️', 13),
  ('books', 'Books', '📚', 14),
  ('travel', 'Travel', '✈️', 15),
  ('cooking', 'Cooking', '🍳', 16),
  ('gaming', 'Gaming', '🎮', 17),
  ('fashion', 'Fashion', '👗', 18),
  ('art', 'Art', '🎨', 19),
  ('podcasts', 'Podcasts', '🎧', 20),
  ('dancing', 'Dancing', '💃', 21),
  ('road-trips', 'Road trips', '🚗', 22),
  ('brunch', 'Brunch', '🥞', 23),
  ('pepper-soup', 'Pepper soup', '🍲', 24),
  ('small-chops', 'Small chops', '🥟', 25),
  ('comedy-shows', 'Comedy shows', '😂', 26),
  ('live-music', 'Live music', '🎷', 27),
  ('tech', 'Tech', '💻', 28),
  ('hiking', 'Hiking', '🥾', 29),
  ('early-mornings', 'Early mornings', '🌅', 30),
  ('late-nights', 'Late nights', '🌙', 31),
  ('dogs', 'Dogs', '🐶', 32),
  ('cats', 'Cats', '🐱', 33),
  ('traffic', 'Traffic', '🚦', 34),
  ('loud-music', 'Loud music', '🔊', 35),
  ('smoking', 'Smoking', '🚬', 36),
  ('lateness', 'Lateness', '⏰', 37),
  ('bad-network', 'Bad network', '📶', 38),
  ('nepa', 'NEPA taking light', '💡', 39),
  ('spicy-food', 'Spicy food', '🌶️', 40);

create table public.profile_tastes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  taste_id text not null references public.tastes (id) on delete cascade,
  kind text not null check (kind in ('love', 'hate')),
  primary key (user_id, taste_id)
);
alter table public.profile_tastes enable row level security;
create policy "own picks, and visible people's" on public.profile_tastes for select to authenticated
  using (user_id = auth.uid()
         or (public.can_see_people(auth.uid()) and public.is_visible_profile(user_id)));
revoke insert, update, delete on public.profile_tastes from anon, authenticated;

-- Replace all of your picks at once, or change nothing.
create or replace function public.save_tastes(loves text[], hates text[]) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  loves := coalesce(loves, '{}'); hates := coalesce(hates, '{}');
  if cardinality(loves) not between 3 and 5 or cardinality(hates) > 5
     or (select count(distinct x) from unnest(loves) x) <> cardinality(loves)
     or (select count(distinct x) from unnest(hates) x) <> cardinality(hates) then
    raise exception 'pick 3 to 5 things you love and up to 5 you can''t stand' using errcode = '23514';
  end if;
  if loves && hates then
    raise exception 'something can''t be both a love and a can''t-stand' using errcode = '23514';
  end if;
  if exists (select 1 from unnest(loves || hates) x
              where not exists (select 1 from public.tastes t where t.id = x and t.active)) then
    raise exception 'pick from the list' using errcode = '23514';
  end if;
  delete from public.profile_tastes where user_id = me;
  insert into public.profile_tastes (user_id, taste_id, kind)
  select me, x, 'love' from unnest(loves) x
  union all
  select me, x, 'hate' from unnest(hates) x;
end $$;
revoke execute on function public.save_tastes(text[], text[]) from public, anon;
grant execute on function public.save_tastes(text[], text[]) to authenticated;

-- Finishing onboarding needs 3 loves (only onboarding -> active; un-pausing is never blocked).
create or replace function public.check_profile_onboarding() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.area_id is not null
     and not exists (select 1 from public.areas a where a.id = new.area_id and a.city_id = new.city_id) then
    raise exception 'area must be in the chosen city' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' and current_user in ('authenticated', 'anon') and new.status <> 'onboarding' then
    raise exception 'new profiles start in onboarding' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' and old.status = 'onboarding' and new.status = 'active' then
    if not exists (select 1 from public.consents c where c.user_id = new.id) then
      raise exception 'agree to the Terms and Privacy policy before finishing onboarding'
        using errcode = '23514';
    end if;
    if (select count(*) from public.prompt_answers p where p.user_id = new.id) < 3 then
      raise exception 'answer 3 prompts before finishing onboarding' using errcode = '23514';
    end if;
    if (select count(*) from public.photos p where p.user_id = new.id) < 2 then
      raise exception 'add at least 2 photos before finishing onboarding' using errcode = '23514';
    end if;
    if not exists (select 1 from public.photos p where p.user_id = new.id and p.position = 1) then
      raise exception 'put a photo in frame 1 (your main photo) before finishing onboarding'
        using errcode = '23514';
    end if;
    if (select count(*) from public.profile_tastes t where t.user_id = new.id and t.kind = 'love') < 3 then
      raise exception 'pick at least 3 things you love before finishing onboarding' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
