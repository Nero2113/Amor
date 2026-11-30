-- Phase 4, task 6: the 72-hour job. Reads already hide a quiet match after 72 hours
-- (chat_visible); the job also marks it expired, and finds who needs the 12-hours-left warning.
create table public.expiry_warnings_sent (
  match_id uuid not null references public.matches (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (match_id, user_id)
);
alter table public.expiry_warnings_sent enable row level security; -- no member policies

-- Mark matches with no message after 72 hours as expired. Returns how many.
create or replace function public.expire_matches() returns int
language sql security definer set search_path = public as $$
  with done as (
    update public.matches set expired_at = public.app_now()
     where expired_at is null and first_message_at is null
       and created_at <= public.app_now() - interval '72 hours'
    returning 1
  )
  select count(*)::int from done
$$;

-- Both people in each quiet match with 12 hours or less left, not yet warned.
create or replace function public.matches_needing_warning()
returns table (match_id uuid, user_id uuid, other_name text, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, u.uid, o.first_name, m.created_at + interval '72 hours'
  from public.matches m
  cross join lateral (values (m.user_a, m.user_b), (m.user_b, m.user_a)) as u(uid, other)
  join public.profiles o on o.id = u.other
  where m.expired_at is null and m.first_message_at is null
    and u.uid is not null
    and m.created_at > public.app_now() - interval '72 hours'
    and m.created_at <= public.app_now() - interval '60 hours'
    and not exists (select 1 from public.expiry_warnings_sent w where w.match_id = m.id and w.user_id = u.uid)
$$;

create or replace function public.mark_warned(p_match uuid, p_user uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.expiry_warnings_sent (match_id, user_id) values (p_match, p_user)
  on conflict do nothing
$$;

revoke execute on function public.expire_matches(), public.matches_needing_warning(), public.mark_warned(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.expire_matches(), public.matches_needing_warning(), public.mark_warned(uuid, uuid)
  to service_role;

-- A match outlives one erased member ("Deleted member" for the other), but not both.
create or replace function public.drop_empty_match() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.matches where id = new.id;
  return null;
end $$;
revoke execute on function public.drop_empty_match() from public, anon, authenticated;
create trigger matches_drop_empty after update of user_a, user_b on public.matches
  for each row when (new.user_a is null and new.user_b is null)
  execute function public.drop_empty_match();
