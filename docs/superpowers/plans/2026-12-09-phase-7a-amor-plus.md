# Phase 7A: Amor Plus — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Amor Plus at ₦6,000 a month: pay automatically by card or one month at a time by any method; "Likes you", 5 Super Likes a week and a weekly 30-minute Boost; cancel anytime; receipts; nothing free becomes paid.

**Architecture:** Plus state per member in Postgres (`plus_memberships`), extended only by Paystack-confirmed payments through the 6C exactly-once path (`apply_payment`, now aware of payment kinds). Card renewals are charged by Amor's own job with Paystack's saved card token (`charge_authorization`), each renewal an ordinary payment that is verified and applied. Likes you is built on `deck_rows` (the deck's own rules). A database trigger turns auto-renew off on ban, suspension or deletion.

**Tech Stack:** as Phase 6C (Next.js 16, Supabase Postgres + RLS, pgTAP, Vitest, Playwright + axe, the stand-in Paystack).

**Spec:** `docs/superpowers/specs/2026-12-09-phase-7a-amor-plus-design.md`

## Global Constraints

- Price 600000 kobo (₦6,000) a month, members pay `checkout_amount(600000)` (price + Paystack fee, shown as its own line). NGN only.
- Plus is granted only by `apply_payment` (service role) after a signed webhook or the reconcile job and Paystack's verify API confirm the exact amount; exactly once per reference and Paystack event.
- A month = `+ interval '1 month'`. Every confirmed Plus payment adds one month after `greatest(ends_at, now)`, except a payment during grace, which adds it after the old `ends_at`.
- Auto-renew: charged only when `ends_at <= now`, at most once a day, for active or paused members; 3 days of grace after a failure, then Plus lapses, auto-renew turns off and the token is forgotten. Ban, suspension, `pending_deletion` or erasure turn auto-renew off and forget the token at once; no refunds.
- Heads-up push 3 days before each card renewal (always sent); reminders 3 days and 1 day before a one-month Plus ends (follow the new `plus` notification switch).
- Weekly resets Monday 00:00 Lagos: 5 Plus Super Likes (after the free 1 a day), 1 Boost (30 minutes).
- Likes you: `deck_rows` rules (filters, blocks, waitlist, not matched); free members get only a count. Like back / Pass use `like_user` / `pass_user` (50/day, rewind as today).
- The Paystack card token never reaches the browser; member functions never return it.
- Screens 360 / 390 / 1440, axe, no sideways scroll, copy in `app.json`, previews with no server calls, scrapbook look. The live database is not changed without the owner's approval.

## Review Focus

1. **A renewal charge and a manual payment landing for the same member** → two months, never two payments for one period, never a renewal charged once Plus already runs past now (Task 2 pgTAP).
2. **A member cancels, or is banned, between the heads-up and the renewal** → no charge (Task 2 pgTAP: `plus_renewals_due` empty).
3. **A free member's Likes you count vs who they meet in Discover** → the same people (Task 3 pgTAP: count = deck_rows likers).
4. **A Plus member whose Plus lapses mid-week** → Plus Super Likes and Boost stop at once; the free daily Super Like stays (Task 3 pgTAP).
5. **A card payment that doesn't save a reusable token** (Paystack `reusable: false`, e.g. some Verve cards) → Plus granted, auto-renew stays off and the member is told (Task 2 pgTAP + Task 5 UI).

---

### Task 1: Plus checkout, payments of two kinds, and the Plus state (database) ⭐

**Files:** Create `supabase/migrations/20261209000001_plus.sql`; Test `supabase/tests/118_plus.test.sql`

**Interfaces — produces:**
- `payments.kind text not null default 'mixer_ticket' check in ('mixer_ticket','plus_month','plus_renewal')`; `payments.auto_renew boolean not null default false`; `mixer_name`/`class_name` hold "Amor Plus" / "1 month" for Plus.
- `plus_memberships(user_id pk → profiles cascade, ends_at timestamptz, auto_renew bool, authorization_code text, card_label text, grace_until timestamptz, last_attempt_at timestamptz, updated_at)`; RLS on, no member access; `plus_price() returns int` (600000).
- `is_plus(uid uuid) returns boolean` (internal: `ends_at > now` or `grace_until > now`).
- `start_plus_checkout(p_auto boolean) returns table(reference text, price_kobo int, fee_kobo int, amount_kobo int)` (signed-in member with a profile not banned/suspended; P0001 if a Plus checkout from the last 15 minutes is still `initiated`).
- `apply_payment(p_reference, p_amount, p_currency, p_paystack_id, p_event_key, p_authorization jsonb default null)` (drop + recreate): mixer payments exactly as before; Plus payments extend the period (rules above), and an `auto_renew` payment with `p_authorization ->> 'reusable' = 'true'` stores `authorization_code` and `card_label` (`brand •••• last4`) and turns auto-renew on; returns `'issued'` for Plus too.
- `my_plus() returns table(active boolean, ends_at timestamptz, auto_renew boolean, card_label text, in_grace boolean, grace_until timestamptz)`; `cancel_plus()` (auto-renew off, token forgotten, Plus kept to `ends_at`).
- Trigger `profiles_plus_stop` (after update of status, suspended_until): banned, suspended (suspended_until > now) or `pending_deletion` → auto-renew off, token null.

- [ ] **Step 1: Failing pgTAP 118 (plan 16)**, clock fixed: start checkout → amount `checkout_amount(600000)`; a second one within 15 min → P0001; `apply_payment` → issued, `my_plus().active`, ends one month later; same reference again → duplicate; wrong amount → mismatch, not Plus; one-month payment while Plus runs → ends a month after the old end; auto payment with a reusable authorization → `auto_renew`, `card_label = 'visa •••• 4081'`; with `reusable: false` → Plus on, auto-renew off; `my_plus` never exposes the token (no such column); `cancel_plus` → auto-renew off, token null, still active; ban → auto-renew off; a mixer payment still issues a ticket (6C unchanged); members can't read `plus_memberships`.
- [ ] **Step 2: Run** `pnpm -s db:test` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS (all earlier files too).
- [ ] **Step 5: Commit** `feat(db): Amor Plus checkout and membership, exactly once`.

### Task 2: Renewals, grace and Plus pushes (database) ⭐

**Files:** Create `supabase/migrations/20261209000002_plus_renewals.sql`; Test `supabase/tests/119_plus_renewals.test.sql`

**Interfaces — consumes:** Task 1. **Produces (service role only):**
- `plus_renewals_due() returns table(user_id uuid, reference text, authorization_code text, email text, amount_kobo int)`: for auto-renew members with a token, `ends_at <= now`, not past `grace_until`, `last_attempt_at` null or ≥ 1 day ago, profile active or paused; creates an `initiated` `plus_renewal` payment per member (per-member advisory lock; skips anyone with an initiated Plus payment from the last 15 minutes) and stamps `last_attempt_at`.
- `plus_renewal_failed(p_reference text)`: payment → `failed` (new status), `grace_until = coalesce(grace_until, ends_at + 3 days)`.
- `plus_tick() returns table(user_id uuid, kind text, ref text)`: lapses members past grace (auto-renew off, token null); returns each push once (recorded in `mixer_pushes`): `heads_up` (auto-renew, 3 days before `ends_at`), `reminder_3d`, `reminder_1d` (no auto-renew), `renewal_failed`, `lapsed`.
- `payments.status` check gains `failed`.

- [ ] **Step 1: Failing pgTAP 119 (plan 14):** at `ends_at` a renewal is due once (second call same day: none); `apply_payment` on it → issued, +1 month, `last_attempt_at` reset; a failed renewal → grace 3 days, Plus still on, retried the next day not the same day; a manual payment during grace → month counts from the old `ends_at`, grace cleared; past grace → lapsed push, auto-renew off, token null, not Plus; heads-up 3 days before, once; reminders at 3 and 1 day for one-month members, once each; cancelled or banned → no renewal due (Review Focus 2); a renewal and a manual payment both applied → ends 2 months on, never two payments for one period (Review Focus 1); a suspended member → none due.
- [ ] **Step 2: Run** — Expected: FAIL. **Step 3: Implement.** **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): Plus renewals with the saved card, grace and reminders`.

### Task 3: Likes you, weekly Super Likes and Boost (database)

**Files:** Create `supabase/migrations/20261209000003_plus_perks.sql`; Test `supabase/tests/120_plus_perks.test.sql`

**Interfaces — produces:**
- `likes_you() returns setof` the `deck_rows` columns plus `liked_at` for every visible person who liked the caller (any like, not rewound) and whom the caller hasn't swiped; **Plus only** (42501 otherwise), newest first.
- `likes_you_count() returns int` (anyone; the same set's size).
- `weekly_usage(user_id, week date, super_likes int, boosts int)`; `lagos_week() returns date` (Monday). `super_like_user` (recreated): when today's free one is used, a Plus member uses one of 5 weekly; otherwise P0001 as before.
- `boosts(user_id, starts_at, ends_at)`; `boost_me() returns timestamptz` (Plus, 1 a week, not while one runs → P0001); `deck_rows`/`discover_deck` place members with a running Boost right after Top Picks and note/Super likes.
- `my_plus_perks() returns table(super_likes_left int, boost_left boolean, boost_ends_at timestamptz)`.

- [ ] **Step 1: Failing pgTAP 120 (plan 14):** a free member: `likes_you` → 42501, `likes_you_count` = 2 for two likers who pass their filters, a liker outside their age range not counted (Review Focus 3, matches `deck_rows`); a Plus member sees both, newest first, with the note; a like back makes a match and drops them; Plus Super Likes: 1 free + 5 weekly, the 7th → P0001, new week → 5 again; free member's 2nd today → P0001 (unchanged); lapsed Plus mid-week → Plus Super Like and `boost_me` refused, free one still works (Review Focus 4); `boost_me` once a week, the boosted member comes right after note-likes in someone's `discover_deck`, and not after 30 minutes.
- [ ] **Step 2–4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Commit** `feat(db): Likes you, weekly Super Likes and Boost for Plus`.

### Task 4: Paystack card renewals and the Plus job (server)

**Files:** Modify `src/lib/payments/paystack.ts` (`chargeAuthorization`, `verify` returns `authorization`), `src/lib/payments/apply.ts` + `server.ts` (pass `authorization`; Plus "issued" push), `src/lib/payments/webhook.ts` (unchanged contract), `src/lib/push/core.ts` (kinds `plus_started`, `plus_renewed`, `plus_failed`, `plus_lapsed` always; `plus_heads_up` always; `plus_reminder` → pref `plus`), notification_prefs `plus` column and Settings switch; Create `src/lib/plus/{types,data,actions,job}.ts`, `src/app/app/api/jobs/plus/route.ts`; `tests/e2e/support/fake-paystack.mjs` (`/transaction/charge_authorization`, verify returns an authorization); Test `tests/unit/payments/paystack.test.ts`, `tests/unit/plus/job.test.ts`

**Interfaces — produces:**
- `paystack.chargeAuthorization({ authorizationCode, email, amountKobo, reference }): Promise<{ status: "success" | "failed" | "pending" }>`; `Verified.authorization?: { code: string; reusable: boolean; last4: string; brand: string }`.
- `runPlusJob(deps): Promise<{ charged: number; failed: number; pushed: number }>`: renewals (charge → `applyVerified(ref, "renewal:"+ref)`; a refused charge → `plus_renewal_failed` + push), then `plus_tick` pushes.
- `startPlusCheckoutAction(auto: boolean): Promise<{ url?: string; error?: string }>`, `cancelPlusAction()`, `boostAction()`, `likeBackAction(id)`, `passAction(id)`.

- [ ] **Step 1: Failing unit tests:** `chargeAuthorization` posts `authorization_code`, `email`, `amount`, `reference`, `currency: "NGN"` to `/transaction/charge_authorization`; `verify` maps `data.authorization`; `runPlusJob` charges each due renewal, applies a success with Paystack's verified amount, marks a failure, sends pushes, and one failure doesn't stop the rest.
- [ ] **Step 2–4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Commit** `feat: Plus checkout, card renewals and the Plus job`.

### Task 5: Screens: Plus, Likes you, Boost

**Files:** Create `src/components/plus/{PlusCard,PlusPage,LikesYou,BoostButton,sample}.tsx`, `src/app/app/(tabs)/likes/page.tsx` (two sections), `src/app/app/plus/{page.tsx,layout.tsx,sample/...}` (full screen like mixers), previews for Likes (`/likes/sample?plus=1`); Modify Settings (Plus card + "Amor Plus" switch), Discover (Super Likes left, Boost), Purchases (Plus rows), copy `app.plus.*`; Test `tests/e2e/plus-sample.spec.ts`

- [ ] **Step 1: Failing e2e (preview):** Plus card shows "₦6,000 + ₦{fee} fee" a month and both buttons; returning with `?paid=` shows "Confirming…" then "You're on Amor Plus until {date}"; Plus page shows the card label, "Cancel" → confirm → "Plus stays until {date}" and auto-renew off; a non-reusable card shows "Paid by a card Paystack can't renew: pay again next month"; free Likes you shows "{n} people like you" and blank shapes with no `img`; Plus Likes you lists people with Like back / Pass, Like back → "It's a match"; Discover shows "{n} Super Likes left this week" and "Boost me" → a 30-minute countdown; axe clean, no sideways scroll at 360/390/1440.
- [ ] **Step 2–4:** run (FAIL), implement, run at all sizes (PASS), look at the screenshots.
- [ ] **Step 5: Commit** `feat: Amor Plus, Likes you and Boost screens`.

### Task 6: Guard tests, real-database test, docs, prototype, review

**Files:** Create `tests/e2e/plus.spec.ts` (real stack, stand-in Paystack), `supabase/tests/121_nothing_free_becomes_paid.test.sql`; Modify docs (`HOW_AMOR_WORKS`, `ARCHITECTURE`, `THREAT_MODEL` T-13, `PLAN`, `LAUNCH_CHECKLIST`: migrations `20261209000001`–`003`, `/api/jobs/plus` hourly), prototype screens + flow

- [ ] **Step 1:** pgTAP 121: a member with no Plus can like 50 a day, Super Like 1 a day, rewind 3, chat, report, block, plan a date, check in to an event, buy a mixer ticket — each passes; `likes_you_count` works for them. e2e: a member subscribes with auto-renew through the stand-in, sees Likes you unlock and an existing liker in it, cancels, still has Plus until the end date; running `/api/jobs/plus` then charges nothing (`charged: 0`). (Renewal timing is pinned by pgTAP 119, which can move the clock.)
- [ ] **Step 2:** docs; **Step 3:** prototype recapture and republish; **Step 4:** full suites + CI green; commit `docs: Phase 7A; prototype updated`.
- [ ] **Step 5:** whole-branch review (fresh reviewer, Review Focus above), one fix pass, report to the owner with screenshots, ask before applying migrations live.
