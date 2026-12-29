# Organiser features: tickets, stats, organiser pages, door team — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (or superpowers:subagent-driven-development). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Approved organisers sell tickets inside Amor (money goes straight to their bank through Paystack, Amor keeps 10%), scan them at the door with their team, offer early-bird prices and promo codes, see how their events did (including matches made), and have a public page members can follow.

**Architecture:** Same shape as Amor Mixers: all rules in Postgres (security-definer RPCs, row security, pgTAP), Paystack only through `src/lib/payments/paystack.ts`, tickets issued only by `apply_payment` after Paystack's verify API. Organiser tickets get their own tables (`event_ticket_types`, `event_tickets`) and share `payments` and the webhook; Paystack **split payments** send the organiser's share to their **subaccount**.

**Tech Stack:** Next.js 16 (App Router, server actions), React 19, Tailwind v4, Supabase (Postgres + RLS + pgTAP), Paystack (subaccounts, split transactions, refunds), Vitest, Playwright.

**Spec:** owner's answers on 2026-12-28 (this conversation): add **Pay for me** (someone else pays for your ticket, through a link anyone can open without an account, or a request to one of your matches on Amor; for events and Mixers); build all four (paid tickets in Amor, organiser stats, public organiser page, door team + promo codes); payouts by **Paystack split** (organiser bank account as a Paystack subaccount, Amor never holds their money); **Amor keeps 10% per ticket**. Research: Chasescroll (escrowed ticket money, cash-out, trusted-partner badge). Existing behaviour: `docs/HOW_AMOR_WORKS.md` §5i (events, Studio, check-in codes) and the mixer ticket sections.

## Global Constraints

- **Amor's cut:** 10% of the ticket price (after any promo discount), rounded to the nearest naira. The buyer pays the ticket price **plus Paystack's fee as its own line** (`checkout_amount()`, as for mixers). The organiser receives exactly price − 10%.
- **Split:** Paystack `transaction/initialize` with `subaccount`, `transaction_charge` = Amor's 10% + the fee line (kobo), `bearer: "account"` (Paystack's own fee comes out of Amor's share). Never `percentage_charge` alone.
- **Payout details:** bank (from Paystack's bank list) + 10-digit NUBAN, checked with Paystack's resolve API before saving; the organiser confirms the account name shown. Amor stores only: subaccount code, bank name, account name, **last 4 digits**. Never the full number, never in logs.
- **Paid tickets need payouts set up.** Free events keep working exactly as today (check-in code, no tickets).
- **Ticket types:** up to 5 per event; name 1–40 characters; price ₦500–₦1,000,000; places 1–10,000; optional early-bird price (lower than the price) until a time before the start; optional perks line ≤ 120 characters.
- **One ticket per member per event** (Ruling: every guest is an Amor member, which check-in and "You were both at" need. Cost if wrong: groups must each buy).
- **Holds:** 15 minutes, like mixers. Sales stop at the event's start.
- **Promo codes:** per event, 4–16 characters `[A-Z0-9]` (stored upper-case), 5–90% off, optional use limit and end time, at most 20 per event. Applied at checkout; the discount comes off the ticket price before Amor's 10%.
- **Refunds (same as mixers):** none, except: the organiser or Amor **cancels** (everyone refunded automatically, fee included), a **date, time or venue change** (holders may ask within 48 hours), or a payment that arrives after the last place went. Paystack refunds a split payment from both shares.
- **Door:** each ticket has a personal QR; the organiser and their door team scan it at `/studio/events/<id>/door` (camera on Android, or type the code). A scan counts as a check-in (writes `checkins`), so "You were both at" works. A ticket scans once.
- **Door team:** organisers add existing Amor accounts by email, role **door** (scan only) or **co-host** (scan, edit events, see stats); up to 10 people; removable any time; people can leave.
- **Stats (counts only, never who):** page views (one per member per day), tickets sold per type, the organiser's earnings (their 90%), check-ins, and **matches made**: matches created between two people who checked in, from the start until 7 days after the end. Matches show only when at least 5 people checked in.
- **Organiser page** `/o/<slug>` (slug from the organisation name, unique): "Approved organiser" badge, upcoming events, the last 10 past events, follower count (shown from 10 followers). Signed-in members can **Follow**; publishing a new event sends followers a push `organiser_event` ("New from {organisation}: {event}") if their **Events** notification switch is on.
- **Copy** in `src/content/app.json`; no "verified" claims for members; organisers are "Approved organiser" (approval is a real check by staff).
- **Live database:** each migration is applied live only after a green CI run **and the owner's OK each time**. Until then, existing pages must not read new columns (new pages only read new tables), so a deploy before the migration breaks nothing.
- Browser tests at 360/390/1440 with axe; Playwright never calls real Paystack (`tests/e2e/support/fake-paystack.mjs`).
- **Pay for me:** a member picks a ticket and chooses **Pay for me**. The place is **held 24 hours** (or until sales end, if sooner; Ruling: owner didn't pick, recommended default) and they get a link `/pay/<token>` to share anywhere, and/or send the request to **one of their matches** (a card in that chat + a push). The payer needs **no account**: the page shows the event, the member's first name, the ticket and the total, takes an email for Paystack's receipt, and pays. The ticket goes to the member. One open request per member per event; the member can cancel it. Refunds (cancellations) go back to whoever paid. Works for organiser events and Amor Mixers.
- **Pay for me safety (Ruling: money requests between matches are a romance-scam pattern):** the money only ever buys that ticket (Paystack pays the organiser or Amor, never the member); tickets can't be transferred or cashed; you can't send a request for an event you organise or help run; at most 3 requests to matches a week; the request card and pay page say "Only pay if you know and trust {name}. Amor will never ask you to pay for someone you haven't met."; a request can be reported like a message; the link page never shows the member's photos, surname or contact details.
- Legal: Privacy policy (organisers' bank details go to Paystack; what Amor keeps) and Terms (organiser section: 10% fee, Paystack payouts, refund rules) updated in the task that ships payouts.

## Review Focus

1. **Organiser removed or account deleted with tickets sold:** upcoming events are cancelled and every paid ticket refunded (pgTAP in Task 2).
2. **Two people buy the last place at once:** one gets it, the other's payment is refunded as `late_refund` (advisory lock per type; pgTAP in Task 2).
3. **Promo code used past its limit by simultaneous checkouts:** uses are counted at checkout under the same lock; the limit is never exceeded (pgTAP in Task 2).
4. **A door-team member removed mid-event** can no longer scan (pgTAP in Task 6).
5. **The webhook for an organiser ticket arrives with the wrong amount** (e.g. the promo was edited after checkout): `mismatch`, no ticket (pgTAP in Task 2, uses the amount saved at checkout).

---

### Task 1: Payouts: Paystack subaccounts (client, fake, DB, Studio card, legal)

**Files:**
- Modify: `src/lib/payments/paystack.ts`, `tests/e2e/support/fake-paystack.mjs`
- Create: `supabase/migrations/20261228000001_organiser_payouts.sql`, `supabase/tests/164_organiser_payouts.test.sql`
- Create: `src/lib/organisers/payouts.ts` (server actions), `src/components/studio/PayoutsCard.tsx`
- Modify: Studio page (`src/app/app/studio/...`), `src/content/app.json`, `src/content/site.json` (privacy + terms)
- Test: `tests/unit/payments/paystack.test.ts`, `tests/e2e/studio-payouts.spec.ts`

**Interfaces:**
- Produces (Paystack client): `listBanks(): Promise<{ code: string; name: string }[]>`, `resolveAccount(bankCode, accountNumber): Promise<{ accountName: string }>`, `createSubaccount({ businessName, bankCode, accountNumber }): Promise<{ code: string }>`; `initialize` gains optional `split?: { subaccount: string; chargeKobo: number }` (sends `subaccount`, `transaction_charge`, `bearer: "account"`).
- Produces (DB): table `organiser_payouts(user_id pk → organisers, subaccount text, bank_name text, account_name text, last4 char(4), updated_at)`; RPC `save_payouts(p_subaccount, p_bank, p_name, p_last4)` (service role only: called by the server action after Paystack accepted it); `my_payouts()` → `(bank_name, account_name, last4)`; `payouts_ready(p_user uuid) returns boolean`.

- [ ] **Step 1: Unit tests (red):** `initialize` with `split` posts `subaccount`, `transaction_charge`, `bearer: "account"`; `resolveAccount` maps `data.account_name`; `createSubaccount` sends `percentage_charge: 10` and returns `data.subaccount_code`; errors throw without the account number in the message.
- [ ] **Step 2: pgTAP (red):** only an approved organiser's row can exist; members/organisers can't write the table; `my_payouts` returns only your own; `payouts_ready` false without a row; the table has no column longer than 4 digits of the account number.
- [ ] **Step 3: Implement** the client methods, fake-Paystack routes (`GET /bank`, `GET /bank/resolve` → name "TEST ACCOUNT" for `0123456789`, 422 otherwise, `POST /subaccount`), the migration, and the server action `savePayoutsAction(bankCode, accountNumber, confirmedName)` (validates 10 digits, resolves, checks the name matches what the organiser confirmed, creates the subaccount, calls `save_payouts` with the service client).
- [ ] **Step 4: PayoutsCard** in Studio: bank select → account number → "Check" shows the account name → "This is my account" saves; shows "Paid to {bank} ····{last4} ({name})" with "Change". Copy in `app.json` under `studio.payouts`.
- [ ] **Step 5: e2e (red then green):** approved organiser adds payouts with the fake bank, sees the saved line; a wrong number shows the error; axe clean at 360/390/1440.
- [ ] **Step 6: Legal:** privacy policy (Paystack receives organiser bank details for payouts; Amor keeps bank name, account name, last 4 digits) and Terms organiser section (10% per paid ticket, Paystack pays out, refund rules); update `tests/e2e/legal-pages.spec.ts` expectations.
- [ ] **Step 7: Commit, push, green CI.**

### Task 2: Ticket types, promo codes, checkout and issuing (DB)

**Files:**
- Create: `supabase/migrations/20261228000002_event_tickets.sql`, `supabase/tests/165_event_tickets.test.sql`

**Interfaces:**
- Consumes: `payouts_ready`, `organiser_payouts.subaccount` (Task 1); `checkout_amount(int)`, `payments`, `paystack_events`, `can_see_people` (existing).
- Produces: tables `event_ticket_types(id, event_id, name, price_kobo, early_price_kobo, early_until, places, perks, position)`, `event_promos(id, event_id, code, percent_off, max_uses, ends_at, uses)`, `event_tickets(id, event_id, type_id, user_id, status 'held'|'expired'|'paid'|'removed'|'refunded', held_until, qr_token, scanned_at, scanned_by, change_refund_until, paid_at)`; `payments` gains `event_ticket_id uuid`, `organiser_kobo int`, `amor_kobo int`, `subaccount text` (nullable for mixers).
- RPCs: `save_ticket_types(p_event uuid, p jsonb)` (organiser or co-host; refused once a type has sales for changed price/removal), `save_promos(p_event, p jsonb)`, `event_ticket_options(p_event)` → types with current price (early-bird if before `early_until`) and places left; `start_event_checkout(p_type uuid, p_promo text)` → `(reference, ticket_id, price_kobo, fee_kobo, amount_kobo, subaccount, amor_charge_kobo)`; `apply_payment` extended: a reference whose payment has `event_ticket_id` issues/refunds the event ticket (same return values); `my_event_tickets()`; `cancel_event` (existing) also queues refunds for paid tickets; `request_event_change_refund(p_ticket)`; editing date/time/venue sets `change_refund_until = now + 48h` on paid tickets.

- [ ] **Step 1: pgTAP (red)**, at least: paid types need payouts; a member checks out → held ticket + `initiated` payment with `amor_charge_kobo` = round(10% of discounted price) + fee line and `organiser_kobo` = discounted price − 10%; early-bird price before `early_until`, normal after; promo 20% off lowers price and counts a use; an expired/used-up/wrong-event promo is refused; second ticket for the same event refused; last place: the second simultaneous payment → `late_refund` (Review Focus 2); promo limit never exceeded (Review Focus 3); wrong amount → `mismatch` (Review Focus 5); cancelling queues refunds for all paid tickets; removing an organiser cancels and refunds (Review Focus 1); holders can ask for a refund within 48h of a venue change, not after; members can't read other people's tickets; organisers can't read buyers' identities.
- [ ] **Step 2: Implement the migration** (advisory lock `hashtext('event_type:' || id)`, mirror the mixer functions; keep mixer paths unchanged).
- [ ] **Step 3: Run** `bash scripts/db-test.sh` → all pass. **Commit, push, green CI.**

### Task 3: Studio: tickets and promo codes in the event sheet

**Files:**
- Modify: `src/components/studio/EventSheet.tsx` (Details step: "Free" / "Sell tickets on Amor" / "Link to my own tickets"), `src/lib/events/studio-actions.ts` (or the existing studio actions file)
- Create: `src/components/studio/TicketTypesEditor.tsx`, `src/components/studio/PromosEditor.tsx`, `src/lib/events/tickets.ts` (pure helpers)
- Test: `tests/unit/events/tickets.test.ts`, `tests/e2e/studio-tickets.spec.ts`

**Interfaces:**
- Consumes: `save_ticket_types`, `save_promos`, `payouts_ready` (Tasks 1–2).
- Produces: `organiserShare(priceKobo): { amorKobo: number; organiserKobo: number }` and `currentPrice(type, now)` in `src/lib/events/tickets.ts`, used by Tasks 4 and 7.

- [ ] **Step 1: Unit tests (red):** `organiserShare(1_000_000)` → `{ amorKobo: 100_000, organiserKobo: 900_000 }`; rounding to the naira (`organiserShare(123_450)` → amor 12_300); `currentPrice` picks early-bird before `early_until`.
- [ ] **Step 2: Implement** helpers and editors (add/remove types, each row shows "You get ₦X per ticket"); "Sell tickets on Amor" is disabled with a link to Payouts until payouts are ready.
- [ ] **Step 3: e2e (red→green):** organiser with payouts creates an event with Standard ₦5,000 (early-bird ₦4,000) and VIP ₦15,000 and a promo `LAGOS20`; Preview shows both types; without payouts the option explains why. axe at 3 sizes. **Commit.**

### Task 4: Buying, the ticket, and the webhook

**Files:**
- Modify: event detail page (`/events/[id]`), `src/lib/payments/webhook.ts` / `apply.ts` (pass the split on initialize; route by payment row), My tickets in Settings → Purchases and the ticket view used by mixers (reuse `Ticket` component)
- Create: `src/lib/events/checkout.ts` (server action `startEventCheckout(typeId, promo)`)
- Test: `tests/e2e/event-tickets.spec.ts`

**Interfaces:**
- Consumes: `start_event_checkout`, `event_ticket_options`, `my_event_tickets` (Task 2); Paystack `initialize({ ..., split })` (Task 1).

- [ ] **Step 1: e2e (red):** a member opens an event, picks Standard, enters `LAGOS20`, sees ticket + fee lines, pays on the fake checkout, comes back to a ticket with a QR; Purchases shows price, fee, total, reference; the fake Paystack recorded `subaccount` and `transaction_charge`; sold-out type shows "Sold out"; after the start, no "Get tickets".
- [ ] **Step 2: Implement.** **Step 3: green at 360/390/1440 with axe. Commit.**

### Task 4b: Pay for me (events and Mixers)

**Files:**
- Create: `supabase/migrations/20261228000006_pay_for_me.sql`, `supabase/tests/169_pay_for_me.test.sql`, `src/app/pay/[token]/page.tsx` (public, works signed out, on the app host), `src/components/payments/PayForMe.tsx`, `src/lib/payments/pay-for-me.ts`
- Modify: event and mixer ticket pickers (a "Pay for me" button next to "Pay"), chat (a request card, like date cards), `src/proxy.ts` (allow `/pay/*` signed out), push kinds (`pay_request`)
- Test: `tests/e2e/pay-for-me.spec.ts`

**Interfaces:**
- Consumes: `start_event_checkout` / mixer `start_checkout` hold logic, `apply_payment` (Task 2), Paystack `initialize` with `split` (Task 1).
- Produces: table `pay_requests(id, token unique, requester, ticket kind 'event'|'mixer', ticket_id, match_id null, status 'open'|'paid'|'cancelled'|'expired', expires_at, payer_email_hash)`; RPCs `create_pay_request(p_kind, p_type_or_class uuid, p_promo text, p_match uuid)` → token; `cancel_pay_request(p_id)`; `pay_request_view(p_token)` (anon-callable: event name, date, venue, first name, ticket name, amounts, status; nothing else); `start_pay_request_checkout(p_token, p_email)` (anon via server action, rate-limited) → reference + amounts + split; `apply_payment` issues the held ticket to the requester; refunds go to the payment's card (Paystack refunds the original transaction).

- [ ] **Step 1: pgTAP (red):** request holds a place for 24h (or until the start); one open request per member per event; expiry frees the place; anonymous view shows only the allowed fields; paying issues the ticket to the requester, not the payer; a second payment for the same request → refunded; requests to a match only (not strangers), max 3 a week, never for your own (or your team's) event; the member can cancel (place freed; no payment possible after); blocked or unmatched → the card disappears and the link still works only if it was shared outside.
- [ ] **Step 2: Implement** DB, the public `/pay/<token>` page (safety line, email field, Pay button → Paystack), the button and share sheet (copy link, WhatsApp share text), the chat card with **Pay for {name}** for the match and a report option.
- [ ] **Step 3: e2e (red→green):** a member requests a ticket, a signed-out browser opens the link and pays on the fake Paystack, the member sees the ticket; the same through a match's chat card; expired link shows "This request has ended". axe at 3 sizes. **Commit.**

### Task 5: Door team (DB + Studio)

**Files:**
- Create: `supabase/migrations/20261228000003_door_team.sql`, `supabase/tests/166_door_team.test.sql`, `src/components/studio/TeamCard.tsx`, `src/lib/organisers/team.ts`
- Test: `tests/e2e/studio-team.spec.ts`

**Interfaces:**
- Produces: table `organiser_team(organiser uuid, member uuid, role 'door'|'cohost', added_at)`; RPCs `add_team_member(p_email text, p_role text)`, `remove_team_member(p_member)`, `leave_team(p_organiser)`, `my_teams()`; helper `can_run_event(p_event uuid, p_user uuid, p_need text)` ('scan' | 'edit' | 'stats') used by Tasks 2, 6, 7 (Task 2's RPCs switch from "organiser only" to `can_run_event(..., 'edit')`).

- [ ] **Step 1: pgTAP (red):** add by email (unknown email: same answer as success, nothing added: no account probing); max 10; door can't edit; co-host can; removed member loses access at once (Review Focus 4); people can leave. **Step 2: implement. Step 3: TeamCard + e2e. Commit.**

### Task 6: Door scanning for organisers

**Files:**
- Create: `src/app/app/studio/events/[id]/door/page.tsx` (reuse `src/components/moderation/DoorScan.tsx`, generalised to take a scan action)
- Create: RPC `scan_event_ticket(p_event uuid, p_token text)` in `20261228000003_door_team.sql` → `'ok' | 'already' | 'wrong_event' | 'unknown'` + first name; marks `scanned_at/by` and inserts into `checkins`.
- Test: pgTAP in `166_door_team.test.sql`; `tests/e2e/studio-door.spec.ts`

- [ ] **Step 1: tests (red):** door member scans a paid ticket → ok + first name; second scan → already; ticket for another event → wrong_event; a held/refunded ticket → unknown; scanning writes a check-in so `both_at()` works. **Step 2: implement. Commit.**

### Task 7: Organiser stats

**Files:**
- Create: `supabase/migrations/20261228000004_event_stats.sql` (`event_views(event_id, user_id, day)` unique; `note_event_view(p_event)`; `event_stats(p_event)` → views, sold per type, organiser earnings, check-ins, matches_made or null under 5 check-ins), `supabase/tests/167_event_stats.test.sql`
- Create: `src/components/studio/EventStats.tsx`; call `note_event_view` from the event detail page
- Test: `tests/e2e/studio-stats.spec.ts`

- [ ] **Step 1: pgTAP (red):** views count once per member per day; matches counted only between two checked-in people, created from start to end + 7 days; hidden under 5 check-ins; door members can't see stats, co-hosts can; never returns user ids. **Step 2: implement. Step 3: Studio shows a stats panel per event. Commit.**

### Task 8: Public organiser page and following

**Files:**
- Create: `supabase/migrations/20261228000005_organiser_pages.sql` (`organisers.slug` unique, filled for existing organisers; `organiser_follows(organiser, member)`; `organiser_page(p_slug)`; `follow_organiser`/`unfollow_organiser`; push kind `organiser_event` sent from event publish), `supabase/tests/168_organiser_pages.test.sql`
- Create: `src/app/app/(tabs)/o/[slug]/page.tsx`, `src/components/events/OrganiserPage.tsx`; link the organiser's name on event details to it
- Test: `tests/e2e/organiser-page.spec.ts`

- [ ] **Step 1: tests (red):** page shows badge, upcoming, past (≤10), follower count only from 10; follow/unfollow; publishing a new event queues one push per follower with the Events switch on, none for others; removed organisers' pages are gone (404). **Step 2: implement. Commit.**

### Task 9: Wrap-up

- [ ] Staff: organisers list shows "Payouts set up" yes/no (never bank details).
- [ ] `docs/HOW_AMOR_WORKS.md` (new subsection under §5i), prototype screens (`design/prototype/screens.ts`, `flow.json`: Studio payouts, tickets, door, stats, organiser page).
- [ ] Whole-branch review (superpowers:requesting-code-review) on the finished work; one fix pass.
- [ ] Ask the owner to apply each migration live (one approval per migration), after a green CI run; verify read-only afterwards.

### Task 10: Hold organiser money until after the event (owner, 2026-12-28)

Owner decision: organisers are paid **after** the event, not instantly. Reason: Paystack doesn't clearly take refunds of a split payment from the organiser's share, so with instant split payouts a cancellation could cost Amor the organiser's 90%.

**Rules:**
- Event-ticket payments (including Pay for me) are **no longer split**: the whole amount goes to Amor's Paystack balance (no `subaccount`, no `transaction_charge`). Mixer, Plus and Super pack payments are unchanged.
- **Release:** 24 hours after the event ends, if it wasn't cancelled, Amor sends the organiser the sum of `organiser_kobo` of that event's `paid` payments by **Paystack Transfer** to their bank (transfer recipient, type `nuban`). One transfer per event, idempotent (unique reference per event). Payments that arrive after the release are refunded as late payments.
- **Payout details:** saving payouts now creates a Paystack **transfer recipient** (`POST /transferrecipient`, type nuban, after `GET /bank/resolve`) and stores its `recipient_code`; still only bank name, account name and last 4 digits otherwise. Existing organisers with only a subaccount are asked to re-confirm their bank account (Studio shows "Confirm your bank account to get paid").
- **Statuses:** `event_payouts(event_id pk, amount_kobo, reference, status 'pending'|'sent'|'failed'|'reversed', recipient, created_at, updated_at)`; Paystack webhooks `transfer.success` / `transfer.failed` / `transfer.reversed` update it (same signature check; verify with `GET /transfer/verify/:reference`). Failed or reversed transfers are retried by the job up to 3 times, then shown to staff.
- **Studio:** each paid event shows "Held: ₦X — paid to {bank} ····{last4} 24 hours after the event", then "Paid out on {date}" / "Payout failed — we're on it".
- **Staff:** the organisers page shows failed payouts.
- **Legal:** Terms organiser section and Privacy policy say Amor holds ticket money until 24 hours after the event, then pays the organiser their share.
- **Owner setup needed before launch:** Transfers enabled on Amor's Paystack account and transfer OTP turned off for API transfers.
- Tests: fake Paystack gains `/transferrecipient`, `/transfer`, `/transfer/verify/:ref`, and transfer webhooks; pgTAP for release timing, idempotency, cancelled events never paid out, refunds before release, failed/reversed retries; e2e for the Studio held/paid states.
- Migration `20261228000014_hold_payouts.sql`; pgTAP `176_hold_payouts.test.sql`.
