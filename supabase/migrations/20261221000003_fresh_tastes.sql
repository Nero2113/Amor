-- Tester fixes (2026-12-21 spec, item 6): loves and can't-stands young people actually have.
-- Each item now has a side: 'love' (only offered as a love), 'hate' (only as a can't-stand) or 'both'.
-- My Type's "Loves we share" offers love and both items only. Nothing is removed, so everyone's
-- picks and the date-spot suggestions keep working; ~30 new items join and the list is reordered.
-- The preview copy of this list (src/lib/tastes/sample.ts) is checked against this file by a unit test.
alter table public.tastes add column side text not null default 'both' check (side in ('love', 'hate', 'both'));

insert into public.tastes (id, label, emoji, position, side) values
  ('jollof', 'Jollof', '🍛', 1, 'love'),
  ('suya', 'Suya', '🍢', 2, 'love'),
  ('shawarma', 'Shawarma', '🌯', 3, 'love'),
  ('small-chops', 'Small chops', '🥟', 4, 'love'),
  ('pepper-soup', 'Pepper soup', '🍲', 5, 'love'),
  ('boli-and-fish', 'Boli & fish', '🐟', 6, 'love'),
  ('brunch', 'Brunch', '🥞', 7, 'love'),
  ('spicy-food', 'Spicy food', '🌶️', 8, 'both'),
  ('owambe', 'Owambe', '🎉', 9, 'both'),
  ('detty-december', 'Detty December', '🎆', 10, 'love'),
  ('clubbing', 'Clubbing', '🪩', 11, 'both'),
  ('festivals', 'Festivals & concerts', '🎪', 12, 'love'),
  ('live-music', 'Live music', '🎷', 13, 'love'),
  ('karaoke', 'Karaoke', '🎤', 14, 'both'),
  ('comedy-shows', 'Comedy shows', '😂', 15, 'love'),
  ('paint-and-sip', 'Paint & sip', '🍷', 16, 'love'),
  ('game-nights', 'Game nights', '🎲', 17, 'love'),
  ('picnics', 'Picnics', '🧺', 18, 'love'),
  ('beach-days', 'Beach days', '🏖️', 19, 'love'),
  ('staycations', 'Staycations', '🏨', 20, 'love'),
  ('road-trips', 'Road trips', '🚗', 21, 'love'),
  ('travel', 'Travel', '✈️', 22, 'love'),
  ('afrobeats', 'Afrobeats', '🎶', 23, 'love'),
  ('amapiano', 'Amapiano', '🪘', 24, 'both'),
  ('alte', 'Alté', '🎧', 25, 'both'),
  ('nollywood', 'Nollywood', '🎬', 26, 'love'),
  ('netflix-binges', 'Netflix binges', '🍿', 27, 'love'),
  ('k-dramas', 'K-dramas', '🇰🇷', 28, 'both'),
  ('anime', 'Anime', '🍥', 29, 'both'),
  ('big-brother', 'Big Brother Naija', '📺', 30, 'both'),
  ('gaming', 'Gaming', '🎮', 31, 'both'),
  ('podcasts', 'Podcasts', '🎙️', 32, 'love'),
  ('memes', 'Memes', '😹', 33, 'love'),
  ('tiktok', 'TikTok', '📱', 34, 'both'),
  ('gym', 'Gym', '🏋️', 35, 'love'),
  ('running-clubs', 'Running clubs', '🏃', 36, 'love'),
  ('pilates-yoga', 'Pilates & yoga', '🧘', 37, 'love'),
  ('football', 'Football', '⚽', 38, 'both'),
  ('dancing', 'Dancing', '💃', 39, 'love'),
  ('fashion', 'Fashion', '👗', 40, 'love'),
  ('sneakers', 'Sneakers', '👟', 41, 'love'),
  ('thrifting', 'Thrifting', '🛍️', 42, 'love'),
  ('skincare', 'Skincare', '🧴', 43, 'love'),
  ('cooking', 'Cooking', '🍳', 44, 'love'),
  ('books', 'Books', '📚', 45, 'love'),
  ('art', 'Art', '🎨', 46, 'love'),
  ('photography', 'Photography', '📸', 47, 'love'),
  ('plants', 'Plants', '🪴', 48, 'love'),
  ('tech', 'Tech', '💻', 49, 'love'),
  ('side-hustles', 'Side hustles', '💼', 50, 'love'),
  ('crypto', 'Crypto', '🪙', 51, 'both'),
  ('long-gists', 'Long gists', '☕', 52, 'love'),
  ('voice-notes', 'Voice notes', '🗣️', 53, 'both'),
  ('church', 'Church', '⛪', 54, 'love'),
  ('mosque', 'Mosque', '🕌', 55, 'love'),
  ('hiking', 'Hiking', '🥾', 56, 'love'),
  ('dogs', 'Dogs', '🐶', 57, 'both'),
  ('cats', 'Cats', '🐱', 58, 'both'),
  ('early-mornings', 'Early mornings', '🌅', 59, 'both'),
  ('late-nights', 'Late nights', '🌙', 60, 'both'),
  ('loud-music', 'Loud music', '🔊', 61, 'both'),
  ('ghosting', 'Ghosting', '👻', 62, 'hate'),
  ('dry-texting', 'Dry texting', '🌵', 63, 'hate'),
  ('situationships', 'Situationships', '🌀', 64, 'hate'),
  ('love-bombing', 'Love bombing', '💣', 65, 'hate'),
  ('mind-games', 'Mind games', '🎭', 66, 'hate'),
  ('last-minute-cancels', 'Last-minute cancels', '❌', 67, 'hate'),
  ('lateness', 'Lateness', '⏰', 68, 'hate'),
  ('rude-to-waiters', 'Rudeness to waiters', '🙄', 69, 'hate'),
  ('bad-hygiene', 'Bad hygiene', '🧼', 70, 'hate'),
  ('loud-chewing', 'Loud chewing', '😬', 71, 'hate'),
  ('small-talk', 'Small talk', '🥱', 72, 'hate'),
  ('phone-at-dinner', 'Phones at dinner', '📵', 73, 'hate'),
  ('smoking', 'Smoking', '🚬', 74, 'hate'),
  ('traffic', 'Traffic', '🚦', 75, 'hate'),
  ('nepa', 'NEPA taking light', '💡', 76, 'hate'),
  ('bad-network', 'Bad network', '📶', 77, 'hate'),
  ('long-queues', 'Long queues', '🧍', 78, 'hate')
on conflict (id) do update set label = excluded.label, emoji = excluded.emoji,
  position = excluded.position, side = excluded.side, active = true;

-- New loves that point to kinds of date spot.
insert into public.taste_spot_kinds (taste_id, kind) values
  ('shawarma', 'eatery'), ('boli-and-fish', 'grill'), ('picnics', 'park'), ('paint-and-sip', 'gallery'),
  ('game-nights', 'lounge'), ('netflix-binges', 'cinema'), ('festivals', 'beach'), ('long-gists', 'cafe')
on conflict do nothing;

-- Saving checks the side: a love must be offered as a love, a can't-stand as a can't-stand.
-- Picks someone already has keep working even if their side changed.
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
  if exists (select 1 from unnest(loves) x
              where not exists (select 1 from public.tastes t where t.id = x and t.active and t.side <> 'hate')
                and not exists (select 1 from public.profile_tastes p where p.user_id = me and p.taste_id = x and p.kind = 'love'))
     or exists (select 1 from unnest(hates) x
              where not exists (select 1 from public.tastes t where t.id = x and t.active and t.side <> 'love')
                and not exists (select 1 from public.profile_tastes p where p.user_id = me and p.taste_id = x and p.kind = 'hate')) then
    raise exception 'pick from the list' using errcode = '23514';
  end if;
  delete from public.profile_tastes where user_id = me;
  insert into public.profile_tastes (user_id, taste_id, kind)
  select me, x, 'love' from unnest(loves) x
  union all
  select me, x, 'hate' from unnest(hates) x;
end $$;
