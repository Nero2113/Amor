# Phase 4: chats, the 72-hour rule, safety and moderation (design)

Owner decisions, 2026-11-30:
- Build chat and moderation together in one phase.
- Messages arrive instantly through Supabase live updates.
- Bans block the email address now, and the NIN hash too once verification is switched on.

The source rules are `docs/PRODUCT_SPEC.md` §7 (and §5 on deletion and erasure) and `docs/PLAN.md` Phase 4. This phase makes the **Lagos first version**: after it, two matched members can talk, stay safe and be looked after.

## Intent

Matches should turn into conversations, and conversations into dates, without members feeling unsafe.
- **The 72-hour rule** keeps matches moving: say something within 3 days or the match goes.
- **Safety tools** are free, one tap away, and work both ways.
- **Moderators** can see what was reported, act on it within their targets (1h urgent, 24h normal), and their decisions stick.

Success:
- Two matched members chat in real time on phone and laptop, including voice notes.
- A quiet match disappears at 72h for both people.
- A money-request message shows the recipient a safety tip.
- A block makes both people vanish from each other everywhere.
- A report reaches a moderator, who can warn, suspend or ban. A banned email can't sign up again.

## Goals

1. **Chats (Chats tab).**
   - The list shows your matches with their last message, newest first. New matches with no message show a countdown ("2d 5h left to say hi").
   - A chat thread has text messages (up to 1000 characters) and **voice notes** (up to 60 s, Opus/AAC, shown as mini cassettes, the same pipeline as voice intros: checked and uploaded by the server into a private bucket, played through signed links).
   - Either person can send first. Only matched, unblocked people can chat, and the database enforces it.
   - Messages appear instantly for the other person (Supabase live updates, which respect row security). If the connection drops, the thread checks every 5 s until it's back.
   - From a chat: open their full profile, report, block.
2. **Openers.** An empty chat offers 2-3 tap-to-send suggestions built from the other person's prompt answers, area and voice intro (the templates in `docs/CONTENT_DRAFTS.md` §7). No AI and no third-party data sharing. A suggestion fills the message box, so it can be edited before sending.
3. **The 72-hour rule.**
   - A match with no message from either side by 72h after matching **expires**: it disappears for both people, and they never appear in each other's deck again.
   - The first message from either person stops the clock for good. There are no extensions.
   - Countdown on the match (chat list, the match moment, the Likes tab).
   - One push at **12h left** (if the member allows expiry warnings).
   - Expiry is enforced by the database clock (`app_now()`), so it can be tested. A job (`POST /api/jobs/...` with `CRON_SECRET`, like the erasure job) marks matches expired and sends the 12h warnings. Reads also treat a match past 72h with no message as expired, so a late job never shows a dead match.
4. **Report and block.**
   - One tap from any full profile, the chat header or a message.
   - **Block**: the other person vanishes both ways at once: deck, matches, chats, `/people`. No notice is sent. Blocks can be undone from Settings ("Blocked people").
   - **Report**: pick a reason (spam or scam, harassment, explicit content, fake profile, underage, threat or in-person danger, other) and an optional note. Reporting also blocks by default (with a checkbox to keep the person, default on).
   - A report attaches the **30 messages around** the reported one (or the last 30) as a frozen copy for moderators.
   - **Urgent** reasons (threats, underage, in-person danger) are flagged for the 1h target and notify moderators by push.
5. **Money and off-app warnings.**
   - English pattern rules flag money requests and pushes to move off-app:
     - money: ₦ amounts, "send me 20k", "account number", bank names, gift cards, crypto;
     - off-app: WhatsApp, Telegram, phone numbers.
   - The **recipient** sees a safety tip beside the flagged message. Nobody is auto-punished; the flag is recorded for moderators' context.
   - The same rules check notes on likes (spec §5).
   - The rules run on the server when a message is saved, and they are unit-tested with the plan's examples.
6. **Web push.**
   - Members turn it on from Settings (a one-tap "Turn on notifications"). The browser subscription is saved.
   - Pushes go out for: a new match, a new message (not while they have that chat open), the 12h expiry warning, and (for moderators) urgent reports. Each respects the existing notification preferences (`matches`, `messages`, `expiry_warnings`).
   - VAPID keys live in env (`.env.example` documents them). iOS needs 16.4+ and the PWA on the home screen; the Settings card says so.
7. **Moderation dashboard** (`/moderation` in the app, staff only, desktop-first but usable on a phone).
   - **Staff** are listed in a `staff` table (moderator or admin). The owner adds staff by a documented SQL/script step; there's no self-service UI yet.
   - **Queue**: open reports, urgent first, then oldest. Each shows a timer against its target (1h urgent, 24h normal), going red when overdue.
   - **Report view**: the reported member's profile, the reporter's note and reason, the frozen chat context with money/off-app flags marked, and earlier reports and actions about the same member.
   - **Actions**, each needing a short reason and kept in an action log:
     - warn (the member sees a notice next time they open the app);
     - suspend for a chosen length (1, 3, 7 or 30 days; the member is hidden and can't use the app until it ends; they see when);
     - **ban** (permanent: status `banned`, hidden everywhere, signed out; the email, and the NIN hash once verification is on, go on the banned list so they can't sign up again);
     - dismiss.
   - **Appeals**: a banned member can send **one written appeal per ban** from the ban screen. Appeals queue separately, and only a **different** moderator from the one who banned may decide (uphold or lift). The database enforces both rules.
8. **Deleted members in chats.** When a member's erasure runs (Phase 2 job), the other person's chat shows **"Deleted member"**, and that member's message text and voice notes are erased (spec §5).

## Non-goals

- Photo messages, typing indicators, read receipts, reactions, message editing or deleting, unmatching (blocking covers leaving).
- Chat games when a chat goes quiet (spec §6, with date night later).
- AI openers or AI moderation; non-English safety patterns (spec: later).
- A staff management UI, moderator stats or a NIN verification provider (verification stays switched off).
- Email or SMS notifications (push and in-app only; SMS is only for login codes).

## Anti-goals

- **Anyone outside a match can't read a chat**, including through live updates, storage links or reports. Reporters see only what they already had.
- No safety tool or chat costs money or sits behind Amor Plus (spec §10: a test enforces this).
- A block that leaves traces: the blocked person must never learn they were blocked from what they see (they just stop seeing the other person).
- Moderators acting without a record: every action and appeal decision is logged with who, when and why.
- Expired matches or blocked people coming back in the deck.

## Constraints

- Everything is enforced in Postgres (RLS, security-definer functions with `auth.uid()`, no direct writes where rules apply), tested with pgTAP, as in Phases 1-3.
- Live updates locally: the local stand-in has no Realtime, so live delivery is tested in CI on the real Supabase stack. The CI browser job must stop excluding `realtime` (`supabase start -x …`).
- Voice notes reuse the Phase 2 voice checks (file signature, length), with a 60 s and ~1.2 MB cap.
- Push needs `web-push` (or an equivalent) on the server and VAPID keys in env. Tests use a fake push sender, so nothing is sent.
- Screens are tested at 360 / 390 / 1440 with screenshots, axe and no sideways scroll. Copy lives in `src/content/app.json`.
- The look follows the scrapbook language: voice notes as mini cassettes, love-letter touches, my bubbles in Wine `#6B1D2F` (spec design notes).
- **The live database is never changed without the owner's approval.**
- Test data is made up. No real NIN numbers or real people's photos.

## Approaches

- **Message delivery:** Supabase live updates, with a fallback that checks every 5 s while the connection is down (**owner's pick**), over checking every few seconds all the time (laggier, more load, more battery).
- **Scope:** chat and moderation **together** in one plan and branch (**owner's pick**), over chat first and moderation after (shorter loop to see chat), or moderation first.
- **Ban identity:** email now plus the NIN hash once verification is on (**owner's pick**), over adding device fingerprints (more tracking, blocks shared family phones) or holding the launch for a NIN provider.

## Claude's calls (left to the builder unless the owner objects)

- The 1000-character message cap and the 30-message report context.
- Suspension lengths 1 / 3 / 7 / 30 days.
- The report reasons and the urgent set.
- Reporting blocks by default.
- Blocks can be undone from Settings.
- The 5 s fallback.
- The expiry job runs every 15 minutes in production (schedule set at deployment).
- Openers use the draft templates in `docs/CONTENT_DRAFTS.md` §7 (the owner can reword them any time).
- A match moment or chat list entry for an expired match is simply gone, with no "expired" notice.
- Staff get a "Moderation" entry in their nav; members never see it.

## Settled after the builder check

- **Erasure and reports** (from spec §4-5):
  - A report keeps its **own frozen copy** of the chat context: the text, plus copies of any voice notes in it. It doesn't point at live messages, so erasing a chat never erases evidence.
  - Report records and that copy are kept **until the report is resolved, and forever if the member is banned**.
  - Erasure itself is not delayed: the member's live messages and voice notes are erased, and the other person sees "Deleted member".
  - When a reporter erases their account, their reports stay with the reporter left blank.
  - The Phase 2 erase job changes so that nothing about reports or bans is deleted along with the account.
- **Blocking ends the match.** The chat disappears for both people (kept only inside any report). Undoing a block in Settings just removes the block: the match and chat don't come back, and since both people already swiped, they don't come back in the deck either. *(Claude's call.)*
- **When the other person is…** *(Claude's call)*
  - **paused**: the chat stays and you can still message them. Spec §5: a pause keeps existing chats.
  - **pending deletion**: the chat stays until their account is erased, then shows "Deleted member".
  - **suspended or banned**: the match and chat vanish for the other person, exactly like a block. Nothing says why, so it can't hint at a ban.
  - The 72-hour clock keeps running in every case.
- **Staff** *(Claude's call)*:
  - Staff sign in like members and don't need a dating profile. `/moderation` is open to anyone in `staff` and skips the onboarding gate.
  - Moderators and admins have the same powers for now; the role is kept for later (e.g. managing staff).
  - Nobody may act on a report they filed, or one about themselves or a match of theirs. The database enforces this.
  - Push subscriptions belong to the account, not the profile, so staff without a profile still get urgent-report pushes.
