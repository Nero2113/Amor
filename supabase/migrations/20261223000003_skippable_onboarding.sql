-- Skippable sign-up (owner, 2026-12-23): only the bare minimum is required to finish onboarding:
-- consent, the profile itself (about you + city), and 2 photos with one in frame 1.
-- Prompts, loves, values answers, the voice intro and verification can be skipped and added
-- later from Edit profile. (Matching already copes: with no values answers there's simply no
-- compatibility % and no dealbreaker clash.)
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
    if (select count(*) from public.photos p where p.user_id = new.id and p.kind = 'photo') < 2 then
      raise exception 'add at least 2 photos before finishing onboarding' using errcode = '23514';
    end if;
    if not exists (select 1 from public.photos p where p.user_id = new.id and p.position = 1) then
      raise exception 'put a photo in frame 1 (your main photo) before finishing onboarding'
        using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.check_profile_onboarding() from public, anon, authenticated;
