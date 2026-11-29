# Amor — Product Spec

> Status: **Draft for approval (Phase 0)**. Written from the build prompt plus the owner's Phase 0 answers (2026-11-25).
> Items marked **[Claude's call]** were not decided by the owner. Change them freely.
> Items marked **[Needs your approval]** are drafts in `docs/CONTENT_DRAFTS.md`.

## 1. What Amor is

Amor is a Nigerian dating app. **Everyone is NIN-verified.** Finding people is easy and fun, and chats turn into real dates. It mixes the best ideas from Tinder (swipe deck), Hinge (prompts, likes with a note), Coffee Meets Bagel (daily curated picks), OkCupid (compatibility %), Bumble (safety-first), Breeze (real dates) and Thursday (one date night a week) into **one Discover deck**.

**Free forever:** discovering, liking, chatting, verification and **every safety tool**.
**Paid (naira):** *Amor Plus* subscription and mixer tickets.

Two products, one codebase:
1. **Website** at `amor.example` (placeholder domain until one is bought): the public marketing site.
2. **Web app** at `app.amor.example`: the product. Installable PWA, mobile-first, light on data.

## 2. Users and access

| Rule | Decision |
|---|---|
| Sign-up / login | **For now (owner, 2026-11-28): email + 6-digit one-time code** (Supabase Auth). Phone + SMS code via Termii is deferred and will be added alongside email later. |
| Minimum age | **18+**, computed from the **date of birth returned by Dojah** for the NIN/passport. The user can't type their own age. **While verification is switched off (see §3), age is self-declared (18+ enforced on the entered date of birth).** |
| Gender | Man / Woman |
| Interested in | Men / Women / Everyone |
| Launch city | **Lagos**. Then Abuja and Port Harcourt (Phase 7). |
| Outside launch cities | Can sign up, verify and build a profile, then join a **city waitlist**. No Discover until their city opens. Admins can see waitlist counts per city. |
| Nigerians abroad (Phase 7) | Verify with passport, then **pick a Nigerian city deck** (Lagos/Abuja/PH). Profile shows e.g. "Lives in London · visits Lagos". |

## 3. Identity verification (Dojah)

> **Status (owner, 2026-11-28): NIN verification is deferred.** Everything below is the target design. Until Dojah is connected, a single setting **`REQUIRE_VERIFICATION`** controls the gate:
> - **Off (testing, current):** onboarded users can use the app; profiles show **"Not verified yet"** instead of the Verified badge; age is self-declared 18+.
> - **On:** the database blocks unverified users from seeing anyone (the full rules below). Flipping it on needs no code change.
> - **It must be ON, with Dojah live, before any public launch** (launch checklist item).

- **Everyone** must pass **NIN + live selfie** (liveness + face match to the NIN record) before seeing anyone. Nigerians abroad use **international passport + selfie** (Phase 7).
- The gate is **enforced in the database**, not just hidden in the UI. Unverified users get zero rows back for other profiles, chats or likes.
- **Amor pays** Dojah's per-check fee (verification is free to users). Cost per check: *fill in from Dojah's price sheet*.
- **Business prerequisite:** Dojah needs a registered business (CAC) for live keys. Sandbox keys are needed by Phase 2.

### What we store
| Data | Stored? |
|---|---|
| Raw NIN | **Never stored.** It goes to Dojah over TLS and is thrown away. |
| NIN identifier | A **keyed hash** (HMAC-SHA256 with a server-only secret "pepper"). Used for one-NIN-one-account and NIN bans. |
| Dojah result | pass/fail, match score, reason codes, first name, last name, date of birth, verification timestamp |
| Live selfie | **Deleted right after verification.** Exception: if the user requests manual review, the latest selfie is kept **encrypted, for at most 7 days**, until a moderator decides. Every view is access-logged. |
| Passport image (Phase 7) | Same rules as the selfie |

### Onboarding order [Claude's call]
Phone OTP → consent → basic details → **photos (2–6)** → **NIN + live selfie**. Dojah compares the selfie with both the NIN record and the main photo in one flow (face-compare is a paid call). Then the selfie is deleted. This is how "face in the main photo" is checked while the selfie still exists.

### Failure handling
- **Up to 3 attempts per day.** After 3 failed attempts the user can **request manual review**. They stay blocked from Discover until approved.
- **After 6 failed attempts in total, manual review is the only path** (protects Dojah spend). **[Claude's call]**
- **Moderators may only approve when Dojah returned the NIN record** (verified DOB + name). They review face-match failures only. **If Dojah is down**, requests wait and **auto-retry** when it's back. Age is always from a verified record.
- One NIN = one account. If the NIN hash already belongs to an account → reject with "this NIN is already linked to an Amor account" (and a support link).
- If the NIN hash is on the **banned list** → reject.

## 4. Profiles

| Item | Rule |
|---|---|
| Photos | **Min 2, max 6.** The **first (main) photo must show a face**, checked automatically against the verification selfie during onboarding (while the selfie still exists). **No re-check if the main photo changes later** (owner's decision; see threat model T-04). |
| Name | First name from verification (display name editable to a nickname? **[Claude's call: first name only, from verification, not editable]**) |
| Age | From verified DOB, not editable |
| Area | Picked from a Lagos area list **[Needs your approval]** |
| Prompts | Pick **3** answered prompts from the list **[Needs your approval]**. Minimum 3 is **[Claude's call]**. |
| Voice intro | **Optional, up to 30 seconds**, compressed (Opus ~16 kbps, about 60 KB). The UI nudges users to add one. |
| Basic details | Height, relationship goal, kids, work, education, religion (from values), languages **[Claude's call on list]** |
| My Type | See §6.4 |
| Verified badge | On every profile (everyone is verified; the badge reassures) |

### Settings
- **Pause account**: hidden from all decks immediately, existing chats stay.
- **Delete account** (NDPA right to erasure): **hidden immediately, undo for 14 days, then permanently erased.**
  - During the 14 days the NIN **can't open a new account**.
  - If **reports against the user are open**, the NIN hash and report records are kept **until resolved** (forever if banned).
  - Kept after erasure: the NIN hash **only if banned**, report/moderation records about bans, and payment records the law requires.
  - The other person's chat shows **"Deleted member"**. Message text and voice notes are erased.
- **Notification preferences**: per type (matches, messages, expiry warnings, date night, mixers).

## 5. Discover deck

- **Order of the deck each day:** (1) **Top Picks** (5/day, highlighted) → (2) people who **liked you with a note** (jump to top) → (3) regular deck, with **My Type** fits boosted earlier.
- **Swipe right = like, left = pass.** Touch swipe on phones. Buttons + **← / →** keys on desktop (↑ = Super Like **[Claude's call]**).
- **Tap a card** → scroll the full profile: all photos, prompt answers, voice intro, compatibility %, "Your type" badge, "You were both at…" tags.
- **Like with a note**: short message (max 140 chars **[Claude's call]**) attached to a like. Money/off-app patterns are checked on notes too.
- **Limits (free):** **50 likes/day** (anti-bot soft limit, never a paywall), **1 Super Like/day**, **3 Rewinds/day**.
- **Rewind:** undo a recent pass (up to 3 per day). Otherwise **a passed person never reappears.**
- **Never shown:** passed (unless rewound), blocked (either direction), paused, pending deletion, banned, unverified, or out-of-city users.
- **Filters:** age range, area, kids / relationship goal. *(Faith is not a filter, but it feeds compatibility %.)*
- **Plain likes** are mixed into the deck **unmarked** (they don't change order for free users). Note-likes and Super Likes jump to the top for everyone (free).
- **Boosted** profiles are placed right after Top Picks and note-likes in other people's decks for 30 minutes. **[Claude's call]**
- **Match:** mutual like → exactly one match → "It's a match" moment.
- **Expired matches** (72h, no message) **never reappear** in either deck. **[Claude's call]**
- Reduced-motion users get a fade instead of card-fling animations.

## 6. Better matching (Phase 5)

### 6.1 Values questions & compatibility %
Five questions (faith, kids, relocation, career, family). For each one a user picks **their answer** and can mark it a **dealbreaker**. Wording, options and weights are in `CONTENT_DRAFTS.md` **[Needs your approval]**.

**Formula (plain language):** for each question both people answered, look up how well the two answers fit (0 to 1, from a table), multiply by that question's weight, add these up, and divide by the total weight of questions both answered. Show it as a whole percentage. If either person marked a question as a dealbreaker and the fit is 0, they **never appear in each other's deck**.

### 6.2 Top Picks
5 per day. These are the most compatible eligible people not yet swiped, refreshed daily at 00:00 WAT. **Friday date night: 5 extra** (10 total).

### 6.3 Super Like
1 free per day (resets 00:00 WAT). The receiver sees a Super Like highlighted at the very top of their deck. Amor Plus adds 5 per week.

### 6.4 My Type (new, owner-requested)
- Users pick traits **from lists**: height range, build, style, personality, interests **[lists Need your approval]**.
- Profiles have matching "about me" trait picks.
- Effect: people who fit your type **appear earlier in the deck** and show a **"Your type" badge**. Nobody is hidden because of type.

### 6.5 Question cards and games
Offered in chat when it **goes quiet (no message for 24h [Claude's call])**: Jollof debate, Love language, Would you rather, and more. The list is in `CONTENT_DRAFTS.md` **[Needs your approval]**.

## 7. Chats & safety (Phase 4)

| Item | Rule |
|---|---|
| Who can chat | Matched users only (enforced in the DB) |
| First message | **Either person** |
| 72-hour rule | No message from either side within 72h of matching → the match disappears. **No extensions.** Visible countdown on new matches. One web-push warning at 12h remaining **[Claude's call]**. |
| Voice notes | Record/send/play in chat, max 60s **[Claude's call]**, Opus compressed |
| Suggested openers | **Templates** filled from the other person's prompt answers. No AI and no third-party data sharing. |
| Report & block | One tap from any profile or chat. **Blocked users vanish both ways** (deck, matches, chats). |
| Money / off-app warnings | **Automatic.** English pattern rules detect money requests (₦ amounts, "send me 20k", "account number", bank names, gift cards, crypto) and pushes to move off-app (WhatsApp, Telegram, phone numbers). The **recipient sees a safety tip** beside the message. Nobody is auto-punished. **English only** at launch. |
| Abusive / explicit messages | Reviewed **only when reported**. A report attaches the **last 30 messages** around the reported one **[Claude's call]**. |
| Moderators | Owner + team. Target **24h** for normal reports, **1h** for urgent ones (threats, minors, in-person danger), which notify moderators. |
| Actions | Warn, suspend (chosen length), **ban tied to the NIN hash (permanent)** |
| Appeals | **One written appeal per ban**, reviewed by a *different* moderator |

## 8. Real life (Phase 6)

- **Date booking:** both people mark when they're free. The app finds overlapping slots and **suggests** venues from an admin-managed list (**no partner venues yet; suggest only, no reservations, no money**). A venue-admin role can add/edit venues.
- **Share-my-date:** the user enters date details (who, where, start, **expected end time**) and shares them to a friend via a **WhatsApp share link** (`wa.me`, prefilled text, no API). The app sends **one check-in at the set end time** ("Home safe?") via web push + in-app. **No automatic alert to the friend** (owner's decision; see threat model T-11).
- **Same-event tags [Claude's call; owner had no preference]:** an organiser/admin creates an event with a short **event code** (shown on a poster or QR) that is **valid only during the event**. Users opt in by entering the code. Two users who both checked in see **"You were both at…"** on each other's profiles for **14 days**. **No coordinates are ever collected or stored.**
- **Weekly date night: Friday 7–11pm WAT.** 5 extra Top Picks, a **live counter** of members currently online and swiping in your city, and themed games in chats.
- **Monthly mixers:** in-person events. **Paid tickets, ₦10,000.** **Verified members only.** Admin sets capacity (optional gender balance). When full → **waitlist**. A freed spot is offered to the next person, who has a set time to pay. **No refunds.**

## 9. Payments (Paystack)

- **Provider:** Paystack. Payment success is trusted **only from signed server-side webhooks**, never from the browser. Each webhook is applied **exactly once**.
- **Paystack core is built in Phase 6** (for mixer tickets). Phase 7 reuses it.
- **Amor Plus: ₦6,000/month subscription.** Includes **see who liked you** (a **"Likes you" tab listing everyone** who liked you, match in one tap), **5 Super Likes/week**, **1 Boost (30 min)/week**.
- **Mixer tickets:** ₦10,000 one-off.
- Receipts and purchase history in Settings. Cancel the subscription anytime; access lasts until the period ends.
- **Never paid:** discovering, liking, chatting, verification, all safety tools. A test enforces this.

## 10. Notifications

**Web push + in-app** for everything (new match, message, 72h warning, date-night start, share-my-date check-in, mixer offers). **SMS only for login codes.** Note: iOS needs 16.4+ and the PWA added to the home screen for push.

## 11. Website (Phase 1)

Pages: Home, How it works (5 steps), Verification & safety, Real dates (booking, date night, mixers), Pricing (free vs Amor Plus), FAQ, Privacy policy, Terms, plus sign-up CTA → app.

## 12. Legal / NDPA

- No lawyer/DPO yet. Privacy policy, terms and consent screens are **drafted as NDPA-shaped placeholders**, clearly marked **"Needs legal review before launch"**.
- Explicit consent screen before biometric processing (selfie), naming Dojah as processor and the EU hosting region (cross-border transfer).
- A Data Protection Impact Assessment (DPIA) is likely required for biometric data → launch checklist item.

## 13. Analytics

**Umami (self-hosted)**, added in **Phase 8**. Cookie-free, no personal data.

## 14. Brand

**Chosen: "Lagos Sunset"** (owner, 2026-11-25; replaced the earlier Adire direction). Warm and romantic.
- Colours: Wine `#6B1D2F` (brand surfaces, my chat bubbles), Deep wine `#2E0A14` (text, footer), Sunset coral `#FF6B4A` (main actions, always with deep-wine text), Golden hour `#FFB547` (compatibility, Top Picks, highlights), Peach `#FFEDE4` (app background), White `#FFFFFF`. Supporting: wine-400 `#8A3346`, coral-100 `#FFD9CC`, coral-600 `#E0482B` (focus ring), clay-600 `#7A4A42` (secondary text), clay-400 `#A97A6E` (input borders), clay-200 `#F3DDD5` (dividers), red-600 `#B42318` (errors), green-600 `#16794C` (success).
- Type: **Nunito** everywhere: ExtraBold (headings, names, prices), Bold (labels, buttons), Regular (body). Owner chose it over Outfit and DM Sans for its soft, friendly feel.
- Design source: Figma file "Amor — Design System & Screens" (tokens + components). Screens are designed in the browser until Figma tool calls are available again, then synced to Figma.

## 15. Non-goals (for now)

Native iOS/Android apps · AI-generated openers or AI moderation · real venue reservations · Yoruba/Igbo/Hausa/Pidgin safety patterns · live location of any kind · automatic friend alerts.

### Visual direction for later screens (owner's request, Nov 2026)
Every screen should be as creative as the scrapbook profile. When these are built:
- **Onboarding (Phase 2, task 5):** photos as polaroids you tape in, prompts on sticky notes, the voice intro recorded onto a cassette.
- **Discover (Phase 3):** profile cards as taped polaroids with sticky-note prompts; Top Picks as a pinned board.
- **Chats (Phase 4):** voice notes as mini cassettes, love-letter touches, taped photo messages.
- Buttons everywhere are taped labels; quiet actions are dashed-underline links.

