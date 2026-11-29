-- Phase 2: people, profiles and the verification gate.
-- Every rule that protects members lives here, in the database (Row Level Security),
-- so no bug in the app and no hand-made API call can get around it.

-- ---------------------------------------------------------------------------
-- Clock that tests can control (used for age and, later, the 72-hour rule).
-- ---------------------------------------------------------------------------
create or replace function public.app_now() returns timestamptz
language sql stable as $$
  select coalesce(nullif(current_setting('amor.now', true), '')::timestamptz, now())
$$;

-- ---------------------------------------------------------------------------
-- Places
-- ---------------------------------------------------------------------------
create table public.cities (
  id text primary key,
  name text not null,
  active boolean not null default false
);
insert into public.cities (id, name, active) values
  ('lagos', 'Lagos', true),
  ('abuja', 'Abuja', false),
  ('port-harcourt', 'Port Harcourt', false);

create table public.areas (
  id serial primary key,
  city_id text not null references public.cities (id),
  name text not null,
  unique (city_id, name)
);
-- docs/CONTENT_DRAFTS.md §1 (approved 2026-11-28)
insert into public.areas (city_id, name)
select 'lagos', unnest(array[
  'Ajah', 'Apapa', 'Festac', 'Gbagada', 'Ikeja', 'Ikeja GRA', 'Ikorodu', 'Ikoyi', 'Ilupeju', 'Isolo',
  'Lekki Phase 1', 'Lekki (Chevron–Ajah)', 'Magodo', 'Maryland', 'Ogba', 'Ojodu-Berger', 'Ojota',
  'Oshodi', 'Surulere', 'Victoria Island', 'Yaba', 'Mainland (other)', 'Island (other)'
]);

-- ---------------------------------------------------------------------------
-- The verification switch (one row). Off while testing; must be ON before launch.
-- ---------------------------------------------------------------------------
create table public.app_settings (
  id boolean primary key default true check (id),
  require_verification boolean not null default false
);
insert into public.app_settings default values;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null check (char_length(btrim(first_name)) between 1 and 40),
  dob date not null,
  gender text not null check (gender in ('man', 'woman')),
  interested_in text[] not null check (
    cardinality(interested_in) between 1 and 2 and interested_in <@ array['men', 'women']
  ),
  city_id text not null references public.cities (id),
  area_id int references public.areas (id),
  status text not null default 'onboarding'
    check (status in ('onboarding', 'active', 'paused', 'pending_deletion', 'banned')),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'failed')),
  onboarding_step text not null default 'about',
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 18+ (a CHECK constraint can't use the current date, so a trigger does it).
create or replace function public.enforce_profile_rules() returns trigger
language plpgsql as $$
begin
  if new.dob > (public.app_now() - interval '18 years')::date then
    raise exception 'members must be 18 or older' using errcode = '23514';
  end if;
  -- Only the verification service (service role / database owner) may change these.
  if current_user in ('authenticated', 'anon') and tg_op = 'UPDATE' then
    if new.verification_status is distinct from old.verification_status then
      raise exception 'verification status can only be set by the verification service';
    end if;
    if (new.status = 'banned') is distinct from (old.status = 'banned') then
      raise exception 'members cannot ban or unban accounts';
    end if;
  end if;
  if current_user in ('authenticated', 'anon') and tg_op = 'INSERT' then
    if new.verification_status <> 'unverified' or new.status = 'banned' then
      raise exception 'verification status can only be set by the verification service';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_rules
  before insert or update on public.profiles
  for each row execute function public.enforce_profile_rules();

-- Is this person allowed to see other people right now?
create or replace function public.can_see_people(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles p, public.app_settings s
    where p.id = uid
      and p.status = 'active'
      and (not s.require_verification or p.verification_status = 'verified')
  )
$$;

-- Is this profile visible to other people?
create or replace function public.is_visible_profile(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles p, public.app_settings s
    where p.id = pid
      and p.status = 'active'
      and (not s.require_verification or p.verification_status = 'verified')
  )
$$;

alter table public.profiles enable row level security;
create policy "read own profile or visible people" on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or (public.can_see_people(auth.uid()) and public.is_visible_profile(id))
  );
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Identity (ready for Dojah). Never the raw NIN: only an HMAC fingerprint.
-- Members can't read these tables at all; only the verification service can.
-- ---------------------------------------------------------------------------
create table public.identity_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  method text not null check (method in ('nin', 'passport')),
  id_hash text not null,
  status text not null check (status in ('pending', 'passed', 'failed', 'manual_review', 'approved', 'rejected')),
  match_score numeric(4, 3),
  reason_codes text[] not null default '{}',
  created_at timestamptz not null default now()
);
-- One NIN, one account: a fingerprint can be "passed" for only one person.
create unique index identity_one_account_per_id
  on public.identity_verifications (id_hash) where status in ('passed', 'approved');
alter table public.identity_verifications enable row level security;

create table public.banned_identities (
  id_hash text primary key,
  banned_at timestamptz not null default now(),
  reason text not null
);
alter table public.banned_identities enable row level security;

-- Called by the verification service (Dojah webhook) only.
create or replace function public.register_verification(
  p_user_id uuid, p_id_hash text, p_method text, p_status text, p_match_score numeric
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  new_id uuid;
begin
  if exists (select 1 from public.banned_identities where id_hash = p_id_hash) then
    raise exception 'this NIN is banned from Amor';
  end if;
  if p_status in ('passed', 'approved') and exists (
    select 1 from public.identity_verifications
    where id_hash = p_id_hash and status in ('passed', 'approved') and user_id <> p_user_id
  ) then
    raise exception 'this NIN is already linked to an Amor account';
  end if;
  insert into public.identity_verifications (user_id, method, id_hash, status, match_score)
  values (p_user_id, p_method, p_id_hash, p_status, p_match_score)
  returning id into new_id;
  update public.profiles
     set verification_status = case
       when p_status in ('passed', 'approved') then 'verified'
       when p_status in ('failed', 'rejected') then 'failed'
       else 'pending' end
   where id = p_user_id;
  return new_id;
end $$;
revoke execute on function public.register_verification(uuid, text, text, text, numeric) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Profile content
-- ---------------------------------------------------------------------------
create table public.prompts (
  id serial primary key,
  text text not null unique,
  active boolean not null default true
);
-- docs/CONTENT_DRAFTS.md §2 (approved 2026-11-28)
insert into public.prompts (text)
select unnest(array[
  'My perfect Lagos Saturday looks like…', 'The way to my heart is…',
  'Jollof, fried rice or ofada? Defend your answer.', 'I''m looking for someone who…',
  'A green flag I look for…', 'A red flag for me is…', 'My love language is…',
  'The most spontaneous thing I''ve done…', 'I''ll know it''s going well when…',
  'My friends would describe me as…', 'On Sunday you''ll find me…',
  'The song I''d play on our road trip…', 'I''m weirdly good at…', 'My ideal first date is…',
  'Something I''m working on…', 'Owambe or quiet night in?', 'The last thing that made me laugh out loud…',
  'A dream I haven''t given up on…', 'I geek out about…', 'Two truths and a lie…'
]);

create table public.prompt_answers (
  user_id uuid not null references public.profiles (id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  prompt_id int not null references public.prompts (id),
  answer text not null check (char_length(btrim(answer)) between 1 and 300),
  primary key (user_id, position),
  unique (user_id, prompt_id)
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  position smallint not null check (position between 1 and 6),
  storage_path text not null,
  created_at timestamptz not null default now(),
  unique (user_id, position) deferrable initially deferred
);

create table public.voice_intros (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  storage_path text not null,
  duration_s numeric(4, 1) not null check (duration_s > 0 and duration_s <= 30),
  created_at timestamptz not null default now()
);

-- Content of visible people is readable by people who may see people; owners manage their own.
do $$
declare t text;
begin
  foreach t in array array['prompt_answers', 'photos', 'voice_intros'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "owner manages own %1$s" on public.%1$I for all to authenticated
      using (user_id = auth.uid()) with check (user_id = auth.uid())$p$, t);
    execute format($p$create policy "visible people's %1$s" on public.%1$I for select to authenticated
      using (public.can_see_people(auth.uid()) and public.is_visible_profile(user_id))$p$, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Waitlist and notification preferences (owner only)
-- ---------------------------------------------------------------------------
create table public.city_waitlist (
  user_id uuid primary key references auth.users (id) on delete cascade,
  city_name text not null check (char_length(btrim(city_name)) between 2 and 60),
  created_at timestamptz not null default now()
);
create table public.notification_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  matches boolean not null default true,
  messages boolean not null default true,
  expiry_warnings boolean not null default true,
  date_night boolean not null default true,
  mixers boolean not null default true
);
do $$
declare t text;
begin
  foreach t in array array['city_waitlist', 'notification_prefs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "owner manages own %1$s" on public.%1$I for all to authenticated
      using (user_id = auth.uid()) with check (user_id = auth.uid())$p$, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Reference data: readable by everyone signed in; app_settings read-only.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['cities', 'areas', 'prompts', 'app_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "everyone signed in can read %1$s" on public.%1$I for select to authenticated using (true)$p$, t);
  end loop;
end $$;
