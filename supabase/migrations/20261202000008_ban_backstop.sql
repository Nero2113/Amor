-- Phase 4, task 10: a banned email can't come back as a new account. The sign-in screen asks
-- email_refused before sending a code (a banned member's own account may still sign in, to see
-- the ban and appeal); the database also refuses a profile for a banned email.
create or replace function public.email_refused(p_email text) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from public.banned_emails b where b.email = lower(btrim(p_email)))
     and not exists (select 1 from auth.users u where lower(btrim(u.email)) = lower(btrim(p_email)))
$$;
revoke execute on function public.email_refused(text) from public, anon, authenticated;
grant execute on function public.email_refused(text) to service_role;

create or replace function public.refuse_banned_email() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if exists (select 1 from auth.users u join public.banned_emails b on b.email = lower(btrim(u.email))
              where u.id = new.id) then
    raise exception 'this email can''t be used on Amor' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.refuse_banned_email() from public, anon, authenticated;
create trigger profiles_refuse_banned_email before insert on public.profiles
  for each row execute function public.refuse_banned_email();
