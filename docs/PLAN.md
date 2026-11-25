# Amor — Phase Plan

> Status: **Draft for approval (Phase 0)**. This is the overview. At the start of each phase I write a detailed task-by-task plan (`docs/plans/phase-N.md`, via `superpowers:writing-plans`) and show it to you before building.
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

## Phase 2 — Sign-up, verification, profiles
1. Phone OTP login via Supabase Auth + Termii SMS hook (fake SMS server in tests)
2. Consent screens (NDPA, biometric consent naming Dojah + EU hosting)
3. Dojah NIN + selfie flow via Edge Function. Keyed NIN hash, selfie deletion, 3/day limit, manual-review request (7-day encrypted selfie hold)
4. RLS verification gate on every people-facing table
5. Duplicate-NIN and banned-NIN checks
6. Profile builder: 2–6 photos (face in main photo, EXIF stripped), prompts, optional 30s voice intro, details, area. Waitlist for non-Lagos.
7. Settings: pause, delete (hide now, erase after 14 days via cron), notification prefs
- ⭐ Unverified user can't load any other profile (API + browser)
- ⭐ Failed selfie match blocks access
- ⭐ Same NIN can't create two accounts
- ⭐ Banned NIN rejected
- ⭐ Full sign-up → verify → profile flow (browser, both viewports, sandbox/fake provider)

🛑 Security review (claude-security) on identity data → approval

## Phase 3 — Discover deck, likes, matches
1. Deck query (eligibility, filters, exclusions, ordering: noted likes first)
2. `like_user` / `pass_user` / `rewind` functions with daily limits (50 likes, 3 rewinds)
3. Swipe UI: touch, buttons, ← → keys, reduced-motion fallback
4. Full-profile view on tap
5. Like with a note
6. "It's a match" moment
- ⭐ Mutual like → exactly one match; one-sided → none
- ⭐ Like with note appears first for the receiver
- ⭐ Passed/blocked/paused users never appear (rewind restores only the last passes, within the limit)
- ⭐ Swipe on mobile; buttons + keyboard on desktop (browser)

🛑 Approval

## Phase 4 — Chats, 72-hour rule, safety (= Lagos first version)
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
- ⭐ NIN ban prevents re-sign-up

🛑 Security review on chat + moderation, **launch-readiness checklist** for Lagos v1 → approval

## Phase 5 — Better matching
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

## Phase 6 — Real life (+ Paystack core)
1. Availability + overlap finder, venue suggestions, venue admin
2. Share-my-date: WhatsApp share link + single end-time check-in
3. Events with time-limited codes, check-ins (no coordinates), "You were both at…" for 14 days
4. Friday 7–11pm date night: +5 Top Picks, live online counter, themed games
5. **Paystack core:** signed webhook Edge Function, idempotent crediting, receipts
6. Mixers: listings, verified-only registration, capacity + waitlist + time-limited offers, ₦10,000 tickets, no refunds
- ⭐ Overlap finder returns correct slots
- ⭐ Share link has the right details; end-time check-in fires
- ⭐ "You were both at…" only for two co-attendees
- ⭐ No coordinates stored for check-ins
- ⭐ Payment webhook credits exactly once; unsigned/fake webhook rejected
- ⭐ Only verified members can register for mixers (browser)

🛑 Security/privacy review on location, share-my-date and payments → approval

## Phase 7 — Grow + Amor Plus
1. Abuja + Port Harcourt: city switching, city decks, waitlist promotion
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

🛑 Launch checklist (incl. legal review, DPIA, Dojah live keys, backups) → final approval
