# Phase 3: Discover, Likes, Matches — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (or superpowers:subagent-driven-development). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Members swipe through a deck of real, eligible people in their city, nearest trips first; likes (optionally with a note) and passes are recorded with fair daily limits; a mutual like makes exactly one match and an "It's a match" moment.

**Architecture:** All rules live in Postgres: tables `swipes`, `daily_usage`, `matches`, `discovery_prefs`, plus area travel data; members act only through SQL functions (`like_user`, `pass_user`, `rewind_pass`, `discover_deck`) so limits, eligibility and the one-match rule can't be bypassed from the API. The Next.js app renders a scrapbook-style card deck (touch, buttons, keyboard) and opens full profiles in place. Distance is **travel minutes between areas**, never GPS.

**Tech Stack:** Next.js 16 (App Router, server actions), React 19, Tailwind v4, Supabase (Postgres + RLS + pgTAP), Vitest, Playwright.

**Spec:** `docs/PRODUCT_SPEC.md` §5 (Discover), `docs/research/LOCATION_AND_MAPS.md` (owner decisions 2026-11-29), `docs/THREAT_MODEL.md` T-15, T-23, `docs/ARCHITECTURE.md` §4–5, `docs/PLAN.md` Phase 3.

## Global Constraints

- Swipe right = like, left = pass; touch on phones; buttons and **← / →** keys on desktop. (↑ Super Like arrives with Super Likes in Phase 5.)
- **Limits (free), per day starting 00:00 WAT (Africa/Lagos):** 50 likes, 3 rewinds. Never a paywall: the limit message says when it resets.
- **Rewind:** undo one of today's passes (the most recent first), up to 3 a day. Otherwise **a passed person never reappears.**
- **Like with a note:** 1–140 characters. (Money/off-app checks on notes arrive with the Phase 4 safety patterns.)
- **Never in the deck:** yourself, anyone you've liked or passed (unless rewound), anyone you've matched, anyone not visible (paused, pending deletion, banned, onboarding, unverified when the switch is on, waitlisted/out-of-city), anyone outside your age range or trip filter, and anyone whose gender/interests don't match yours **both ways**.
- **Order:** (1) people who liked you **with a note** (newest first, note shown on the card) → (2) everyone else, **people close to you shown more often**: sorted by trip time plus a daily-stable shuffle of up to 30 minutes, so nearby people mostly come first and some from further away are mixed in. Plain likes are **not** marked and don't change order.
- **Free members never see who liked them** (that's Amor Plus, Phase 7). A note-like shows its note on the card in the deck; that's the only incoming like they see.
- **Match:** mutual like → exactly one match (`user_a < user_b`, unique).
- **Closeness is part of the ordering, not a feature (owner, 2026-11-29 and 2026-11-30):** no "Near you" section and no distance cut-off; everyone eligible in your city can appear, nearby people just come up more often. Behind the scenes: ~50–80 Lagos neighbourhoods with centre points, and travel times between them. Cards show the area and a rounded trip time ("Yaba · ~25 min away"). Optional "use my location once to suggest my area" in onboarding (on the phone, coordinates never stored or sent). No GPS stored, no people on maps.
- Reduced motion: cards fade instead of flinging.
- **Later phases, on purpose:** blocks (Phase 4; the deck query gets a `blocks` exclusion then), match expiry at 72h (Phase 4), Super Likes, Top Picks, My Type and the kids / relationship-goal filters (Phase 5, with the values questions), Boosts and "who liked you" (Phase 7). The original spec's area filter is dropped: closeness shapes the order instead (owner, 2026-11-30).
- Everything from Phases 1–2 still applies: design first in `design/amor.fig`, copy in `src/content/app.json`, scrapbook direction (approved for Discover), taped buttons, 44px targets, WCAG AA, 360 / 390 / 1440 screenshots, test-first for ⭐.

## Testing approach

Same as Phase 2: database rules in pgTAP (locally and on real Supabase in CI, red first), pure logic in Vitest, browser flows in Playwright in CI against `supabase start` (this machine has no data API). Time rules use `app_now()`.

## Review Focus

1. **Both people like each other at the same moment** → exactly one match, both see "It's a match". (Task 4: unique pair + `on conflict do nothing`, test calling `like_user` both ways twice.)
2. **The daily limit around midnight Lagos time** (server clock is UTC): the 51st like at 23:30 WAT is refused, the first like at 00:05 WAT next day works. (Task 4: pgTAP with `app_now()` at 22:30 and 23:05 UTC.)
3. **Someone pauses, deletes or is hidden after you loaded your deck** → liking them doesn't create a match or reveal anything; the card just goes. (Task 4: `like_user` on a paused member raises `P0002 not available`; Task 6: UI drops the card quietly.)
4. **Double tap / a fast fling on a slow phone** → one swipe recorded, one like counted. (Task 4: second `like_user` for the same person is a no-op that doesn't count; Task 6: card locked while the action runs.)
5. **Nobody new left** (small city, narrow age range) → a friendly empty state suggesting a wider age range, not an error or a spinner. (Task 5: deck returns 0 rows; Task 6: e2e with a filter that excludes everyone.)

---

### Task 1: Lagos neighbourhoods and travel times (behind the scenes) ⭐

**Files:**
- Create: `supabase/migrations/20261130000001_areas_travel.sql`, `supabase/seed/lagos_areas.csv` (name, lat, lng, side), `supabase/seed/lagos_travel.csv` (from, to, minutes), `scripts/travel-times.mjs`, `src/lib/location/trip.ts`, `src/lib/location/nearest.ts`
- Modify: `src/components/onboarding/AreaForm.tsx` (new list + "Use my location" button), `src/content/app.json`, `docs/CONTENT_DRAFTS.md` (area list for approval)
- Test: `supabase/tests/070_areas_travel.test.sql`, `tests/unit/location/trip.test.ts`, `tests/unit/location/nearest.test.ts`

**Interfaces:**
- Produces: `areas(id, city_id, name, lat numeric(8,5), lng numeric(8,5), side text check in ('island','mainland'))`; `area_travel(from_area int, to_area int, minutes int, primary key (from_area, to_area))`; SQL `public.trip_minutes(a int, b int) returns int` (0 for the same area, null if unknown); TS `roundTrip(minutes: number): number` (nearest 5, minimum 5 unless same area → 0) and `tripLabel(area: string, minutes: number | null): string` ("Yaba · ~25 min away", same area: "Yaba · your area"); TS `nearestArea(pos: {lat:number; lng:number}, areas: {id:number; lat:number; lng:number}[]): number`.

- [ ] **Step 1: Neighbourhood data** (~60 Lagos areas with centre points and side) in `docs/CONTENT_DRAFTS.md`, shown to the owner for a quick look (data, not a feature). Existing 23 area ids keep their names (members already chose them); new ones are added.
- [ ] **Step 2: Write pgTAP tests**: every pair of active Lagos areas has a `minutes` value; `trip_minutes(a,a) = 0`; a member can read areas and travel times; members can't write them (42501); crossing Island↔Mainland is never shorter than the same trip's road time.
- [ ] **Step 3: Run `pnpm db:test`**; expected: 070 fails (columns/table missing).
- [ ] **Step 4: `scripts/travel-times.mjs`**: reads `lagos_areas.csv`, asks openrouteservice's matrix API (free key, saved as a network secret for `api.openrouteservice.org` when this task starts) for driving durations, applies the Lagos adjustment **×1.6, +15 min when crossing Island↔Mainland** [Claude's call; tunable], writes `lagos_travel.csv`. The migration loads both CSVs.
- [ ] **Step 5: Migration**; run `pnpm db:test`; expected: PASS.
- [ ] **Step 6: Unit tests then code** for `roundTrip` (7→5, 13→15, 0→0, 2→5), `tripLabel`, `nearestArea` (three made-up points; nearest by haversine).
- [ ] **Step 7: "Use my location" in the area step**: one tap → `navigator.geolocation.getCurrentPosition` → `nearestArea` on the phone → preselects that area; refused/unsupported → a kind note, pick from the list. Coordinates never leave the device (no network call in the handler; e2e asserts no request carries `lat`).
- [ ] **Step 8: Commit.**

### Task 2: Design the Phase 3 screens and get owner approval

**Files:** `design/scripts/09-discover.js`, `design/amor.fig`, `design/exports/*`, `src/content/app.json`
- [ ] Scrapbook deck (taped polaroid card: main photo with crop, name and age, "Yaba · ~25 min away", verification sticker, first prompt on a sticky note; Like / Pass / Rewind as taped buttons), the note-like card (the note pinned on), full profile opened from a card, the like-with-a-note sheet, the "It's a match" moment (both polaroids taped together, hearts), the filters sheet (age range), the daily-limit note, the empty deck, and the Likes tab; phone and desktop.
- [ ] **Likes tab (owner decision 2026-11-30):** "Your matches" (people you matched, newest first), with chat arriving in Phase 4; "who liked you" stays Amor Plus (Phase 7).
- [ ] Owner approves; commit.

### Task 3: Discovery preferences ⭐

**Files:** `supabase/migrations/20261130000002_discovery_prefs.sql`, `src/lib/discover/prefs.ts`, `src/components/discover/FiltersSheet.tsx`, test `supabase/tests/071_discovery_prefs.test.sql`
**Interfaces:** Produces `discovery_prefs(user_id pk, age_min int default 18, age_max int default 99)`, owner-only RLS; server action `saveDiscoveryPrefs(prev, form): Promise<{error?: string}>`.
- [ ] pgTAP first: defaults; owner reads/writes own row only; `age_min >= 18`, `age_min <= age_max <= 99`. Red, migration, green.
- [ ] Filters sheet on Discover (taped index card); e2e: change age to 25–35, reload, still set.
- [ ] Commit.

### Task 4: Swipes, likes, matches and daily limits in the database ⭐

**Files:** `supabase/migrations/20261130000003_swipes_matches.sql`, test `supabase/tests/072_swipes_matches.test.sql`
**Interfaces (Produces):**
- Tables: `swipes(from_id, to_id, kind text check in ('like','pass'), note text check (char_length(note) between 1 and 140), created_at, rewound_at, primary key (from_id, to_id))`; `daily_usage(user_id, day date, likes int, rewinds int, primary key (user_id, day))`; `matches(id uuid pk, user_a uuid, user_b uuid, created_at, check (user_a < user_b), unique (user_a, user_b))`.
- RLS: members read **only their own outgoing** swipes; read matches they're in; no direct writes to any of the three (functions only).
- `public.like_user(target uuid, note text default null) returns jsonb` → `{"matched": bool, "match_id": uuid|null}`; raises `P0001 'daily like limit reached'` at 50 (per WAT day via `app_now()`), `P0002 'not available'` if the target isn't in the caller's eligible set (same rules as the deck), `23514` for a bad note. Liking someone already liked is a no-op returning the same result (not counted again).
- `public.pass_user(target uuid) returns void` (same availability rule; passing twice is a no-op).
- `public.rewind_pass() returns uuid` → un-passes today's most recent pass and returns that person's id; raises `P0001 'no rewinds left today'` after 3, `P0003 'nothing to rewind'` if no pass today.
- [ ] Write pgTAP tests first:
  - mutual like → exactly one match; one-sided → none; liking both ways twice → still one match (Review Focus 1)
  - 50 likes OK, 51st raises; at 23:05 UTC (00:05 WAT) next day likes work again (Review Focus 2)
  - liking a paused / onboarding / waitlisted / wrong-gender person raises `P0002` (Review Focus 3)
  - second like of the same person isn't counted (Review Focus 4)
  - rewind restores only today's most recent pass; 4th rewind raises; a rewound person can be liked
  - a member can't read swipes *to* them (who liked them) or insert into any of the tables directly
  - a note of 141 characters is refused
- [ ] Run, watch fail; write the migration; run, watch pass; mutation-check the limit (49) and the one-match rule (drop the unique).
- [ ] Commit.

### Task 5: The deck query ⭐

**Files:** `supabase/migrations/20261130000004_discover_deck.sql`, `src/lib/discover/deck.ts`, tests `supabase/tests/073_discover_deck.test.sql`
**Interfaces:**
- Consumes: Task 1 `trip_minutes`, Task 3 `discovery_prefs`, Task 4 `swipes`, `matches`; Phase 2 `can_see_people`, `is_visible_profile`, `person_age`.
- Produces: `public.discover_deck(p_limit int default 20) returns table (id uuid, first_name text, age int, area_name text, minutes int, verified boolean, note text, main_photo_path text, photo_width int, photo_height int, crop_x numeric, crop_y numeric, crop_zoom numeric, prompt_question text, prompt_answer text)` (security definer, caller = `auth.uid()`, returns nothing if the caller can't see people); TS `loadDeck(supabase, limit?): Promise<DeckCard[]>` adding 1-hour signed photo URLs.
- Order: note-likes to the caller first (newest), then `coalesce(minutes, 120) + jitter` ascending, where `jitter` = 0–30 minutes from `('x' || substr(md5(id::text || caller || lagos_date), 1, 8))::bit(32)::int` mod 31 (stable for the day, different per viewer), so close people come up more often without walling anyone out.
- [ ] pgTAP first: every "never in the deck" rule in Global Constraints (one test each); gender/interest both ways; age range; closeness: with 20 candidates, the ones in the caller's area fill most of the first half (and a 60-min person can still appear); note-like first with its note; plain like not marked and not reordered; an empty deck returns 0 rows (Review Focus 5); a waitlisted caller gets 0 rows.
- [ ] Red, migration, green; commit.

### Task 6: The swipe deck ⭐

**Files:** `src/app/app/(tabs)/discover/page.tsx` (replaces the preview), `src/components/discover/{Deck,DeckCard,SwipeControls,DeckEmpty,LimitNote}.tsx`, `src/lib/discover/actions.ts`, `src/lib/discover/swipe.ts`, tests `tests/unit/discover/swipe.test.ts`, `tests/e2e/discover.spec.ts` (rewrite)
**Interfaces:**
- Consumes: Task 5 `loadDeck`; Task 4 functions via actions.
- Produces: actions `likeAction(id: string, note?: string): Promise<{matched?: {matchId: string}; error?: string; gone?: true}>`, `passAction(id)`, `rewindAction(): Promise<{card?: DeckCard; error?: string}>`; pure `swipeDecision({dx: number, vx: number, width: number}): "like" | "pass" | "back"` (like/pass past 30% of card width or a flick faster than 0.6 px/ms; otherwise spring back).
- [ ] Unit tests for `swipeDecision` (dx 0.31w → like, −0.31w → pass, 0.2w slow → back, 0.1w fast flick 0.8 → like).
- [ ] Deck: top card draggable (pointer events), tilts with the drag, LIKE / NOPE stamps fade in; buttons; ← / → keys; card locked while the action runs (Review Focus 4); `P0002` → card quietly removed (Review Focus 3); limit → `LimitNote` "You've used today's 50 likes. More at midnight." with passes still allowed; rewind brings the last passed card back on top; prefetch the next batch at 5 cards left; empty → `DeckEmpty` with "Widen your age range" (Review Focus 5); reduced motion → fade.
- [ ] e2e (CI, 3 viewports): swipe right with touch on phones, → key and buttons on desktop; a like is recorded once; a pass then rewind brings the card back; limit message after 50 (seeded usage); empty state with an age range nobody fits; axe clean; screenshots.
- [ ] Commit.

### Task 7: Full profile on tap, and like with a note ⭐

**Files:** `src/components/discover/{ProfileSheet,NoteSheet}.tsx`, tests in `tests/e2e/discover.spec.ts`
- [ ] Tapping a card (not dragging) opens the person's full scrapbook (Phase 2 `ProfileScrapbook` + full-screen photos + voice cassette) as a sheet over the deck, with Like / Pass / Like with a note at the bottom; Escape / back closes it to the same card.
- [ ] Note sheet: textarea (1–140, live counter), "Send like"; the receiver sees the card first in their deck with the note pinned on.
- [ ] e2e: open profile from card, play voice, like from inside; send a note-like as A, sign in as B, the note card is first.
- [ ] Commit.

### Task 8: "It's a match" and the Likes tab ⭐

**Files:** `src/components/discover/MatchMoment.tsx`, `src/app/app/(tabs)/likes/page.tsx`, `src/lib/matches/data.ts`, tests `tests/e2e/matches.spec.ts`
**Interfaces:** Produces `loadMatches(supabase): Promise<{matchId: string; person: {id: string; name: string; age: number; photo?: {url: string; width: number; height: number; crop: Crop}}; createdAt: string}[]>`.
- [ ] Match moment when `likeAction` returns `matched`: both main photos taped together, falling hearts (still under reduced motion), "Keep swiping" and "See their profile" (chat arrives in Phase 4); shown to the second liker immediately, and to the first liker the next time they open the app (a `seen_by_a/seen_by_b` flag on `matches`, added in this task's migration with a pgTAP test).
- [ ] Likes tab (pending the Task 2 decision): your matches, newest first, each opening the full profile.
- [ ] e2e: A likes B, B likes A → B sees the moment; A opens the app → A sees it once; both see each other in Likes.
- [ ] Commit.

### Task 9: Wrap-up
- [ ] Security review of the branch (deck leaks: can anyone learn who liked them, exact locations, hidden people?), fix findings; code review; docs (`HOW_AMOR_WORKS.md`, `ARCHITECTURE.md`, threat model T-15, T-23); screenshots at 360 / 390 / 1440; owner approval.
