-- Tester fixes (2026-12-21 spec, item 4): short clips in photo frames 2-6.
-- A clip is a row in `photos` with kind 'video', in the same private store as photos (a cleaned
-- MP4 or MOV, at most 25 MB and 15 s, checked by the server before the row is written).
-- Never in frame 1 (the main photo), at most 2 per profile, and onboarding still needs 2 photos.

update storage.buckets
   set allowed_mime_types = array['image/webp', 'video/mp4', 'video/quicktime'],
       file_size_limit = 26214400
 where id = 'photos';

alter table public.photos
  add column kind text not null default 'photo' check (kind in ('photo', 'video')),
  add constraint photos_clip_not_main check (kind = 'photo' or position > 1);

create or replace function public.check_photo_clips() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'video' and (select count(*) from public.photos p
                              where p.user_id = new.user_id and p.kind = 'video' and p.id <> new.id) >= 2 then
    raise exception 'up to 2 clips per profile' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.check_photo_clips() from public, anon, authenticated;
create trigger photos_two_clips before insert or update of kind on public.photos
  for each row execute function public.check_photo_clips();

-- Finishing onboarding counts photos only (clips are extra).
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
    if (select count(*) from public.photos p where p.user_id = new.id and p.kind = 'photo') < 2 then
      raise exception 'add at least 2 photos before finishing onboarding' using errcode = '23514';
    end if;
    if not exists (select 1 from public.photos p where p.user_id = new.id and p.position = 1) then
      raise exception 'put a photo in frame 1 (your main photo) before finishing onboarding'
        using errcode = '23514';
    end if;
    if (select count(*) from public.profile_tastes t where t.user_id = new.id and t.kind = 'love') < 3 then
      raise exception 'pick at least 3 things you love before finishing onboarding' using errcode = '23514';
    end if;
    if (select count(*) from public.values_answers v where v.user_id = new.id) < 5 then
      raise exception 'answer the 5 values questions before finishing onboarding' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.check_profile_onboarding() from public, anon, authenticated;
