-- Onboarding (Phase 2, task 5): consent records, the "elsewhere" city for people outside
-- launch cities, the rules for finishing onboarding, and an "onboarded" flag in the login
-- token so the app can route people without a database lookup on every page.

-- People outside launch cities (they join the city waitlist and finish their profile).
insert into public.cities (id, name, active) values ('elsewhere', 'Elsewhere', false)
on conflict (id) do nothing;

-- What each member agreed to, and when (NDPA record of consent).
create table public.consents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  accepted_at timestamptz not null default now()
);
alter table public.consents enable row level security;
create policy "owner manages own consent" on public.consents for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Rules the app must not be able to skip.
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
  end if;
  return new;
end $$;
revoke execute on function public.check_profile_onboarding() from public, anon, authenticated;
create trigger profiles_onboarding_rules
  before insert or update on public.profiles
  for each row execute function public.check_profile_onboarding();

-- Copy "has finished onboarding" into the login token (app_metadata, which members can't edit).
create or replace function public.sync_onboarded_flag() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                             || jsonb_build_object('onboarded', new.status <> 'onboarding')
   where id = new.id;
  return null;
end $$;
revoke execute on function public.sync_onboarded_flag() from public, anon, authenticated;
create trigger profiles_sync_onboarded
  after insert or update of status on public.profiles
  for each row execute function public.sync_onboarded_flag();
