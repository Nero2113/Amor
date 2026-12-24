-- Launch prep: fixes from the security review of chats and moderation.
-- 1. A banned or suspended staff member isn't staff. Nobody decides their own appeal, or the appeal of someone
--    they reported or are matched with (the same independence rule as reports).
-- 2. The report queue leaves out reports a moderator mustn't handle (about them, by them, about their match).
-- 3. Members can't ask about anyone else's standing (can_see_people / is_visible_profile called directly).
-- 4. No "12 hours left" push for a match whose chat is hidden (a suspended or banned partner).
-- 5. A banned Gmail address can't come back with dots or a +tag.
-- 6. At most 20 messages a minute from one person.
-- 7. "Download my data" names only matches you can still see; ended ones are counted, with no names or times,
--    so it never reveals who blocked you or whose account was banned.

create or replace function public.is_staff(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null
     and exists (select 1 from public.staff where user_id = uid and role in ('moderator', 'admin'))
     and not exists (select 1 from public.profiles p where p.id = uid
                      and (p.status in ('banned', 'pending_deletion')
                           or (p.suspended_until is not null and p.suspended_until > public.app_now())))
$$;

create or replace function public.mod_decide_appeal(p_appeal uuid, p_decision text, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.require_staff();
  x public.appeals;
  banned_by uuid;
begin
  select * into x from public.appeals where id = p_appeal and status = 'open';
  if x.id is null then raise exception 'no open appeal' using errcode = 'P0002'; end if;
  select staff_id into banned_by from public.moderation_actions where id = x.ban_action_id;
  if banned_by = me then raise exception 'a different moderator decides appeals' using errcode = 'P0003'; end if;
  -- Nobody decides their own appeal, or one for someone they reported or are matched with.
  if x.member = me then raise exception 'not your own appeal' using errcode = '42501'; end if;
  if exists (select 1 from public.moderation_actions a join public.reports r on r.id = a.report_id
              where a.id = x.ban_action_id and r.reporter = me)
     or exists (select 1 from public.matches m
                 where m.user_a = least(me, x.member) and m.user_b = greatest(me, x.member)) then
    raise exception 'someone else must handle this one' using errcode = 'P0003';
  end if;
  if p_decision not in ('upheld', 'lifted') then raise exception 'uphold or lift' using errcode = '23514'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'give a reason' using errcode = '23514'; end if;
  update public.appeals set status = p_decision, decided_by = me, decided_at = public.app_now(),
                            decision_reason = btrim(p_reason)
   where id = x.id;
  if p_decision = 'lifted' then
    update public.profiles set status = 'active' where id = x.member and status = 'banned';
    delete from public.banned_emails where email = (select lower(email) from auth.users where id = x.member);
    delete from public.banned_identities where id_hash in (
      select v.id_hash from public.identity_verifications v where v.user_id = x.member);
    insert into public.moderation_actions (target, staff_id, action, reason)
    values (x.member, me, 'lift', btrim(p_reason));
  end if;
end $$;

create or replace function public.mod_queue()
returns table (report_id uuid, reported_id uuid, reported_name text, reason text, urgent boolean,
               created_at timestamptz, due_at timestamptz, overdue boolean, earlier_reports int)
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.require_staff();
begin
  return query
  select r.id, r.reported, coalesce(p.first_name, 'Deleted member'), r.reason, r.urgent, r.created_at,
         r.created_at + case when r.urgent then interval '1 hour' else interval '24 hours' end,
         public.app_now() > r.created_at + case when r.urgent then interval '1 hour' else interval '24 hours' end,
         (select count(*)::int from public.reports o where o.reported = r.reported and o.id <> r.id)
  from public.reports r
  left join public.profiles p on p.id = r.reported
  where r.status = 'open'
    -- Reports a moderator mustn't handle (about them, by them, or about their match) aren't shown to them.
    and r.reported <> me and r.reporter is distinct from me
    and not exists (select 1 from public.matches m
                     where m.user_a = least(me, r.reported) and m.user_b = greatest(me, r.reported))
  order by r.urgent desc, r.created_at;
end $$;

-- Members can't call these about anyone; the database's own functions (which run as the owner) still can.
revoke execute on function public.can_see_people(uuid), public.is_visible_profile(uuid) from public, anon, authenticated;
-- The one direct use was the spots rule, which only ever asks about the reader themselves.
create or replace function public.i_can_see_people() returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_see_people(auth.uid())
$$;
revoke execute on function public.i_can_see_people() from public, anon;
grant execute on function public.i_can_see_people() to authenticated;


create or replace function public.send_message(p_sender uuid, p_match uuid, p_kind text, p_body text,
  p_voice_path text, p_voice_seconds int, p_flags text[]) returns public.messages
language plpgsql security definer set search_path = public as $$
declare
  r public.messages;
  other uuid;
begin
  select case when m.user_a = p_sender then m.user_b else m.user_a end into other
    from public.matches m where m.id = p_match and p_sender in (m.user_a, m.user_b);
  if other is null or not public.chat_visible(p_match, p_sender) then
    raise exception 'not available' using errcode = 'P0002';
  end if;
  -- At most 20 messages a minute from one person, so nobody can flood a chat (and the other phone).
  if (select count(*) from public.messages x
       where x.sender = p_sender and x.created_at > public.app_now() - interval '1 minute') >= 20 then
    raise exception 'slow down' using errcode = 'P0001';
  end if;
  insert into public.messages (match_id, sender, kind, body, voice_path, voice_seconds, flags, created_at)
  values (p_match, p_sender, p_kind, nullif(p_body, ''), p_voice_path, p_voice_seconds,
          coalesce(p_flags, '{}'), public.app_now())
  returning * into r;
  update public.matches set first_message_at = coalesce(first_message_at, r.created_at) where id = p_match;
  return r;
end $$;

-- The spots rule asks only about the reader.
drop policy "members read active spots" on public.spots;
create policy "members read active spots" on public.spots for select to authenticated
  using (active and public.i_can_see_people());

create or replace function public.matches_needing_warning()
returns table (match_id uuid, user_id uuid, other_name text, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, u.uid, o.first_name, m.created_at + interval '72 hours'
  from public.matches m
  cross join lateral (values (m.user_a, m.user_b), (m.user_b, m.user_a)) as u(uid, other)
  join public.profiles o on o.id = u.other
  where m.expired_at is null and m.first_message_at is null
    and u.uid is not null
    and m.created_at > public.app_now() - interval '72 hours'
    and m.created_at <= public.app_now() - interval '60 hours'
    and not exists (select 1 from public.expiry_warnings_sent w where w.match_id = m.id and w.user_id = u.uid)
    and public.chat_visible(m.id, u.uid)
$$;

-- An email address in the form a ban compares: lower case, trimmed, and for Gmail without dots or a +tag.
create or replace function public.canonical_email(e text) returns text
language sql immutable as $$
  select case when split_part(x, '@', 2) in ('gmail.com', 'googlemail.com')
              then replace(split_part(split_part(x, '@', 1), '+', 1), '.', '') || '@gmail.com'
              else x end
  from (select lower(btrim(coalesce(e, ''))) as x) t
$$;

create or replace function public.email_refused(p_email text) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from public.banned_emails b where public.canonical_email(b.email) = public.canonical_email(p_email))
     and not exists (select 1 from auth.users u where lower(btrim(u.email)) = lower(btrim(p_email)))
$$;

create or replace function public.refuse_banned_email() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if exists (select 1 from auth.users u join public.banned_emails b
                 on public.canonical_email(b.email) = public.canonical_email(u.email)
              where u.id = new.id) then
    raise exception 'this email can''t be used on Amor' using errcode = '23514';
  end if;
  return new;
end $$;

create or replace function public.my_data_export() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first' using errcode = '42501'; end if;
  return jsonb_build_object(
    'exported_at', public.app_now(),
    'account', (select jsonb_build_object('email', u.email, 'created_at', u.created_at) from auth.users u where u.id = me),
    'profile', (select to_jsonb(p) - 'id' || jsonb_build_object('city', c.name, 'area', a.name)
                  from public.profiles p join public.cities c on c.id = p.city_id
                  left join public.areas a on a.id = p.area_id where p.id = me),
    'consents', (select to_jsonb(x) - 'user_id' from public.consents x where x.user_id = me),
    'prompts', coalesce((select jsonb_agg(jsonb_build_object('position', x.position, 'prompt', pr.text, 'answer', x.answer) order by x.position)
                  from public.prompt_answers x join public.prompts pr on pr.id = x.prompt_id where x.user_id = me), '[]'),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('position', x.position, 'file', x.storage_path, 'added_at', x.created_at) order by x.position)
                  from public.photos x where x.user_id = me), '[]'),
    'voice_intro', (select jsonb_build_object('file', x.storage_path, 'seconds', x.duration_s, 'added_at', x.created_at)
                  from public.voice_intros x where x.user_id = me),
    'loves_and_cant_stands', coalesce((select jsonb_agg(jsonb_build_object('taste', t.label, 'kind', x.kind))
                  from public.profile_tastes x join public.tastes t on t.id = x.taste_id where x.user_id = me), '[]'),
    'values_answers', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.values_answers x where x.user_id = me), '[]'),
    'about_me', (select to_jsonb(x) - 'user_id' from public.profile_traits x where x.user_id = me),
    'my_type', (select to_jsonb(x) - 'user_id' from public.my_type x where x.user_id = me),
    'discovery_filters', (select to_jsonb(x) - 'user_id' from public.discovery_prefs x where x.user_id = me),
    'notification_settings', (select to_jsonb(x) - 'user_id' from public.notification_prefs x where x.user_id = me),
    'push_devices', (select count(*) from public.push_subscriptions x where x.user_id = me),
    'likes_and_passes_you_made', coalesce((select jsonb_agg(jsonb_build_object('kind', x.kind, 'note', x.note, 'at', x.created_at,
                  'rewound_at', x.rewound_at) order by x.created_at) from public.swipes x where x.from_id = me), '[]'),
    'matches', coalesce((select jsonb_agg(jsonb_build_object('with', o.first_name, 'matched_at', m.created_at,
                  'first_message_at', m.first_message_at) order by m.created_at)
                  from public.matches m
                  left join public.profiles o on o.id = case when m.user_a = me then m.user_b else m.user_a end
                  where me in (m.user_a, m.user_b) and public.chat_visible(m.id, me)), '[]'),
    -- Ended matches only as a number: names and times could show who blocked you or was banned.
    'past_matches', (select count(*) from public.matches m
                  where me in (m.user_a, m.user_b) and not public.chat_visible(m.id, me)),
    'messages_you_sent', coalesce((select jsonb_agg(jsonb_build_object('kind', x.kind, 'text', x.body, 'voice_file', x.voice_path,
                  'at', x.created_at) order by x.created_at) from public.messages x where x.sender = me), '[]'),
    'date_plans', coalesce((select jsonb_agg(jsonb_build_object('spot', s.name, 'status', d.status, 'proposed_by_you', d.proposer = me,
                  'times', (select jsonb_agg(jsonb_build_object('starts_at', t.starts_at, 'ends_at', t.ends_at) order by t.position)
                            from public.date_plan_times t where t.plan_id = d.id), 'created_at', d.created_at))
                  from public.date_plans d join public.matches m on m.id = d.match_id join public.spots s on s.id = d.spot_id
                  where me in (m.user_a, m.user_b) and public.chat_visible(m.id, me)), '[]'),
    'event_check_ins', coalesce((select jsonb_agg(jsonb_build_object('event', e.name, 'at', x.at))
                  from public.checkins x join public.events e on e.id = x.event_id where x.user_id = me), '[]'),
    'mixer_tickets', coalesce((select jsonb_agg(jsonb_build_object('mixer', mx.name, 'class', c.name, 'status', t.status,
                  'shown_to_vip_guests', t.show_to_vip, 'checked_in_at', t.scanned_at, 'bought_at', t.paid_at))
                  from public.tickets t join public.mixers mx on mx.id = t.mixer_id join public.mixer_classes c on c.id = t.class_id
                  where t.user_id = me), '[]'),
    'payments', coalesce((select jsonb_agg(jsonb_build_object('reference', x.reference, 'for', x.kind, 'item', x.mixer_name,
                  'price_kobo', x.price_kobo, 'fee_kobo', x.fee_kobo, 'status', x.status, 'at', x.created_at) order by x.created_at)
                  from public.payments x where x.user_id = me), '[]'),
    'plus', (select jsonb_build_object('ends_at', x.ends_at, 'auto_renew', x.auto_renew, 'card_label', x.card_label,
                  'grace_until', x.grace_until) from public.plus_memberships x where x.user_id = me),
    'reports_you_made', coalesce((select jsonb_agg(jsonb_build_object('reason', x.reason, 'note', x.note, 'status', x.status,
                  'at', x.created_at)) from public.reports x where x.reporter = me), '[]'),
    'people_you_blocked', coalesce((select jsonb_agg(jsonb_build_object('name', o.first_name, 'at', b.created_at))
                  from public.blocks b join public.profiles o on o.id = b.blocked where b.blocker = me), '[]'),
    'city_waitlist', (select to_jsonb(x) - 'user_id' from public.city_waitlist x where x.user_id = me),
    'city_moves', coalesce((select jsonb_agg(jsonb_build_object('to_city', x.to_city, 'status', x.status, 'reason', x.reason,
                  'note', x.note, 'at', x.created_at)) from public.city_moves x where x.user_id = me), '[]'),
    'organiser', (select to_jsonb(x) - 'user_id' - 'decided_by' from public.organisers x where x.user_id = me),
    'appeals', coalesce((select jsonb_agg(jsonb_build_object('text', x.body, 'status', x.status, 'at', x.created_at,
                  'decision', x.decision_reason)) from public.appeals x where x.member = me), '[]')
  );
end $$;
