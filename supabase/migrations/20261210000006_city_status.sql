-- Phase 7B, task 5: where a member stands — their city is open, or how many people are waiting for it.

-- What people type for each Amor city, squashed (lowercase letters only). Kept in step with
-- src/lib/cities/match.ts (CITY_ALIASES).
create table public.city_aliases (
  alias text primary key,
  city_id text not null references public.cities (id)
);
alter table public.city_aliases enable row level security;
revoke all on public.city_aliases from anon, authenticated;
insert into public.city_aliases (alias, city_id) values
  ('lagos', 'lagos'), ('eko', 'lagos'),
  ('abuja', 'abuja'), ('fct', 'abuja'),
  ('portharcourt', 'port-harcourt'), ('ph', 'port-harcourt'), ('phc', 'port-harcourt');

-- Same as squash() in match.ts: lowercase letters only, without a trailing "city"/"state", then "fct".
create or replace function public.squash_city(t text) returns text
language sql immutable as $$
  select case when length(s) > 3 and s like '%fct' then left(s, -3) else s end
  from (select regexp_replace(regexp_replace(lower(coalesce(t, '')), '[^a-z]', '', 'g'), '(city|state)$', '') as s) x
$$;

-- The Amor city a typed waitlist name means, or null.
create or replace function public.typed_city(t text) returns text
language sql stable security definer set search_path = public as $$
  select a.city_id from public.city_aliases a where a.alias = public.squash_city(t)
$$;

-- People waiting in a closed city: finished onboarding and active (paused members aren't counted).
create or replace function public.city_waiting(p_city text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.profiles p where p.city_id = p_city and p.status = 'active'
$$;

create or replace function public.my_city_status()
returns table (city_id text, city_name text, open boolean, waiting int, suggested_city text)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.active,
         case when c.active or c.id = 'elsewhere' then null else public.city_waiting(c.id) end,
         case when c.id = 'elsewhere' then
           (select public.typed_city(w.city_name) from public.city_waitlist w where w.user_id = p.id) end
    from public.profiles p join public.cities c on c.id = p.city_id
   where p.id = auth.uid()
$$;
revoke execute on function public.squash_city(text), public.typed_city(text), public.city_waiting(text),
  public.my_city_status() from public, anon;
revoke execute on function public.typed_city(text), public.city_waiting(text) from authenticated;
grant execute on function public.my_city_status() to authenticated;
