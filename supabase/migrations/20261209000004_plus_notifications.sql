-- Phase 7A, task 4: an "Amor Plus" notification switch (renewal reminders follow it; started, renewed, failed,
-- lapsed and the heads-up before a card renewal always go out), and the Plus push kinds.
alter table public.notification_prefs add column plus boolean not null default true;
alter table public.push_log drop constraint push_log_kind_check;
alter table public.push_log add constraint push_log_kind_check
  check (kind in ('match', 'message', 'expiry', 'urgent_report', 'date', 'date_checkin', 'date_night', 'mixer_ticket',
                  'mixer_offer', 'mixer_offer_reminder', 'mixer_sit', 'mixer_sit_yes', 'mixer_changed', 'mixer_cancelled', 'mixer_day',
                  'plus_started', 'plus_renewed', 'plus_failed', 'plus_lapsed', 'plus_heads_up', 'plus_reminder'));
