-- Incognito (Amor Plus, owner 2026-12-22): only people you've liked see you in their deck.
-- Stops by itself when Plus ends (is_plus is checked every time).

alter table public.profiles add column incognito boolean not null default false;

create or replace function public.is_deck_candidate(viewer uuid, target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles v
    join public.profiles t on t.id = target
    where v.id = viewer
      and viewer <> target
      and public.can_see_people(viewer)
      and public.is_visible_profile(target)
      and t.city_id = v.city_id
      and (case t.gender when 'man' then 'men' else 'women' end) = any (v.interested_in)
      and (case v.gender when 'man' then 'men' else 'women' end) = any (t.interested_in)
      and not exists (select 1 from public.swipes s
                       where s.from_id = viewer and s.to_id = target and s.rewound_at is null)
      and not exists (select 1 from public.matches m
                       where m.user_a = least(viewer, target) and m.user_b = greatest(viewer, target))
      -- Incognito (Amor Plus): only people the target has liked see them.
      and case when not t.incognito then true
               else not public.is_plus(target)
                    or exists (select 1 from public.swipes s
                                where s.from_id = target and s.to_id = viewer and s.kind = 'like' and s.rewound_at is null)
          end
  )
$$;

create or replace function public.set_incognito(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_on and not public.is_plus(me) then raise exception 'incognito is Amor Plus' using errcode = '42501'; end if;
  update public.profiles set incognito = p_on where id = me;
end $$;
revoke execute on function public.set_incognito(boolean) from public, anon;
grant execute on function public.set_incognito(boolean) to authenticated;

drop function public.my_plus_perks();
create function public.my_plus_perks()
returns table (super_likes_left int, boost_left boolean, boost_ends_at timestamptz, incognito boolean)
language sql stable security definer set search_path = public as $$
  select case when public.is_plus(auth.uid()) then greatest(0, 5 - coalesce(w.super_likes, 0)) else 0 end,
         public.is_plus(auth.uid()) and coalesce(w.boosts, 0) < 1 and not public.is_boosted(auth.uid()),
         (select max(b.ends_at) from public.boosts b where b.user_id = auth.uid() and b.ends_at > public.app_now()),
         public.is_plus(auth.uid()) and coalesce((select p.incognito from public.profiles p where p.id = auth.uid()), false)
    from (select 1) one
    left join public.weekly_usage w on w.user_id = auth.uid() and w.week = public.lagos_week()
$$;
revoke execute on function public.my_plus_perks() from public, anon;
grant execute on function public.my_plus_perks() to authenticated;
