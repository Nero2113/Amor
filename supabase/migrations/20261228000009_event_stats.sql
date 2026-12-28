-- Organiser features, task 7: how each event did. The organiser and their co-hosts (can_run_event 'stats') see page
-- views, tickets sold by type, the organiser's earnings, check-ins and matches made. Counts only: never who.

create table public.event_views (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,   -- the Lagos day
  primary key (event_id, user_id, day)
);
create index event_views_user on public.event_views (user_id);
alter table public.event_views enable row level security;   -- functions only
revoke all on public.event_views from anon, authenticated;

-- Member: I opened this event's page. Counted once a day; anything else is ignored.
create or replace function public.note_event_view(p_event uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.event_views (event_id, user_id, day)
  select e.id, p.id, public.lagos_today() from public.events e, public.profiles p
   where e.id = p_event and e.status = 'live' and p.id = auth.uid()
  on conflict do nothing
$$;

-- Organiser or co-host: an event's numbers. 42501 not yours.
--   views         member-days
--   types         [{name, sold}]: paid tickets of each type on sale (or removed after selling)
--   earnings_kobo the organiser's 90% of payments still paid (not refunded or waiting to be)
--   checkins      null until the event ends, as organiser_events() has it: a live count would show who just arrived
--   matches       matches made between two people who checked in, from the start until 7 days after the end;
--                 null until at least 5 people have checked in
create or replace function public.event_stats(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e public.events;
  came int;
begin
  if not public.can_run_event(p_event, auth.uid(), 'stats') then
    raise exception 'not your event' using errcode = '42501';
  end if;
  select * into e from public.events where id = p_event;
  select count(*) into came from public.checkins c where c.event_id = p_event;
  return jsonb_build_object(
    'views', (select count(*) from public.event_views v where v.event_id = p_event),
    'types', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'sold', x.sold) order by x.position, x.name)
      from (select k.name, k.position, k.archived,
                   (select count(*) from public.event_tickets t where t.type_id = k.id and t.status = 'paid') as sold
              from public.event_ticket_types k where k.event_id = p_event) x
     where not x.archived or x.sold > 0), '[]'::jsonb),
    'earnings_kobo', (select coalesce(sum(p.organiser_kobo), 0) from public.payments p
      join public.event_tickets t on t.id = p.event_ticket_id
     where t.event_id = p_event and p.kind = 'event_ticket' and p.status = 'paid'),
    'checkins', case when e.ends_at <= public.app_now() then came end,
    'matches', case when came >= 5 then (select count(*) from public.matches m
      where m.created_at >= e.starts_at and m.created_at <= e.ends_at + interval '7 days'
        and exists (select 1 from public.checkins c where c.event_id = p_event and c.user_id = m.user_a)
        and exists (select 1 from public.checkins c where c.event_id = p_event and c.user_id = m.user_b)) end);
end $$;

revoke execute on function public.note_event_view(uuid), public.event_stats(uuid) from public, anon;
grant execute on function public.note_event_view(uuid), public.event_stats(uuid) to authenticated;
