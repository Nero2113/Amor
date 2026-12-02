# Phase 6A: Plan a date (design)

Sources: `docs/PRODUCT_SPEC.md` §8 (date booking, share-my-date), `docs/PLAN.md` Phase 6 items 1, 1a
and 2, `docs/research/LOCATION_AND_MAPS.md` (venue data, map, privacy), `docs/THREAT_MODEL.md`
(T-11 share-my-date, T-23 location). Owner decisions 2026-12-02: Phase 6 is split into three
projects, built in this order: **6A Plan a date** (this doc), 6B Events and date night, 6C Payments
and mixers.

## Intent

Two matches who have been chatting decide to meet. Amor should make that step easy and safe, inside
the chat they're already in: agree **when** and **where** together, with Amor suggesting spots that
suit both of them (what they both love, a fair trip for each), then help them get home safe.
(Owner: "they chat, pick a time and a spot together, or Amor could recommend a spot through their
mutual likes and dislikes.")

Success:
- From a chat, one person proposes a spot and up to 3 times in a few taps; the other picks a time and
  the date is set.
- Suggested spots are real, public Lagos places, near them or fairly halfway, and say why they were
  suggested ("You both love suya").
- Once set, each person can tell a friend on WhatsApp, gets a reminder that morning, and gets one
  "Home safe?" check at the end time.
- No member is ever a point on a map, and no member's location is stored.

## Goals

1. **The date card in the chat.**
   - "Plan a date" in a chat opens a sheet with three parts: **Spots** (suggestions, list), **Map**
     (the same spots as pins), **Times** (pick 1 to 3).
   - Times: within the next 14 days (Lagos time), starting on the half hour between 07:00 and 22:00;
     each has a start and an end (2 hours by default, 1 to 6 hours).
   - Sending it posts a **date card**, pinned at the top of the chat for both:
     ```
     ┌ 📌 Date plan ───────────────────────┐
     │ Suya & sea breeze · Elegushi Beach    │
     │ ~20 min for you · ~25 min for Chioma  │
     │ ( Sat 2pm ) ( Sat 6pm ) ( Sun 4pm )   │
     │ [ Pick a time ]  [ Suggest changes ]  │
     └──────────────────────────────────────┘
     ```
   - The **other person** picks one of the times → the date is **set**. Or **Suggest changes**: the
     same sheet opens prefilled, and sending it replaces the plan with a new card from them.
   - **Either person can cancel** a proposed or set plan. One active plan per chat.
   - A proposed plan whose times have all passed lapses on its own.
2. **Spot suggestions** (ranked, about 10 shown, with "Show more"):
   - Only **active** spots in **suggestable categories** (below); never hotels, places of worship,
     private homes or anything not public.
   - **Fair trip:** using the travel-time table between neighbourhoods (as the deck does), rank by
     the longer of the two trips; prefer spots where neither person's trip is much longer than the
     other's ("halfway spots"). Members in the same area get spots near home.
   - **Shared loves boost:** each love on the Loves list maps to kinds of spots (e.g. Suya → grills
     and casual eateries; Beach days → beaches; Live music / Afrobeats / Amapiano → lounges and bars;
     Nollywood → cinemas; Art → galleries and museums; Brunch / Early mornings → cafés; Comedy shows
     → theatres). A spot type both people love ranks higher, with the reason shown: "You both love
     suya". One person's love counts a little.
   - **Can't-stands steer away:** Loud music → no clubs/lounges; Smoking → no lounges; Late nights →
     daytime times suggested first; Traffic → fairness weighted more.
   - The person planning can also **search** all spots by name.
3. **The map** (MapLibre GL JS + OpenFreeMap tiles, as decided in the research): pins for the
   suggested spots only. Each person's **neighbourhood** is shown as a soft shaded circle labelled
   with its name (the same area already shown on their card), never a dot. Never people, never a
   member's own location. Attribution shown ("© OpenMapTiles · OpenStreetMap", "Overture Maps").
4. **When a date is set:**
   - The card stays pinned and shows the date, time, spot, both trip times, and "Get directions"
     (opens the spot in the phone's maps app by its coordinates).
   - **Tell a friend:** a WhatsApp share link (`wa.me/?text=`, prefilled, no API) for each person:
     their match's **first name only**, the spot and its address, the date, start and end, and
     "If you don't hear from me by {end + 30 min}, check on me." Nothing is sent automatically.
   - **Reminder:** a push on the morning of the date (09:00 Lagos, or straight away if set later
     that day).
   - **"Home safe?"** at the end time: a push and an in-app banner for each person, once.
     **Yes, I'm home** closes it. **I need help** shows Lagos emergency numbers (112, and 767 for
     Lagos State emergencies), the safety tips, and Report or block. **No automatic alert to anyone**
     (owner's decision, threat model T-11).
5. **Pushes** (following the notification switches): a new date plan, a time picked (date set), a
   plan cancelled, the morning reminder, "Home safe?".
6. **Venue admin** (staff area, next to moderation; a new `venue_admin` staff role, admins too):
   - Search and filter spots; **hide**, **edit** (name, category, address, price band, vibe tags,
     map position, neighbourhood) and **add** spots.
   - A queue of spots members flagged ("Closed or wrong"), oldest first, to fix or dismiss.
   - Every change is logged (who, what, when).
7. **Spot data:** a one-off import of Lagos places from **Overture Maps Places** (release
   2026-11-18.0; licence CDLA Permissive 2.0, attribution "Overture Maps Foundation"): about 1,000
   higher-confidence places in suggestable categories (measured 2026-12-02: restaurants ~480, bars
   and lounges ~230, cafés ~40, cinemas/galleries/museums/theatres ~90, parks and beaches ~65, malls
   ~90). Each gets its nearest Amor neighbourhood. The import script is committed and re-runnable;
   its output is a migration of plain rows. OpenStreetMap and Foursquare couldn't be measured
   (blocked from the build machine) and aren't used.
8. **Prototype:** the date card, the plan sheet (spots, map, times), a set date with Tell a friend,
   "Home safe?", and the venue admin screens are added to the clickable prototype and republished.

## Non-goals

- Events, "You were both at…", Friday date night (6B); payments and mixers (6C).
- Reservations, partner venues, bookings, prices paid through Amor, or any money (spec: suggest only).
- A free-time calendar or automatic overlap finder (owner chose propose-and-pick; picking one of the
  offered times is the overlap).
- Live location, "I'm here" check-ins, or tracking during a date.
- Venue reviews, photos or ratings.

## Anti-goals

- Any member shown as a point on a map, or any member's location (GPS, coordinates) stored or sent.
- Suggesting a hotel, place of worship, private residence or other non-public place for a first date.
- Telling the friend or anyone else automatically; the share is always the member's own tap.
- A date plan that can still be acted on after the chat has ended (expired, blocked, banned, erased). The one exception is the safety side of a set date (below).
- Sending more than the match's first name to the friend.

## Constraints

- Rules live in Postgres with row-level security and security-definer functions, like Phases 3–5:
  only the two people in a match whose chat is still visible (`chat_visible`) can see or act on its
  plans; members never write plan or spot tables directly. pgTAP covers every rule.
- Lagos time throughout (`app_now()`, `lagos_today()`), so tests can move the clock.
- Jobs (reminders, "Home safe?", lapsing plans) run like the 72-hour job: a protected route
  (`POST /api/jobs/...` with `CRON_SECRET`), every 15 minutes in production; each push sent once.
- Map tiles can't be loaded from the build machine; browser tests check the pins and labels the page
  draws, not the tiles.
- Screens at 360 / 390 / 1440, axe, no sideways scroll, copy in `src/content/app.json`, previews for
  design review (no server calls), the scrapbook look.
- Applying migrations to the live database needs the owner's approval each time.

## Approaches

- **Time: propose and pick (owner's pick)** over a free-time calendar. Picking one of up to 3
  offered times is the overlap; nobody keeps a calendar up to date.
- **Spots: suggest the reliable imported ones from day one (owner's pick)** over admin-approved only.
  The admin can hide, fix and add, and members flag closed places.
- **A date plan is its own record, shown as a card in the chat (owner's pick)** over a special chat
  message. Rules (one active plan, only the other person picks, 14 days, chat must be live) live in
  one place, and the jobs read plans directly.
- **Distance by neighbourhood travel times (Claude's call)** over a PostGIS spatial add-on: each spot
  stores its map position and nearest neighbourhood, and trips use the travel-time table the deck
  already uses. Simpler, works in our database tests, accurate enough for "~20 min".

## Claude's calls

- Proposing a date doesn't count as the first message (it doesn't stop the 72-hour clock); it's
  allowed in any live chat.
- The date card is shown pinned rather than as a chat line; plan events are not chat messages.
- Each person's neighbourhood (already shown on cards) is shaded on the map; trip times on the card
  are rounded like the deck's.
- Default length 2 hours; reminder at 09:00 Lagos on the day.
- Emergency numbers 112 and 767 (Lagos State) on "I need help".
- The love → spot-type table above is a starting point, kept in one place so it can be reworded.

## Left to the builder

- Exact ranking weights (fairness vs shared loves) and how many suggestions show first.
- How Overture categories map to Amor's spot types (cafés, eateries, lounges and bars, cinemas,
  galleries and museums, theatres, parks, beaches, malls), and the confidence cut-off.
- The venue admin's layout, as long as it matches the moderation screens.
- How "Suggest changes" prefills, and how a lapsed or cancelled card looks.

## Settled after the builder check

**Owner decisions (2026-12-02):**
- **A chat that ends after a date is set** (one person blocks or reports the other on the day): the
  person who blocked or reported **keeps their own date card** (spot, time, Tell a friend) and still
  gets **"Home safe?"** at the end time. The blocked or reported person's card goes, and a **banned or
  suspended** person gets nothing (no reminder, no check-in, no push naming a place and time). Nobody
  can pick, change or cancel the plan once the chat has ended. A chat that simply expires or whose
  other person is erased ends the plan for both, as before.
- **Reports include the date plan:** a report about a person you have (or had) a date plan with keeps
  a copy of that plan (spot, date, times, status) next to the copied messages, so moderators know
  where and when the date was. Staff still see nothing unless someone reports (threat model T-14
  updated accordingly).

**Claude's calls:**
- **Notifications:** a new **"Dates"** switch in Settings (on by default) covers new plans, times
  picked, cancellations and the morning reminder. **"Home safe?" is a safety check-in and is always
  sent** (push and in-app banner), whatever the switches say.
- **Setting a date keeps the match alive:** when a time is picked (date set), the match counts as
  started, like a first message, so the 72-hour rule can't silently end a set date. Proposing alone
  doesn't.
- **Keeping plan records:** a plan is deleted 30 days after its end time (or after it was cancelled or
  lapsed), or sooner if the match is erased, unless it's part of an open report (the report keeps its
  own copy, like copied messages).
- **When the admin hides or edits a spot:** a **proposed** plan at a hidden spot lapses, and the
  proposer gets "That spot is no longer available, pick another." A **set** date stays, and both
  people get one push and a note on the card: "This spot may have changed. Check before you go, or
  plan another." Edits that only fix a name or address change the card quietly. Admin actions are
  logged.
- **Staff roles:** `venue_admin` reaches only the venue screens; it doesn't count as moderation staff.

