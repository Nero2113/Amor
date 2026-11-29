-- Phase 2 code review fixes.

-- 1. People in cities that haven't opened (the waitlist) don't see anyone and aren't seen:
--    "no Discover until their city opens".
create or replace function public.can_see_people(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles p
    join public.cities c on c.id = p.city_id and c.active,
    public.app_settings s
    where p.id = uid
      and p.status = 'active'
      and (not s.require_verification or p.verification_status = 'verified')
  )
$$;
create or replace function public.is_visible_profile(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles p
    join public.cities c on c.id = p.city_id and c.active,
    public.app_settings s
    where p.id = pid
      and p.status = 'active'
      and (not s.require_verification or p.verification_status = 'verified')
  )
$$;

-- 2. Saving prompt answers replaces all three at once, or changes nothing.
create or replace function public.save_prompt_answers(answers jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if jsonb_typeof(answers) <> 'array' or jsonb_array_length(answers) <> 3 then
    raise exception 'answer 3 prompts' using errcode = '23514';
  end if;
  delete from public.prompt_answers where user_id = auth.uid();
  insert into public.prompt_answers (user_id, position, prompt_id, answer)
  select auth.uid(), a.ordinality::smallint, (a.value ->> 'prompt_id')::int, a.value ->> 'answer'
    from jsonb_array_elements(answers) with ordinality as a;
end $$;
revoke execute on function public.save_prompt_answers(jsonb) from public, anon;
grant execute on function public.save_prompt_answers(jsonb) to authenticated;

-- 3. Only the server puts files into the photo and voice buckets, after cleaning photos
--    (re-encode, strip location data) and checking recordings. Members can still read and
--    delete their own files; the server uploads with the service role.
drop policy "members upload into their own photo folder" on storage.objects;
drop policy "members upload into their own voice folder" on storage.objects;

-- 4. Finishing onboarding needs a photo in frame 1 (the main photo), not just 2 photos.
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
  end if;
  return new;
end $$;
revoke execute on function public.check_profile_onboarding() from public, anon, authenticated;
