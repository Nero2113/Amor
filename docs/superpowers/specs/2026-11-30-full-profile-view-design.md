# Full profile view and "loves / can't stand" — design

Owner feedback, 2026-11-30, after seeing the Phase 3 screenshots: "the photos are too small,
especially on a laptop. Let people click the image and bring out everything about that user
before they swipe: all their pictures, the prompts, their likes and dislikes."

## Intent

Members decide on a person from one small card photo. They should be able to see the whole
person first: every photo at a good size, their prompt answers, what they love and what they
can't stand, and their voice intro. Then like, like with a note, or pass, from right there.

Success: on a laptop and a phone, one tap on a card gives big, clear photos and enough about
the person to decide, without leaving Discover.

## Goals

1. **The full view.** Tapping the card photo, or a new "See {name}'s profile" button on the
   card, opens it. Phones: full screen. Laptops: a large centred panel, photos on the left and
   details on the right. It shows:
   - all their photos (2-6), large, one at a time, with < > arrows, swipe, dots and "1/4";
     tapping a photo shows it edge to edge (the Phase 2 photo viewer, now flippable);
   - name, age, verified stamp, area and trip time;
   - **Loves** and **Can't stand** as stickers;
   - all 3 prompt answers as sticky notes, and the voice intro cassette.
   Pass / Like with a note / Like stay pinned at the bottom. Closing returns to the same card.
2. **Loves and can't stand.** Members choose from one fixed, Lagos-flavoured list (owner's
   pick: a list, not free text): at least 3 and at most 5 loves; 0-5 can't-stands; the same
   thing can't be in both.
   - A new onboarding step after the prompts.
   - Editable later from the Profile tab.
   - Shown on their scrapbook, the full view and `/people/[id]`.
3. **The Discover preview shows the full view** with sample people (scenery photos, made-up
   names), so the owner can review it.
4. Matches opened from Likes (`/people/[id]`) use the same full view layout.

## Non-goals

- Free-text likes and dislikes.
- Using loves or can't-stands to order the deck or filter people (could come later).
- Changing the deck card's look. The owner likes it; only the "See profile" button is added.

## Anti-goals

- Showing anything the deck can't already show. Same visibility rules as photos and prompts:
  only active, visible people, and only to members allowed to see people.
- Making the full view feel like leaving Discover, or losing your place in the deck.
- Slowing onboarding down a lot. The picker should take under a minute.

## Constraints

- **Data.** A `tastes` list table (id, label, emoji; read-only for members) and a
  `profile_tastes(user_id, taste_id, kind 'love' | 'hate')` table:
  - The database enforces 3-5 loves when finishing a profile, at most 5 of each, and no
    taste in both lists.
  - Saving is one atomic function, like `save_prompt_answers`.
  - Others' tastes are readable only under the existing `is_visible_profile` /
    `can_see_people` rules.
- **The list.** About 40 items, drafted in `docs/CONTENT_DRAFTS.md` for the owner to look over.
  One list serves both loves and can't-stands (e.g. jollof, owambe, Afrobeats, beach days,
  church, clubbing, football, Nollywood, gym, books, early mornings, traffic, loud music,
  smoking, lateness).
- **Accessibility.** Tastes are real toggle buttons with a count ("3 of 5"). The photo carousel
  works with arrows, keys and swipe, says "Photo 2 of 4", and keeps focus inside the full view.
- **Screens.** 360, 390 and 1440 with screenshots, axe-clean, no sideways scroll.
- **Live database.** Changes to the live Supabase project still need the owner's approval each
  time.

## Approaches (owner picked: tap to open)

- **Tap to open** (picked). The card's photo or a "See profile" button opens the full view:
  full screen on phones, a big panel on laptops. It keeps the deck card in the spotlight and
  works the same on every screen.
- **Always open on laptops.** On laptops the card sits on the left and the full profile shows on
  the right, so nothing needs a click. It shows the most at a glance, but the card loses its
  spotlight and phones still need a tap.

For likes and dislikes, the owner picked a fixed list over free text (no moderation, quick to
fill in, looks good as stickers) and over skipping them for now.

## Decided by the builder (Claude's calls)

- At least 3 loves are required and can't-stands are optional. A required minimum makes
  profiles richer; making both required would slow onboarding.
- The list lives in the database (not only `app.json`), so the rules can check ids.
- Members who already finished onboarding before this change aren't forced back through it.
  Their full view simply has no Loves section until they add some in Profile. Only test members
  exist today.
- **3-5 loves always holds once you save.** Editing in Profile can't drop below 3. The database
  checks it only when a profile *finishes* onboarding, never when someone un-pauses, so members
  from before this change are never blocked.
- **`/people/[id]` has no Pass / Like bar.** That page only shows people you've already matched
  with. It gets the same photos and details with its existing back button; chat arrives in
  Phase 4.
- **List items have stable slug ids** (e.g. `jollof`), so a label can be reworded later without
  touching members' picks. Retiring an item removes it from members' picks. The owner sees the
  draft list when approving this design and can change it at any time.
- The full view is a redesign of the existing `ProfileSheet` plus a shared component used by
  `/people/[id]`. It is not a new route, so the deck keeps its place.

## Left to the plan

- File and component names, the exact list, sticker colours and the order of sections.
