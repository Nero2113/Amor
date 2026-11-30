-- Phase 3, task 3: what each member wants to see in their deck. Owner-only.
create table public.discovery_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  age_min int not null default 18 check (age_min >= 18),
  age_max int not null default 99 check (age_max <= 99),
  check (age_min <= age_max)
);
alter table public.discovery_prefs enable row level security;
create policy "owner manages own discovery_prefs" on public.discovery_prefs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
