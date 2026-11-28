# Amor — Architecture

> Status: **Draft for approval (Phase 0)**

## 1. Stack at a glance

| Layer | Choice | Why |
|---|---|---|
| Frontend + server code | **Next.js (App Router, TypeScript)** | One codebase for the website and the app. Server rendering for SEO. Largest React hiring pool in Nigeria. |
| Database, auth, realtime, file storage | **Supabase** (Postgres), **EU region (project `amor`, eu-west-1 Ireland)** | Real SQL for matching. Row-Level Security lets the **database itself** enforce rules. Built-in realtime chat. |
| Where rules live | **In the database**: Postgres Row-Level Security (RLS) policies + SQL functions | Even a bug in the app or a hand-crafted API call can't bypass "unverified users see nothing". |
| Background jobs | **Supabase pg_cron** (scheduled SQL) + **Edge Functions** (small server functions) | Runs every minute on the free tier, for 72h expiry, end-of-date check-in, 14-day erasure, daily Top Picks |
| Hosting | **Vercel (free tier)** for Next.js, **Supabase (free tier)** for data | $0 while building. **Must move to Supabase Pro before real users** (free has no backups and pauses when idle). |
| Identity verification | **Dojah** (NIN + liveness selfie; passport later) | Owner's choice |
| SMS (login codes) | **Termii** via a Supabase "Send SMS" auth hook | Nigerian, DND-bypass OTP route |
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
    AU[Auth<br/>phone OTP]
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
  A -->|signed upload URLs| ST
  AU -->|send SMS hook| EF --> TM
  N -->|start verification| EF --> DJ
  DJ -->|signed result webhook| EF --> DB
  PS -->|signed payment webhook| EF --> DB
  CR --> DB
  CR --> EF
```

**Domains:** one Next.js project. `src/proxy.ts` (Next 16's name for middleware) looks at the hostname: `amor.example` serves the `(site)` route group as-is, and `app.amor.example` is rewritten into the internal `src/app/app/` segment (so `/discover` there renders `src/app/app/(tabs)/discover`). Locally: `localhost:3000` (site) and `app.localhost:3000` (app).

## 3. Folder structure (as built at the end of Phase 1)

```
amor/
├─ design/                   # THE DESIGN (source of truth): amor.fig + build scripts + PNG exports
│  ├─ amor.fig               #   OpenPencil/Figma-compatible design file
│  ├─ scripts/*.js           #   build tokens, components, every screen (Figma Plugin API)
│  ├─ build.sh, tokens.sh    #   pnpm design:build / pnpm design:tokens
│  └─ icon.svg               #   app icon source
├─ docs/                     # spec, architecture, threat model, plans, how-it-works
├─ src/
│  ├─ proxy.ts               # host routing (website vs app)
│  ├─ content/               # site.json, app.json — copy shared by design scripts and pages
│  ├─ app/
│  │  ├─ globals.css         # Tailwind theme + text styles; imports tokens.css
│  │  ├─ tokens.css          # GENERATED from design/amor.fig
│  │  ├─ (site)/             # marketing website pages
│  │  └─ app/                # the product (app host): welcome, (tabs)/…, offline, manifest, design gallery
│  │                         # (admin)/ arrives with moderation in Phase 4
│  ├─ components/
│  │  ├─ ui/                 # design system: Button, Input, Badge, ProfileCard, ChatBubble, AppNav…
│  │  ├─ site/               # website header/menu/footer/blocks
│  │  └─ app/                # app-only client pieces (service worker registration…)
│  └─ lib/
│     ├─ routing/            # resolveHostRoute, toPublicAppPath
│     ├─ site/               # appUrl
│     └─ supabase/           # browser + server clients
│     # safety/, compatibility/, openers/ arrive in Phases 4–5
├─ supabase/
│  ├─ config.jsonc
│  ├─ migrations/            # SQL: tables, RLS policies, functions, cron jobs
│  ├─ tests/                 # pgTAP database tests
│  └─ test-support/          # test-only Supabase auth stand-in (local runs only)
├─ public/                   # sw.js (service worker), icons/
├─ scripts/                  # db-test.sh, make-icons.mjs
├─ tests/
│  ├─ unit/                  # Vitest
│  └─ e2e/                   # Playwright (360×800, 390×844, 1440×900)
├─ .github/workflows/ci.yml
└─ .env.example
```

## 4. Data model

All tables have RLS on. "Verified" means `profiles.verification_status = 'verified'` and not banned/paused/deleted. *(P#) = phase it arrives in.*

### Identity & accounts (P2)
| Table | Key columns | Notes |
|---|---|---|
| `profiles` | `id` (= auth user), `first_name`, `dob`, `gender`, `interested_in[]`, `city_id`, `area_id`, `height_cm`, `relationship_goal`, `kids`, `status` (`onboarding`/`active`/`paused`/`pending_deletion`/`banned`), `verification_status`, `deletion_requested_at` | `first_name` and `dob` are written **only** by the verification function |
| `identity_verifications` | `id`, `user_id`, `method` (`nin`/`passport`), `id_hash` (HMAC), `status` (`pending`/`passed`/`failed`/`manual_review`/`approved`/`rejected`), `match_score`, `reason_codes`, `attempt_date` | **No raw NIN.** Not readable by users at all, only by service role + moderators via an audited function |
| `verification_review_media` | `verification_id`, `storage_path`, `expires_at` (≤7 days) | Encrypted private bucket. Deleted by cron. |
| `banned_identities` | `id_hash` PK, `banned_at`, `reason`, `action_id` | Checked at verification |
| `identity_access_log` | `actor_id`, `action`, `verification_id`, `at` | Every moderator view of identity data |
| `user_roles` | `user_id`, `role` (`moderator`/`admin`/`venue_admin`/`event_organiser`) | |
| `cities`, `areas` | `active` flag on cities | Lagos active at launch |
| `city_waitlist` | `user_id`, `city_name` | |

### Profile content (P2, P5)
| Table | Notes |
|---|---|
| `photos` | `user_id`, `position` 1–6, `storage_path`, `face_checked` |
| `voice_intros` | `user_id`, `storage_path`, `duration_s` ≤30 |
| `prompts` / `prompt_answers` | 3 answers per profile |
| `values_questions` / `values_answers` | P5. `answer`, `is_dealbreaker` |
| `traits` / `profile_traits` / `type_preferences` | P5 My Type (about-me traits and wanted traits) |
| `discovery_prefs` | `age_min`, `age_max`, `area_ids[]`, `kids[]`, `goals[]` |
| `notification_prefs`, `push_subscriptions` | |

### Discover & matching (P3, P5)
| Table | Notes |
|---|---|
| `swipes` | `from_id`, `to_id`, `kind` (`like`/`pass`/`super`), `note`, `created_at`, `rewound_at`. Unique (`from_id`,`to_id`). |
| `daily_usage` | `user_id`, `day` (WAT), `likes`, `supers`, `rewinds` |
| `matches` | `id`, `user_a` < `user_b` (unique pair → exactly one match), `created_at`, `expires_at` (= +72h), `first_message_at`, `status` |
| `top_picks` | `user_id`, `day`, `pick_id`, `rank` |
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
| `events`, `event_checkins` | `code_hash`, `valid_from/until`. Check-ins: `event_id`, `user_id`, `at`. **No location columns, by design.** |
| `mixers`, `mixer_registrations` | `capacity`, `price_kobo`, gender balance. Registrations: `status` (`offered`/`paid`/`waitlisted`/`expired`). |
| `payments` | `reference` unique, `kind`, `amount_kobo`, `status`. `paystack_events(event_id unique)` makes webhooks apply exactly once. |
| `subscriptions`, `entitlements`, `super_like_credits`, `boosts` | P7 |

## 5. Key rules and where they are enforced

| Rule | Enforced by |
|---|---|
| Unverified users can't see anyone | RLS on every people-facing table: `is_active_verified(auth.uid())` |
| One NIN = one account; banned NINs rejected | Unique index on `identity_verifications.id_hash` (passed rows) + `banned_identities` check inside the verification function |
| Mutual like → exactly one match | `like_user()` function + unique (`user_a`,`user_b`) |
| Chat only between matched, unblocked users | RLS on `messages` + realtime authorisation |
| 72h expiry | pg_cron every minute: `status='expired'` where `expires_at < now()` and `first_message_at is null` |
| Daily limits | Counters inside `like_user()`, in the same transaction |
| Payments credited once | Unique `paystack_events.event_id` + signature check in the Edge Function |

## 6. Testing strategy

- **pgTAP** tests: locally `pnpm db:test` runs them against a throwaway PostgreSQL with a small test-only stand-in for Supabase's `auth.uid()` and roles (the full Supabase Docker stack can't be downloaded in the build environment); **CI runs the same tests on the real Supabase stack** (`supabase test db`).
- **Vitest** for pure logic: compatibility %, safety patterns, opener templates, overlap finding.
- **Playwright** for ⭐ browser flows at 360×800, 390×844, 1440×900, with screenshots. Dojah/Paystack/Termii are replaced by **local fake servers** that mimic their sandbox responses (no real NINs or faces ever), plus manual runs against the real sandboxes once keys exist.
- **Controllable clock:** time-based SQL uses `app_now()`, which tests can override, so the 72h expiry is tested without waiting 3 days.
- **CI:** GitHub Actions runs everything on every push.
