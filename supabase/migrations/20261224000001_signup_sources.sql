-- Sign-up sources (owner, 2026-12-24): which post, creator or flyer brought each new member, from the
-- `?from=` (or utm) tag on the link they followed. One tag per member (the first one wins), deleted
-- with the account. Members can only record their own; only admins can see the totals.
create table public.signup_sources (
  user_id uuid primary key references auth.users (id) on delete cascade,
  source text not null check (source ~ '^[a-z0-9._-]{1,64}$'),
  created_at timestamptz not null default now()
);
alter table public.signup_sources enable row level security;
revoke all on public.signup_sources from anon, authenticated;

create or replace function public.record_signup_source(src text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if src is null or src !~ '^[a-z0-9._-]{1,64}$' then
    raise exception 'not a valid source tag' using errcode = '23514';
  end if;
  insert into public.signup_sources (user_id, source) values (me, src) on conflict (user_id) do nothing;
end $$;

-- For each tag: sign-ups in the last `days` days (all time when null), and how many of those
-- members have finished their profile (no longer onboarding).
create or replace function public.admin_signup_sources(days int)
returns table (source text, signups int, finished int, last_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  return query
  select s.source,
         count(*)::int,
         count(*) filter (where p.status is not null and p.status <> 'onboarding')::int,
         max(s.created_at)
    from public.signup_sources s
    left join public.profiles p on p.id = s.user_id
   where days is null or s.created_at >= now() - make_interval(days => days)
   group by s.source
   order by count(*) desc, s.source;
end $$;

revoke execute on function public.record_signup_source(text), public.admin_signup_sources(int) from public, anon;
grant execute on function public.record_signup_source(text), public.admin_signup_sources(int) to authenticated;

-- "Download my data" includes the member's own tag (NDPA). The existing export is kept unchanged as
-- my_data_export_core; the public function adds the tag to it.
alter function public.my_data_export() rename to my_data_export_core;
revoke execute on function public.my_data_export_core() from public, anon, authenticated;
create function public.my_data_export() returns jsonb
language sql stable security definer set search_path = public as $$
  select public.my_data_export_core()
    || jsonb_build_object('signup_source',
         (select s.source from public.signup_sources s where s.user_id = auth.uid()));
$$;
revoke execute on function public.my_data_export() from public, anon;
grant execute on function public.my_data_export() to authenticated;
