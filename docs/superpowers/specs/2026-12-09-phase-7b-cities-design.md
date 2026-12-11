# Phase 7B — Abuja and Port Harcourt (design)

Status: draft for owner approval (builder check done), 2026-12-09. Branch `phase-7b` (from `phase-7a`).

## Why

Amor launches in Lagos. The owner wants to grow into Abuja and Port Harcourt without either
city feeling empty on day one. A dating app with ten people in it is worse than a waitlist, so
each new city gathers people first and opens only when there are enough men and women for
Discover to feel alive. Members who move between cities need a way to change city that can't
be used to browse every city for free (that is Passport's job later, Phase 7C).

## Goals

1. Abuja and Port Harcourt each get their own neighbourhoods, travel times, date spots and
   doodle map, ready before they open.
2. People in those cities can sign up now, finish their whole profile, and wait.
3. Staff open a city with one button, once the waiting numbers look right. Everyone waiting
   moves in at once and is told.
4. A member who moves asks support to change city; staff approve or decline.
5. Wording that says "Lagos" adapts to the member's city where it is about the member's city.

## Non-goals

- Automatic opening at a number (owner chose staff-opened, 2026-12-09).
- Self-serve city changes or visiting another city (Passport, 7C).
- A staff editor for neighbourhoods or spots (data ships in migrations, as for Lagos).
- Opening cities other than Abuja and Port Harcourt. "Somewhere else" stays a free-text
  waitlist, as today.
- Changing the time zone logic: all of Nigeria is on WAT, so `lagos_today()`/`lagos_week()`
  and every "Lagos time" limit stay correct for every city.

## Anti-goals (failure even if it works)

- A member in a closed city is ever shown to, or sees, anyone in Discover, Likes you, Top Picks,
  events, Date Night, mixers or Who's coming.
- Opening a city drops or double-pushes anyone who was waiting.
- City changes become a way to hop between cities.
- A member who moves loses their matches, chats or paid mixer tickets.
- Anything free becomes paid.

## Approaches considered

- **A — Reuse the existing city switch, data in migrations (chosen).** `cities.active` already
  exists and every member-facing query already requires the member's city to be active, so a
  closed city hides its members with no new rules. Neighbourhoods, travel times and spots
  arrive as migrations, the way Lagos's did, using the existing Overture import script.
- B — Staff editor for neighbourhoods and spots. More flexible, much larger, never needed for
  Lagos. Rejected for now.
- C — A separate "waiting" status on profiles. Duplicates what an inactive city already means
  and would need every query revisited. Rejected.

## Owner decisions (2026-12-09)

- Cities open **when ready**: data ships now, each city stays closed, staff press "Open city"
  when enough verified, complete women and men are waiting. Everyone waiting moves in together
  and gets a push (and email).
- City changes go **through support**: the member requests, staff approve or decline.
- **Matches always see each other** (full profile, photos, voice, chat), whatever city either
  lives in and even if one city is closed. Matched people already know each other.
- **Paid things are untouched by a move**: mixer tickets keep working (view, Who's coming
  opt-in, door check-in) even from a closed city, and Amor Plus keeps renewing as normal. Staff
  see "has Plus" and "holds tickets" on the move request so they can talk to the member.
- **Events and Amor mixers run per city**: organisers and staff choose the city when creating
  one; members only see their own city's.

## The design

### 1. City data

- Abuja and Port Harcourt keep their ids (`abuja`, `port-harcourt`) and stay `active = false`.
- Neighbourhoods with approximate centre points (no member location is ever stored):
  - **Abuja (Claude's call):** Maitama, Asokoro, Wuse, Wuse 2, Garki, Area 1, Utako, Jabi,
    Wuye, Gwarinpa, Katampe, Life Camp, Jahi, Kado, Mabushi, Durumi, Apo, Gudu, Lokogoma,
    Galadimawa, Lugbe, Kubwa, Dutse, Karu, Nyanya, Kuje, Gwagwalada, plus "Abuja (other)".
  - **Port Harcourt (Claude's call):** GRA Phase 1–3 (as "GRA"), Old GRA, D-Line, Diobu,
    Borokiri, Old Port Harcourt Township, Trans-Amadi, Rumuola, Rumuokoro, Rumuomasi,
    Rumuibekwe, Peter Odili Road, Woji, Elelenwo, Eliozu, Ada George, Mgbuoba, Choba, Alakahia,
    Rumuodara, Oyigbo, Eleme, plus "Port Harcourt (other)".
- `areas.side` stays Lagos-only (null elsewhere). Travel times use the same formula
  (straight-line km × 1.4 at 22 km/h, min 5) with the Island/Mainland penalty applying only when
  both sides are set. Abuja's and PH's rows are inserted by a migration from the centre points.
- Date spots: run `scripts/spots/import_overture.py` for each city (same release, same kinds and
  confidence rules), written to one seed migration per city, each spot attached to its nearest
  neighbourhood in that city.
- Each city gets a doodle map in the current onboarding art style with 5 pins for its best-known
  neighbourhoods (Claude's call on which); the full list sits below the map as for Lagos.

### 2. Onboarding: choose your city

- The area step starts with a city choice: **Lagos**, **Abuja**, **Port Harcourt**, or
  **Somewhere else**. Lagos is preselected. "Use my location" picks the nearest neighbourhood
  across all three cities (on the phone, as today) and so also picks the city.
- Abuja/PH show that city's map and neighbourhoods; the member picks an area and is saved with
  that `city_id` and `area_id` (the existing "area must be in the chosen city" rule holds).
- "Somewhere else" keeps today's free-text waitlist (`city_id = 'elsewhere'`, `city_waitlist`).
  Typed names that clearly mean an Amor city (e.g. "abuja", "FCT", "PH", "port harcourt",
  "lagos") are matched to that city instead and the member is asked to pick an area.
- **People already on the free-text waitlist** whose typed city matches Abuja or Port Harcourt
  (Claude's call): they are not moved automatically (they have no neighbourhood). Their waiting
  screen shows "Amor is coming to Abuja — pick your area" which takes them to that city's map;
  choosing an area moves them in. Staff counts show them separately ("typed Abuja, no area yet"),
  and they are included in the opening push, which links them to pick their area.
- Members in a closed city finish every onboarding step (verification included) exactly like
  Lagos members.

### 3. While a city is closed

- After onboarding, a member in a closed city sees a waiting screen in place of Discover:
  "Amor opens in Abuja soon", how many people are waiting there (one total, never split by
  gender), and what they can do meanwhile (finish/improve their profile, invite friends via
  the share sheet). Likes, Chats and Events show friendly empty states saying the same.
- They can still use Settings. New Amor Plus checkouts are **not** offered (nothing to use it on yet); an existing Plus membership carries on.
  Any existing safety tools stay available.
- **Who counts as waiting (Claude's call):** onboarding finished, city = that city, status
  `active`. Staff also see how many of those are verified (what matters once the verification
  switch is on). Paused members aren't counted but do get the opening push (they may want to come
  back); banned and deleting members get nothing. The count shown to members is the same number.

### 4. Opening a city (staff)

- New moderation page **Cities** (staff only, same guard as other moderation pages): one card
  per city with open/closed, and for closed cities: women waiting, men waiting, of whom
  verified, and complete profiles. A free-text-waitlist summary (top typed city names with
  counts) shows demand for future cities.
- **Open city** asks for confirmation ("Open Abuja? Everyone waiting gets a push now."), then a
  service-role function sets `active = true` and records who opened it and when, exactly once.
- Everyone onboarded in that city with status active or paused, plus matched free-text waiters
  (above), gets one push and one email:
  "Amor is open in Abuja — your first people are waiting." Sending runs through the jobs
  route in batches and records each send, so a retry never pushes anyone twice. A new
  notification kind `city_open` (always on; it's a one-off service message).
- Closing a city again is **not** offered in the app (it would strand matches). If ever needed,
  it's a database change with the owner's approval.

### 5. Moving city (through support)

- Settings → **Move city**: the member picks the new city and neighbourhood (any of the three
  cities, open or closed) and may add a note (≤200 characters). One open request at a time;
  they can cancel it while it's pending.
- Moderation page **Moves**: oldest first, showing current city/area, requested city/area,
  note, account age, and how many moves they've made before. Staff **Approve** or **Decline**
  with a reason from a short list ("We couldn't confirm the move", "Too soon after your last
  move", "Other").
- The request card shows "has Plus" and "holds N upcoming tickets" so staff can mention it.
- On approve (one transaction):
  - `city_id`/`area_id` change.
  - Matches and chats are kept. Likes, passes, Super Likes, rewinds and today's Top Picks
    from the old city no longer apply (the deck rules already only show the member's own city;
    the old rows stay for history and are never shown).
  - Mixer tickets and event check-ins are kept, and tickets stay usable (see owner decisions).
    Plus is unchanged.
  - Moving into a closed city puts them on that city's waiting screen; matches and chats work
    in full.
  - Swipes are not city-stamped (Claude's call): if they later move back, people they already
    liked or passed stay out of their deck, as they would have anyway.
- The member gets a push with the outcome (new kind `city_move`, always on).

### 5a. Matches across cities

- Profile, photo and voice visibility gains one exception: **two matched people can always see
  each other** (unless one has blocked the other, unmatched, or is banned/deleting — the existing
  rules for those still win). Nobody else in a closed city is visible to anyone.
- **Plan a Date** suggests spots only in the members' shared city (Claude's call: today
  `suggest_spots` has no city filter, which would mix Lagos and Abuja spots). When the two live in
  different cities it is hidden with a short note ("You're in different cities right now").

### 5b. Events and mixers per city

- Creating or editing an event (organisers) or mixer (staff) takes a city, then a neighbourhood in
  that city; the functions that hard-code `'lagos'` today are rewritten to accept any **open or
  closed** Amor city (staff can prepare a launch mixer before a city opens; members only see it
  once their city is open).
- What's on, Date Night and mixer lists already filter by the member's city and keep doing so.
- Organisers apply for a city; moderation lists show the city on every event and mixer.
- A ticket holder in another (or a closed) city can still open their ticket's mixer page and be
  checked in at the door.

### 6. City-aware wording

- Copy that describes the member's own city uses `{city}`: area step intro, voice-intro tip,
  Discover closeness note, What's on, Events link, organiser application. Lagos members see the
  same words as today.
- The prompt "My perfect Lagos Saturday looks like…" stays for existing answers; a new prompt
  "My perfect Saturday in {city} looks like…" is shown to non-Lagos members instead.
- **Safety numbers:** "Home safe → Get help" keeps 112 for everyone and shows the Lagos State
  number only to Lagos members. FCT and Rivers State numbers are added only once the owner has
  confirmed them (placeholders in CONTENT_DRAFTS, not invented).
- The marketing website gains short "Coming to Abuja / Port Harcourt — join the waitlist" lines;
  "Real people, real dates in Lagos" stays until a city opens (content decision for the owner
  at that point).

### 7. Rules that must hold (tests)

- pgTAP: closed-city members are invisible both ways in every member-facing function (deck,
  like, Likes you, Top Picks, events, Date Night counter, mixers, Who's coming), **except to
  their own matches**; spots never cross cities; event/mixer creation per city; opening a city
  is exactly-once and staff-only; move requests: one open at a time, approve keeps matches and
  tickets, decline changes nothing, members can't change their own `city_id` directly.
- Unit: typed-city matching; travel-time formula with and without sides.
- e2e (360/390/1440): onboarding into Abuja → waiting screen; staff opens city → member sees
  Discover; move request → approve → new city in Settings.
- The "nothing free becomes paid" guard runs for an Abuja member.

## Left to the builder

- Exact centre points for each neighbourhood (approximate, public map knowledge).
- Batch size and retry backoff for the opening push.
- Visual details of the two doodle maps and the waiting screen, in the existing scrapbook style.
- Whether the city choice is chips or a segmented control, as long as it works at 360px.

## Not live

Migrations wait for the owner's approval like every earlier phase. No live Supabase changes.
