# Phase 6C: Payments and Amor mixers — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Amor's own monthly mixers with ticket classes, paid through Paystack's checkout page, with a fair waitlist, VIP "see who's coming" and consent-only "I'd like to sit with…", a door scanner, receipts, and refunds only when Amor cancels or changes a mixer.

**Architecture:** Mixers, classes, tickets, waitlist, payments and sit-with requests are Postgres tables behind security-definer functions (RLS on, no member policies), like Phases 3–6B. The app starts checkout (server action → `start_checkout` → Paystack initialize → redirect). Paystack's signed webhook (`/api/paystack/webhook`) and a reconcile job both apply payments through one service-role function that is exactly-once. One job route (`/api/jobs/mixers`, every 5 min) expires holds, offers waitlist places, reconciles, refunds and sends pushes.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, Supabase Postgres + RLS, pgTAP, Vitest, Playwright + axe, `qrcode` 1.5.4 (from 6B) for ticket QR codes, Node `crypto` for HMAC-SHA512. A stand-in Paystack (`tests/e2e/support/fake-paystack.mjs`) for e2e.

**Spec:** `docs/superpowers/specs/2026-12-07-phase-6c-payments-mixers-design.md`

## Global Constraints

- Money is integer **kobo**, currency **NGN** only. Members pay price + Paystack fee; the fee is computed **only** by the database (`checkout_amount`), grossed up from Paystack's Nigerian pricing: 1.5% + ₦100 (₦100 waived when the charge is under ₦2,500), fee capped at ₦2,000.
- A ticket is issued only by `apply_payment` (service role), called from a webhook whose `x-paystack-signature` HMAC-SHA512 is valid **and** whose transaction Paystack's verify API confirms, or from the reconcile job's verify call. Amount must equal the stored `amount_kobo` and currency NGN. Exactly once per reference and per Paystack event.
- Who can buy: `can_see_people(uid)`; when `require_verification` is on, also `verification_status = 'verified'`. One held-or-paid ticket per member per mixer.
- Hold 15 min; waitlist offer 24 h (reminder 2 h before it lapses); sit-with: VIP only, ≤ 3 per mixer, closes 2 h before start; "Show me to VIP guests" off by default; blocks hide people both ways.
- Refunds: never for removed tickets, bans or deleted accounts. Full refund of `amount_kobo` (fee included) when Amor cancels, when a late payment finds no place, or when a holder asks within 48 h of a date/time/venue change.
- Prices lock after a class's first paid ticket; places can't drop below paid + held.
- Payments survive erasure (`user_id` set null); tickets, waitlist places and sit-with requests are deleted with the account.
- `PAYSTACK_SECRET_KEY` and `PAYSTACK_API_URL` (default `https://api.paystack.co`) on the server only; never in the browser or the repo. Jobs: `POST /api/jobs/...` with `CRON_SECRET`; each push sent once.
- Screens 360 / 390 / 1440, axe, no sideways scroll, copy in `src/content/app.json`, previews with no server calls, scrapbook look (tickets as printed tickets with a stub). Staff = admins (`require_admin()`).
- The live database is not changed without the owner's approval.

## Review Focus

1. **Two members paying for the last place at once** → one ticket; the other's payment is refunded automatically (Task 3 pgTAP: a hold past expiry plus a fresh hold, both paid).
2. **The same payment applied twice** (webhook retried, or webhook and reconcile job) → one ticket, one payment (Task 3 pgTAP + Task 5 unit).
3. **An amount that isn't price + fee** (tampered checkout, or a different currency) → no ticket; payment marked `mismatch` (Task 3 pgTAP).
4. **Gender balance with one side full** → that side joins the waitlist while the other side still buys (Task 3 pgTAP).
5. **A VIP and someone who blocked them** → never on "who's coming", can't be asked; a "no" looks exactly like no answer to the sender (Task 4 pgTAP).

---

### Task 1: Mixers and ticket classes (database)

**Files:** Create `supabase/migrations/20261207000001_mixers.sql`; Modify `src/lib/auth/access.ts` (`/mixers` joins TABS); Test `supabase/tests/113_mixers.test.sql`, `tests/unit/auth/access.test.ts`

**Interfaces — produces:**
- `mixers(id, name 1–80, venue 1–80, area_id → areas, starts_at, ends_at, description ≤ 500, status in ('live','cancelled'), changed_at timestamptz null, created_by, created_at, updated_at)`; `mixer_classes(id, mixer_id cascade, name 1–40, price_kobo int > 0, places int null, places_men int null, places_women int null, perks text[] (≤ 8 items, each ≤ 80), vip_see bool, vip_sit bool, position int)`; exactly one of `places` or (`places_men`,`places_women`) set; `mixer_log(mixer_id, actor, action, reason, at)`.
- `checkout_amount(p_price int) returns int`: the charge in kobo (see Global Constraints). Algorithm: `c = ceil(price/0.985)`; if `c >= 250000` then `c = ceil((price+10000)/0.985)`; if `c - price > 200000` then `c = price + 200000`.
- `admin_save_mixer(p_id uuid null, p jsonb) returns uuid` (`p.classes` array; same time rules as 6B events; 23514 on bad fields; P0001 changing a sold class's price; P0001 places below paid + held; changing start, end or venue of a mixer with paid tickets sets `changed_at = app_now()` and logs it). `admin_mixers() returns table(id, name, starts_at, status, sold int, places int)`.
- `mixers_on() returns table(id, name, venue, area_name, starts_at, ends_at, from_kobo int)` (live, not ended, member's city, soonest first). `mixer_detail(p_id) returns table(class_id, class_name, price_kobo, amount_kobo, perks text[], vip_see, vip_sit, state text)` where state ∈ `available | full | waitlist_men | waitlist_women` from the caller's side.

- [ ] **Step 1: Failing pgTAP 113 (plan 12)** with the clock fixed: `checkout_amount(1000000) = 1025381`; `checkout_amount(200000) = 203046`; `checkout_amount(15000000) = 15200000`; an admin saves a mixer with Standard (100 places) and VIP (men 10 / women 10); a moderator → 42501; 19-hour mixer → 23514; a class with both `places` and `places_men` → 23514; `mixers_on` lists it for a Lagos member with `from_kobo = 1000000`; `mixer_detail` shows `amount_kobo` from `checkout_amount`; cancelled mixer leaves `mixers_on`; members can't read the tables. Unit: not onboarded `/mixers/x` → `/onboarding`.
- [ ] **Step 2: Run** `pnpm -s db:test` and `pnpm -s vitest run tests/unit/auth` — Expected: FAIL.
- [ ] **Step 3: Implement** the migration (grants as in 6B: helpers revoked from public/anon/authenticated) and `access.ts`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): Amor mixers with ticket classes and the Paystack fee`.

### Task 2: Paystack client and webhook signature (server library)

**Files:** Create `src/lib/payments/paystack.ts`, `src/lib/payments/signature.ts`; Modify `src/lib/env.ts` for `PAYSTACK_SECRET_KEY`, `PAYSTACK_API_URL`; Test `tests/unit/payments/signature.test.ts`, `tests/unit/payments/paystack.test.ts`

**Interfaces — produces:**
- `validSignature(rawBody: string, header: string | null, secret: string): boolean` (HMAC-SHA512 hex, `timingSafeEqual`, false on missing/odd length).
- `paystack.initialize({ email, amountKobo, reference, callbackUrl }): Promise<{ authorizationUrl: string }>`; `paystack.verify(reference): Promise<{ status: "success" | "failed" | "abandoned" | "pending"; amountKobo: number; currency: string; id: number } | null>`; `paystack.refund(reference): Promise<{ ok: boolean }>`. All `fetch` with `Authorization: Bearer ${secret}` to `PAYSTACK_API_URL`; throw on non-2xx except verify 404 → null.

- [ ] **Step 1: Failing unit tests:** a body signed with `sk_test_x` validates; one changed byte, a wrong secret, a missing header → false. `paystack.*` against a stubbed `fetch`: correct URL, method, bearer header, body (`amount` in kobo, `currency: "NGN"`, `reference`, `callback_url`); verify maps Paystack's `data.status`, `data.amount`, `data.currency`, `data.id`.
- [ ] **Step 2: Run** `pnpm -s vitest run tests/unit/payments` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS. Then one manual sandbox check from this session (proxy injects the key): `verify` of an unknown reference returns null. Record the result in the ledger.
- [ ] **Step 5: Commit** `feat: Paystack client and webhook signature check`.

### Task 3: Tickets, holds, payments, waitlist and refunds (database) ⭐

**Files:** Create `supabase/migrations/20261207000002_tickets_payments.sql`; Modify `erase_account` only if needed (FKs do the work); Test `supabase/tests/114_tickets_payments.test.sql`

**Interfaces — consumes:** Task 1. **Produces:**
- `tickets(id, mixer_id, class_id, user_id → profiles cascade, side text null ('man'|'woman' when the class is balanced), status in ('held','paid','removed','refunded'), held_until, show_to_vip bool default false, qr_token text unique (random 22 chars), scanned_at, change_refund_until, created_at, paid_at)`; unique (mixer_id, user_id) where status in ('held','paid').
- `payments(id, reference text unique, user_id → auth.users on delete set null, ticket_id → tickets on delete set null, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status in ('initiated','paid','mismatch','refund_pending','refunded','refund_failed'), paystack_id bigint, created_at, paid_at, refunded_at)`; `paystack_events(event_key text primary key, at)`.
- `waitlist(id, mixer_id, class_id, user_id → profiles cascade, side, joined_at, offered_until, status in ('waiting','offered','lapsed','done'))`; `mixer_pushes(user_id, kind, ref text, primary key(user_id, kind, ref))`.
- Member: `start_checkout(p_class uuid) returns table(reference text, ticket_id uuid, price_kobo int, fee_kobo int, amount_kobo int)` (42501 can't buy; P0001 already holding/has a ticket; P0002 full → join the waitlist; an offered waitlister uses their offer, `held_until = offered_until`; places held for open offers count as taken). `release_hold(p_reference text)`. `join_waitlist(p_class uuid)`, `leave_waitlist(p_class uuid)`. `my_tickets() returns table(ticket_id, mixer_id, mixer_name, starts_at, venue, class_name, perks, status, show_to_vip, qr_token, change_refund_until)`. `my_purchases() returns table(reference, mixer_name, class_name, price_kobo, fee_kobo, amount_kobo, status, paid_at, refunded_at)`. `request_change_refund(p_ticket uuid)` (only before `change_refund_until`; ticket → refunded, payment → refund_pending).
- Service role only: `apply_payment(p_reference text, p_amount int, p_currency text, p_paystack_id bigint, p_event_key text) returns text` → `'issued' | 'duplicate' | 'mismatch' | 'late_refund' | 'unknown'` (advisory lock per class; records `paystack_events`; a payment whose hold lapsed gets a ticket if a place is free, else `refund_pending`). `mixer_tick() returns table(user_id uuid, kind text, ref text, mixer_id uuid)` (expires holds and offers, makes new offers, returns pushes due, recorded in `mixer_pushes` so each is returned once: `offer`, `offer_reminder`, `day` (on the mixer's day, 09:00 Lagos), `changed` (after a date/time/venue change), `cancelled`). `payments_to_reconcile() returns table(reference)` (initiated > 10 min, < 24 h). `refunds_due() returns table(reference)`; `mark_refund(p_reference, p_ok boolean)`.
- Admin: `admin_cancel_mixer(p_id, p_reason)` (cancelled; paid tickets → refunded, payments → refund_pending; logged). `admin_remove_ticket(p_ticket, p_reason)` (removed, no refund, logged; the place goes to the waitlist). `admin_save_mixer` (from Task 1) now sets `change_refund_until = changed_at + 48h` on paid tickets.

- [ ] **Step 1: Failing pgTAP 114 (plan 26)**, clock fixed: a member starts checkout (amount = `checkout_amount(price)`); twice → P0001; `apply_payment` issues a ticket; the same reference again → `duplicate` (one ticket, one payment); wrong amount → `mismatch`, no ticket; currency USD → `mismatch`; unknown reference → `unknown`. Balanced VIP (men 1 / women 1): a man holds the men's place, a second man → P0002, a woman still buys. Last place race: A's hold lapses (clock + 16 min), B holds and pays; A's late payment → `late_refund`, A's payment `refund_pending`. Waitlist: C joins; a ticket removed by an admin (no refund: payment stays `paid`) → `mixer_tick` offers C once; C's checkout uses the offer; an offer lapsing after 24 h moves to the next person; the 2-hour reminder is returned once. Can't buy: a paused member → 42501; with `require_verification` on, an unverified member → 42501. Cancel → all paid tickets refunded, `refunds_due` lists them, `mark_refund` true → `refunded`. A date change after sales → `request_change_refund` works within 48 h, P0001 after. Erasing an account keeps its payment with `user_id` null and deletes its ticket. Members can't read the tables; `apply_payment` is refused to authenticated.
- [ ] **Step 2: Run** `pnpm -s db:test` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): tickets, holds, exactly-once payments, waitlist and refunds`.

### Task 4: VIP guests, sit-with requests, door and "You were both at…" (database)

**Files:** Create `supabase/migrations/20261207000003_mixer_guests.sql`; Test `supabase/tests/115_mixer_guests.test.sql`

**Interfaces — consumes:** Task 3. **Produces:**
- `sit_requests(id, mixer_id, from_user → profiles cascade, to_user → profiles cascade, status in ('pending','yes','no'), at, answered_at)`; unique (mixer_id, from_user, to_user).
- Member: `set_show_to_vip(p_ticket uuid, p_on bool)`; `whos_coming(p_mixer uuid) returns table(user_id, first_name, age, photo_path, request_status text)` (caller holds a paid `vip_see` ticket; others with paid tickets and `show_to_vip`; no blocks either way; `request_status` is the caller's own request: `none | pending | yes`, a `no` shows as `pending`). `ask_to_sit(p_mixer uuid, p_to uuid)` (paid `vip_sit` ticket; target on the caller's `whos_coming`; ≤ 3 per mixer → P0001; closed from start − 2 h → P0001). `answer_sit(p_request uuid, p_yes bool)` (only the person asked). `sit_requests_for_me(p_mixer) returns table(request_id, from_first_name, from_age, from_photo_path, status)`.
- Admin: `admin_door_list(p_mixer) returns table(ticket_id, first_name, class_name, scanned_at, seat_with text)`; `admin_scan(p_token text) returns table(result text, first_name text, class_name text)` with result `ok | used | wrong`.
- `both_at(p_other)` now also returns a mixer both were scanned into, ended in the last 14 days (most recent of events and mixers).
- Pushes due (returned by `mixer_tick`): `sit` (to the person asked), `sit_yes` (to the asker).

- [ ] **Step 1: Failing pgTAP 115 (plan 16):** a VIP sees only opted-in paid guests; a Standard holder calling `whos_coming` → 42501; a guest who blocked the VIP (and one the VIP blocked) is missing; asking works, a 4th → P0001; asking someone not on the list → P0002; at start − 1 h → P0001; the asked person answers no → the VIP still sees `pending`; yes → `yes`; door scan `ok`, again `used`, nonsense `wrong`; a moderator scanning → 42501; `admin_door_list` shows the agreed pair; two guests scanned in see `both_at` = the mixer name the day after; unscanned → null.
- [ ] **Step 2: Run** `pnpm -s db:test` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): VIP guests, sit-with requests with consent, door scans`.

### Task 5: Checkout, webhook and the mixers job (server)

**Files:** Create `src/lib/mixers/{types,data,actions}.ts`, `src/app/app/api/paystack/webhook/route.ts`, `src/app/app/api/jobs/mixers/route.ts`, `src/lib/payments/apply.ts`; Modify `src/lib/push/core.ts` (`NotifyKind` adds `mixer_ticket`, `mixer_offer`, `mixer_offer_reminder`, `mixer_sit`, `mixer_sit_yes`, `mixer_changed`, `mixer_cancelled`, `mixer_day`; pref `mixers`, except `mixer_ticket`, `mixer_changed`, `mixer_cancelled` → null), push_log kind check (in Task 3's migration); copy `push.mixers.*`; Test `tests/unit/payments/apply.test.ts`, `tests/unit/jobs/mixers-route.test.ts`

**Interfaces — consumes:** Tasks 2–4. **Produces:**
- `startCheckoutAction(classId: string): Promise<{ url?: string; waitlist?: true; error?: string }>` (start_checkout → `paystack.initialize` with the member's email, `callbackUrl = appUrl("/mixers/{id}?paid={reference}")`; on initialize failure `release_hold`).
- `applyVerified(reference: string, eventKey: string, deps): Promise<string>`: `paystack.verify(reference)`; only `status === "success"` calls `apply_payment(reference, amountKobo, currency, id, eventKey)`; issues the `mixer_ticket` push when `issued`.
- Webhook: reads the raw body, `validSignature` or 401; handles `charge.success` via `applyVerified(data.reference, "charge.success:" + data.id)`; `refund.processed` → `mark_refund(ref, true)`; `refund.failed` → `mark_refund(ref, false)`; anything else 200. Always 200 after a valid signature (Paystack retries otherwise).
- Job route (`CRON_SECRET`): `mixer_tick()` pushes; `payments_to_reconcile()` → `applyVerified(ref, "reconcile:" + ref)`; `refunds_due()` → `paystack.refund(ref)`; returns counts JSON.
- Actions: `joinWaitlistAction`, `leaveWaitlistAction`, `setShowToVipAction`, `askToSitAction`, `answerSitAction`, `requestChangeRefundAction`, `ticketForMixerAction(mixerId)` (polled by the return page), admin `saveMixerAction`, `cancelMixerAction`, `removeTicketAction`, `scanAction`.

- [ ] **Step 1: Failing unit tests:** `applyVerified` with a stubbed verify `failed` → doesn't apply; `success` → applies once with the verified amount (not the webhook's); route: bad signature → 401 and nothing applied; a valid `charge.success` → one apply; the same event twice → `duplicate`, one push; job route without `CRON_SECRET` → 401; with it → calls tick, reconcile and refunds.
- [ ] **Step 2: Run** `pnpm -s vitest run tests/unit/payments tests/unit/jobs` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: Paystack checkout, signed webhook, reconcile and mixers job`.

### Task 6: Member screens: mixers, tickets, VIP guests, purchases

**Files:** Create `src/components/mixers/{MixerPage,ClassCard,Ticket,WhosComing,SitRequests,Purchases,sample}.tsx`, `src/app/app/(tabs)/mixers/[id]/page.tsx`, `.../mixers/sample/{page,SampleMixer}.tsx`, `src/app/app/(tabs)/settings/purchases/{page.tsx,sample/page.tsx}`; Modify `src/components/events/WhatsOn.tsx` (mixers first, stamped "Amor Mixer"), Settings (Purchases link), the delete-account step (warning when unused tickets exist), copy `app.mixers.*`, `settings.purchases`; Test `tests/e2e/mixers-sample.spec.ts`

**Interfaces — consumes:** Task 5 actions and `src/lib/mixers/types.ts`.

- [ ] **Step 1: Failing e2e (preview, no server calls):** What's on shows "Amor Mixer" first; the mixer page lists Standard and VIP with "₦10,000 + ₦253.81 fee"; "Get a ticket" on a full men's side shows "Join the waitlist"; arriving with `?paid=ref` shows "Confirming your payment…" then the ticket with a QR and the class perks; the "Show me to VIP guests" switch is off; as a VIP, who's coming lists opted-in guests, "I'd like to sit with…" works up to 3 then is disabled with the reason; a request for me can be answered yes/no; a date change banner offers "Get a refund" until its deadline; Purchases shows price, fee, total and reference; delete account warns about unused tickets; axe clean at 360/390/1440; no sideways scroll.
- [ ] **Step 2: Run** `pnpm -s exec playwright test tests/e2e/mixers-sample.spec.ts --trace off` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** at all three sizes — Expected: PASS. Look at the screenshots.
- [ ] **Step 5: Commit** `feat: mixers, tickets, VIP guests and purchases`.

### Task 7: Staff screens: mixer editor, door and tickets

**Files:** Create `src/components/moderation/{MixerAdmin,DoorScan}.tsx`, `src/app/app/moderation/mixers/{page.tsx,[id]/door/page.tsx,sample/...}`; Modify moderation nav ("Mixers", admins); copy `moderation.mixers`; Test `tests/e2e/mixers-admin-sample.spec.ts`

- [ ] **Step 1: Failing e2e (preview):** create a mixer with Standard ₦10,000 / 100 places and VIP ₦25,000 / men 10 women 10 with perks; a sold class's price field is locked with the reason; cancelling asks for a reason and says everyone is refunded; remove a ticket asks for a reason and says no refund; the door page scans a token (typed, and camera when available) → ok, again → "Already used"; door list shows seat pairs; axe clean at all sizes.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** (camera scanning via the browser's `BarcodeDetector` when present, typed token otherwise).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: staff mixer editor, door scanner and ticket removal`.

### Task 8: Real-database test, docs, prototype and wrap-up

**Files:** Create `tests/e2e/support/fake-paystack.mjs` (port 4010: `/transaction/initialize` returns a local checkout page; that page's "Pay" POSTs a signed `charge.success` to the app's webhook and redirects to the callback; `/transaction/verify/:ref`; `/refund`), `tests/e2e/mixers.spec.ts`; Modify `playwright.config.ts` (start the fake in CI), `.github/workflows/*.yml` (`PAYSTACK_API_URL=http://127.0.0.1:4010`, `PAYSTACK_SECRET_KEY=sk_test_fake_ci`), `tests/e2e/support/admin.ts` (`makeMixer`), docs (`HOW_AMOR_WORKS`, `ARCHITECTURE` (approach A replaces the Edge Function), `THREAT_MODEL` T-13, `PLAN`, `LAUNCH_CHECKLIST`: migrations `20261207000001`–`003`, `/api/jobs/mixers` every 5 min, the Paystack webhook URL and live keys, `PAYSTACK_SECRET_KEY` in the host's settings), `design/prototype/screens.ts` + `flow.json`

- [ ] **Step 1: e2e (real stack):** a member buys VIP through the fake checkout and sees the ticket; a second checkout for the same place is refused; the admin cancels → the purchase shows refunded after the job runs; the "never paid" test: discovering, liking, chatting and safety work with no purchases.
- [ ] **Step 2: Run** locally (skips), CI passes.
- [ ] **Step 3: Docs** as listed.
- [ ] **Step 4: Prototype:** mixer page, checkout return, ticket, waitlist offer, who's coming and sit-with, purchases, staff editor and door; `pnpm prototype`; republish to https://claude.ai/artifact/5XpoNMBy6SdgWpvkxGg8WW.
- [ ] **Step 5:** `pnpm -s test && pnpm -s db:test && pnpm -s lint && pnpm -s format:check`; CI green. Commit `docs: Phase 6C; prototype updated`.
- [ ] **Step 6:** Whole-branch review (fresh reviewer, Review Focus above), one fix pass, report to the owner with screenshots, ask before applying migrations live.
