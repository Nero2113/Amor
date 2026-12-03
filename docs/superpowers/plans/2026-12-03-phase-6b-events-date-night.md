# Phase 6B: Events and date night — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Outside organisers (approved by the owner) put Lagos events on Amor; members find them in "What's on", check in with the event's code, and see "You were both at…" for 14 days; every Friday 7–11pm is date night (live swiping counter, themed chat games, a 7pm nudge).

**Architecture:** Organisers, events, check-ins and date-night state are Postgres tables behind security-definer functions with RLS (like Phases 3–6A). Members and organisers never write tables directly. Organisers work in `/organise` (outside the tabs, no dating profile needed); admins approve in the moderation area. Two jobs: date-night push (Fridays 19:00).

**Tech Stack:** Next.js 16, React 19, Tailwind v4, Supabase Postgres + RLS, pgTAP, Vitest, Playwright + axe, `qrcode` (new dependency, SVG output) for posters.

**Spec:** `docs/superpowers/specs/2026-12-03-phase-6b-events-date-night-design.md`

## Global Constraints

- No location, GPS or device data is collected for check-ins. Nobody (organisers included) sees who checked in; organisers see only a count, and only after the event ends.
- Organisers can't check in to their own events. An account can be a member and an organiser.
- Codes: 6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, unique among events that haven't ended; valid from start − 1 h to end + 1 h; 10 wrong tries per member per hour, then refused (P0001) for the rest of the hour.
- Events: name 1–80, venue 1–80, a Lagos area, start within the next 90 days, end after start and at most 18 h later, link `https://` only (≤ 300), description ≤ 300.
- "You were both at…": both checked in to the same event that ended within the last 14 days; most recent only; only where the viewer can already see the other's profile.
- Date night: Fridays 19:00–23:00 Lagos. Counter = distinct members in the city who swiped in the last 10 minutes, rounded down to 10, shown only from 20. Theme rotates weekly: Throwback Friday, Foodie Friday, Dream holiday. 7pm push once per Friday to members with the `date_night` switch on, active in the last 30 days.
- Lagos time via `app_now()` / `lagos_today()`; jobs `POST /api/jobs/...` with `CRON_SECRET`, each push once.
- Screens at 360 / 390 / 1440, axe, no sideways scroll, copy in `src/content/app.json`, previews with no server calls, scrapbook look (events as tickets, the poster as a printed flyer).
- The live database is not changed without the owner's approval.

## Review Focus

1. **A code tried around the window's edges (start − 61 min, end + 61 min) and after a new code** → refused; the old code stops at once. Pinned by Task 2 pgTAP.
2. **An organiser checking in to their own event, or reading counts before the end** → refused / null. Pinned by Task 2 pgTAP.
3. **"You were both at…" when one person checked in and the other didn't, or the event ended 15 days ago, or check-ins were removed** → no sticker. Pinned by Task 2 pgTAP.
4. **A city with 19 recent swipers, or exactly 20** → no number vs "about 20". Pinned by Task 3 pgTAP.
5. **The date-night job run twice on one Friday, or at 18:59** → no second push; nothing before 19:00. Pinned by Task 3 pgTAP.

---

### Task 1: Organisers (database) and access rules

**Files:** Create `supabase/migrations/20261205000001_organisers.sql`; Modify `src/lib/auth/access.ts`; Test `supabase/tests/110_organisers.test.sql`, `tests/unit/auth/access.test.ts`

**Interfaces — produces:**
- Table `organisers(user_id pk → auth.users, name 1–80, organisation 1–80, phone 7–20, link https ≤ 300, note ≤ 300, status in ('pending','approved','declined','removed'), reason ≤ 300, decided_by → auth.users, applied_at, decided_at)`; RLS on, no member policies.
- `apply_organiser(p jsonb) returns void` (signed-in; refuses 23514 on bad fields, P0001 if pending or approved; a declined/removed person may apply again).
- `my_organiser() returns table(status text, reason text)`; `is_organiser(uid) returns boolean` (approved; internal, revoked from members).
- Admin (staff role `admin`) only, else 42501: `admin_organisers(p_status text)`, `admin_decide_organiser(p_user uuid, p_approve boolean, p_reason text)`, `admin_remove_organiser(p_user uuid, p_reason text)` (status removed; their upcoming events cancelled — the events table arrives in Task 2, so Task 2 extends this). Every decision logged in `organiser_log(user_id, actor, action, reason, at)`.
- `access.ts`: `/events` and `/check-in` join TABS (members, finished profile); `/organise` and `/venues` join MEMBERS_ONLY (signed in, no profile needed).

- [ ] **Step 1: Failing tests.** pgTAP 110 (plan 10): apply works; applying twice → P0001; bad link (http://) → 23514; a member reads nothing from `organisers`; `my_organiser` shows pending; a moderator can't decide (42501); an admin approves → `my_organiser` approved, logged; declining needs a reason (23514); declined can re-apply; remove → removed. Unit (`access.test.ts`): signed out `/organise` → sign-in with next; signed in, not onboarded, `/organise` → allow; not onboarded `/events` → `/onboarding`; signed out `/check-in?code=AB12CD` → `/sign-in?next=%2Fcheck-in%3Fcode%3DAB12CD`.
- [ ] **Step 2: Run** `pnpm -s db:test`, `pnpm -s vitest run tests/unit/auth` — Expected: FAIL.
- [ ] **Step 3: Implement** the migration and `access.ts` lists.
- [ ] **Step 4: Run** both — Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): organisers apply, admins approve; /organise needs no dating profile`.

### Task 2: Events, codes and check-ins (database) ⭐

**Files:** Create `supabase/migrations/20261205000002_events.sql`; Test `supabase/tests/111_events.test.sql`

**Interfaces — consumes:** Task 1. **Produces:**
- Table `events(id, organiser → auth.users, name, venue, area_id → areas, starts_at, ends_at, link, description, code text, status in ('live','cancelled'), created_at, updated_at)`; unique index on `code` where `status = 'live'` and `ends_at > now - 1h` is enforced by the generator (retry on clash) plus a plain unique index on (code) among rows with `status='live'`.
- Table `checkins(event_id → events cascade, user_id → profiles cascade, at, pk(event_id, user_id))`; table `checkin_tries(user_id, at)`; table `event_log(event_id, actor, action, reason, at)`. RLS on, no member policies.
- `new_event_code() returns text` (internal).
- Organiser functions (approved organisers, own events only, else 42501): `organiser_save_event(p_event uuid null, p jsonb) returns uuid`, `organiser_cancel_event(p_event)`, `organiser_new_code(p_event) returns text`, `organiser_events() returns table(id, name, venue, area_name, starts_at, ends_at, link, description, code, status, checkins int)` where `checkins` is null until `ends_at` has passed.
- Member functions: `whats_on() returns table(id, name, venue, area_name, starts_at, ends_at, link, description, organiser text, can_check_in boolean)` (live events in the member's city that haven't ended, soonest first; `can_check_in` = inside the window); `check_in(p_code text) returns table(event_id uuid, name text)` (normalises case and spaces; P0002 unknown/outside window; P0003 own event; P0001 after 10 wrong tries in an hour; repeat check-in is a no-op); `both_at(p_other uuid) returns text` (the most recent shared event name ending in the last 14 days, only if the caller can see the other's profile, else null).
- Admin: `admin_remove_checkins(p_event uuid, p_reason text) returns int` (logged); `admin_remove_organiser` now also cancels their upcoming events.

- [ ] **Step 1: Failing pgTAP 111** (plan 20), clock fixed: organiser creates an event (code 6 chars from the alphabet); a member can't create (42501); bad fields (http link, 19-hour event, 91 days ahead) → 23514; `whats_on` lists it for a Lagos member with organiser name, `can_check_in` false before the window; check-in at start − 61 min → P0002; at start − 59 min works; lowercase with spaces works; again → no-op; at end + 61 min → P0002; the organiser checking in to their own event → P0003; 10 wrong codes then a right one → P0001; `organiser_events.checkins` null during the event, 2 after; `organiser_new_code` → old code P0002, new code works; `both_at` true for two co-attendees (returns the name), null for someone who didn't check in, null 15 days after the end, null after `admin_remove_checkins`; a cancelled event leaves `whats_on`; `admin_remove_organiser` cancels upcoming events.
- [ ] **Step 2: Run** `pnpm -s db:test` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): events, codes and check-ins; "You were both at…"`.

### Task 3: Date night (database and job) ⭐

**Files:** Create `supabase/migrations/20261205000003_date_night.sql`, `src/app/app/api/jobs/date-night/route.ts`, `src/lib/dates/night.ts`; Modify `src/lib/push/core.ts` (`NotifyKind` adds `"date_night"`, pref `"date_night"`), push_log kind check; Test `supabase/tests/112_date_night.test.sql`, `tests/unit/dates/night.test.ts`

**Interfaces — produces:**
- `is_date_night(t timestamptz default app_now()) returns boolean` (Friday 19:00 ≤ Lagos time < 23:00).
- `swiping_now() returns int` (caller's city; null outside date night; distinct swipers last 10 min, rounded down to 10; null below 20).
- `date_night_due() returns table(user_id uuid)` (Friday ≥ 19:00 and date night on; `date_night` pref not off; active in last 30 days = a swipe, message or sign-in; not yet in `date_night_pushes(user_id, day)`); `mark_date_night(p_user uuid) returns boolean`.
- `night.ts`: `isDateNight(now: Date): boolean`, `nightTheme(now: Date): "throwback" | "foodie" | "holiday"` (week number since 2026-01-02, mod 3), `themePrompt(theme, matchId, day, offset)` (stable like `gameFor`).
- Copy: `app.dates.night` (banner, themes with names and 5 prompts each, push).

- [ ] **Step 1: Failing tests.** pgTAP 112 (plan 8): `is_date_night` false Fri 18:59, true 19:00, true 22:59, false 23:00, false Saturday 20:00; `swiping_now` null with 19 recent swipers, 20 with 20, 30 with 37, null outside date night; `date_night_due` empty at 18:59, includes an active member at 19:00, excludes one with the switch off and one inactive for 31 days; `mark_date_night` true then false. Unit `night.test.ts`: Lagos-time boundaries as above; three consecutive Fridays give three different themes, the fourth repeats the first; `themePrompt` stable for a chat and day.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** migration, `night.ts`, the job (`date_night_due` → `mark_date_night` → `notify(..., "date_night", …)`).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: date night: counter, themes and the 7pm nudge`.

### Task 4: Organiser screens and the poster

**Files:** Create `src/app/app/organise/{layout,page}.tsx`, `src/app/app/organise/events/[id]/poster/page.tsx`, `src/app/app/organise/sample/page.tsx` (+ client), `src/components/organise/{Apply,Dashboard,EventForm,Poster}.tsx`, `src/lib/organise/{types,actions}.ts`; Modify `package.json` (`qrcode`, exact version), Settings ("Run events on Amor" card); Test `tests/e2e/organise-sample.spec.ts`

**Interfaces — consumes:** Tasks 1–2. **Produces:** `OrganiseActions = { apply, save, cancel, newCode, events }`; `posterQr(code: string): Promise<string>` (SVG of `https://app.…/check-in?code=CODE`).

- [ ] **Step 1: Failing e2e** (preview `/organise/sample`, no server calls): not yet an organiser → the apply form (all fields, https link rule shown); pending state; approved state lists events as tickets with code, date, area and "Check-ins: after the event"; create an event (name, venue, area, start, length, link) → appears with a code; "New code" changes the code; "Poster" shows the event name, the code in large letters, and an SVG QR; axe; screenshots at 390 and 1440.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS at all sizes. **Step 5: Commit** `feat: organisers apply, create events and print a QR poster`.

### Task 5: Approving organisers (admins)

**Files:** Create `src/app/app/moderation/organisers/page.tsx` (+ sample), `src/components/moderation/Organisers.tsx`; Modify moderation layout nav (admins only), `src/lib/moderation/actions.ts`; Test `tests/e2e/organisers-sample.spec.ts`

- [ ] **Step 1: Failing e2e** (preview): pending applications with name, organisation, phone, link; approve; decline needs a reason; an approved organiser's events with "Remove check-ins" (reason required); no server calls; axe.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (page refuses non-admins with not-found). **Step 4: Run** — PASS. **Step 5: Commit** `feat: admins approve organisers and can remove an event's check-ins`.

### Task 6: What's on, check-in and "You were both at…" ⭐

**Files:** Create `src/app/app/(tabs)/events/page.tsx` (+ `sample`), `src/app/app/(tabs)/check-in/page.tsx`, `src/components/events/{WhatsOn,CheckIn,BothAt}.tsx`, `src/lib/events/{types,actions,data}.ts`; Modify Discover (an "Events in Lagos" link), Settings link, `src/components/profile/FullProfile.tsx` (`bothAt?: string | null`), `src/lib/profile/data.ts` / discover `profileAction` (fill `bothAt` via `both_at`); Test `tests/e2e/events-sample.spec.ts`, `tests/unit/events/code.test.ts`

**Interfaces — produces:** `normaliseCode(input: string): string` (upper-case, spaces and dashes removed, at most 6); `EventsActions = { checkIn(code) }`.

- [ ] **Step 1: Failing tests.** Unit: `normaliseCode(" ab 12-cd ")` → `"AB12CD"`; letters outside the alphabet kept (the server decides). e2e (preview): What's on lists ticket cards (name, venue · area, date and time, organiser, "Tickets / info ↗"); an ongoing event shows "Check in"; entering a wrong code shows the plain message; the right code shows "You're checked in at {event}. Have fun!"; `/check-in?code=AB12CD` pre-fills the code; the full-profile preview shows the "You were both at {event}" sticker; axe; screenshots.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS. **Step 5: Commit** `feat: What's on, check in with a code, and "You were both at…"`.

### Task 7: Date-night banner and themed games

**Files:** Create `src/components/discover/DateNight.tsx`; Modify Discover page, `src/components/chats/ChatThread.tsx` / `QuietCard.tsx` (theme card), Discover and chat previews; Test `tests/e2e/date-night-sample.spec.ts`

- [ ] **Step 1: Failing e2e** (a preview with the clock set to a Friday 20:00 via a sample prop): the banner reads "It's date night: about 140 people in Lagos are swiping now"; with a count below 20 it reads "It's date night in Lagos."; a chat with messages shows the theme card ("Foodie Friday") with Send it / Another one / Not now, and "Not now" hides it; a new match still shows openers; outside date night no banner; axe.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** (the banner polls `swipingNowAction` about every 60 s while visible). **Step 4: Run** — PASS. **Step 5: Commit** `feat: date-night banner and Friday themed games`.

### Task 8: Real-database test, docs, prototype and wrap-up

**Files:** Create `tests/e2e/events.spec.ts` (real stack; skips without the data API); Modify `tests/e2e/support/admin.ts` (`makeOrganiser`, `makeEvent`), `docs/HOW_AMOR_WORKS.md`, `docs/ARCHITECTURE.md`, `docs/THREAT_MODEL.md` (T-09, T-10), `docs/CONTENT_DRAFTS.md` (theme prompts "Needs your approval"), `docs/PLAN.md`, `docs/LAUNCH_CHECKLIST.md` (`/api/jobs/date-night` Fridays 19:00 Lagos; migrations 20261205…), `design/prototype/screens.ts` + `flow.json`

- [ ] **Step 1:** e2e: an approved organiser creates an event starting now; two members check in with its code; each sees "You were both at {event}" on the other's profile; the organiser sees no count until the end (and can't check in themselves).
- [ ] **Step 2:** Run locally (skips), CI passes.
- [ ] **Step 3:** Docs as listed.
- [ ] **Step 4:** Prototype: What's on, check-in, both-at sticker, date-night banner and theme card, organiser apply/dashboard/poster, approvals; `pnpm prototype`; republish to https://claude.ai/artifact/5XpoNMBy6SdgWpvkxGg8WW.
- [ ] **Step 5:** `pnpm -s test && pnpm -s db:test && pnpm -s lint && pnpm -s format:check`; CI green. Commit `docs: Phase 6B; prototype updated`.
- [ ] **Step 6:** Whole-branch review (fresh reviewer, Review Focus above), one fix pass, report to the owner with screenshots, ask before applying migrations live.
