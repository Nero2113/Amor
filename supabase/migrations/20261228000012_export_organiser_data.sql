-- Organiser features, task 9 (wrap-up):
--   1. "Download my data" includes what the organiser features hold about you.
--   2. Staff see whether an organiser has set up payouts (yes or no, never the bank details).
--   3. New-event pushes are claimed at most 500 at a time: the API returns at most 1,000 rows, so claiming
--      everything at once could lose some.

-- The latest export (20261224000001: the core export plus the sign-up tag) with only additions. Yours only, and about
-- other people nothing but your own team's first names.
create or replace function public.my_data_export() returns jsonb
language sql stable security definer set search_path = public as $$
  select public.my_data_export_core()
    || jsonb_build_object('signup_source',
         (select s.source from public.signup_sources s where s.user_id = auth.uid()))
    || jsonb_build_object(
      'payout_details', (select jsonb_build_object('bank_name', x.bank_name, 'account_name', x.account_name, 'last4', x.last4)
          from public.organiser_payouts x where x.user_id = auth.uid()),
      'event_tickets', coalesce((select jsonb_agg(jsonb_build_object('event', e.name, 'type', k.name, 'status', t.status,
            'starts_at', e.starts_at, 'held_at', t.created_at, 'paid_at', t.paid_at, 'scanned_at', t.scanned_at) order by t.created_at)
          from public.event_tickets t
          join public.events e on e.id = t.event_id
          join public.event_ticket_types k on k.id = t.type_id
         where t.user_id = auth.uid()), '[]'),
      -- Requests you made. Never who paid.
      'pay_requests', coalesce((select jsonb_agg(jsonb_build_object('for', x.kind, 'item', x.item_name, 'status', x.status,
            'asked_at', x.created_at, 'expires_at', x.expires_at, 'paid_at', x.paid_at) order by x.created_at)
          from public.pay_requests x where x.requester = auth.uid()), '[]'),
      'team_memberships', coalesce((select jsonb_agg(jsonb_build_object('organisation', o.organisation, 'role', t.role,
            'added_at', t.added_at) order by t.added_at)
          from public.organiser_team t join public.organisers o on o.user_id = t.organiser
         where t.member = auth.uid()), '[]'),
      'my_team', coalesce((select jsonb_agg(jsonb_build_object('first_name', p.first_name, 'role', t.role,
            'added_at', t.added_at) order by t.added_at)
          from public.organiser_team t left join public.profiles p on p.id = t.member
         where t.organiser = auth.uid()), '[]'),
      'followed_organisers', coalesce((select jsonb_agg(o.organisation order by f.created_at)
          from public.organiser_follows f join public.organisers o on o.user_id = f.organiser
         where f.member = auth.uid()), '[]'),
      'event_views', coalesce((select jsonb_agg(jsonb_build_object('event', e.name, 'day', v.day) order by v.day, e.name)
          from public.event_views v join public.events e on e.id = v.event_id
         where v.user_id = auth.uid()), '[]')
    );
$$;

-- Admins: the organisers who have set up payouts.
create function public.admin_payouts_ready() returns table (user_id uuid)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query select p.user_id from public.organiser_payouts p;
end $$;
revoke execute on function public.admin_payouts_ready() from public, anon;
grant execute on function public.admin_payouts_ready() to authenticated;

-- As 20261228000010, but at most 500 pushes a call: the job calls again while it gets 500. Rows that will never be
-- sent are dropped first, so fewer than 500 back means nothing is left to send. A follower's rows for one organiser
-- are claimed together, so the push still names the soonest event.
create or replace function public.organiser_pushes_due()
returns table (user_id uuid, event_id uuid, event_name text, organisation text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  delete from public.organiser_pushes q
   where not exists (select 1
      from public.events e
      join public.organisers o on o.user_id = e.organiser and o.status = 'approved'
      join public.organiser_follows f on f.organiser = e.organiser and f.member = q.user_id
     where e.id = q.event_id and e.status = 'live' and e.ends_at > public.app_now()
       and (f.last_pushed_at is null or f.last_pushed_at <= public.app_now() - interval '24 hours'));
  return query
  with claim as (
    select distinct e.organiser, q.user_id
      from public.organiser_pushes q join public.events e on e.id = q.event_id
     order by e.organiser, q.user_id
     limit 500
  ),
  taken as (
    delete from public.organiser_pushes q using public.events e, claim c
     where e.id = q.event_id and e.organiser = c.organiser and q.user_id = c.user_id
    returning e.organiser, q.user_id, e.id as event_id, e.name, e.starts_at
  ),
  soonest as (
    select distinct on (t.organiser, t.user_id) t.organiser, t.user_id, t.event_id, t.name, o.organisation
      from taken t join public.organisers o on o.user_id = t.organiser
     order by t.organiser, t.user_id, t.starts_at, t.event_id
  ),
  sent as (
    update public.organiser_follows f set last_pushed_at = public.app_now()
      from soonest s
     where f.organiser = s.organiser and f.member = s.user_id
       and (f.last_pushed_at is null or f.last_pushed_at <= public.app_now() - interval '24 hours')
    returning f.organiser, f.member
  )
  select s.user_id, s.event_id, s.name, s.organisation
    from soonest s join sent on sent.organiser = s.organiser and sent.member = s.user_id;
end $$;
