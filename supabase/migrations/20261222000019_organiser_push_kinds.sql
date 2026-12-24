-- Organiser Studio spec (2026-12-22): record organiser notices like every other push.
alter table public.push_log drop constraint push_log_kind_check;
alter table public.push_log add constraint push_log_kind_check
  check (kind in ('match', 'message', 'expiry', 'urgent_report', 'date', 'date_checkin', 'date_night', 'mixer_ticket',
                  'mixer_offer', 'mixer_offer_reminder', 'mixer_sit', 'mixer_sit_yes', 'mixer_changed', 'mixer_cancelled', 'mixer_day',
                  'plus_started', 'plus_renewed', 'plus_failed', 'plus_lapsed', 'plus_heads_up', 'plus_reminder',
                  'city_open', 'city_move', 'organiser_decision', 'event_media'));
