# Amor — Phase Plan

> Status: **Draft for approval (Phase 0)**. This is the overview. At the start of each phase I write a detailed task-by-task plan (`docs/plans/phase-N.md`, via `superpowers:writing-plans`) and show it to you before building.
> **Every phase (owner, 2026-12-02):** when features land, the clickable prototype is updated with them and republished to the same link (`design/prototype/README.md`).
> ⭐ = test-first (TDD: red → green → refactor, output shown) **and** browser-tested where user-facing, at 360×800, 390×844 and 1440×900, with screenshots.

## Before Phase 1 (end of Phase 0)
- [ ] You approve these docs (spec, architecture, threat model, plan, content drafts)
- [ ] You create the empty private GitHub repo `amor`; I attach it and push
- [ ] I show **2–3 brand directions** (frontend-design); you pick one
- [ ] **Your parallel admin tasks** (they block later phases):
  - Dojah account + **sandbox keys** (needed by Phase 2; live keys need CAC registration)
  - Termii account + sender ID / OTP route (Phase 2)
  - Supabase + Vercel free accounts (Phase 1)
  - Paystack account + test keys (Phase 6)

## Phase 1 — Foundation, design system, website
1. Next.js + TypeScript scaffold, ESLint/Prettier, Vitest, Playwright, `.env.example`, GitHub Actions CI, secret scanning
2. Host-based routing: `amor.example` → site, `app.amor.example` → app
3. Local Supabase (Docker) wired up, first empty migration, pgTAP runner
4. Design system: tokens (colour, type, spacing), Button, Input, ProfileCard, ChatBubble, BottomNav (mobile) / Sidebar (desktop). WCAG AA, keyboard, screen-reader labels, reduced motion.
5. Website pages: Home, How it works, Verification & safety, Real dates, Pricing, FAQ, Privacy (placeholder), Terms (placeholder), sign-up CTA
6. PWA: manifest, icons, installable, offline fallback page
- ⭐ All website pages render and all navigation works on mobile and desktop

🛑 Screenshots of every page, both viewports → approval

## Phase 2 — Sign-up, profiles, verification gate (re-scoped 2026-11-28)
Owner decisions: **email + 6-digit code login now** (SMS later); **NIN verification deferred**, behind the `REQUIRE_VERIFICATION` switch (off for testing).
1. Email one-time-code login (Supabase Auth): sign up, log in, log out, session in cookies, protected app routes
2. Consent screens (NDPA): terms + privacy acceptance; biometric consent screen built but only used once verification is on
3. Database: profiles, identity_verifications (NIN hash only), banned_identities, photos, prompts, areas, waitlist; RLS on every table
4. **Verification gate in the database**, controlled by `REQUIRE_VERIFICATION` (app_settings table): on = unverified users see nobody; off = onboarded users can see others
5. Verification step placeholder: "Verification is coming soon" screen when off; NIN/selfie screens + Dojah wired when the owner is ready
6. Profile builder: name, self-declared DOB (18+), gender, interested in, area, 2–6 photos (EXIF stripped), 3 prompts, optional 30s voice intro; "Not verified yet" vs Verified badge
7. Settings: pause, delete (hide now, erase after 14 days), notification preferences
- ⭐ With the switch ON: an unverified user cannot load any other profile (database + API + browser)
- ⭐ With the switch OFF: an onboarded user can see others, and profiles show "Not verified yet"
- ⭐ Under-18 date of birth is rejected (database + browser)
- ⭐ One NIN hash = one account; banned NIN hash rejected (database level, ready for Dojah)
- ⭐ Full sign-up (email code) → profile flow (browser, both viewports)
- Deferred to when the owner is ready: SMS login (Termii), Dojah NIN + selfie, manual review

🛑 Security review on identity data and auth → approval

## Phase 3 — Discover deck, likes, matches
0. **Closeness in the deck order (added 2026-11-29, refined 2026-11-30, see `docs/research/LOCATION_AND_MAPS.md`):** behind the scenes, ~60 Lagos neighbourhoods with centre points and travel times between them; people close to you come up more often (no separate "near you" section, no distance cut-off); cards show "Yaba · ~25 min away"; optional "use my location once to suggest my area" (on the phone, never stored). No GPS stored, no live location.
1. Deck query (eligibility, filters, exclusions, ordering: noted likes first)
2. `like_user` / `pass_user` / `rewind` functions with daily limits (50 likes, 3 rewinds)
3. Swipe UI: touch, buttons, ← → keys, reduced-motion fallback
4. Full-profile view on tap
5. Like with a note
6. "It's a match" moment
- ⭐ People close to you come up more often (others still appear); nobody's exact location can be worked out from what cards show
- ⭐ Mutual like → exactly one match; one-sided → none
- ⭐ Like with note appears first for the receiver
- ⭐ Passed/blocked/paused users never appear (rewind restores only the last passes, within the limit)
- ⭐ Swipe on mobile; buttons + keyboard on desktop (browser)

🛑 Approval

## Phase 4 — Chats, 72-hour rule, safety (= Lagos first version) — built 2026-11-30 (see `docs/superpowers/plans/2026-11-30-phase-4-chats-safety.md`)
1. Realtime chat (matched + unblocked only)
2. Voice notes (record, Opus compress, send, play)
3. Template openers
4. 72h expiry job with `app_now()` controllable clock, countdown UI, 12h-left push
5. Report & block (two-way vanish)
6. Money/off-app pattern warnings (English)
7. Moderation dashboard: queue, priorities, timers, chat context, warn/suspend/NIN ban, appeals
8. Web push setup
- ⭐ Chat only between matched users
- ⭐ Voice note sends and plays (browser)
- ⭐ No-message match expires at 72h; with a message it doesn't
- ⭐ Money warnings trigger on "send me ₦20k" / "what's your account number"
- ⭐ Block removes chat + profile both ways
- ⭐ NIN ban prevents re-sign-up (with verification switched off for now: the banned email can't sign up again; the NIN hash is added once verification is on)

🛑 Security review on chat + moderation, **launch-readiness checklist** for Lagos v1 → approval

## Phase 5 — Better matching — built 2026-12-01 (see `docs/superpowers/plans/2026-12-01-phase-5-better-matching.md`)
1. Values questions in onboarding + editable
2. Compatibility % (pure function + SQL), dealbreakers
3. My Type: trait lists, deck boost, "Your type" badge
4. Top Picks (5/day, 00:00 WAT refresh) before the regular deck
5. Super Like (1 free/day)
6. Quiet-chat game cards (after 24h of silence)
- ⭐ Compatibility % matches the formula for known examples (incl. the worked example)
- ⭐ Top Picks appear first and refresh daily
- ⭐ Free Super Like limit per day
- ⭐ My Type fits are boosted, nobody hidden
- ⭐ Quiet chat shows a game prompt (browser)

🛑 Approval

## Phase 6 — Real life (+ Paystack core) — split 2026-12-02 into 6A Plan a date (built, see `docs/superpowers/plans/2026-12-02-phase-6a-plan-a-date.md`), 6B Events and date night (built, see `docs/superpowers/plans/2026-12-03-phase-6b-events-date-night.md`), 6C Payments and mixers (built, see `docs/superpowers/plans/2026-12-07-phase-6c-payments-mixers.md`)
1. Availability + overlap finder, venue suggestions, venue admin
1a. **Date spots and the map (added 2026-11-29, see `docs/research/LOCATION_AND_MAPS.md`):** measure Lagos venue coverage in Foursquare Open Source Places, Overture Places and OpenStreetMap, then import the best into a PostGIS venues table (category, price band, vibe, safety) curated by the venue admin; spots in your area and fair "halfway" spots for a match; MapLibre map with OpenFreeMap tiles (self-hosted Protomaps Lagos extract as fallback); pins for date spots only, never people
2. Share-my-date: WhatsApp share link + single end-time check-in
3. Events with time-limited codes, check-ins (no coordinates), "You were both at…" for 14 days
4. Friday 7–11pm date night: +5 Top Picks, live online counter, themed games
5. **Paystack core:** signed webhook Edge Function, idempotent crediting, receipts
6. Mixers: listings, verified-only registration, capacity + waitlist + time-limited offers, ₦10,000 tickets, no refunds
- ⭐ Overlap finder returns correct slots
- ⭐ Suggested spots are in or near your area; halfway spots are fair to both people (neither trip much longer); no person is ever shown on the map
- ⭐ Share link has the right details; end-time check-in fires
- ⭐ "You were both at…" only for two co-attendees
- ⭐ No coordinates stored for check-ins
- ⭐ Payment webhook credits exactly once; unsigned/fake webhook rejected
- ⭐ Only verified members can register for mixers (browser)

🛑 Security/privacy review on location, share-my-date and payments → approval

## Phase 7 — Grow + Amor Plus — split 2026-12-09 into 7A Amor Plus (built, see `docs/superpowers/plans/2026-12-09-phase-7a-amor-plus.md`), 7B Abuja and Port Harcourt (built, see `docs/superpowers/plans/2026-12-10-phase-7b-cities.md`), 7C Passport (deferred by the owner, 2026-12-11)
1. Abuja + Port Harcourt: city switching, city decks, waitlist promotion (plus each city's areas, travel times and date spots)
2. Passport + selfie flow (Dojah) for Nigerians abroad
3. Amor Plus ₦6,000/mo via Paystack subscriptions: see who liked you, 5 Super Likes/week, 1 Boost/week. Cancel flow, receipts, history.
4. "Nothing free becomes paid" guard tests
- ⭐ Subscription webhooks unlock exactly once (no double credit on repeats)
- ⭐ Fake/unsigned webhook rejected
- ⭐ See-who-liked-you locked → unlocked after purchase
- ⭐ Passport flow (sandbox)
- ⭐ Safety tools available to non-paying users (browser)

🛑 Security review on payments → approval

## Phase 8 — Polish, performance, security, launch
1. Throttled-3G tests, Lighthouse (mobile + desktop), fix the biggest issues
2. Responsive sweep: 360, 390, 768, 1440
3. Accessibility pass
4. Full claude-security scan + fixes
5. Umami analytics (self-hosted)
6. Full ⭐ suite + browser tests re-run
7. Production deploy (**Supabase Pro + Vercel Pro required**: Vercel's free Hobby plan is non-commercial only), real domain, instructions
8. Final `HOW_AMOR_WORKS.md`

🛑 Launch checklist (incl. legal review, DPIA, Dojah live keys, **REQUIRE_VERIFICATION switched ON**, SMS login if wanted, real email sender (e.g. Resend), backups) → final approval
