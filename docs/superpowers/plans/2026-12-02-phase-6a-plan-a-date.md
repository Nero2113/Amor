# Phase 6A: Plan a date — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two matches plan a date inside their chat (a spot Amor suggests from what they both love, at a fair trip for each, and one of up to 3 offered times), then tell a friend and get a "Home safe?" check at the end.

**Architecture:** Spots and date plans are Postgres tables written only through security-definer functions with row-level security, like Phases 3–5. Suggestions are ranked in SQL from the neighbourhood travel-time table and the Loves list. The chat shows the plan as a pinned card; a 15-minute job sends reminders, check-ins and lapses old plans. Venue admin lives in the staff area.

**Tech Stack:** Next.js 16 (App Router, server actions), React 19, Tailwind v4, Supabase Postgres + RLS, pgTAP, Vitest, Playwright + axe, MapLibre GL JS (new dependency) with OpenFreeMap tiles, Python (one-off Overture import script).

**Spec:** `docs/superpowers/specs/2026-12-02-phase-6a-plan-a-date-design.md`

## Global Constraints

- Only the two people in a match whose chat is visible (`chat_visible`) see or act on its plans; members never write `spots`, `date_plans` or related tables directly (writes through functions; pgTAP proves it).
- Exception (owner): after a **set** date's chat ends by block or report, the person who blocked or reported keeps their own card and still gets "Home safe?"; a banned or suspended person gets nothing; nobody can pick, change or cancel then.
- Times: 1 to 3 per plan; within the next 14 days (Lagos); start on the half hour between 07:00 and 22:00 Lagos; length 60 to 360 minutes, default 120.
- Never suggest a hotel, place of worship, private home or other non-public place.
- No member is ever a point on a map; no member location is stored or sent. Areas only (already public on cards).
- "Home safe?" is always sent (no notification switch). Other date pushes follow a new `dates` switch (default on).
- WhatsApp share text carries the match's **first name only**.
- Plan records are deleted 30 days after the end time (or after cancel/lapse), unless copied into a report.
- Lagos time via `app_now()` / `lagos_today()`; jobs are `POST /api/jobs/...` with `CRON_SECRET`, each push sent once.
- Screens at 360 / 390 / 1440, axe clean, no sideways scroll, all copy in `src/content/app.json`, preview pages with no server calls, the scrapbook look.
- Map attribution: "© OpenMapTiles · © OpenStreetMap contributors" and "Places: Overture Maps Foundation".
- The live database is not changed without the owner's approval.

## Review Focus

1. **Both people in the same area, or an area with no travel-time row** → suggestions still appear (trip 0 / unknown sorts last), never an error. Pinned by Task 3 pgTAP "same area" and "unknown trip" cases.
2. **A plan whose chosen spot was hidden after it was set** → the card still shows the spot with "This spot may have changed…", and Tell a friend still works. Pinned by Task 8 pgTAP and Task 7 sample.
3. **Times around midnight and the 14-day edge in Lagos (the server is UTC)** → 22:00 Lagos is allowed, 22:30 is not; a time 14 days minus 30 minutes ahead is allowed, 14 days and 30 minutes is not. Pinned by Task 4 pgTAP and Task 6 unit tests.
4. **Two people acting on one plan at once** (both pick, or one picks while the other cancels) → exactly one outcome, no double set. Pinned by Task 4 pgTAP (pair lock, second action gets P0002).
5. **A job run that crashes halfway** → re-running never sends a reminder or check-in twice. Pinned by Task 5 pgTAP on `mark_date_push`.

---

### Task 1: Spots, spot types and the venue-admin role (database)

**Files:**
- Create: `supabase/migrations/20261204000001_spots.sql`
- Test: `supabase/tests/100_spots.test.sql`

**Interfaces:**
- Produces:
  - `spot_kinds` values: `cafe, eatery, restaurant, grill, lounge, bar, cinema, gallery, theatre, park, beach, mall`.
  - Table `spots(id uuid pk, name text 1–120, kind text, address text null, area_id int → areas, lat numeric(8,5), lng numeric(8,5), price_band int 1–4 null, vibes text[] default '{}', source text check in ('overture','admin'), source_id text null unique, active boolean default true, created_at, updated_at)`.
  - Table `taste_spot_kinds(taste_id text → tastes, kind text, primary key(taste_id, kind))`, seeded: jollof, pepper-soup, small-chops, owambe → restaurant, eatery; suya → grill, eatery; beach-days → beach; afrobeats, amapiano, dancing, clubbing, late-nights, karaoke → lounge, bar; live-music → lounge, bar, theatre; nollywood → cinema; art → gallery; books, brunch, early-mornings → cafe; comedy-shows → theatre; hiking, dogs → park; football → bar; fashion → mall; road-trips → beach, park; gaming → mall.
  - Table `taste_avoid_kinds(taste_id, kind)` seeded for can't-stands: loud-music → lounge, bar; smoking → lounge.
  - `staff.role` also allows `venue_admin`; `is_staff(uid)` now means moderator or admin only; new `can_manage_spots(uid) returns boolean` (admin or venue_admin), granted to authenticated.
  - Members can `select` active spots (id, name, kind, address, area_id, lat, lng, price_band, vibes) only while `can_see_people(auth.uid())`; no member writes.

- [ ] **Step 1: Write the failing pgTAP test** `100_spots.test.sql` (plan 9): active spot readable by an active member; hidden spot not readable; not readable by a waitlisted member; insert/update by a member refused (42501); `is_staff` false and `can_manage_spots` true for a `venue_admin`; `is_staff` true for a moderator, `can_manage_spots` false; `can_manage_spots` true for admin; a spot of kind `hotel` refused by the check (23514).
- [ ] **Step 2: Run** `pnpm -s db:test` — Expected: 100 fails (relation "spots" does not exist).
- [ ] **Step 3: Write the migration** with the tables, seeds, grants, `is_staff` redefinition and `can_manage_spots`.
- [ ] **Step 4: Run** `pnpm -s db:test` — Expected: `Result: PASS` (all earlier moderation tests still pass).
- [ ] **Step 5: Update `scripts/add-staff.mjs`** to accept `venue_admin` as a role (usage line too).
- [ ] **Step 6: Commit** `feat(db): spots, spot types and the venue-admin role`.

### Task 2: Import Lagos spots from Overture

**Files:**
- Create: `scripts/spots/import_overture.py`, `scripts/spots/kinds.py`
- Create (generated, committed): `supabase/migrations/20261204000002_spots_seed.sql`
- Test: `scripts/spots/test_kinds.py` (run with `python3 -I -m pytest scripts/spots`), `supabase/tests/100_spots.test.sql` (extend)

**Interfaces:**
- Consumes: `spots`, `areas(lat, lng)` from Task 1 and Phase 3.
- Produces: `kind_for(basic_category: str, taxonomy: dict|None) -> str | None` in `kinds.py` (None = not suggestable); the seed migration inserting `source='overture'` rows with `source_id` = Overture id and `area_id` = nearest area centre (straight-line distance) within 3 km (farther → skipped).

- [ ] **Step 1: Write failing tests** `test_kinds.py`: `kind_for("cafe")=="cafe"`, `"coffee_shop"→"cafe"`, `"restaurant"→"restaurant"`, `"casual_eatery"→"eatery"`, `"fast_food_restaurant"→"eatery"`, `"bar"→"bar"`, `"lounge"→"lounge"`, `"movie_theater"→"cinema"`, `"art_gallery"→"gallery"`, `"museum"→"gallery"`, `"theatre_venue"→"theatre"`, `"performing_arts_venue"→"theatre"`, `"park"→"park"`, `"beach"→"beach"`, `"shopping_mall"→"mall"`; `None` for `hotel`, `resort`, `christian_place_of_worship`, `religious_organization`, `night_club` (not first-date public seating), `parking`, `None`; a taxonomy hierarchy containing `barbecue`/`suya`/`grill` maps a restaurant to `grill`.
- [ ] **Step 2: Run** `python3 -I -m pytest scripts/spots -q` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement `kinds.py`.**
- [ ] **Step 4: Implement `import_overture.py`:** streams release `2026-11-18.0` places from `https://overturemaps-us-west-2.s3.amazonaws.com` over HTTPS (row-group bbox filter 3.10–3.75 E, 6.38–6.72 N), keeps `confidence >= 0.7` and `operating_status` null or `open`, maps kinds, assigns nearest area, writes the seed migration (header comment: source, release, licence CDLA Permissive 2.0, attribution, row count).
- [ ] **Step 5: Run** the tests and the script — Expected: tests PASS; script prints a count between 600 and 1,400 and writes the migration.
- [ ] **Step 6: Extend 100** with: at least 500 overture spots; no `kind` outside the list; every spot has an `area_id`. Run `pnpm -s db:test` — Expected: PASS.
- [ ] **Step 7: Commit** `feat(db): about 1,000 Lagos spots imported from Overture`.

### Task 3: Spot suggestions ⭐

**Files:**
- Create: `supabase/migrations/20261204000003_suggest_spots.sql`
- Test: `supabase/tests/101_suggest_spots.test.sql`

**Interfaces:**
- Consumes: Task 1 tables, `trip_minutes(a,b)`, `profile_tastes(user_id, taste_id, kind)`, `chat_visible(p_match, viewer)`.
- Produces: `suggest_spots(p_match uuid, p_limit int default 10, p_offset int default 0, p_query text default null) returns table(id uuid, name text, kind text, address text, area_name text, lat numeric, lng numeric, my_minutes int, their_minutes int, reason text)`.
  - Caller must be in the match with `chat_visible`, else P0002.
  - Excludes inactive spots and kinds avoided by either person's can't-stands.
  - `reason`: the taste id both people love that maps to the spot's kind (first by tastes order), else null; `p_query` filters by name (case-insensitive) and keeps the same ordering.
  - Order: `score asc, id`, where `score = greatest(mine, theirs) + f * abs(mine - theirs) - 25 * (shared love) - 8 * (one person's love)`, unknown trip = 120, `f = 0.5`, or `1.0` when either person can't stand traffic.

- [ ] **Step 1: Write the failing pgTAP test** (plan 9), with a Yaba member and a Lekki Phase 1 member in a match and spots in Yaba, Lekki Phase 1, Victoria Island and Ikoyi:
  - a spot both love by kind (both love suya, a `grill`) ranks first with `reason = 'suya'`;
  - among equal-love spots, the first has the smallest `greatest(my_minutes, their_minutes)` (halfway beats either home area);
  - a member who can't stand loud music gets no `lounge`/`bar`;
  - hidden spots never appear;
  - same-area pair: spots in that area come first, `my_minutes = their_minutes = 0`;
  - an area with no travel row still returns rows (unknown trip sorts last);
  - `p_query 'beach'` returns only names containing it;
  - with a "traffic" can't-stand, a spot with trips 20/40 ranks below one with 30/30 that it would otherwise beat;
  - a non-member of the match gets P0002.
- [ ] **Step 2: Run** `pnpm -s db:test` — Expected: 101 FAIL (function does not exist).
- [ ] **Step 3: Implement** `suggest_spots`; revoke from public/anon, grant to authenticated.
- [ ] **Step 4: Run** `pnpm -s db:test` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): spot suggestions by fair trip and shared loves`.

### Task 4: Date plans (database) ⭐

**Files:**
- Create: `supabase/migrations/20261204000004_date_plans.sql`
- Test: `supabase/tests/102_date_plans.test.sql`

**Interfaces:**
- Consumes: `matches`, `chat_visible`, `blocks`, `reports`, `profiles.suspended_until/status`, `report_user`, Task 1–3.
- Produces:
  - Table `date_plans(id uuid pk, match_id → matches cascade, proposer uuid, spot_id → spots, status text check in ('proposed','set','cancelled','lapsed','replaced'), chosen int null, spot_changed boolean default false, created_at, decided_at, ends_at timestamptz null)`; one row with status in ('proposed','set') per match (partial unique index).
  - Table `date_plan_times(plan_id → date_plans cascade, position int 1–3, starts_at timestamptz, ends_at timestamptz, pk(plan_id, position))`.
  - `date_time_ok(starts_at timestamptz, ends_at timestamptz) returns boolean` (the Global Constraints time rules, Lagos).
  - `plan_visible(p_plan uuid, viewer uuid) returns boolean`: viewer is in the match, not banned/suspended, and (`chat_visible`, or status `set` and viewer blocked or reported the other person).
  - `propose_date(p_match uuid, p_spot uuid, p_times jsonb) returns uuid`: `[{"starts_at": iso, "ends_at": iso}, …]`; 23514 on bad times/count; P0002 if not `chat_visible` or spot inactive; P0001 if a **set** plan exists; an existing **proposed** plan becomes `replaced`.
  - `pick_date_time(p_plan uuid, p_position int) returns void`: only the non-proposer, only `proposed`, only while `chat_visible` and the time is still in the future; sets status `set`, `chosen`, `ends_at`, `decided_at`, and `matches.first_message_at = coalesce(first_message_at, app_now())`; P0002 otherwise.
  - `cancel_date(p_plan uuid) returns void`: either person, status proposed/set, `chat_visible`; → `cancelled`.
  - `my_date_plan(p_match uuid) returns table(id, status, proposer_is_me boolean, spot_id, spot_name, spot_kind, spot_address, spot_lat, spot_lng, area_name, my_minutes, their_minutes, other_name text, times jsonb, chosen int, spot_changed boolean, can_act boolean)`: the active (or, for the blocker, the set) plan visible to the caller; `can_act` false when only `plan_visible` via block/report.
  - All three actions take the same pair advisory lock as `like_user`.
  - `report_user` also copies the match's latest plan (if any) into new `report_date_context(report_id → reports cascade, spot_name, spot_address, status, starts_at, ends_at)`, staff-only RLS.
  - `cleanup_date_plans() returns int` (service role): deletes plans 30 days past `ends_at`/decided, unless their match has an open report.

- [ ] **Step 1: Write the failing pgTAP test** (plan 18), clock fixed with `amor.now` = `2026-12-04 12:00+01`:
  - propose with 3 valid times works; the other sees it in `my_date_plan` with `can_act`;
  - 4 times, 0 times, a 22:30 start, a 06:30 start, a 14:15 start, a 45-minute length, a 7-hour length, a time 14 days + 30 min ahead each → 23514; 22:00 start and 14 days − 30 min ahead are accepted;
  - the proposer can't pick (P0002); the other picks position 2 → `set`, `chosen = 2`, the match's `first_message_at` is set;
  - a second pick → P0002 (already set);
  - proposing while a date is set → P0001; after `cancel_date`, proposing works;
  - "Suggest changes": the other proposes while a plan is proposed → old status `replaced`, new one active;
  - a stranger can't read `date_plans` or call `my_date_plan` for the match (empty);
  - a member can't insert into `date_plans` (42501);
  - after a set date, A blocks B: A's `my_date_plan` still returns it with `can_act = false`; B gets nothing; A's `cancel_date` → P0002;
  - after a set date, B is suspended: B gets nothing;
  - a report by A on B copies the plan into `report_date_context`;
  - `cleanup_date_plans()` removes a plan 31 days past its end, keeps one 29 days past, keeps one whose match has an open report.
- [ ] **Step 2: Run** `pnpm -s db:test` — Expected: 102 FAIL.
- [ ] **Step 3: Implement the migration** (re-create `report_user` from its latest definition in `20261202000009_review_fixes.sql`, adding the plan copy).
- [ ] **Step 4: Run** `pnpm -s db:test` — Expected: PASS (all of 060–080 still pass).
- [ ] **Step 5: Commit** `feat(db): date plans: propose, pick, cancel; reports keep the plan`.

### Task 5: Date jobs, pushes and the Dates switch ⭐

**Files:**
- Create: `supabase/migrations/20261204000005_date_jobs.sql`, `src/app/app/api/jobs/date-reminders/route.ts`
- Modify: `src/lib/push/core.ts` (`NotifyKind` + `PREF_FOR`), Settings notifications form (the component behind `app.settings.notifications`), `src/content/app.json` (`settings.notifications.dates`, `push.date*`)
- Test: `supabase/tests/103_date_jobs.test.sql`, `tests/unit/push/core.test.ts` (extend)

**Interfaces:**
- Consumes: Task 4.
- Produces:
  - `notification_prefs.dates boolean default true`.
  - `NotifyKind` adds `"date"` (pref `"dates"`) and `"date_checkin"` (pref `null`: always sent).
  - Table `date_pushes(plan_id → date_plans cascade, user_id, kind text check in ('reminder','checkin','spot_changed'), sent_at, pk(plan_id, user_id, kind))`.
  - `lapse_date_plans() returns int`: proposed plans whose latest start has passed → `lapsed`.
  - `dates_due(p_kind text) returns table(plan_id, user_id, other_name, spot_name, starts_at, ends_at)`: `reminder` = set plans starting today (Lagos) and now ≥ 09:00 Lagos (or set after 09:00), `checkin` = set plans whose `ends_at` ≤ now, both limited to people with `plan_visible` and not yet in `date_pushes`.
  - `mark_date_push(p_plan uuid, p_user uuid, p_kind text) returns boolean` (true only the first time).
  - `my_checkins() returns table(plan_id, other_name, spot_name, ends_at)`: the caller's set plans ended in the last 24 h with no answer; `answer_checkin(p_plan uuid, p_answer text)` with `p_answer in ('safe','help')`, stored in `date_checkins(plan_id, user_id, answer, answered_at)`.
  - Route `POST /api/jobs/date-reminders`: `jobAllowed` → `lapse_date_plans`, `cleanup_date_plans`, then for `reminder` and `checkin` rows: `mark_date_push` first, then `notify` (`date` / `date_checkin`), returning `{ lapsed, reminded, checked }`.
  - Server actions in later tasks call `notify(otherId, "date", …)` for proposed / set / cancelled.

- [ ] **Step 1: Write failing tests:** `core.test.ts`: `PREF_FOR.date === "dates"`, `PREF_FOR.date_checkin === null`, a `date_checkin` notify is sent even when `allowed` returns false. `103_date_jobs` (plan 9): reminder due at 09:00 on the day, not at 08:59; check-in due at `ends_at`, not before; a blocked-by-A plan: check-in due for A, not B; `mark_date_push` true then false; a lapsed proposal after its last start; `answer_checkin('safe')` removes it from `my_checkins`; `answer_checkin('maybe')` → 23514; `dates` pref defaults true.
- [ ] **Step 2: Run** `pnpm -s test` and `pnpm -s db:test` — Expected: both FAIL on the new cases.
- [ ] **Step 3: Implement** the migration, `core.ts` change, route, Settings toggle ("Date plans and reminders") and copy (`push.dateProposed`, `push.dateSet`, `push.dateCancelled`, `push.dateReminder`, `push.dateCheckin` with `{name}` / `{spot}` / `{time}` placeholders).
- [ ] **Step 4: Run** `pnpm -s test && pnpm -s db:test && pnpm -s lint` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: date reminders, "Home safe?" check-ins and the Dates switch`.

### Task 6: The plan sheet: spots and times (UI) ⭐

**Files:**
- Create: `src/lib/dates/types.ts`, `src/lib/dates/times.ts`, `src/lib/dates/actions.ts`, `src/lib/dates/data.ts`, `src/components/dates/PlanSheet.tsx`, `src/components/dates/SpotList.tsx`, `src/components/dates/TimesPicker.tsx`, `src/app/app/chats/sample-plan/page.tsx` (+ client sample)
- Modify: `src/components/chats/ChatThread.tsx` ("Plan a date" button in the header, below "See {name}'s profile"), `src/app/app/chats/[match]/page.tsx`, `src/content/app.json` (`dates.*`)
- Test: `tests/unit/dates/times.test.ts`, `tests/e2e/dates-sample.spec.ts`

**Interfaces:**
- Consumes: `suggest_spots`, `propose_date`, `my_date_plan` (Tasks 3–4).
- Produces:
  - `type Spot = { id; name; kind; address: string | null; area: string; lat: number; lng: number; myMinutes: number | null; theirMinutes: number | null; reason: string | null }`.
  - `type DateTime = { startsAt: string; endsAt: string }`; `type DatePlan = { id; status: "proposed" | "set"; proposerIsMe: boolean; spot: Spot; otherName: string; times: DateTime[]; chosen: number | null; spotChanged: boolean; canAct: boolean }`.
  - `times.ts`: `slotOptions(now: Date): { day: string; label: string; starts: string[] }[]` (14 Lagos days, half-hour starts 07:00–22:00, past ones dropped), `validTime(t: DateTime, now: Date): boolean` (same rules as `date_time_ok`), `lagosLabel(iso: string): string` ("Sat 7 Dec, 2:00pm").
  - Actions: `suggestSpotsAction(matchId, query?, offset?) → Spot[]`, `proposeDateAction(matchId, spotId, times: DateTime[]) → { ok: true } | { error: string }` (notifies the other person, `date`).
  - `type DateActions = { suggest: typeof suggestSpotsAction; propose: typeof proposeDateAction; pick: typeof pickTimeAction; cancel: typeof cancelDateAction }` in `types.ts` (Task 7 adds `pickTimeAction` and `cancelDateAction`; Task 6 defines the type with all four and stubs the last two to throw until then).
  - `ChatThread` new props `plan?: DatePlan | null` and `dateActions?: DateActions` (preview stand-ins, as `ChatActions`).
  - `TimesPicker` prop `daytimeFirst: boolean` (true when either person can't stand late nights: starts before 18:00 are listed first and later ones are marked "late"), from `my_date_plan`/the page.
  - Reason copy: `dates.reason` "You both love {love}" (love label from the Loves list); `dates.trip` "~{mine} for you · ~{theirs} for {name}" using the deck's trip label rounding.

- [ ] **Step 1: Write failing unit tests** `times.test.ts` (clock `2026-12-04T11:00:00Z` = 12:00 Lagos): today's first start is 12:30; 14 days are offered; the last day stops before now + 14 days; 22:00 offered, 22:30 not; `validTime` false for 45 min and 7 h, true for 2 h; `lagosLabel("2026-12-05T13:00:00Z") === "Sat 5 Dec, 2:00pm"`.
- [ ] **Step 2: Write the failing e2e** `dates-sample.spec.ts` "plan a date from a chat (preview, no server calls)": open `/chats/sample-plan`; tap "Plan a date"; the Spots list shows "Suya Spot, Lekki" first with "You both love Suya" and "~20 min for you · ~25 min for Chioma"; search "beach" filters; pick a spot, add Sat 2pm and Sat 6pm, send; the pinned card shows the spot and both times; no POST with `next-action`; axe clean; screenshot `plan-sheet-{project}.png`.
- [ ] **Step 3: Run** `pnpm -s test` and the e2e — Expected: FAIL.
- [ ] **Step 4: Implement** the lib, components (sheet uses the existing `Sheet`; times as taped chips; three tabs Spots / Map / Times, Map tab filled in Task 7) and the sample page (made-up spots near Lekki/Yaba, scenery-free).
- [ ] **Step 5: Run** `pnpm -s test`, the e2e at 360/390/1440, `pnpm -s lint` — Expected: PASS, no sideways scroll.
- [ ] **Step 6: Commit** `feat: plan a date from the chat: suggested spots and up to 3 times`.

### Task 7: The map and the date card (set date, tell a friend, Home safe?) ⭐

**Files:**
- Create: `src/components/dates/SpotMap.tsx`, `src/components/dates/DateCard.tsx`, `src/components/dates/HomeSafe.tsx`, `src/lib/dates/share.ts`, `src/app/app/chats/sample-date/page.tsx` (+ client sample)
- Modify: `package.json` (add `maplibre-gl`), `src/lib/dates/actions.ts` (`pickTimeAction`, `cancelDateAction`, `answerCheckinAction`), `src/app/app/(tabs)/layout.tsx` (Home safe banner from `my_checkins`), `src/content/app.json`
- Test: `tests/unit/dates/share.test.ts`, `tests/e2e/dates-sample.spec.ts` (extend)

**Interfaces:**
- Consumes: Task 6 types; `pick_date_time`, `cancel_date`, `my_checkins`, `answer_checkin`.
- Produces:
  - `shareText(p: { otherFirstName: string; spotName: string; address: string | null; startsAt: string; endsAt: string }): string` and `whatsappLink(text: string): string` (`https://wa.me/?text=` + encoded).
  - `directionsLink(lat: number, lng: number, name: string): string` (`https://www.google.com/maps/search/?api=1&query=lat,lng`).
  - `SpotMap({ spots, areas: { name; lat; lng }[], onPick })`: MapLibre with style `https://tiles.openfreemap.org/styles/liberty`, pins as HTML markers (`data-testid="spot-pin"`, aria-label = spot name), each area as a ~1.5 km shaded circle labelled with its name, attribution visible; if the style fails to load, the pins still render as a list fallback.
  - `DateCard({ plan, actions })` states: proposed (mine: "Waiting for {name}" + Cancel; theirs: time chips + Suggest changes), set (date, spot, trips, Get directions, Tell a friend, Cancel), spotChanged note, `canAct=false` (read-only, Tell a friend only).
  - `HomeSafe` banner: "Home safe after your date with {name}?" Yes / I need help (sheet with 112, 767, safety tips, Report or block).

- [ ] **Step 1: Write failing unit tests** `share.test.ts`: text contains "Chioma" and not her surname or any id; contains the spot name, address, "Sat 5 Dec, 2:00pm" and "4:00pm"; contains "check on me" with 4:30pm (end + 30 min); `whatsappLink` starts with `https://wa.me/?text=` and decodes back to the text.
- [ ] **Step 2: Extend the failing e2e:** `/chats/sample-date`: the other person's card offers 3 times → tap "Sat 6pm" → card shows "Date set" with Get directions and Tell a friend (link starts `https://wa.me/?text=`); the Map tab shows 1 pin per suggested spot and the two area labels "Yaba" and "Lekki Phase 1", and no element carries a member's coordinates (`data-lat` only on pins); the Home safe banner → "I need help" shows 112 and 767; axe clean; screenshots `date-card-{project}.png`, `home-safe-{project}.png`.
- [ ] **Step 3: Run** — Expected: FAIL.
- [ ] **Step 4: Install** `pnpm add maplibre-gl` (pin the exact version); implement components, actions (pushes: `date` to the other person on pick and cancel) and the banner.
- [ ] **Step 5: Run** unit + e2e at all sizes + lint — Expected: PASS.
- [ ] **Step 6: Commit** `feat: date card, spot map, tell a friend and Home safe?`.

### Task 8: Venue admin and member flags ⭐

**Files:**
- Create: `supabase/migrations/20261204000006_spot_admin.sql`, `src/app/app/venues/layout.tsx`, `src/app/app/venues/page.tsx`, `src/app/app/venues/[id]/page.tsx`, `src/app/app/venues/new/page.tsx`, `src/app/app/venues/flags/page.tsx`, `src/app/app/venues/sample/page.tsx`, `src/lib/venues/{actions,data}.ts`
- Modify: `src/components/dates/SpotList.tsx` ("Closed or wrong?" link), Settings staff card (also shows "Venues" when `can_manage_spots`), `src/content/app.json` (`venues.*`)
- Test: `supabase/tests/104_spot_admin.test.sql`, `tests/e2e/venues-sample.spec.ts`

**Interfaces:**
- Consumes: Tasks 1, 4, 5 (`date_pushes` kind `spot_changed`).
- Produces:
  - `flag_spot(p_spot uuid, p_note text default null)` (members; one open flag per member per spot) → `spot_flags(id, spot_id, reporter, note ≤ 300, created_at, resolved_at, resolved_by)`.
  - `admin_save_spot(p_spot uuid null, p jsonb) returns uuid` (create when null; fields of `spots` except source/source_id) and `admin_set_spot_active(p_spot uuid, p_active boolean, p_reason text)`; both require `can_manage_spots`, else 42501; every call writes `spot_changes(spot_id, actor, action, before jsonb, after jsonb, reason, at)`.
  - Hiding a spot: proposed plans at it → `lapsed`; set plans → `spot_changed = true`; returns the affected `(plan_id, user_id)` pairs so the action can push "spot_changed" once each (`mark_date_push`).
  - `admin_spots(p_query text, p_kind text, p_active boolean, p_offset int)`, `admin_spot_flags()` (open, oldest first), `admin_resolve_flag(p_flag uuid)`.

- [ ] **Step 1: Write failing pgTAP** `104` (plan 9): a venue admin creates, edits and hides a spot; a moderator and a member can't (42501); each change logged with before/after; hiding lapses a proposed plan and marks a set one `spot_changed`, returning both people of the set plan; a member flags a spot once (second open flag → 23505); `admin_spot_flags` lists it; resolving removes it from the queue.
- [ ] **Step 2: Write the failing e2e** `venues-sample.spec.ts`: `/venues/sample` lists spots with search and kind filter; open one, edit the name, hide with a reason (stand-in actions, no server calls); the Flags tab shows "Closed or wrong" reports; axe clean; screenshots at 390 and 1440.
- [ ] **Step 3: Run** — Expected: FAIL.
- [ ] **Step 4: Implement** the migration, pages (same header style as moderation), actions (push `date` with `push.dateSpotChanged` to affected people), and the member flag link.
- [ ] **Step 5: Run** `pnpm -s db:test`, e2e, lint — Expected: PASS.
- [ ] **Step 6: Commit** `feat: venue admin: edit, hide and add spots; members flag closed spots`.

### Task 9: Real-database browser test, docs, prototype and wrap-up

**Files:**
- Create: `tests/e2e/dates.spec.ts` (real stack; skips without the data API, runs in CI)
- Modify: `tests/e2e/support/admin.ts` (`makeSpot(...)`), `docs/HOW_AMOR_WORKS.md` (§5h Plan a date, Settings switch, tests counts), `docs/ARCHITECTURE.md` (spots, date plans, jobs), `docs/THREAT_MODEL.md` (T-11 share-my-date done, T-14 reports include plans, T-23 no member on maps), `docs/PLAN.md` (6A built), `docs/research/LOCATION_AND_MAPS.md` (measured Overture counts), `design/prototype/screens.ts` + `flow.json` (plan sheet, map, date card set, Home safe, venues)

- [ ] **Step 1: Write the e2e** "two members plan a date": A and B matched (`makeMatch`), spots made with `makeSpot` in Yaba and Lekki; A proposes from the chat; B sees the card and picks a time; both see "Date set"; B blocks A → A's card stays read-only with Tell a friend, B's chat is gone.
- [ ] **Step 2: Run locally** — Expected: skipped (no data API); push and confirm it passes in CI.
- [ ] **Step 3: Update the docs** listed above.
- [ ] **Step 4: Update the prototype** (new screens and taps), run `pnpm prototype`, republish to https://claude.ai/artifact/5XpoNMBy6SdgWpvkxGg8WW.
- [ ] **Step 5: Run** `pnpm -s test && pnpm -s db:test && pnpm -s lint && pnpm -s format:check`; CI green on the branch.
- [ ] **Step 6: Commit** `docs: Phase 6A Plan a date; prototype updated`.
- [ ] **Step 7:** Whole-branch review (fresh reviewer, Review Focus above), fix pass, report to the owner with screenshots, and ask before applying migrations live.
