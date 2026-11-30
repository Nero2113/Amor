# Phase 5: better matching (design)

Sources: `docs/PRODUCT_SPEC.md` §5 (deck order, limits) and §6 (6.1–6.5), `docs/CONTENT_DRAFTS.md`
§3 (values questions, weights, fit tables, worked example), §4 (My Type traits) and §5 (games),
`docs/PLAN.md` Phase 5. Owner decision 2026-12-01: values questions go in onboarding; your own
traits and My Type are optional, filled in from Profile with a nudge.

## Intent

Help members spend their likes on people they actually fit with:
- a **compatibility %** from five values questions;
- **dealbreakers** that keep clashing people apart;
- **My Type**, which brings people you'd fancy forward without hiding anyone;
- five **Top Picks** a day;
- a daily **Super Like** for someone special;
- **game cards** that restart quiet chats.

Success:
- Every card and full profile shows a compatibility % that matches the formula (the worked example gives 63%).
- A dealbreaker clash never meets in the deck.
- Top Picks appear first and change at midnight in Lagos.
- One free Super Like a day reaches the very top of the other person's deck.
- My Type fits come earlier and show a "Your type" badge.
- A chat that has been quiet for 24 hours offers a game card.

## Goals

1. **Values questions (onboarding step and editable).**
   - Five questions, with wording, answers, weights and fit tables exactly as in `CONTENT_DRAFTS.md` §3.
   - The step comes after "Loves and can't stand" and before the voice intro, making 10 steps.
   - Each question has one answer, plus an optional "This is a dealbreaker" toggle.
   - All five are required to finish onboarding. Members who finished before this change are never blocked, like loves.
   - Editable from Profile.
2. **Compatibility % and dealbreakers.**
   - The formula is the plain-language one in spec §6.1: for each question both people answered, fit × weight, summed, divided by the total weight of those questions, rounded to a whole %.
   - It is null when they have no answered question in common, and nothing is shown then.
   - If either person marked a question as a dealbreaker and the fit is 0, they never appear in each other's deck: `is_deck_candidate` gains this rule, so it also stops likes and passes.
   - The deck card shows "82% compatible" (golden-hour sticker). The full profile shows it with a short "why" line, e.g. "You agree on kids and family".
3. **Your traits and My Type (optional).**
   - "About me" picks: height band, build, style, and up to 3 personality traits, from `CONTENT_DRAFTS.md` §4.
   - "My Type" picks: the same lists, choosing any number in each, plus a chosen set of loves (from the existing Loves list, which replaces the draft's separate "interests" list).
   - A person **fits your type** when every category you filled in has a match. Categories you left empty don't count. Interests need at least one shared love.
   - Fits come **earlier in the deck** (a boost in ordering) and show a **"Your type" badge**. Nobody is hidden.
   - Profile has an "About me & My Type" card. Discover shows a dismissible nudge card until both are filled in.
4. **Deck order** (spec §5): **Top Picks** (a pinned board above the deck), then **Super Likes** received, then **note-likes**, then everyone else, with closeness and the daily shuffle as today, plus the My Type boost and a small compatibility boost.
5. **Top Picks.**
   - 5 a day (10 on Fridays): the most compatible eligible people you haven't swiped, chosen the first time you open Discover each Lagos day and kept until midnight.
   - Shown as a "Top Picks" board of taped polaroids above the deck. Tapping one opens the full profile to like, note or pass.
   - Fewer if fewer people fit, and the board is hidden when there are none.
   - Ties and members without values are ordered by closeness.
6. **Super Like.**
   - 1 free per Lagos day, on top of the 50 likes. Plus members get 5 a week in Phase 7, so it's built as a counter that Phase 7 can extend.
   - Triggered by a ⭐ button, the ↑ key, or "Super Like" in the full profile.
   - The receiver sees that person at the very top of their deck with a "⭐ Super Liked you" sticker, a free feature in the spec, so it's not hidden like plain likes.
   - A like back makes a match as usual.
7. **Quiet-chat game cards.**
   - In a chat with at least one message where nobody has written for 24 hours, the thread shows a "Quiet in here… try one of these" card with one game prompt from `CONTENT_DRAFTS.md` §5, rotating daily per chat.
   - "Send it" puts the prompt in the message box. "Another one" shows the next.
   - Disappears as soon as someone writes.
   - Friday date-night themes come with date night in Phase 6.

## Non-goals

- Date night (live counter, Friday themes): Phase 6. Only the "10 Top Picks on Fridays" rule is in this phase.
- Amor Plus purchases, Boosts and "see who liked you": Phase 7.
- Filters on values or traits (spec: faith is not a filter); kids / relationship-goal filters stay for later.
- AI anything.

## Anti-goals

- A compatibility % that doesn't match the published formula and worked example.
- Hiding someone because of My Type (only dealbreakers hide).
- Revealing plain likes: only Super Likes and note-likes are marked, as the spec says.
- Top Picks that change during the day, or repeat people you already swiped.

## Constraints

- The rules live in Postgres (fit table, weights, compatibility function, dealbreaker rule in `is_deck_candidate`, Super Like and Top Picks functions), with the same safety as Phases 3–4. pgTAP includes the worked example (63%).
- Content comes from `CONTENT_DRAFTS.md`: the owner has to approve the values wording and weights, the trait lists and the game list (marked "Needs your approval" in the spec). It is built from the drafts as written and is easy to reword later.
- Others' answers are readable only under the profile visibility rules. Members never see someone else's raw values answers or dealbreakers, only the % and a short "why".
- Screens at 360 / 390 / 1440, axe, no sideways scroll, copy in `src/content/app.json`, previews for design review.
- The live database is not changed without the owner's approval.

## Approaches

- **Compatibility worked out in the database when the deck loads** (Claude's call), rather than precomputed for every pair, which would mean storage and recalculating whenever answers change. Five answers each makes it cheap; revisit at tens of thousands of members.
- **Top Picks chosen on your first Discover visit each day and kept** (Claude's call), rather than a midnight job for everyone. Nothing runs for people who don't open the app.
- **Where things go (owner's pick):** values in onboarding, traits and My Type optional with a nudge. Rejected: everything in onboarding (12 steps) or nothing in onboarding (no %).

## Claude's calls

- My Type "interests" uses the existing Loves list.
- "Fits your type" means every category you filled in matches.
- Ordering weights: Top Picks, then Super Likes, then note-likes, then the regular deck, ordered by trip minutes + daily shuffle − 20 for a My Type fit − (compatibility − 50) / 5. A 100% match moves up 10 minutes, and a 0% one moves down 10.
- The ↑ key is Super Like (spec).
- A game card rotates daily and needs at least one earlier message.

## Settled after the builder check

- **About me visibility (owner, 2026-12-01):** height band, style and personality show on the full profile as stickers (like Loves). **Build is private**, used only for My Type matching and never shown. My Type itself is private. Visibility follows the same rules as photos and prompts.
- **The "why" line** (Claude's call) names up to two areas where the answers fit perfectly, from kids, relocation, career and family. It never names faith and never names differences, so raw answers can't be worked out. When nothing fits perfectly, there is no "why" line, only the %.
- **Super Like** (Claude's call):
  - It can carry an optional note (1–140 characters, same tips).
  - It uses its own counter (1 a day), not one of the 50 likes.
  - You can't upgrade a plain like you already sent, because a Super Like is a decision on the card. Rewind only undoes passes, so it doesn't apply.
  - A card that is both a Super Like and a note shows the ⭐ sticker with the note pinned.
- **Members who finished before the values step** see a Discover nudge to answer them (as well as the About me / My Type nudge), so they get a % and real Top Picks.
- Left to the builder:
  - someone dropping out of today's Top Picks (they simply go);
  - the board and the deck never repeating each other;
  - the viewer's age range applying to Top Picks;
  - how the game cards rotate.
