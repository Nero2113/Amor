# Phase 6B: Events and date night (design)

Sources: `docs/PRODUCT_SPEC.md` §8 (same-event tags, weekly date night), §6.2 (Top Picks), `docs/PLAN.md`
Phase 6 items 3 and 4, `docs/CONTENT_DRAFTS.md` §5 (date-night themes). Owner decisions 2026-12-02/03:
events are **any Lagos event run by outside organisers**; organisers **apply and the owner approves**;
members get a **"What's on" list** as well as check-in by code.

## Intent

Amor should help members meet in real life: at Lagos events they already go to, and on a lively
Friday night in the app.
- **Events:** organisers put their events on Amor. Members find them in "What's on", go, and check in with
  the event's code. Two members who were both there see "You were both at {event}" on each other's
  profiles for 14 days, a natural opener. No location is ever collected.
- **Date night:** every Friday 7–11pm (Lagos) feels like the busiest night: a live sense of how many people
  are swiping, a themed game in every chat, and a 7pm nudge.

Success:
- An approved organiser creates an event in a minute and prints a QR poster with its code.
- A member checks in by typing the code (or scanning the poster) and Amor never asks where they are.
- "You were both at…" appears only for two members who both checked in, and only for 14 days.
- On Friday 7–11pm members see the date-night banner with a believable, rounded count, and a themed game
  in their chats.

## Goals

1. **Organisers (owner's pick: apply, approve).**
   - Any signed-in Amor account can apply from Settings → "Run events on Amor": name, organisation,
     phone, a link (event page or Instagram), and a short note. One application at a time.
   - The owner (and admins) see applications in the staff area and **approve** or **decline** (with a
     reason, logged). Approved accounts get the `organiser` role; they can be removed later.
   - An organiser doesn't need a dating profile, and organising never shows on a member's profile.
2. **Events.**
   - An organiser creates, edits and cancels their own events: name (1–80), venue name and neighbourhood
     (Lagos areas), start and end (end after start, at most 18 hours, starting within the next 90 days),
     a ticket or info link (https only), optional short description (≤ 300).
   - Each event gets a **check-in code**: 6 characters, easy to read (no 0/O, 1/I), unique among
     upcoming events. It works from **1 hour before the start to 1 hour after the end**.
   - A **printable QR poster** per event: the event name, the code in large letters, and a QR code that
     opens Amor's check-in page with the code filled in. The poster says what it's for ("Single and here?
     Check in on Amor").
   - Organisers see only the **number** of check-ins, never who.
3. **What's on (owner's pick).**
   - An "Events" page in the app (reached from Discover and Settings; not a fifth tab) lists upcoming
     and ongoing events from approved organisers in the member's city: name, venue and area, date and
     time, organiser, the organiser's link. Soonest first. Never who's going or how many.
   - Each event has a "Check in" button while its code is valid, opening the check-in sheet.
4. **Check-in.**
   - The member types the code (or arrives from the poster's QR link). If valid and within the window,
     they're checked in: "You're checked in at {event}. Have fun!" Wrong or expired codes get a plain
     message, and too many wrong tries (10 in an hour) are refused for a while.
   - Only members who can see people (active, in a live city) can check in. Checking in twice is fine
     (nothing changes). **No location, coordinates or device data are collected.**
5. **"You were both at…"**
   - On a full profile (and the deck's full profile), if both people checked in to the same event that
     **ended in the last 14 days**, a sticker shows "You were both at {event}" (the most recent one).
   - Only shown where the viewer can already see the other person; never in lists, never to organisers.
6. **Friday date night (7–11pm Lagos).**
   - **Top Picks:** no change. Phase 5 already gives 10 a day on Fridays (5 + the spec's 5 extra).
   - **Live counter:** a date-night banner on Discover: "It's date night: about 140 people in Lagos are
     swiping now." It counts distinct members in the city who swiped in the last 10 minutes, **rounded
     down to the nearest 10**, and shows a number only from 20; below that, "It's date night in Lagos."
     It refreshes about every minute while open.
   - **Themed games:** each Friday has a theme, rotating weekly: Throwback Friday (90s/00s Naija
     music), Foodie Friday, Dream holiday. During date night every chat offers that theme's game card
     (the quiet-chat card's look, with the theme's name), with "Send it" / "Another one" as today. Outside
     date night, quiet chats keep their usual games.
   - **7pm nudge:** a "Date night is on" push at 19:00 Lagos on Fridays to members who have the "Friday
     date night" switch on (it exists in Settings and does nothing today) and who used Amor in the last
     30 days. Once per Friday.
7. **Prototype:** What's on, check-in, "You were both at…", the date-night banner and themed card, the
   organiser screens and the poster are added and republished.

## Non-goals

- Paid tickets, Amor's own mixers and payments (6C).
- Showing who is at or going to an event; RSVPs; attendee lists for anyone.
- Event discovery by map, recommendations, or event categories.
- Verified-only events (verification is still off).

## Anti-goals

- Collecting or storing any location, GPS, Wi-Fi or device signal for check-ins.
- Revealing to anyone (organisers included) which members checked in to an event.
- A check-in code that keeps working long after the event, or can be guessed by trying many codes.
- A live counter that could identify individuals (small numbers, exact numbers).

## Constraints

- Rules live in Postgres (RLS, security-definer functions, `app_now()` / Lagos time), pgTAP for every rule,
  like Phases 3–6A. Members and organisers never write the tables directly.
- Organisers are a staff-like role (`organiser`) that doesn't count as moderation staff or venue admin.
- Pushes follow the existing job pattern (`POST /api/jobs/...` with `CRON_SECRET`), each sent once.
- Screens at 360 / 390 / 1440, axe, no sideways scroll, copy in `app.json`, previews with no server calls,
  the scrapbook look (event cards as tickets, the poster as a printed flyer).
- Live database changes need the owner's approval.

## Approaches

- **Check-ins stored per event and member; "You were both at…" worked out when a profile loads**
  (Claude's call, the one sensible way) rather than precomputed pairs: one small indexed lookup, and nothing
  to keep in step when events are edited or people leave.
- **Organisers apply in the app and the owner approves (owner's pick)** over admins creating every event,
  or anyone creating events (open to fake events made to collect matches).
- **What's on list plus check-in (owner's pick)** over check-in only.

## Claude's calls

- Codes valid from 1 hour before to 1 hour after; 6 readable characters; 10 wrong tries an hour.
- Events: start within 90 days, at most 18 hours long, links https only.
- "You were both at…" covers events that ended in the last 14 days and shows the most recent one.
- Counter: last 10 minutes of swipes, rounded down to 10, shown from 20.
- The weekly theme rotates by the Friday's week number; the theme's prompts are drafted in
  `CONTENT_DRAFTS.md` for the owner to approve.
- The 7pm push goes to people active in the last 30 days, once per Friday.
- Events reach members from a link on Discover and in Settings, not a fifth tab.

## Left to the builder

- Layout of the organiser and approval screens (matching moderation and venues).
- The QR code library and the poster's print layout.
- How the counter refreshes (polling is fine).

## Settled after the builder check

**Owner decision (2026-12-03):** organisers **can't check in to their own events** (so they never get
"You were both at…" for them), and they see their event's check-in **count only after the event ends**.

**Claude's calls:**
- **Where organisers work:** a separate `/organise` area (like `/venues`), usable by any signed-in account
  **without a dating profile** (it skips the onboarding redirect). It holds the application form, and for
  approved organisers their events and posters. Settings links to it. Organisers are kept in their own
  table (an account can be both a member and an organiser; `staff` allows one role per account).
- **Code abuse (threat model T-10):** an organiser can **get a new code** for an event (the old one stops
  working at once; reprint the poster); the owner or an admin can **remove all check-ins** for an event
  (logged, with a reason), which also removes the "You were both at…" stickers it produced.
- **Date-night games:** on Friday 7–11pm, chats with at least one message show that week's theme card at
  the top, dismissible for the night ("Not now"); quiet chats show the theme instead of the usual game.
  New matches with no messages keep their openers.
- **T-09:** the threat model says tags show "only to verified co-attendees"; while verification is off,
  tags show to co-attendees who can see each other (the same rule as profiles). Noted in the threat model.
- A removed organiser's upcoming events are cancelled (they leave What's on; check-ins stop).
