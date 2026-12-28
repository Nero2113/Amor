-- Final review fixes for the organiser features.
--
-- 1. A banned or suspended organiser can't sell tickets (payouts_ready now also asks helper_blocked, and every
--    ticket list, checkout and Pay for me hold asks payouts_ready), run their events (can_run_event: not them, and not
--    their team, while they're blocked) or be found: their events leave What's on and their page shows nothing.
--    Nothing is cancelled, so lifting the ban or the end of a suspension brings it all back. helper_blocked is
--    can_attend's test, except that an organiser with no dating profile isn't blocked.
-- 2. Pay for me: the payment splits to the organiser's payouts account as it is when the payer starts paying, not as
--    it was when the place was held (up to 24 hours earlier), and an organiser who can't sell any more can't be paid.
--
-- Each function is as in its latest migration (named above it), with only the new check added.

-- As in 20261228000001_organiser_payouts.sql, and the organiser isn't banned or suspended.
create or replace function public.payouts_ready(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_organiser(p_user) and not public.helper_blocked(p_user)
     and exists (select 1 from public.organiser_payouts where user_id = p_user)
$$;

-- As in 20261228000007_door_team.sql, and nobody, the organiser included, while they're banned or suspended; a
-- blocked organiser's team does nothing either (as while the organiser isn't approved).
create or replace function public.can_run_event(p_event uuid, p_user uuid, p_need text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_need in ('scan', 'edit', 'stats'), false) and exists (
    select 1 from public.events e
     where e.id = p_event and public.is_organiser(e.organiser) and not public.helper_blocked(e.organiser)
       and (e.organiser = p_user
            or (not public.helper_blocked(p_user)
                and exists (select 1 from public.organiser_team t where t.organiser = e.organiser and t.member = p_user
                              and (t.role = 'cohost' or p_need = 'scan')))))
$$;

-- As in 20261222000017_event_details.sql, without a banned or suspended organiser's events.
create or replace function public.whats_on()
returns table (id uuid, name text, venue text, area_name text, starts_at timestamptz, ends_at timestamptz, link text,
               description text, organiser text, can_check_in boolean,
               category text, price_naira int, dress_code text, age_min int, age_max int, capacity int)
language sql stable security definer set search_path = public as $$
  select e.id, e.name, e.venue, a.name, e.starts_at, e.ends_at, e.link, e.description, o.organisation,
    public.app_now() between e.starts_at - interval '1 hour' and e.ends_at + interval '1 hour',
    e.category, e.price_naira, e.dress_code, e.age_min, e.age_max, e.capacity
  from public.events e
  join public.areas a on a.id = e.area_id
  join public.organisers o on o.user_id = e.organiser and o.status = 'approved'
  join public.profiles me on me.id = auth.uid()
  where public.can_see_people(auth.uid()) and not public.helper_blocked(e.organiser)
    and e.status = 'live' and e.ends_at > public.app_now() and a.city_id = me.city_id
  order by e.starts_at, e.id
$$;

-- As in 20261228000010_organiser_pages.sql: no page (not found) while the organiser is banned or suspended.
create or replace function public.organiser_page(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'slug', o.slug,
    'organisation', o.organisation,
    'mine', o.user_id = auth.uid(),
    'following', exists (select 1 from public.organiser_follows f where f.organiser = o.user_id and f.member = auth.uid()),
    'followers', (select case when count(*) >= 10 then count(*) end from public.organiser_follows f where f.organiser = o.user_id),
    'upcoming', coalesce((select jsonb_agg(to_jsonb(w) order by w.starts_at, w.id)
                            from public.whats_on() w join public.events e on e.id = w.id
                           where e.organiser = o.user_id), '[]'::jsonb),
    'past', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'starts_at', x.starts_at) order by x.starts_at desc)
                        from (select e.name, e.starts_at from public.events e
                               where e.organiser = o.user_id and e.status = 'live' and e.ends_at <= public.app_now()
                               order by e.starts_at desc limit 10) x), '[]'::jsonb))
  from public.organisers o
  where o.slug = p_slug and o.status = 'approved' and public.can_see_people(auth.uid()) and not public.helper_blocked(o.user_id)
$$;

-- As in 20261228000010_organiser_pages.sql: no link to a page that isn't there.
create or replace function public.event_organiser_slug(p_event uuid) returns text
language sql stable security definer set search_path = public as $$
  select o.slug from public.events e join public.organisers o on o.user_id = e.organiser and o.status = 'approved'
   where e.id = p_event and public.can_see_people(auth.uid()) and not public.helper_blocked(o.user_id)
$$;

-- As in 20261228000009_event_stats.sql, but an organiser event's split goes to the organiser's payouts account as it
-- is now (saved on the request too), and the payer can't pay once the organiser can't sell.
create or replace function public.start_pay_request_checkout(p_token text, p_email text)
returns table (reference text, price_kobo int, fee_kobo int, amount_kobo int, subaccount text, amor_charge_kobo int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  r public.pay_requests;
  ref text := 'amor_' || replace(gen_random_uuid()::text, '-', '');
  email text := lower(btrim(coalesce(p_email, '')));
  sub text;
begin
  if char_length(email) > 254 or email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'check the email' using errcode = '23514';
  end if;
  select * into r from public.pay_requests x where x.token = p_token for update;
  if not found or public.pay_request_status(r) <> 'open' then raise exception 'this request has ended' using errcode = 'P0002'; end if;
  if r.kind = 'event' then
    select o.subaccount into sub from public.events e join public.organiser_payouts o on o.user_id = e.organiser
     where e.id = r.target_id and public.payouts_ready(e.organiser);
    if sub is null then raise exception 'this request has ended' using errcode = 'P0002'; end if;
    update public.pay_requests x set subaccount = sub where x.id = r.id;
    r.subaccount := sub;
  end if;
  if (select count(*) from public.payments x where x.pay_request_id = r.id
       and x.created_at > public.app_now() - interval '15 minutes') >= 5 then
    raise exception 'slow down' using errcode = 'P0004';
  end if;
  insert into public.payments (reference, user_id, kind, ticket_id, event_ticket_id, mixer_name, class_name, price_kobo,
                               fee_kobo, amount_kobo, organiser_kobo, amor_kobo, subaccount, status, created_at, pay_request_id,
                               event_id, event_type_id)
  values (ref, r.requester, case r.kind when 'event' then 'event_ticket' else 'mixer_ticket' end,
          case when r.kind = 'mixer' then r.ticket_id end, case when r.kind = 'event' then r.ticket_id end,
          r.item_name, r.ticket_name, r.price_kobo, r.fee_kobo, r.amount_kobo, r.organiser_kobo, r.amor_kobo, r.subaccount,
          'initiated', public.app_now(), r.id,
          case when r.kind = 'event' then r.target_id end, case when r.kind = 'event' then r.type_id end);
  update public.pay_requests x set payer_email_hash = public.email_hash(email) where x.id = r.id;
  return query select ref, r.price_kobo, r.fee_kobo, r.amount_kobo, r.subaccount,
                      case when r.kind = 'event' then r.amor_kobo + r.fee_kobo end;
end $$;
