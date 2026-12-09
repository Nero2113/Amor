-- Phase 6C, task 1: Amor's own mixers with ticket classes. Admins create them; each class has its own
-- price (set per mixer), places (one shared number, or a men/women split for gender balance) and perks.
-- Members pay the class price plus Paystack's fee (owner decision); the fee is worked out here and only here.
-- Tickets, payments and the waitlist arrive in task 3, which also locks sold prices and places.

create table public.mixers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  venue text not null check (char_length(btrim(venue)) between 1 and 80),
  area_id int not null references public.areas (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  description text check (description is null or char_length(description) <= 500),
  status text not null default 'live' check (status in ('live', 'cancelled')),
  changed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '18 hours')
);
create index mixers_upcoming on public.mixers (ends_at) where status = 'live';

create table public.mixer_classes (
  id uuid primary key default gen_random_uuid(),
  mixer_id uuid not null references public.mixers (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  price_kobo int not null check (price_kobo > 0),
  places int check (places > 0),
  places_men int check (places_men >= 0),
  places_women int check (places_women >= 0),
  perks text[] not null default '{}' check (cardinality(perks) <= 8),
  vip_see boolean not null default false,
  vip_sit boolean not null default false,
  position int not null default 0,
  check ((places is not null and places_men is null and places_women is null)
      or (places is null and places_men is not null and places_women is not null
          and places_men + places_women > 0))
);
create index mixer_classes_mixer on public.mixer_classes (mixer_id, position);

create table public.mixer_log (
  id bigint generated always as identity primary key,
  mixer_id uuid not null references public.mixers (id) on delete cascade,
  actor uuid references auth.users (id) on delete set null,
  action text not null,
  reason text check (reason is null or char_length(reason) <= 300),
  at timestamptz not null default now()
);

alter table public.mixers enable row level security;
alter table public.mixer_classes enable row level security;
alter table public.mixer_log enable row level security;
revoke all on public.mixers, public.mixer_classes, public.mixer_log from anon, authenticated;

-- What a member pays for a class price, in kobo: grossed up so Amor receives the price after Paystack's
-- Nigerian fee (1.5% + ₦100, the ₦100 waived under ₦2,500; the fee capped at ₦2,000). Follow Paystack's
-- pricing here if it changes.
create or replace function public.checkout_amount(p_price int) returns int
language plpgsql immutable set search_path = public as $$
declare c int := ceil(p_price / 0.985);
begin
  if c >= 250000 then c := ceil((p_price + 10000) / 0.985); end if;
  if c - p_price > 200000 then c := p_price + 200000; end if;
  return c;
end $$;

-- Admins: create or edit a mixer and its classes (p.classes; a class with an id is edited, without one is
-- added, and classes left out are removed).
create or replace function public.admin_save_mixer(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_admin();
  s timestamptz := (p ->> 'starts_at')::timestamptz;
  e timestamptz := (p ->> 'ends_at')::timestamptz;
  id_ uuid := p_id;
  c jsonb;
  keep uuid[] := '{}';
  i int := 0;
begin
  if coalesce(char_length(btrim(p ->> 'name')), 0) not between 1 and 80
     or coalesce(char_length(btrim(p ->> 'venue')), 0) not between 1 and 80
     or not exists (select 1 from public.areas a where a.id = (p ->> 'area_id')::int and a.city_id = 'lagos')
     or s is null or e is null or s <= public.app_now() or s > public.app_now() + interval '90 days'
     or e <= s or e > s + interval '18 hours'
     or char_length(coalesce(p ->> 'description', '')) > 500
     or jsonb_typeof(p -> 'classes') <> 'array' or jsonb_array_length(p -> 'classes') not between 1 and 5 then
    raise exception 'check the mixer details' using errcode = '23514';
  end if;
  if p_id is null then
    insert into public.mixers (name, venue, area_id, starts_at, ends_at, description, created_by, created_at, updated_at)
    values (btrim(p ->> 'name'), btrim(p ->> 'venue'), (p ->> 'area_id')::int, s, e,
            nullif(btrim(p ->> 'description'), ''), me, public.app_now(), public.app_now())
    returning id into id_;
    insert into public.mixer_log (mixer_id, actor, action, at) values (id_, me, 'created', public.app_now());
  else
    update public.mixers set name = btrim(p ->> 'name'), venue = btrim(p ->> 'venue'), area_id = (p ->> 'area_id')::int,
      starts_at = s, ends_at = e, description = nullif(btrim(p ->> 'description'), ''), updated_at = public.app_now()
     where id = p_id and status = 'live';
    if not found then raise exception 'no such mixer' using errcode = 'P0002'; end if;
    insert into public.mixer_log (mixer_id, actor, action, at) values (id_, me, 'edited', public.app_now());
  end if;
  for c in select * from jsonb_array_elements(p -> 'classes') loop
    i := i + 1;
    begin
      if c ? 'id' and (c ->> 'id') is not null then
        update public.mixer_classes set name = btrim(c ->> 'name'), price_kobo = (c ->> 'price_kobo')::int,
          places = (c ->> 'places')::int, places_men = (c ->> 'places_men')::int, places_women = (c ->> 'places_women')::int,
          perks = coalesce(array(select btrim(x) from jsonb_array_elements_text(c -> 'perks') x), '{}'),
          vip_see = coalesce((c ->> 'vip_see')::boolean, false), vip_sit = coalesce((c ->> 'vip_sit')::boolean, false),
          position = i
         where id = (c ->> 'id')::uuid and mixer_id = id_;
        if not found then raise exception 'no such class' using errcode = 'P0002'; end if;
        keep := keep || (c ->> 'id')::uuid;
      else
        insert into public.mixer_classes (mixer_id, name, price_kobo, places, places_men, places_women, perks, vip_see, vip_sit, position)
        values (id_, btrim(c ->> 'name'), (c ->> 'price_kobo')::int, (c ->> 'places')::int, (c ->> 'places_men')::int,
                (c ->> 'places_women')::int,
                coalesce(array(select btrim(x) from jsonb_array_elements_text(c -> 'perks') x), '{}'),
                coalesce((c ->> 'vip_see')::boolean, false), coalesce((c ->> 'vip_sit')::boolean, false), i)
        returning array_append(keep, id) into keep;
      end if;
    exception when check_violation or not_null_violation or invalid_text_representation then
      raise exception 'check the ticket classes' using errcode = '23514';
    end;
  end loop;
  if exists (select 1 from public.mixer_classes x, unnest(x.perks) perk where x.mixer_id = id_ and char_length(perk) not between 1 and 80) then
    raise exception 'check the ticket classes' using errcode = '23514';
  end if;
  delete from public.mixer_classes where mixer_id = id_ and not (id = any (keep));
  return id_;
end $$;

create or replace function public.admin_cancel_mixer(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.require_admin();
begin
  if coalesce(btrim(p_reason), '') = '' then raise exception 'give a reason' using errcode = '23514'; end if;
  update public.mixers set status = 'cancelled', updated_at = public.app_now() where id = p_id and status = 'live';
  if not found then raise exception 'no such mixer' using errcode = 'P0002'; end if;
  insert into public.mixer_log (mixer_id, actor, action, reason, at) values (p_id, me, 'cancelled', btrim(p_reason), public.app_now());
end $$;

create or replace function public.admin_mixers()
returns table (id uuid, name text, venue text, starts_at timestamptz, ends_at timestamptz, status text, sold int, places int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
  select m.id, m.name, m.venue, m.starts_at, m.ends_at, m.status, 0,
         (select coalesce(sum(coalesce(c.places, c.places_men + c.places_women)), 0)::int from public.mixer_classes c where c.mixer_id = m.id)
    from public.mixers m order by m.starts_at desc;
end $$;

-- Members: upcoming mixers in my city, cheapest class first in price.
create or replace function public.mixers_on()
returns table (id uuid, name text, venue text, area_name text, starts_at timestamptz, ends_at timestamptz, from_kobo int)
language sql stable security definer set search_path = public as $$
  select m.id, m.name, m.venue, a.name, m.starts_at, m.ends_at,
         (select min(c.price_kobo) from public.mixer_classes c where c.mixer_id = m.id)
  from public.mixers m
  join public.areas a on a.id = m.area_id
  join public.profiles me on me.id = auth.uid()
  where public.can_see_people(auth.uid())
    and m.status = 'live' and m.ends_at > public.app_now() and a.city_id = me.city_id
  order by m.starts_at, m.id
$$;

-- A mixer's classes for a member: what they pay, and whether they can buy, from their side of a balanced
-- class. (Task 3 replaces this with real counts once tickets exist.)
create or replace function public.mixer_detail(p_id uuid)
returns table (class_id uuid, class_name text, price_kobo int, amount_kobo int, perks text[], vip_see boolean,
               vip_sit boolean, state text)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.price_kobo, public.checkout_amount(c.price_kobo), c.perks, c.vip_see, c.vip_sit, 'available'
  from public.mixer_classes c
  join public.mixers m on m.id = c.mixer_id
  where c.mixer_id = p_id and m.status = 'live' and public.can_see_people(auth.uid())
  order by c.position
$$;

revoke execute on function public.admin_save_mixer(uuid, jsonb), public.admin_cancel_mixer(uuid, text),
  public.admin_mixers(), public.mixers_on(), public.mixer_detail(uuid), public.checkout_amount(int) from public, anon;
grant execute on function public.admin_save_mixer(uuid, jsonb), public.admin_cancel_mixer(uuid, text),
  public.admin_mixers(), public.mixers_on(), public.mixer_detail(uuid), public.checkout_amount(int) to authenticated;
