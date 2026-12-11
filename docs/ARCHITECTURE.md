# Amor — Architecture

> Status: **Draft for approval (Phase 0)**

## 1. Stack at a glance

| Layer | Choice | Why |
|---|---|---|
| Frontend + server code | **Next.js (App Router, TypeScript)** | One codebase for the website and the app. Server rendering for SEO. Largest React hiring pool in Nigeria. |
| Database, auth, realtime, file storage | **Supabase** (Postgres), **EU region (project `amor`, eu-west-1 Ireland)** | Real SQL for matching. Row-Level Security lets the **database itself** enforce rules. Built-in realtime chat. |
| Where rules live | **In the database**: Postgres Row-Level Security (RLS) policies + SQL functions | Even a bug in the app or a hand-crafted API call can't bypass "unverified users see nothing". |
| Background jobs | **Supabase pg_cron** (scheduled SQL) + **Edge Functions** (small server functions); jobs that need the Storage API are **protected app routes** called on a schedule | Runs every minute on the free tier, for 72h expiry, end-of-date check-in, daily Top Picks. The 14-day erasure (Phase 2) is `POST /api/jobs/erase-accounts` with a secret, called daily (Vercel Cron, or pg_cron + pg_net) |
| Hosting | **Vercel (free tier)** for Next.js, **Supabase (free tier)** for data | $0 while building. **Must move to Supabase Pro before real users** (free has no backups and pauses when idle). |
| Identity verification | **Dojah** (NIN + liveness selfie; passport later) | Owner's choice |
| Login codes | **Email 6-digit code** (Supabase Auth) now; **Termii SMS** via a Supabase "Send SMS" auth hook later, if wanted | Owner decision (2026-11-28): email first, SMS deferred |
| Payments | **Paystack** (signed webhooks, subscriptions) | Owner's choice |
| Push | **Web Push** (VAPID) from Edge Functions | Free |
| Testing | **Vitest** (unit), **pgTAP** (database rule tests), **Playwright** (browser) | See §6 |
| Analytics | Umami, self-hosted, Phase 8 | Privacy-friendly |

### New concepts, in plain words
- **Row-Level Security (RLS):** rules attached to each database table that say *which rows a given logged-in user may see or change*. If the rule says "only verified users may read profiles", the database returns nothing to an unverified user, whatever the app asks.
- **SQL function (RPC):** a small program stored in the database, e.g. `like_user(target, note)`. It checks the daily limit, records the like and creates a match if it's mutual, all in one step so nothing half-happens.
- **Webhook:** a message another company's server sends to ours when something happens ("payment succeeded"). We check its signature (a secret-based stamp) so nobody can fake one.
- **Background job / cron:** code that runs on a timer rather than when a user clicks, e.g. "every minute, expire matches older than 72h with no messages".
- **Edge Function:** a small piece of server code hosted by Supabase. We use these to talk to Dojah, Termii and Paystack with secret keys the browser never sees.

## 2. How a request flows

```mermaid
flowchart LR
  subgraph Phone/Desktop browser
    W[Website amor.example]
    A[PWA app.amor.example]
  end
  subgraph Vercel
    N[Next.js<br/>pages + server actions]
  end
  subgraph Supabase EU
    AU[Auth<br/>email code]
    DB[(Postgres<br/>RLS + SQL functions)]
    RT[Realtime<br/>chat]
    ST[Storage<br/>photos, voice]
    EF[Edge Functions]
    CR[pg_cron jobs]
  end
  DJ[Dojah]
  TM[Termii SMS]
  PS[Paystack]

  W --> N
  A --> N
  A <-->|live messages| RT
  N --> AU
  N --> DB
  N -->|cleaned photos, checked audio| ST
  A -->|1-hour signed links| ST
  SC[Daily scheduler] -->|erase-accounts job + secret| N
  AU -.->|later: send SMS hook| EF -.-> TM
  N -->|start verification| EF --> DJ
  DJ -->|signed result webhook| EF --> DB
  PS -->|signed payment webhook| EF --> DB
  CR --> DB
  CR --> EF
```

**Domains:** one Next.js project. `src/proxy.ts` (Next 16's name for middleware) looks at the hostname: `amor.example` serves the `(site)` route group as-is, and `app.amor.example` is rewritten into the internal `src/app/app/` segment (so `/discover` there renders `src/app/app/(tabs)/discover`). Locally: `localhost:3000` (site) and `app.localhost:3000` (app).

## 3. Folder structure (as built at the end of Phase 2)

```
amor/
├─ design/                   # THE DESIGN (source of truth): amor.fig + build scripts + PNG exports
├─ docs/                     # spec, architecture, threat model, plans, research, how-it-works
├─ src/
│  ├─ proxy.ts               # host routing (website vs app) + session refresh + members-only pages
│  ├─ content/               # site.json, app.json: copy shared by design scripts and pages
│  ├─ app/
│  │  ├─ globals.css, tokens.css, wave.css   # theme, generated tokens, page-change wave
│  │  ├─ (site)/             # marketing website pages
│  │  └─ app/                # the product (app host)
│  │     ├─ sign-in/         #   email + 6-digit code
│  │     ├─ onboarding/      #   8 steps: consent, about, area, verify, photos, prompts, voice, review
│  │     ├─ (tabs)/          #   discover, likes, chats, profile, settings (+ design sample pages)
│  │     ├─ people/[id]/     #   another member's profile (full screen)
│  │     └─ api/jobs/        #   erase-accounts (scheduled, secret-protected)
│  ├─ components/
│  │  ├─ ui/                 # design system: Button, AppNav, PageTransition (doodle wave)…
│  │  ├─ site/, auth/, onboarding/, photos/, voice/, profile/, settings/, discover/
│  └─ lib/
│     ├─ auth/               # access rules, safe next-path, sign-in actions
│     ├─ onboarding/, photos/, voice/, profile/, settings/   # server actions + data loaders
│     ├─ jobs/               # job secret check
│     ├─ routing/            # resolveHostRoute, toPublicAppPath
│     └─ supabase/           # browser, server, proxy-session, admin (jobs only) clients
├─ supabase/
│  ├─ migrations/            # SQL: tables, RLS, column grants, storage rules, functions
│  ├─ tests/                 # pgTAP database tests
│  └─ test-support/          # test-only Supabase stand-in (local runs only)
├─ public/                   # sw.js, icons/, patterns/, samples/ (scenery only)
├─ scripts/                  # db-test.sh, make-pattern.mjs, make-wave.mjs, supabase-cloud.mjs…
├─ tests/
│  ├─ unit/                  # Vitest
│  └─ e2e/                   # Playwright (360×800, 390×844, 1440×900, plus a "gate" project)
├─ .github/workflows/ci.yml
└─ .env.example
```

## 4. Data model

All tables have RLS on. "Verified" means `profiles.verification_status = 'verified'` and not banned/paused/deleted. *(P#) = phase it arrives in.*

### Identity & accounts (P2)
| Table | Key columns | Notes |
|---|---|---|
| `profiles` | `id` (= auth user), `first_name`, `dob`, `gender`, `interested_in[]`, `city_id`, `area_id`, `onboarding_step`, `status` (`onboarding`/`active`/`paused`/`pending_deletion`/`banned`), `verification_status`, `deletion_requested_at`, `status_before_deletion` | Members write their own name and birthday during onboarding (18+ checked by trigger); once verification is on, the verified NIN record will be checked against them. **Other members can read only** `id`, `first_name`, `gender`, `interested_in`, `city_id`, `area_id`, `status`, `verification_status` (column grants); age via `person_age()`, own private fields via `my_profile()`. Status changes are limited to the ones the app offers (trigger). |
| `identity_verifications` | `id`, `user_id`, `method` (`nin`/`passport`), `id_hash` (HMAC), `status` (`pending`/`passed`/`failed`/`manual_review`/`approved`/`rejected`), `match_score`, `reason_codes`, `attempt_date` | **No raw NIN.** Not readable by users at all, only by service role + moderators via an audited function |
| `verification_review_media` | `verification_id`, `storage_path`, `expires_at` (≤7 days) | Encrypted private bucket. Deleted by cron. |
| `banned_identities` | `id_hash` PK, `banned_at`, `reason`, `action_id` | Checked at verification |
| `identity_access_log` | `actor_id`, `action`, `verification_id`, `at` | Every moderator view of identity data |
| `user_roles` | `user_id`, `role` (`moderator`/`admin`/`venue_admin`/`event_organiser`) | |
| `cities`, `areas` | `active` flag on cities | Lagos active at launch; `elsewhere` for the waitlist. Phase 3 adds area centre points, Island/Mainland side and travel times (see `docs/research/LOCATION_AND_MAPS.md`) |
| `consents` | `user_id`, `terms_version`, `privacy_version`, `accepted_at` | NDPA record of what each member agreed to (P2) |
| `city_waitlist` | `user_id`, `city_name` | |

### Profile content (P2, P5)
| Table | Notes |
|---|---|
| `photos` | `user_id`, `position` 1–6 (frame; 1 = main), `storage_path` (must be in the owner's folder), `width`, `height`, `crop_x`, `crop_y`, `crop_zoom`. Files: private `photos` bucket, WebP only, re-encoded by the server with metadata stripped |
| `voice_intros` | `user_id`, `storage_path` (owner's folder), `duration_s` ≤30. Files: private `voice` bucket, WebM/Ogg/MP4 audio only, checked by signature on the server |
| `prompts` / `prompt_answers` | 3 answers per profile |
| `tastes` / `profile_tastes` | The loves / can't-stand list (stable slug ids) and each member's picks: 3–5 loves, 0–5 can't-stands, written only by `save_tastes`; readable under the profile visibility rules |
| `messages` | Chat messages (text ≤ 1000 chars, or a voice note ≤ 60 s) with safety flags. Written only by the server through `send_message`; readable by the two people while `chat_visible` (not expired, partner around or erased). Live through Supabase Realtime |
| `blocks` | Who blocked whom; both people vanish from each other everywhere (P4) |
| `reports` / `report_context` | A member's report (reason, note; urgent for threats and under-18) and its frozen copy of up to 30 messages (voice notes copied to the private `reports` bucket). Kept after erasure until resolved, forever if banned. Staff-only reads (P4) |
| `staff` | Moderators and admins (added with `scripts/add-staff.mjs`) (P4) |
| `moderation_actions` / `appeals` | Every warn / suspend / ban / dismiss / lift with its reason and who did it; one appeal per ban, decided by a different staff member (P4) |
| `banned_emails` | Emails that can't sign up again (survive erasure); the NIN hash goes on `banned_identities` once verification is on (P4) |
| `push_subscriptions` / `push_log` / `chat_presence` | A member's devices for web push, what was sent, and which chat they have open (so it doesn't also buzz) (P4) |
| `expiry_warnings_sent` | Who already got the "12 hours left" push for a match (P4) |
| `values_questions` / `values_options` / `values_fit` / `values_answers` | P5 (built). Five questions with weights, their answers, the fit table (0–1 for each pair of answers) and each member's `answer` + `dealbreaker`. Written only by `save_values`; members read only their own answers. `compatibility()`, `compat_why()` and `dealbreaker_clash()` work it out inside the database |
| `profile_traits` / `my_type` | P5 (built). About me (height band, build, style, ≤3 personality) and My Type (any number per list, plus loves). Owner-only reads; others see height, style and personality through `public_traits()` under the profile visibility rules; build and My Type never leave the database. Written by `save_traits` / `save_my_type`; `fits_type()` is internal |
| `discovery_prefs` | `age_min`, `age_max` (P3); kids / goals filters in P5. No area filter: closeness shapes the order (owner, 2026-11-30) |
| `notification_prefs`, `push_subscriptions` | |

### Discover & matching (P3, P5)
| Table | Notes |
|---|---|
| `swipes` | `from_id`, `to_id`, `kind` (`like`/`pass`), `super` (P5: a Super Like is a like with `super = true`), `note` (1–140), `created_at`, `rewound_at`, `seq`. Primary key (`from_id`,`to_id`). Members read only their own outgoing swipes; writes only via `like_user` / `pass_user` / `rewind_pass`. |
| `daily_usage` | `user_id`, `day` (Lagos date), `likes` (≤50), `rewinds` (≤3), `super_likes` (≤1, P5; written only by `super_like_user`) |
| `spots` / `taste_spot_kinds` / `taste_avoid_kinds` | P6A. Public date spots (name, kind, address, neighbourhood, map position, source Overture or admin, active). Members read active spots only; writes only through the venue-admin functions. Which loves point to which kinds, and which can't-stands steer away. `suggest_spots()` ranks them for a chat |
| `date_plans` / `date_plan_times` | P6A. A chat's date plan (proposer, spot, status proposed/set/cancelled/lapsed/replaced, the picked time, `spot_changed`) and its 1–3 times. One active per match. Written only by `propose_date`, `pick_date_time`, `cancel_date`; read through `my_date_plan()` (and `my_kept_dates()` for the person who blocked). Deleted 30 days after |
| `date_pushes` / `date_checkins` | P6A. Which reminders, "Home safe?" and spot-changed pushes were sent (once each), and the answers to "Home safe?" |
| `spot_flags` / `spot_changes` | P6A. Members' "Closed or wrong?" flags, and the log of every venue-admin change (before/after, reason) |
| `report_date_context` | P6A. A report's copy of the latest date plan with that person (staff-only) |
| `top_picks` | P5. `viewer`, `day`, `target`, `position`: today's picks, chosen by `my_top_picks()` on the first Discover visit of the Lagos day (5, or 10 on Fridays). No member access; `discover_deck` leaves today's picks out. Both read cards through the internal `deck_rows()` |
| `matches` | `id`, `user_a` < `user_b` (unique pair → exactly one match; set to null when that member is erased, so the other sees "Deleted member"), `created_at`, `seen_by_a`, `seen_by_b` (P3); `first_message_at` (stops the 72-hour clock), `expired_at` (P4) |
| `blocks` | `blocker_id`, `blocked_id` |

### Chat & safety (P4)
| Table | Notes |
|---|---|
| `messages` | `match_id`, `sender_id`, `kind` (`text`/`voice`/`game`), `body`, `voice_path`, `safety_tags[]` |
| `reports` | `reporter_id`, `reported_id`, `match_id`, `message_id`, `reason`, `priority` (`normal`/`urgent`), `status`, `due_at` |
| `moderation_actions` | `report_id`, `moderator_id`, `target_id`, `action` (`warn`/`suspend`/`ban`), `until`, `notes` |
| `ban_appeals` | One per ban, reviewer ≠ banning moderator |

### Real life & payments (P6, P7)
| Table | Notes |
|---|---|
| `availability` | `user_id`, `match_id`, `slot` (time range) |
| `venues`, `date_suggestions` | Venue admin manages venues |
| `shared_dates` | `user_id`, `match_id`, `place_text`, `starts_at`, `ends_at`, `checkin_sent_at`, `checked_in_at` |
| `organisers` / `organiser_log` | P6B. Applications and approved organisers (name, organisation, phone, https link, status pending/approved/declined/removed, reason), and the log of every decision. Written only by `apply_organiser` and the admin functions |
| `events` / `event_log` | P6B. An organiser's event (venue, neighbourhood, start/end, https link, 6-character `code` unique among live events, status live/cancelled), and the log of new codes, cancels and check-in removals. Written only by the `organiser_*` and `admin_*` functions; members read through `whats_on()` |
| `checkins` / `checkin_tries` | P6B. Who checked in where (`event_id`, `user_id`, `at`; **no location columns, by design**), and wrong tries (10 an hour). Never readable by organisers; used only by `both_at()` and the after-the-event count |
| `date_night_pushes` | P6B. Who got Friday's "Date night is on" (once per Friday) |
| `mixers` / `mixer_classes` / `mixer_log` | P6C. Amor's mixers (venue, neighbourhood, start/end, status, `changed_at`) and their ticket classes (`price_kobo`, `places` or `places_men`/`places_women`, perks, `vip_see`, `vip_sit`). Admin-only writes, logged |
| `tickets` / `waitlist` / `sit_requests` / `mixer_pushes` | P6C. Tickets (held / expired / paid / removed / refunded, `qr_token`, `show_to_vip`, `scanned_at`, `change_refund_until`; one held-or-paid per member per mixer), the waitlist and its 24-hour offers, VIP sit-with requests (yes / no / pending), and which mixer pushes were sent |
| `mixer_photos` | P6C. Up to 6 pictures per mixer (`storage_path` in the private `mixer-photos` bucket, size, position; the first is the cover). Admin-only writes; members read through `mixer_photos()`, links signed by the server |
| `paystack_events` | P6C. Every Paystack event applied (primary key), so a repeat changes nothing |
| `mixer_registrations` | (superseded by the P6C tables above; not built) `capacity`, `price_kobo`, gender balance. Registrations: `status` (`offered`/`paid`/`waitlisted`/`expired`). |
| `payments` | P6C. `reference` unique, the ticket, price, fee and amount in kobo, status (initiated / paid / mismatch / refund_pending / refund_sent / refunded / refund_failed), Paystack's id. `user_id` is set to empty when an account is erased (records kept). Earlier note: `paystack_events(event_id unique)` makes webhooks apply exactly once. |
| `plus_memberships` | P7A. Each member's Plus: `ends_at`, `auto_renew`, Paystack's reusable card token (server-only, forgotten on cancel, ban, suspension or deletion), `card_label`, `grace_until`, `last_attempt_at`, `cancelled_at`. Extended only by `apply_payment` for `payments.kind` 'plus_month' / 'plus_renewal' |
| `weekly_usage` / `boosts` | P7A. Plus Super Likes and Boosts used per Lagos week (Monday start); running Boosts (30 minutes) |
| `cities` / `city_aliases` / `city_launches` / `city_open_pushes` | P7B. Amor cities (`active` = open), what people type for each ("fct", "ph"...), when an admin opened a city, and the one opening push per waiting member (`sent_at` once sent) |
| `city_moves` | P7B. Requests to move city (to city and area, note, status pending / approved / declined / cancelled, reason, who decided); one open request per member. Members use `request_city_move` / `cancel_city_move` / `my_city_move`; staff `admin_city_moves` / `admin_decide_move` |

## 5. Key rules and where they are enforced

| Rule | Enforced by |
|---|---|
| Unverified users can't see anyone (switch on) | RLS on every people-facing table and on storage: `can_see_people(auth.uid())` and `is_visible_profile(id)`, both reading the `app_settings.require_verification` switch |
| Only what the app shows is readable | Column grants on `profiles`; `person_age()` returns age only; `my_profile()` for your own row |
| 18+ only; onboarding can't finish without consent, 3 prompts, 2 photos | Profile triggers (`enforce_profile_rules`, `check_profile_onboarding`); only allowed status changes (`check_profile_settings`) |
| Members write only their own files; nobody reads private files except visible people | Storage policies on the owner's folder; reads through 1-hour signed links |
| Delete: hidden now, undo for 14 days, then erased (banned NIN hash kept) | `check_profile_settings` (server clock), `accounts_due_for_erasure()` + `erase_account()` (service role only), daily erase-accounts job (files via the Storage API first) |
| One NIN = one account; banned NINs rejected | Unique index on `identity_verifications.id_hash` (passed rows) + `banned_identities` check inside the verification function |
| Mutual like → exactly one match | `like_user()` function + unique (`user_a`,`user_b`) |
| Who can appear in the deck, and who can be liked | One shared rule, `is_deck_candidate(viewer, target)`; `discover_deck()` orders note-likes first, then trip minutes + a daily shuffle |
| Nobody sees who liked them (free) | RLS on `swipes` (own outgoing only); only note-likes surface, as the note on a deck card |
| Chat only between matched, unblocked users | RLS on `messages` + realtime authorisation |
| 72h expiry | pg_cron every minute: `status='expired'` where `expires_at < now()` and `first_message_at is null` |
| Daily limits | Counters inside `like_user()`, in the same transaction |
| Payments credited once | P6C: `POST /api/paystack/webhook` in the app (approach A, owners pick; replaces the planned Edge Function): HMAC-SHA512 signature, then Paystacks verify API, then `apply_payment` (unique `paystack_events.event_key`, one payment per reference, exact amount and NGN) |
| Closed cities hidden both ways; matches always see each other | `can_see_people` / `is_visible_profile` (city must be open), plus `is_my_match` inside `can_view_person` for profile, photos, voice, prompts, loves, age (P7B) |
| Members can't change their own city once onboarded | `protect_profile_city` trigger; moves through `city_moves` and staff (P7B) |

## 6. Testing strategy

- **pgTAP** tests: locally `pnpm db:test` runs them against a throwaway PostgreSQL with a small test-only stand-in for Supabase's `auth.uid()` and roles (the full Supabase Docker stack can't be downloaded in the build environment); **CI runs the same tests on the real Supabase stack** (`supabase test db`).
- **Vitest** for pure logic: compatibility %, safety patterns, opener templates, overlap finding.
- **Playwright** for ⭐ browser flows at 360×800, 390×844, 1440×900, with screenshots. Dojah/Paystack/Termii are replaced by **local fake servers** that mimic their sandbox responses (no real NINs or faces ever), plus manual runs against the real sandboxes once keys exist.
- **Controllable clock:** time-based SQL uses `app_now()`, which tests can override, so the 72h expiry is tested without waiting 3 days.
- **CI:** GitHub Actions runs everything on every push.
