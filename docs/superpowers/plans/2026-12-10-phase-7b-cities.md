# Phase 7B — Abuja and Port Harcourt Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Abuja and Port Harcourt ship closed with their own neighbourhoods, travel times, spots and maps. Members sign up and wait, staff open each city with one button, members move city through support, and events and mixers run per city.

**Architecture:** Reuse `cities.active` (a closed city already hides its members everywhere through `can_see_people`/`is_visible_profile`). Add two narrow exceptions: matched pairs always see each other, and ticket holders keep using their mixer. Opening a city and city moves are service-role/staff functions with exactly-once bookkeeping. Pushes go out through a jobs route, as Plus and mixers do.

**Tech Stack:** Next.js 16 (App Router, server actions, `connection()`), Supabase Postgres (RLS, security-definer functions), pgTAP, Vitest, Playwright + axe.

**Spec:** `docs/superpowers/specs/2026-12-09-phase-7b-cities-design.md`

## Global Constraints

- City ids: `lagos`, `abuja`, `port-harcourt`. `elsewhere` is the free-text waitlist and is never an Amor city.
- Abuja and Port Harcourt stay `active = false` in every migration. Only `admin_open_city` opens a city.
- Migrations are named `20261210000001_…` onwards. pgTAP files are numbered from `123_`. Nothing is applied to the live Supabase project.
- Travel formula, unchanged: straight-line km × 1.4 ÷ 22 km/h × 60. Add +15 only when both areas have a `side` and the sides differ. Minimum 5 between different areas.
- Members are never told the men/women split of who's waiting. Only staff see it.
- Matched pairs always see each other's profile, photos, voice and prompts, unless one has blocked the other, they've unmatched, or the other is banned or pending deletion.
- Moving city never touches matches, chats, tickets, check-ins or Plus.
- New push kinds `city_open` and `city_move` are always on: no settings switch.
- All copy lives in `src/content/app.json`. Lagos members see today's words unchanged.
- No real NINs, selfies or passports in test data. Sample photos are scenery only.
- Test at 360, 390 and 1440. Every page passes axe.

## Review Focus

1. A member in a closed city reaching someone through a side door: the Likes you list, `person_age`, Top Picks, the Date Night count, Who's coming, or a storage URL for a photo. Expect nothing from any of them, except for their own matches.
2. Pressing Open city twice, or the push job running twice. Expect one launch row and exactly one push per member.
3. A member changing `city_id` directly through the API after onboarding, skipping support. Expect the change to be refused.
4. Approving a move that was cancelled a moment earlier, or two staff approving the same move. Expect exactly one outcome.
5. A mixer ticket holder whose city is closed opening the mixer page and being scanned at the door. Expect both to work. Anyone else from a closed city sees nothing.

---

### Task 1: City data — neighbourhoods and travel times

**Files:**
- Create: `supabase/migrations/20261210000001_cities_data.sql`
- Test: `supabase/tests/123_cities_data.test.sql`

**Interfaces:**
- Produces: `areas` rows for `abuja` and `port-harcourt`, with `lat`, `lng` and `side = null`; `area_travel` rows for every same-city pair; `trip_minutes(a, b)`, unchanged.

- [ ] **Step 1: Write the failing pgTAP test** `123_cities_data.test.sql`:
  - `is(count(*) where city_id='abuja', 28)` and `is(count(*) where city_id='port-harcourt', 23)`. Use the spec's exact names, including `Abuja (other)` and `Port Harcourt (other)`.
  - Every abuja/PH area has non-null lat/lng and a null side.
  - `trip_minutes(Wuse, Wuse) = 0`.
  - `trip_minutes(Maitama, Gwagwalada)` equals the formula with no +15.
  - `trip_minutes(Lagos Ikeja, Abuja Wuse)` is null: there are no cross-city rows.
  - Lagos rows are unchanged: `count(*) where city_id='lagos'` matches the count before this migration.
  - Both cities are still `active = false`.
- [ ] **Step 2: Run it** with `bash scripts/db-test.sh supabase/tests/123_cities_data.test.sql`. Expected: FAIL, because the counts are 0.
- [ ] **Step 3: Write the migration.** Insert the areas with approximate centre points. Then insert `area_travel` for both cities using the Lagos `INSERT … SELECT` with the side clause `case when a.side is not null and b.side is not null and a.side <> b.side then 15 else 0 end`, limited to `a.city_id in ('abuja','port-harcourt')`, with `on conflict do nothing`.
- [ ] **Step 4: Run test 123 and the full pgTAP suite.** Expected: PASS, all green.
- [ ] **Step 5: Commit** with the message `feat(cities): Abuja and Port Harcourt neighbourhoods and travel times`.

### Task 2: Date spots per city, and Plan a Date stays in one city

**Files:**
- Modify: `scripts/spots/import_overture.py`. Add `--city lagos|abuja|port-harcourt` with a bbox per city:
  - Abuja: `(7.20, 7.60, 8.85, 9.20)`
  - Port Harcourt: `(6.90, 7.15, 4.70, 4.95)`
  - Write the output to a file named for the city.
- Create: `supabase/migrations/20261210000002_spots_abuja.sql` and `20261210000003_spots_port_harcourt.sql`, both generated by the script.
- Create: `supabase/migrations/20261210000004_spots_one_city.sql`, which recreates `suggest_spots`.
- Test: `supabase/tests/124_spots_cities.test.sql`
- Modify: the Plan a Date sheet, which shows `app.dates.differentCities` when the result is the empty "different cities" case.

**Interfaces:**
- Produces: `suggest_spots(p_match, p_limit, p_offset, p_query)`. The signature is unchanged; it now returns only spots whose area is in the asker's city. It returns no rows when the two members' `city_id`s differ.
- Produces: `plan_date_cities_differ(p_match uuid) returns boolean`. Granted to authenticated, and only true for a participant. The UI uses it to choose the note.

- [ ] **Step 1: Write the failing pgTAP test** `124`:
  - A Lagos pair never gets an Abuja spot, even when `p_query` matches an Abuja spot's name.
  - An Abuja pair gets only Abuja spots.
  - A Lagos–Abuja match gets 0 rows, and `plan_date_cities_differ` is true.
  - A non-participant calling `plan_date_cities_differ` gets false.
  - `count(spots) where area city = 'abuja'` > 50 and the same for port-harcourt (the generated seeds exist).
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Run the script for both cities** with `python3 -I scripts/spots/import_overture.py --city abuja`, then `--city port-harcourt`. If the Overture host is blocked, stop and record a ruling. Never hand-write spots.
- [ ] **Step 4: Write migration 004 and the UI note.** Copy: `"differentCities": "You're in different cities right now, so there's nowhere to suggest. Chat away!"`
- [ ] **Step 5: Run test 124, the full pgTAP suite, and the existing Plan a Date e2e.** Expected: all PASS.
- [ ] **Step 6: Commit.**

### Task 3: Visibility — closed cities stay hidden, except to matches and ticket holders

**Files:**
- Create: `supabase/migrations/20261210000005_city_visibility.sql`
- Test: `supabase/tests/125_city_visibility.test.sql`

**Interfaces:**
- Produces: `is_my_match(pid uuid) returns boolean`. It is security definer, revoked from public/anon, and granted to authenticated. It is true when a `matches` row exists between `auth.uid()` and `pid` with `unmatched_at is null`, there is no block either way, and `pid`'s status is not `banned` or `pending_deletion`. Use the column names the matches table actually has.
- Produces: the select policies on `profiles`, `photos`, `voice_intros` and `prompt_answers`, plus the storage policies for the photos and voice buckets, become `(existing condition) or public.is_my_match(<owner>)`. `person_age(pid)` gets the same.
- Produces: `holds_ticket(p_mixer uuid) returns boolean`, true for an `issued` ticket owned by `auth.uid()`. Mixer page reads, `whos_coming` for the holder's own opt-in, and the holder's ticket QR read become `can_see_people(auth.uid()) or holds_ticket(mixer)`. `admin_scan` already ignores the member's city; the test confirms that.

- [ ] **Step 1: Write the failing pgTAP test** `125`. Fixtures:
  - Lagos members A and B, matched.
  - Lagos member C, who is not matched with anyone here.
  - A is moved to Abuja by updating `profiles` as postgres. Abuja is closed.
  - Assertions:
    - As A: B's profile, photos, voice and prompts rows are readable, and `person_age(B)` is not null. C's rows read 0, and `discover_deck`, `top_picks`, `likes_you` and `whats_on` return 0 rows.
    - As B: A's profile and photos are readable, and A never appears in `discover_deck` (even after B's swipes are cleared) or in `likes_you`.
    - As C: A is invisible in profiles, photos and the deck.
    - After B blocks A: each is invisible to the other.
    - After unmatching: invisible.
    - Ticket holder: A holds an issued ticket for a Lagos mixer. As A, the mixer page read returns the mixer and `admin_scan` for A's token succeeds. An Abuja member without a ticket gets 0 rows for that mixer.
- [ ] **Step 2: Run it.** Expected: FAIL on the matched-pair reads.
- [ ] **Step 3: Write migration 005.** Before writing, `grep` the latest definition of each policy and function it replaces (`can_see_people` appears in 19 migrations), and recreate it from that latest text.
- [ ] **Step 4: Run test 125, the full pgTAP suite and the unit suite.** Expected: all green.
- [ ] **Step 5: Commit.**

### Task 4: Onboarding — choose your city

**Files:**
- Create: `src/lib/cities/match.ts` and `src/lib/cities/types.ts`
- Modify:
  - `src/lib/onboarding/actions.ts`: `saveArea` reads `cityId`, and `joinWaitlist` matches typed names.
  - `src/components/onboarding/AreaForm.tsx`: city chips, a map per city, and nearest-area matching across all cities.
  - The area page loader, which loads areas for all three cities.
- Create: `src/components/onboarding/maps/{Lagos,Abuja,PortHarcourt}Map.tsx`. Move today's Lagos SVG and pins into `LagosMap`. Draw the Abuja and PH doodles in the same style, with 5 pins each (Claude's call).
- Test: `tests/unit/cities/match.test.ts` and `tests/e2e/onboarding-city.spec.ts`

**Interfaces:**
- Produces: `type CityId = "lagos" | "abuja" | "port-harcourt"`, `CITY_NAMES: Record<CityId, string>`.
- Produces: `matchCity(typed: string): CityId | null`. Matching trims and lowercases, ignores punctuation and a trailing " city", " state" or " fct", and recognises these names:
  - lagos, eko → `lagos`
  - abuja, fct, f.c.t → `abuja`
  - port harcourt, portharcourt, port-harcourt, ph, p.h, phc → `port-harcourt`
  - Anything else → null.
- Produces: `saveArea` takes form fields `cityId` and `areaId`. It refuses a `cityId` that isn't a `CityId`, and the database refuses an area outside the city.
- Produces: `joinWaitlist`, when `matchCity` hits, returns `{ matchedCity: CityId }` without saving, and the form switches to that city's map.

- [ ] **Step 1: Write the failing unit tests** in `match.test.ts`:
  - `"Abuja"`, `" FCT "`, `"F.C.T"` and `"Abuja city"` → `abuja`.
  - `"PH"`, `"Port-Harcourt"` and `"portharcourt"` → `port-harcourt`.
  - `"Lagos State"` → `lagos`.
  - `"Ibadan"`, `""` and `"Phoenix"` → null. "Phoenix" must not match "ph".
- [ ] **Step 2: Run** `pnpm -s vitest run tests/unit/cities`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `match.ts` and `types.ts`.** Run the tests. Expected: PASS.
- [ ] **Step 4: Write the failing e2e test** `onboarding-city.spec.ts`. It runs against the real database, so it skips locally and runs in CI.
  - A new member picks Abuja → Wuse and continues to verify.
  - Their profile has `city_id = abuja`.
  - Typing "fct" under Somewhere else switches to the Abuja map.
  - Run axe at 360, 390 and 1440.
  - Add a sample-page check at `/onboarding/area/sample?city=abuja` that runs locally.
- [ ] **Step 5: Implement the form, maps and actions.** Copy:
  - `area.body`: "Choose your city and area so we can show people nearby. We never use your exact location."
  - `area.cities`: "Lagos", "Abuja", "Port Harcourt", "Somewhere else"
  - `area.other` becomes "Somewhere else"
  - `area.backToLagos` becomes "Back to the cities"
- [ ] **Step 6: Run** the unit suite, the e2e sample spec locally, typecheck and lint. Expected: all green.
- [ ] **Step 7: Commit.**

### Task 5: Waiting in a closed city

**Files:**
- Create: `supabase/migrations/20261210000006_city_status.sql`
- Test: `supabase/tests/126_city_status.test.sql`
- Create: `src/lib/cities/data.ts` and `src/components/cities/Waiting.tsx`
- Modify:
  - The Discover, Likes, Chats-empty and Events pages: when `!status.open`, render `<Waiting>` or its empty-state variant instead of the deck or lists.
  - `/onboarding/waitlist`: add the "pick your area" link for matched free-text waiters.
  - The Plus page and Settings Plus card: hide checkout when the city is closed, but keep showing an existing membership.
- Create: the sample route `/discover/sample?waiting=abuja`.
- Test: `tests/e2e/waiting-sample.spec.ts`

**Interfaces:**
- Produces, SQL: `my_city_status() returns table (city_id text, city_name text, open boolean, waiting int, suggested_city text)`.
  - `waiting` counts members in that city with onboarding finished and `status='active'`. It is null when the city is open.
  - `suggested_city` is `matchCity`'s result for `elsewhere` members, computed in SQL with the same name list as a `city_aliases` table seeded in this migration.
- Produces, TS: `loadCityStatus(supabase): Promise<CityStatus>` with `type CityStatus = { cityId: string; cityName: string; open: boolean; waiting: number | null; suggestedCity: CityId | null }`.

- [ ] **Step 1: Write the failing pgTAP test** `126`:
  - With 3 active, 1 paused and 1 still-onboarding Abuja members, an Abuja member sees `open=false, waiting=3`.
  - A Lagos member sees `open=true, waiting=null`.
  - An `elsewhere` member who typed "FCT" sees `suggested_city='abuja'`. One who typed "Ibadan" sees null.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Write the migration.** Run test 126. Expected: PASS.
- [ ] **Step 4: Write the failing sample e2e** `waiting-sample.spec.ts`:
  - The Discover sample with waiting=abuja shows "Amor opens in Abuja soon" and "214 people waiting".
  - It shows no deck and no Plus checkout button.
  - Run axe at 360, 390 and 1440.
- [ ] **Step 5: Implement the pages and copy.**
  - `app.cities.waiting`:
    - title: "Amor opens in {city} soon"
    - count: "{n} people waiting"
    - body: "We open a city once there are enough people for great matches. We'll send you a push the moment it's live. Meanwhile, make your profile shine."
    - invite: "Invite friends in {city}"
    - pickArea: "Amor is coming to {city}. Pick your area"
- [ ] **Step 6: Run** the sample e2e, the full unit suite, typecheck and lint. Expected: green.
- [ ] **Step 7: Commit.**

### Task 6: Opening a city (staff) and the opening push

**Files:**
- Create: `supabase/migrations/20261210000007_open_city.sql`
- Test: `supabase/tests/127_open_city.test.sql`
- Create:
  - `src/lib/cities/job.ts`
  - `src/app/app/api/jobs/cities/route.ts`
  - `src/lib/cities/admin-actions.ts`
  - `src/components/moderation/Cities.tsx`
  - `src/app/app/moderation/cities/page.tsx`
  - `src/app/app/moderation/cities/sample/page.tsx`
- Modify:
  - `src/lib/push/core.ts`: add `NotifyKind` `city_open`, always on.
  - Add a notification-kind check migration line to 007.
  - The moderation nav gains a Cities link.
- Test: `tests/unit/cities/job.test.ts`, `tests/e2e/cities-admin-sample.spec.ts`, `tests/e2e/cities.spec.ts` (real database, CI)

**Interfaces:**
- Produces, SQL:
  - Table `city_launches (city_id text primary key references cities, opened_by uuid, opened_at timestamptz)`.
  - Table `city_open_pushes (city_id, user_id, sent_at timestamptz null, primary key (city_id, user_id))`.
  - `admin_city_overview() returns table (city_id, city_name, open boolean, opened_at, women int, men int, women_verified int, men_verified int, typed_no_area int)` for staff only, plus `admin_typed_cities() returns table (city_name text, people int)` with the top 20, normalised by lower/trim.
  - `admin_open_city(p_city text) returns boolean`, staff only. It refuses `elsewhere`, unknown cities, and a city that is already open (returns false, changes nothing). It takes `pg_advisory_xact_lock(hashtext('open_city:'||p_city))`, then:
    - sets `active = true`;
    - inserts the launch row;
    - inserts a `city_open_pushes` row for every member who finished onboarding, is in that city, and has status active or paused;
    - inserts a row for every `elsewhere` member whose waitlist name maps to it.
  - `city_pushes_due(p_limit int default 200)` and `mark_city_push_sent(p_city text, p_user uuid)` are service-role only.
- Produces, TS: `runCityJob(deps: { due(): Promise<{cityId; userId; cityName; typedOnly: boolean}[]>; send(userId, kind, payload): Promise<void>; markSent(cityId, userId): Promise<void> }): Promise<{ sent: number; failed: number }>`. Each push is marked sent only after it has been sent. A failed send is left unmarked for the next run. Payload copy:
  - `app.push.cityOpen`: `{ title: "Amor is open in {city}", body: "Your first people are waiting. Come say hi." }`
  - for typed-only members: `body: "Pick your area to start meeting people."`, linking to `/onboarding/area?city={id}`.
- Produces, route: `POST /api/jobs/cities`, with the same `jobAllowed` guard as `/api/jobs/plus`.

- [ ] **Step 1: Write the failing pgTAP test** `127`:
  - A non-staff member gets an error from `admin_open_city`.
  - Staff opening `elsewhere` → false. Staff opening `abuja` → true; a second call → false; still one launch row.
  - The pushes cover 2 active and 1 paused member and no banned or onboarding members, plus one typed "FCT" waiter. `city_pushes_due` lists 4.
  - After `mark_city_push_sent`, the push is gone from `due`.
  - `admin_city_overview` counts women and men correctly.
  - Members get nothing from either admin function.
- [ ] **Step 2: Write the failing unit test** `job.test.ts`:
  - 3 due → 3 sends and 3 marks.
  - When the second send throws, the result is `{ sent: 2, failed: 1 }` and that one is not marked.
  - A typed-only member gets the "Pick your area" body.
- [ ] **Step 3: Run both.** Expected: FAIL.
- [ ] **Step 4: Implement** the migration, the job, the route, the staff page and the confirmation dialog. Dialog copy: "Open {city}? Everyone waiting gets a push now. This can't be undone in the app."
- [ ] **Step 5: Run** tests 127 and `job.test.ts`. Expected: PASS. Write the sample e2e (cards, counts, confirm dialog, axe at 3 widths) and run it. Expected: PASS. Write `cities.spec.ts`: an Abuja member waits, staff opens the city, the job runs, and the member sees the Discover deck.
- [ ] **Step 6: Run** the full pgTAP, unit, typecheck and lint. Expected: green.
- [ ] **Step 7: Commit.**

### Task 7: Moving city through support

**Files:**
- Create: `supabase/migrations/20261210000008_city_moves.sql`
- Test: `supabase/tests/128_city_moves.test.sql`
- Create:
  - `src/lib/cities/moves.ts` (server actions and loaders)
  - `src/components/settings/MoveCity.tsx`
  - `src/components/moderation/Moves.tsx`
  - `src/app/app/moderation/moves/page.tsx` and its `sample`
- Modify:
  - The Settings page gains a "Move city" row.
  - `NotifyKind` `city_move`, always on.
  - The moderation nav.
- Test: `tests/e2e/moves-sample.spec.ts`, `tests/e2e/moves.spec.ts` (CI)

**Interfaces:**
- Produces, SQL:
  - Table `city_moves (id uuid pk, user_id, from_city, from_area, to_city, to_area, note text check (char_length(note) <= 200), status text check (status in ('pending','approved','declined','cancelled')), reason text, decided_by uuid, created_at, decided_at)`, with a partial unique index on `(user_id) where status='pending'`.
  - Trigger change: once `onboarding_step = 'done'`, members (`authenticated`) can't change `city_id` or `area_id` on `profiles`, and get `42501`. `area_id` changes within the same city stay allowed only if they are allowed today; check that before writing.
  - `request_city_move(p_city text, p_area int, p_note text) returns uuid`. It refuses `elsewhere`, an area not in the city, the member's current city, and a second pending request.
  - `cancel_city_move(p_id uuid) returns boolean`, for the owner and only while pending.
  - `my_city_move() returns table (id, to_city, to_area_name, status, reason, created_at)`, for the latest request.
  - `admin_city_moves() returns table (id, user_id, first_name, from_city, from_area_name, to_city, to_area_name, note, created_at, account_age_days int, past_moves int, has_plus boolean, upcoming_tickets int)`, staff only, pending, oldest first.
  - `admin_decide_move(p_id uuid, p_approve boolean, p_reason text) returns boolean`, staff only. It locks the row `FOR UPDATE` and returns false unless the request is still pending. Approving sets the profile's `city_id`/`area_id` as the database owner. Declining requires `p_reason` in `('not_confirmed','too_soon','other')`. It returns the user id for the push through `admin-actions` (the server action calls `notify`).
- Produces, push copy `app.push.cityMove`:
  - approved: "You're now in {city}"
  - declined: "We couldn't move your city", with body "Open Settings to see why."
- Settings copy `app.settings.move`:
  - title "Move city"
  - lead "Moved? Ask us to change your city. Your matches and chats stay with you."
  - note label "Anything we should know? (optional)"
  - pending "Waiting for us to check your move to {city}"
  - cancel "Cancel request"
  - reasons: `not_confirmed` "We couldn't confirm the move", `too_soon` "Too soon after your last move", `other` "Something else; contact support"

- [ ] **Step 1: Write the failing pgTAP test** `128`:
  - Direct `update profiles set city_id` as an onboarded member → throws 42501.
  - Requests that must be refused: to `elsewhere`, an area in another city, the same city, and a second pending request.
  - Cancelling works for the owner and not for anyone else.
  - Approval moves the profile and keeps the match, the chat messages, an issued ticket and `plus_memberships`.
  - A second approval, or deciding a cancelled request, returns false.
  - Decline with reason `too_soon` leaves the profile unchanged. A decline with a bad reason throws.
  - Members get nothing from the admin functions.
  - `has_plus` and `upcoming_tickets` are reported correctly.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement the migration.** Run 128 and the full pgTAP suite. Existing onboarding tests still pass, because the area step runs before `onboarding_step = 'done'`. Expected: PASS.
- [ ] **Step 4: Write the failing sample e2e**:
  - The Settings Move city sheet, in its pick, pending and declined states.
  - The moderation Moves list with an approve/decline dialog.
  - axe at 360, 390 and 1440.
- [ ] **Step 5: Implement the UI and actions.** Run the sample e2e. Expected: PASS. Write `moves.spec.ts` for CI: request, staff approves, the member's Settings shows the new city, and the match is still in Chats.
- [ ] **Step 6: Run** the full unit, typecheck and lint. Expected: green.
- [ ] **Step 7: Commit.**

### Task 8: Events and mixers per city

**Files:**
- Create: `supabase/migrations/20261210000009_events_mixers_cities.sql`
- Test: `supabase/tests/129_events_mixers_cities.test.sql`
- Modify:
  - `src/components/organise/Organise.tsx` and the event form: a city select, then neighbourhoods in that city.
  - `src/components/moderation/MixerAdmin.tsx`: a city select.
  - Moderation organiser, event and mixer lists: a city label.
  - The organiser application: a city field.
  - The data loaders that pass areas.

**Interfaces:**
- Consumes: `CityId`, `CITY_NAMES` (Task 4).
- Produces: every function that today checks `a.city_id = 'lagos'` (latest definitions: `20261205000004_review_fixes.sql:33`, `20261207000006_mixer_details.sql:100` and its predecessors) checks `a.city_id in (select id from cities where id <> 'elsewhere')` instead. `organiser_applications` gains `city_id text not null default 'lagos' references cities`.

- [ ] **Step 1: Write the failing pgTAP test** `129`:
  - Staff can create a mixer in an Abuja area while Abuja is closed.
  - An Abuja member doesn't see it until Abuja opens; after opening, they do. A Lagos member never sees it.
  - An organiser can save an event in a Port Harcourt area.
  - An area id of `elsewhere`… there are none, so an area id that doesn't exist → refused.
  - Lagos `whats_on` and mixer lists are unchanged.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement** the migration (from the latest function texts) and the form changes.
- [ ] **Step 4: Run** 129, the full pgTAP suite, the existing `mixers-admin-sample`, `mixers-sample` and organise e2e, typecheck and lint. Expected: green.
- [ ] **Step 5: Commit.**

### Task 9: City-aware wording, safety numbers, docs and prototype

**Files:**
- Modify:
  - `src/content/app.json`: `{city}` in the area intro, voice tip, Discover closeness note, What's on, events link, organiser lead and application lead. `homeSafe.numbers` becomes `numbersByCity: { all: [["112", …]], lagos: [["767", "Lagos State emergency"]] }`.
  - The components that read those strings, which pass the member's city name.
  - `src/content/site.json` (or the website copy file): "Coming soon to Abuja and Port Harcourt. Join the waitlist."
- Create: `supabase/migrations/20261210000010_city_prompt.sql`. It adds the prompt "My perfect Saturday in {city} looks like…", with a `city_scope` column (`lagos` | `other` | null) so the prompt picker shows the Lagos one only to Lagos members and the new one to everyone else. Existing answers are untouched.
- Test: `supabase/tests/130_city_prompt.test.sql`, and `tests/unit/content/city-copy.test.ts`. The unit test checks that every `{city}` string is filled for each `CityId`, and that Lagos renders today's exact text for the area intro and voice tip.
- Docs:
  - `docs/HOW_AMOR_WORKS.md`, new section 5l "Cities".
  - `ARCHITECTURE`.
  - `THREAT_MODEL` (city hopping; closed-city leaks).
  - `PLAN`: 7B is built.
  - `CONTENT_DRAFTS`: new copy, plus placeholders for the FCT and Rivers emergency numbers, marked "owner to confirm".
  - `LAUNCH_CHECKLIST`: migrations 7B 001–010, job `/api/jobs/cities` every 5 minutes, "confirm FCT/Rivers emergency numbers before opening".
- Prototype: add the screens for city choice (Abuja), Waiting, staff Cities, Move city and staff Moves to `design/prototype/screens.ts` and `flow.json`. Rebuild and republish to the same artifact.

- [ ] **Step 1: Write the failing tests** 130 and `city-copy.test.ts`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** the copy, the components, the migration and the website line.
- [ ] **Step 4: Run** the full pgTAP, unit and e2e sample suites, typecheck, lint and build. Expected: green, apart from the known local-only app-shell "each tab" failure.
- [ ] **Step 5: Update the docs.** Build the prototype and check the new screens at 390.
- [ ] **Step 6: Commit and push.** Confirm CI is green.
