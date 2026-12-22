# Chat & dates revamp, own prompts, sent likes (2026-12-22)

Owner feedback after phone testing with real testers. Owner's answers: own prompts **up to 1 of 3**; chat **full
WhatsApp-style set** (no online / last seen); read ticks **can be switched off in Settings**; dates shown as
**cards in the chat + a slim bar**.

## Bugs found (investigated, not guessed)

1. **Your match never saw your date.** Only chat messages update live (`messages` is the only table in Supabase
   Realtime). A new or changed `date_plans` row only appeared for the other person after a reload, and nothing in
   the conversation said a date had been suggested.
2. **Blank map.** All 1,427 spots have coordinates, so the data is fine. The map is created while the plan sheet
   is still opening (zero size) and is never told to resize, so it stays blank. Fix: resize the map whenever its
   box changes size, and show the doodle pins on the warm paper background until the tiles load.
3. **Chat unusable after planning.** The date card is pinned above the messages and grows with every step, pushing
   the conversation and text box down. Fix: a slim one-line bar instead, with the details in the timeline.

## 1. Own prompts

- On the prompt sheet, "✏️ Write your own" sits above the list. A member can have **one** own question among their
  3 prompts (the other two from the list). 10–80 characters, the same checks as answers (no links, phone numbers
  or money requests), shown exactly like other prompts, reportable with the profile.
- Database: `prompt_answers.prompt_id` becomes optional with a new `own_question` text; exactly one of the two is
  set, and at most one `own_question` per member.

## 2. Sent likes

- The Likes tab gets two tabs: **Likes you** (as now; full list with Plus) and **Sent**: everyone you've liked
  who hasn't matched with you yet, newest first, with your note or ⭐ if you sent one. Free for everyone. Tap
  to open their profile. Passed or matched people aren't listed.

## 3. Chat, WhatsApp-style

**Layout:** a full-height chat screen. Header: back arrow, their photo and name (tap for their profile), ⋮ menu
(View profile, Plan a date, Report, Block). Messages scroll between the header and the composer, and the
composer is always visible.

**Features:**
- **Bubbles:** yours on the right, theirs on the left, each with the time and, on yours, ✓ sent ·
  ✓✓ delivered · blue ✓✓ read.
- **Day separators:** "Today", "Yesterday", "Mon 21 Dec".
- **Photos and videos:** 📎 → gallery or camera. Photos are cleaned like profile photos (upright, re-encoded,
  location removed). Videos: up to 30 s and 25 MB, cleaned like profile clips. They're stored in a private
  `chat-media` bucket only the two members can open, through short-lived links. Tap to view full screen.
- **Reply:** swipe a message right (or long-press → Reply) to quote it above your answer. Tapping the quote
  jumps to the original.
- **Reactions:** long-press → ❤️ 😂 😮 😢 🙏 👍; one per person per message, shown under the bubble.
- **Delete:** long-press → Delete for me, or Delete for everyone (your own messages, within 1 hour; leaves
  "This message was deleted").
- **"typing…":** under their name while they type. It's sent live and never saved.
- **Read ticks:** delivered = their app received it; read = they opened the chat. A Settings switch turns read
  ticks off; as on WhatsApp, you then don't see theirs either.

**Kept:** voice notes, safety tips on risky messages, suggested openers, quiet-chat games, the 72-hour rule,
send limits, report and block.

**Left out:** online / last seen, calls, forwarding, status, groups.

## 4. Plan a date, rebuilt

- **Slim bar** under the chat header, one line: "🍽️ Elegushi Beach · Sat 6:00pm · ✓ Set" (or "Waiting for Tolu
  to pick a time" / "Your turn: pick a time"). Tap → the plan. It never covers the messages or the composer.
- **Cards in the conversation** for every step, for both people, live:
  - Date suggested: spot doodle, name, area, the times offered; the other person gets Pick a time /
    Suggest a change.
  - Time picked: date set, with "Add to calendar" and "Share with a friend".
  - Changed spot or times, Cancelled, and the day-before reminder.

  Each card is a message of kind `date` (so it has ticks, appears in the chat list and arrives through the
  existing live connection). `date_plans` is also added to Realtime, so the bar updates the moment either
  person acts.
- **Plan sheet, step by step:**
  1. Pick a spot: cards with their doodle, or the map.
  2. Pick up to 3 times as chips.
  3. Review and send.

  A step indicator at the top, a big friendly "Send" at the bottom, and the map works (fix above) with Amor's
  doodle pins.
- Push notifications (already built) fire for each step, with the same wording as the cards.

## Testing and release

Test-first throughout: pgTAP for the database rules (own prompt limits, chat media access, reactions, deletes,
read/delivered, date messages), unit tests for message grouping and ticks, and screen tests at 360/390/1440 with
axe for chat, sheet and Likes. Real two-person chat and date flows run in CI against real Supabase.

All of this joins the **January batch**: database changes applied live with the owner's approval, then
published once Netlify build credits reset.
