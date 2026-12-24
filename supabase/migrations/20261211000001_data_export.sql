-- Launch prep: "Download my data" (NDPA right of access). One member-only function returning everything Amor holds
-- about the caller, and nothing private about anyone else: other people appear by first name only, and only the
-- messages you sent are included. Never the Plus card token.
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
                  'first_message_at', m.first_message_at, 'expired_at', m.expired_at) order by m.created_at)
                  from public.matches m
                  left join public.profiles o on o.id = case when m.user_a = me then m.user_b else m.user_a end
                  where me in (m.user_a, m.user_b)), '[]'),
    'messages_you_sent', coalesce((select jsonb_agg(jsonb_build_object('kind', x.kind, 'text', x.body, 'voice_file', x.voice_path,
                  'at', x.created_at) order by x.created_at) from public.messages x where x.sender = me), '[]'),
    'date_plans', coalesce((select jsonb_agg(jsonb_build_object('spot', s.name, 'status', d.status, 'proposed_by_you', d.proposer = me,
                  'times', (select jsonb_agg(jsonb_build_object('starts_at', t.starts_at, 'ends_at', t.ends_at) order by t.position)
                            from public.date_plan_times t where t.plan_id = d.id), 'created_at', d.created_at))
                  from public.date_plans d join public.matches m on m.id = d.match_id join public.spots s on s.id = d.spot_id
                  where me in (m.user_a, m.user_b)), '[]'),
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
revoke execute on function public.my_data_export() from public, anon;
grant execute on function public.my_data_export() to authenticated;
