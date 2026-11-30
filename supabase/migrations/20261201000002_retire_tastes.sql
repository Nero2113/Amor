-- Full profile review: retiring something from the loves / can't-stand list takes it out of
-- everyone's picks straight away (as deleting it would), so nobody is left holding a pick they
-- can't see or save.
create or replace function public.drop_retired_taste() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.active and old.active then
    delete from public.profile_tastes where taste_id = new.id;
  end if;
  return new;
end $$;
revoke execute on function public.drop_retired_taste() from public, anon, authenticated;
create trigger tastes_retired after update of active on public.tastes
  for each row execute function public.drop_retired_taste();
