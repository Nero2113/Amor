-- Chat & dates revamp (2026-12-22 spec, §4): every step of a date plan appears in the chat as a
-- 'date' message, so both people see it live (it travels over the chat's existing live
-- connection) and it stays in the conversation's history. Written only by this trigger.

alter table public.messages
  add column date_plan_id uuid references public.date_plans (id) on delete cascade,
  add column date_event text check (date_event in ('proposed', 'set', 'changed', 'cancelled', 'lapsed'));
alter table public.messages drop constraint messages_kind_check;
alter table public.messages add constraint messages_kind_check check (kind in ('text', 'voice', 'date'));
alter table public.messages drop constraint messages_check;
alter table public.messages add constraint messages_check check (
     (kind = 'text' and body is not null and voice_path is null and date_plan_id is null)
  or (kind = 'voice' and voice_path is not null and voice_seconds is not null and date_plan_id is null)
  or (kind = 'date' and body is not null and date_plan_id is not null and date_event is not null));

-- "Sat 5 Dec, 6:00pm" in Lagos time.
create or replace function public.lagos_label(t timestamptz) returns text
language sql immutable as $$
  select to_char(t at time zone 'Africa/Lagos', 'Dy FMDD Mon, FMHH12:MI') ||
         lower(to_char(t at time zone 'Africa/Lagos', 'am'))
$$;

create or replace function public.post_date_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ev text;
  actor uuid;
  pair uuid[];
  spot text;
  body text;
  at_time timestamptz;
begin
  select array[m.user_a, m.user_b] into pair from public.matches m where m.id = new.match_id;
  select s.name into spot from public.spots s where s.id = new.spot_id;
  if tg_op = 'INSERT' then
    if new.status <> 'proposed' then return new; end if;
    ev := 'proposed';
    body := '🍽️ Date suggested: ' || spot;
  elsif new.status = 'set' and old.status <> 'set' then
    ev := 'set';
    select t.starts_at into at_time from public.date_plan_times t where t.plan_id = new.id and t.position = new.chosen;
    body := '✅ Date set: ' || spot || coalesce(', ' || public.lagos_label(at_time), '');
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    ev := 'cancelled';
    body := '❌ Date cancelled: ' || spot;
  elsif new.status = 'lapsed' and old.status <> 'lapsed' then
    ev := 'lapsed';
    body := '⌛ Date suggestion expired: ' || spot;
  elsif new.spot_id is distinct from old.spot_id then
    ev := 'changed';
    body := '✏️ Date changed: ' || spot;
  else
    return new;
  end if;
  -- Whoever acted, if it was one of the pair; otherwise (a scheduled job) the proposer.
  actor := case when auth.uid() = any (pair) then auth.uid() else new.proposer end;
  insert into public.messages (match_id, sender, kind, body, date_plan_id, date_event, created_at)
  values (new.match_id, actor, 'date', body, new.id, ev, clock_timestamp());
  return new;
end $$;
revoke execute on function public.post_date_message() from public, anon, authenticated;

create trigger date_plans_post_message after insert or update on public.date_plans
  for each row execute function public.post_date_message();
