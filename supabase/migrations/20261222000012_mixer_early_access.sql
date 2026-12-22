-- Mixer early access (Amor Plus, owner 2026-12-22): a new mixer is on sale to Plus members as soon as
-- it's listed and to everyone 24 hours later. Mixers listed before this stay on sale to all.

alter table public.mixers add column general_sale_at timestamptz;
update public.mixers set general_sale_at = created_at;
alter table public.mixers alter column general_sale_at set not null;

create or replace function public.set_general_sale() returns trigger
language plpgsql as $$
begin
  -- Staff and test fixtures may set it; otherwise 24 hours after listing.
  new.general_sale_at := coalesce(new.general_sale_at, coalesce(new.created_at, public.app_now()) + interval '24 hours');
  return new;
end $$;
create trigger mixers_general_sale before insert on public.mixers
  for each row execute function public.set_general_sale();

create or replace function public.start_checkout(p_class uuid)
returns table (reference text, ticket_id uuid, price_kobo int, fee_kobo int, amount_kobo int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  c public.mixer_classes;
  m public.mixers;
  s text;
  offer_until timestamptz;
  t uuid;
  ref text := 'amor_' || replace(gen_random_uuid()::text, '-', '');
  amt int;
begin
  if me is null or not public.can_see_people(me) then raise exception 'can''t buy tickets' using errcode = '42501'; end if;
  select * into c from public.mixer_classes x where x.id = p_class and not x.archived;
  if not found then raise exception 'no such ticket' using errcode = 'P0002'; end if;
  select * into m from public.mixers x where x.id = c.mixer_id;
  if m.status <> 'live' or m.starts_at <= public.app_now() then raise exception 'not on sale' using errcode = 'P0002'; end if;
  -- Early access (Amor Plus, 2026-12-22): everyone else waits for the general sale.
  if m.general_sale_at > public.app_now() and not public.is_plus(me) then
    raise exception 'on sale to Amor Plus first' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('mixer_class:' || p_class::text));
  update public.tickets x set status = 'expired'
   where x.mixer_id = m.id and x.user_id = me and x.status = 'held' and x.held_until <= public.app_now();
  if exists (select 1 from public.tickets x where x.mixer_id = m.id and x.user_id = me and x.status in ('held', 'paid')) then
    raise exception 'you already have a ticket' using errcode = 'P0001';
  end if;
  s := public.my_side(p_class, me);
  select w.offered_until into offer_until from public.waitlist w
   where w.class_id = p_class and w.user_id = me and w.status = 'offered' and w.offered_until > public.app_now();
  if offer_until is null and (public.class_free(p_class, s) <= 0 or public.class_has_queue(p_class, s)) then
    raise exception 'full' using errcode = 'P0002';
  end if;
  insert into public.tickets (mixer_id, class_id, user_id, side, status, held_until, created_at)
  values (m.id, p_class, me, (select gender from public.profiles where id = me), 'held',
          coalesce(offer_until, public.app_now() + interval '15 minutes'), public.app_now())
  returning id into t;
  amt := public.checkout_amount(c.price_kobo);
  insert into public.payments (reference, user_id, ticket_id, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status, created_at)
  values (ref, me, t, m.name, c.name, c.price_kobo, amt - c.price_kobo, amt, 'initiated', public.app_now());
  return query select ref, t, c.price_kobo, amt - c.price_kobo, amt;
end $$;

-- When a live mixer opens to everyone (the mixer page shows Plus early access until then).
create or replace function public.mixer_general_sale(p_id uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select m.general_sale_at from public.mixers m where m.id = p_id and m.status = 'live'
$$;
revoke execute on function public.mixer_general_sale(uuid) from public, anon;
grant execute on function public.mixer_general_sale(uuid) to authenticated;
