-- Task 9: Settings. Pause, delete with a 14-day undo, and erasure.
--
-- Members change their own status (row security: own row only). This trigger keeps the rules:
--   active <-> paused                    (pause / resume)
--   active | paused -> pending_deletion  (delete: hidden now; the date is the server's clock)
--   pending_deletion -> what it was      (undo, within 14 days; after that the job erases it)
-- Banned members can't change their status at all (enforce_profile_rules).
alter table public.profiles add column status_before_deletion text
  check (status_before_deletion in ('active', 'paused'));

create or replace function public.check_profile_settings() returns trigger
language plpgsql as $$
begin
  if current_user not in ('authenticated', 'anon') or tg_op <> 'UPDATE' then
    return new;
  end if;
  if new.status = 'pending_deletion' and old.status <> 'pending_deletion' then
    if old.status not in ('active', 'paused') then
      raise exception 'only finished profiles can be deleted from settings' using errcode = '23514';
    end if;
    new.deletion_requested_at := public.app_now();
    new.status_before_deletion := old.status;
  elsif old.status = 'pending_deletion' and new.status <> 'pending_deletion' then
    if new.status is distinct from old.status_before_deletion then
      raise exception 'undoing a deletion returns the account to how it was' using errcode = '23514';
    end if;
    new.deletion_requested_at := null;
    new.status_before_deletion := null;
  elsif new.deletion_requested_at is distinct from old.deletion_requested_at
     or new.status_before_deletion is distinct from old.status_before_deletion then
    raise exception 'the deletion date is set by asking to delete' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger profiles_settings_rules
  before update on public.profiles
  for each row execute function public.check_profile_settings();

-- Accounts whose 14 days are up. For the erasure job (service role) only.
create or replace function public.accounts_due_for_erasure()
returns table (id uuid)
language sql stable security definer set search_path = public as $$
  select p.id from public.profiles p
   where p.status = 'pending_deletion'
     and p.deletion_requested_at <= public.app_now() - interval '14 days'
$$;

-- Erase one account for good (NDPA right to erasure). The job deletes the member's files
-- through the Storage API first (deleting storage rows in SQL would leave the files behind).
-- Kept afterwards: a banned person's NIN hash, so they can't come back. Everything else that
-- belongs to the member goes with their login (all tables cascade from auth.users).
create or replace function public.erase_account(uid uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if exists (select 1 from public.profiles where id = uid and status = 'banned') then
    insert into public.banned_identities (id_hash, reason)
    select distinct v.id_hash, 'banned account erased' from public.identity_verifications v
     where v.user_id = uid
    on conflict (id_hash) do nothing;
  end if;
  delete from auth.users where id = uid;
end $$;

revoke execute on function public.accounts_due_for_erasure(), public.erase_account(uuid)
  from public, anon, authenticated;
grant execute on function public.accounts_due_for_erasure(), public.erase_account(uuid)
  to service_role;
