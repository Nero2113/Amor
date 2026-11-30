# Phase 4: Chats, 72-hour rule, safety and moderation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Matched members chat in real time (text and voice notes) under the 72-hour rule, can report and block, see money/off-app safety tips, get web pushes; staff moderate reports with warn / suspend / ban and appeals.

**Architecture:** Postgres owns every rule (RLS, security-definer functions, `app_now()`), as in Phases 1-3. Messages are written only by the server (service role, after the TypeScript safety rules and voice checks run), read by members through RLS, and delivered live through Supabase Realtime `postgres_changes` (RLS-aware), with a 5 s fallback check. Jobs (expiry, 12h warnings) run through `POST /api/jobs/*` with `CRON_SECRET`. Push goes through one `sendPush` module (web-push with VAPID), and is recorded in `push_log` so tests can see it without sending anything.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4, Supabase (Postgres, RLS, Realtime, Storage), `web-push`, pgTAP, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-phase-4-chats-safety-design.md` (plus `docs/PRODUCT_SPEC.md` §5, §7)

## Global Constraints

- Only matched, unblocked people chat; enforced in the DB. Either person may send first.
- Message text 1-1000 characters. Voice notes ≤ 60 s and ≤ 1.2 MB, Opus/AAC, checked by the server like voice intros.
- The 72-hour rule: no message from either side by 72h after `matches.created_at` → expired for both, never back in either deck, no extensions. One push at 12h left (if `expiry_warnings` is on).
- Report reasons: `scam`, `harassment`, `explicit`, `fake`, `underage`, `danger`, `other`. Urgent = `underage`, `danger` (1h target); others 24h. A report freezes a copy of the 30 messages around the reported one (or the last 30), including copies of voice notes.
- Suspensions: 1 / 3 / 7 / 30 days. Ban = permanent: status `banned`, email on `banned_emails`, NIN hash on `banned_identities` when one exists.
- One appeal per ban; decided only by a different staff member from the one who banned. Staff can't act on a report they filed, about themselves, or about one of their matches.
- Money / off-app rules: English only, recipient sees a tip, nobody auto-punished; also applied to like notes.
- Push respects `notification_prefs` (`matches`, `messages`, `expiry_warnings`); none sent while that chat is open.
- No safety tool or chat behind payment.
- Copy in `src/content/app.json`; screens at 360 / 390 / 1440 with screenshots, axe (no serious/critical), no sideways scroll.
- No live Supabase change without the owner's approval. Made-up test data only.
- Read `node_modules/next/dist/docs/` before using a Next API not yet used in this repo.

## Review Focus

1. **Someone outside the match** (a third member, or a blocked / expired / suspended partner) tries to read or subscribe to a chat → zero rows, no live events. (Task 1 pgTAP on `messages` select; Task 3 CI e2e: a third member's page gets no message.)
2. **The 72h edge**: a match at 71h59m with a message sent at that moment never expires; at 72h00m with none, it's gone from list, chat and deck even before the job runs. (Task 1 pgTAP with `app_now()` at both instants.)
3. **A message that both asks for money and is long/odd** ("Pls send me 20k abeg", "0803 123 4567", "₦5,000", "my acct no is…") → flagged; ordinary talk ("I was 20 minutes late", "I love the 1990s") → not. (Task 2 unit tests with these exact strings.)
4. **Erasing a reported member** → the report's frozen copy keeps the text and voice-note copies; the chat partner sees "Deleted member". (Task 9 pgTAP on `erase_account`.)
5. **A banned email tries to sign up again** (any letter case, with spaces) → refused before a code is sent, and the database refuses a profile anyway. (Task 10 unit for `normalizeEmail`, pgTAP for the backstop, CI e2e.)

---

### Task 1: Chats in the database ⭐

**Files:**
- Create: `supabase/migrations/20261202000001_chats.sql`, `supabase/tests/080_chats.test.sql`
- Modify: `docs/ARCHITECTURE.md` (tables)

**Interfaces:**
- Produces:
  - `matches` gains `first_message_at timestamptz`, `expired_at timestamptz`.
  - `public.match_live(m public.matches) returns boolean`: not expired and (`first_message_at` not null or `created_at > app_now() - interval '72 hours'`), neither side blocked, both partners' `status` in (`active`, `paused`, `pending_deletion`) and not suspended. Task 8 adds blocks and Task 9 adds suspension, so each of those tasks re-creates this function.
  - `public.blocks(blocker uuid, blocked uuid, created_at, primary key (blocker, blocked))`. The table is created here; Task 8 uses it.
  - `public.messages(id uuid pk, match_id uuid → matches on delete cascade, sender uuid → profiles on delete set null, kind text check in ('text','voice'), body text check 1-1000 chars when text, voice_path text, voice_seconds int check 1-60, flags text[] default '{}', created_at timestamptz default app_now())`, plus an index on `(match_id, created_at)`.
  - RLS: select when `auth.uid()` is in the match and `match_live(match)`. No member writes.
  - `public.send_message(p_sender uuid, p_match uuid, p_kind text, p_body text, p_voice_path text, p_voice_seconds int, p_flags text[]) returns public.messages`. It is security definer, executable by `service_role` only. It raises `P0002 'not available'` unless the sender is in a live match, sets `first_message_at` on the first message, and returns the row.
  - `public.my_chats() returns table(match_id uuid, person_id uuid, first_name text, last_kind text, last_body text, last_at timestamptz, expires_at timestamptz, deleted boolean)`. It lists live matches newest activity first; `expires_at` is null once someone has written; `deleted` is true when the partner's account is gone. It replaces `my_matches()` usage in Task 3.
  - `messages` is added to the `supabase_realtime` publication (guarded: `do $$ … if exists (select 1 from pg_publication where pubname = 'supabase_realtime') …`).
  - `is_deck_candidate` is re-created to also exclude any pair with a match row (expired or not) and any block either way.

- [ ] **Step 1: Write `080_chats.test.sql`.** Members Ada, Bayo and Chidi, with Ada and Bayo matched at `app_now()`. Assertions:
  - `send_message` as service role for Ada → Bayo returns the row and sets `first_message_at`.
  - Bayo reads it; Chidi reads 0 rows.
  - Members calling `send_message`, or inserting into `messages`, get 42501.
  - Chidi sending into Ada and Bayo's match → P0002.
  - Body of 1001 characters → 23514.
  - Voice of 61 s → 23514.
  - A second match Ada–Dayo: with `app_now()` at +71h59m it is live; at +72h with no message `match_live` is false, `my_chats` omits it, and Dayo never reappears in Ada's deck; sending → P0002.
  - With one message at +1h, at +200h it is still live.
  - `my_chats` orders by last activity, and `expires_at` = created + 72h only before the first message.
- [ ] **Step 2:** Run `pnpm db:test`. Expected: 080 fails (missing tables).
- [ ] **Step 3:** Write the migration (`match_live` first without blocks and suspension; tables; functions; publication; deck rule).
- [ ] **Step 4:** Run `pnpm db:test`. Expected: PASS (all earlier files too).
- [ ] **Step 5:** Commit.

### Task 2: Money and off-app safety rules ⭐

**Files:**
- Create: `src/lib/safety/patterns.ts`, `tests/unit/safety/patterns.test.ts`
- Modify: `src/lib/discover/actions.ts` (`likeAction` flags notes) and `supabase/migrations/20261202000002_note_flags.sql` (`swipes.note_flags text[] default '{}'`, `like_user` gains `note_flags text[] default '{}'`, `discover_deck` returns `note_flags`), `src/components/discover/DeckCard.tsx` (tip under a flagged note), `src/content/app.json` (`safety.moneyTip`, `safety.offAppTip`)

**Interfaces:**
- Produces: `type SafetyFlag = "money" | "off_app"`; `safetyFlags(text: string): SafetyFlag[]` (sorted, unique).

- [ ] **Step 1: Unit tests.**
  - `money` for each of: "send me 20k", "Pls send me 20k abeg", "₦5,000", "N5000 for transport", "what's your account number", "my acct no is 0123456789", "pay into my GTBank", "buy me an iTunes gift card", "send USDT".
  - `off_app` for each of: "add me on WhatsApp", "my whatsapp is", "chat on telegram", "0803 123 4567", "+234 803 123 4567".
  - `[]` for each of: "I was 20 minutes late", "I love the 1990s", "Opay is a company I read about" (bank name alone is not a request), "see you at 5".
  - Both flags for "send 10k to my opay 08031234567".
- [ ] **Step 2:** Run `pnpm test`. Expected: fail.
- [ ] **Step 3:** Implement with word-boundary regexes. Money needs a request verb (send / pay / transfer / buy / give / drop / lend) near an amount or a bank/wallet word, or an "account number / acct no / bank details" phrase, or a gift-card/crypto mention. Off-app is a messaging-app name or a Nigerian phone number (`(\+?234|0)[789][01]\d{8}`, allowing spaces or dashes).
- [ ] **Step 4:** Run `pnpm test`. Expected: PASS.
- [ ] **Step 5:** Notes on likes: pgTAP (extend 072 or new 081) — `like_user(target, note, note_flags)` stores flags, and `discover_deck` returns them. The deck card shows the tip under a flagged note (sample deck: Chioma's note gets a money flag variant in the preview; e2e in `discover-sample.spec.ts` checks the tip text). Run, then commit.

### Task 3: The Chats tab — list, thread, live delivery ⭐

**Files:**
- Create: `src/lib/chats/data.ts`, `src/lib/chats/actions.ts`, `src/components/chats/ChatList.tsx`, `ChatThread.tsx`, `MessageBubble.tsx`, `Composer.tsx`, `useLiveMessages.ts`, `src/app/app/(tabs)/chats/page.tsx` (replace the empty state), `src/app/app/chats/[match]/page.tsx` + `layout.tsx` (own layout with a back button, like `/people`), `src/app/app/(tabs)/chats/sample/page.tsx` and `src/app/app/chats/sample/page.tsx` (made-up people, scenery photos; a `ChatActions` stand-in like `DeckActions`)
- Modify: `src/lib/auth/access.ts` (`/chats` already a tab; add the `/chats/` thread prefix), `.github/workflows/ci.yml` (browser job: drop `realtime` from `supabase start -x`), `src/content/app.json` (`chats.*`)
- Test: `tests/e2e/chats.spec.ts` (CI), `tests/e2e/chats-sample.spec.ts` (local), `tests/unit/chats/time.test.ts`

**Interfaces:**
- Consumes: Task 1 `my_chats()`, `messages`, `send_message`; Task 2 `safetyFlags`.
- Produces:
  - `type ChatMessage = { id; mine: boolean; kind: "text" | "voice"; body?: string; voiceUrl?: string; seconds?: number; flags: SafetyFlag[]; at: string }`
  - `loadChats(supabase): Promise<ChatSummary[]>`
  - `loadThread(supabase, matchId, before?): Promise<{ person: { id; name; photo; deleted }; messages: ChatMessage[] } | null>` (latest 50, oldest first)
  - `sendText(matchId: string, body: string): Promise<{ message?: ChatMessage; error?: string }>`. It runs `safetyFlags`, then `send_message` via `createAdminClient()` with `p_sender` from the session's claims.
  - `newerThan(matchId, afterIso): Promise<ChatMessage[]>` (the fallback).
  - `useLiveMessages(matchId, onMessage)`, which subscribes to `postgres_changes` INSERT on `messages` filtered by `match_id=eq.<id>`, and falls back to `newerThan` every 5 s while the channel isn't `SUBSCRIBED`.
  - `timeLeft(expiresAt: string, now: Date): string` ("2d 5h left", "5h 20m left", "12m left").

- [ ] **Step 1: Unit** `timeLeft` (3 cases above, plus an expired time → "").
- [ ] **Step 2: Local e2e** on the samples: the list shows a countdown on a new match and the last message on others. The thread shows bubbles (mine on the right in Wine), a safety tip under a flagged received message, and the composer refuses empty or 1001-character text with a count. Sending appends instantly (sample stand-in) with no server calls. Axe clean, no sideways scroll, screenshots `chats-list-*`, `chat-thread-*`.
- [ ] **Step 3: CI e2e** (`chats.spec.ts`, data API, men interested in men):
  - Two pages, A and B, matched via `activateProfile` plus a helper `makeMatch(a, b)`. A sends "Hi from A"; B's open thread shows it **without reload** within 5 s.
  - B replies, and A sees it.
  - A third signed-in member opening `/chats/<match>` gets the not-found page.
  - The countdown disappears after the first message.
- [ ] **Step 4:** Run; expected fail. Implement; run local e2e, unit, lint, typecheck; expected pass. Commit.

### Task 4: Voice notes in chat ⭐

**Files:**
- Create: `supabase/migrations/20261202000003_chat_voice.sql` (private bucket `chat-voice`, `audio/webm`,`audio/ogg`,`audio/mp4`, 1258291 bytes; select policy for match members of a live match; no member insert), `src/components/chats/VoiceNote.tsx` (mini cassette player), `tests/unit/voice-limits.test.ts`
- Modify: `src/lib/voice/check.ts` (`checkVoice(data, durationS, limits = { seconds: 30, bytes: 600 * 1024 })`), `src/lib/chats/actions.ts` (`sendVoice(form: FormData)`), `Composer.tsx` (hold-to-record or tap record / stop / send, reusing `VoiceRecorder` pieces), `supabase/tests/082_chat_voice.test.sql`

**Interfaces:**
- Produces: `sendVoice(form: FormData /* match, file, seconds */): Promise<{ message?: ChatMessage; error?: string }>`. It checks with `{ seconds: 60, bytes: 1.2 MB }`, uploads to `chat-voice/<match>/<uuid>.<ext>` with the admin client, then calls `send_message(kind 'voice')`. `loadThread` signs voice URLs (1h).

- [ ] **Step 1:** Unit: `checkVoice` accepts 45 s / 900 KB with chat limits and refuses 61 s and 1.3 MB; the defaults are unchanged. pgTAP 082: a match member can read the object row and a third member can't; members can't insert.
- [ ] **Step 2:** Run; fail. Implement; run; pass.
- [ ] **Step 3:** CI e2e (fake mic, like onboarding): A records ~2 s and sends; B sees a cassette with "0:02" and it plays (`audio.duration > 0`). Local sample e2e: the voice note bubble renders and is axe clean.
- [ ] **Step 4:** Commit.

### Task 5: Openers

**Files:** Create `src/lib/chats/openers.ts`, `tests/unit/chats/openers.test.ts`, `src/components/chats/Openers.tsx`; Modify `ChatThread.tsx` (shown only when the chat has no messages), `src/content/app.json` (`chats.openers`, from `docs/CONTENT_DRAFTS.md` §7)

**Interfaces:** `openers(person: { name: string; area?: string; sameArea: boolean; hasVoice: boolean; prompts: { question: string; answer: string }[] }): string[]` (2-3 strings, no `{placeholders}` left, answers shortened to ≤ 40 characters at a word boundary with "…").

- [ ] **Step 1:** Unit tests:
  - With 2 prompts plus voice plus same area → 3 openers, one mentions the area, one the voice intro.
  - With no prompts and no voice → 1 opener at least: a generic "Hi {name}! How's your week going?" added to the copy.
  - A 120-character answer is shortened with "…".
- [ ] **Step 2:** Fail → implement → pass.
- [ ] **Step 3:** Sample e2e: an empty chat shows the suggestions; tapping one fills the composer (it doesn't send). Commit.

### Task 6: The 72-hour clock, expiry job and the match moment

**Files:**
- Create: `src/app/app/api/jobs/expire-matches/route.ts`, `supabase/migrations/20261202000004_expiry.sql` (`expire_matches() returns int` sets `expired_at` for due matches; `matches_needing_warning() returns table(match_id, user_id)` lists unmessaged matches with ≤ 12h left and no warning yet, for each side; `mark_warned(match_id, user_id)`; table `expiry_warnings_sent(match_id, user_id, pk)`; all service_role only), `supabase/tests/083_expiry.test.sql`, `tests/e2e/jobs.spec.ts` additions
- Modify: Likes tab and `MatchMoment` (countdown text via `timeLeft`), `my_matches()` (live matches only)

**Interfaces:**
- Consumes: Task 1 `match_live`; Task 3 `timeLeft`; Task 7 `notify(userId, kind, payload)`. If Task 7 isn't done yet, the route calls `notify` from `src/lib/push/notify.ts`, which Task 7 fills in. This task creates that file with a no-op that records to `push_log`.
- Produces: `POST /api/jobs/expire-matches` (Bearer `CRON_SECRET`, `jobAllowed`) → `{ expired: number, warned: number }`.

- [ ] **Step 1:** pgTAP 083, with `app_now()` controlled:
  - At +60h nothing expires and the match needs a warning; after `mark_warned` it's not listed again.
  - At +72h `expire_matches()` returns 1 and sets `expired_at`.
  - A messaged match never expires.
  - Members can't call any of these functions (42501).
- [ ] **Step 2:** Fail → migration → pass.
- [ ] **Step 3:** e2e (CI): the job without a secret → 401; with it → 200 and counts. Likes tab and match moment show "… left" for an unmessaged match. Commit.

### Task 7: Web push

**Files:**
- Create: `supabase/migrations/20261202000005_push.sql` (`push_subscriptions(id, user_id → auth.users on delete cascade, endpoint text unique, p256dh, auth, created_at)`, own-rows RLS for select/insert/delete; `push_log(id, user_id, kind, payload jsonb, sent_at)` service only), `src/lib/push/notify.ts`, `src/lib/push/send.ts`, `src/lib/push/actions.ts`, `src/components/settings/PushCard.tsx`, `tests/unit/push/notify.test.ts`, `supabase/tests/084_push.test.sql`
- Modify: `public/sw.js` (`push` → `showNotification`; `notificationclick` → focus or open `data.url`), `src/app/app/(tabs)/settings/page.tsx` (PushCard above the notification switches, with the iOS 16.4+/home-screen note), `src/lib/chats/actions.ts` (after send: `notify(partner, "message", …)` unless the partner is viewing that chat — `chat_presence(user_id, match_id, seen_at)` upserted by the open thread every 30 s, "viewing" = seen_at within 45 s), `src/lib/discover/actions.ts` (new match → `notify(both, "match")`), `.env.example` (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`), `package.json` (`web-push`)

**Interfaces:**
- Produces: `notify(userId: string, kind: "match" | "message" | "expiry" | "urgent_report", payload: { title: string; body: string; url: string }): Promise<void>`. It checks `notification_prefs` (`match`→`matches`, `message`→`messages`, `expiry`→`expiry_warnings`; `urgent_report` always), writes `push_log`, and sends via `send.ts` to every subscription when VAPID keys are set. A 404/410 from the push service deletes that subscription. With no keys it only logs.
- `savePushSubscription(sub: PushSubscriptionJSON)`, `removePushSubscription(endpoint)`.

- [ ] **Step 1:** Unit (`notify` with an injected sender and a fake store):
  - A pref off → nothing sent and nothing logged.
  - Pref on → sent to 2 subscriptions and logged once.
  - A 410 removes the subscription.
  - `urgent_report` ignores prefs.
- [ ] **Step 2:** pgTAP 084: own subscriptions only; members can't read `push_log`.
- [ ] **Step 3:** Fail → implement → pass. Local e2e on Settings: the push card renders and says how to enable on iPhone, axe clean. CI e2e: after B gets a message while not viewing, `push_log` has a `message` row for B (via an admin helper); while B has the thread open, none.
- [ ] **Step 4:** Commit.

### Task 8: Block and report ⭐

**Files:**
- Create: `supabase/migrations/20261202000006_block_report.sql`, `supabase/tests/085_block_report.test.sql`, `src/lib/safety/actions.ts`, `src/components/safety/ReportSheet.tsx`, `src/components/safety/BlockButton.tsx`, `src/components/settings/BlockedCard.tsx`
- Modify: `FullProfile` consumers (`ProfileSheet` and `/people/[id]` get a "Report or block" menu), the chat header and a long-press/"…" on a received message (report that message), the Settings page (Blocked people), and `src/content/app.json` (`safety.*`)

**Interfaces:**
- Produces:
  - `block_user(target uuid)`: inserts a block, sets the match `expired_at` if any, and makes everything vanish both ways.
  - `unblock_user(target uuid)`.
  - `my_blocks() returns table(person_id, first_name, blocked_at)`.
  - `report_user(target uuid, reason text, note text, message_id uuid default null, also_block boolean default true) returns uuid`: creates the `reports` row (`id, reporter → profiles on delete set null, reported uuid (no FK cascade; kept), reason check in the 7, urgent generated (reason in ('underage','danger')), note ≤ 500, message_id, status check in ('open','actioned','dismissed') default 'open', created_at, handled_by, handled_at`) and `report_context(report_id, position, sender_label 'reporter'|'reported', kind, body, voice_copy_path, flags, sent_at)`. The context is copied from the 30 messages around `message_id`, or the last 30 in their match.
  - Voice notes in the context are copied (`storage` copy via the server action, not SQL) to bucket `reports` (private, staff-only read) — `reportAction` does the copy after `report_user` returns the id, using the admin client.
  - `match_live` and `is_deck_candidate` are re-created to honour blocks.
  - `reportAction(form)` and `blockAction(id)`, `unblockAction(id)`. An urgent report calls `notify(every staff, "urgent_report", …)` (staff come from Task 9's `staff`; until then an empty list).

- [ ] **Step 1:** pgTAP 085:
  - After Ada blocks Bayo, each gets 0 rows for the other in deck, `my_matches`, `my_chats`, `messages` and `/people` (`profiles` via `is_visible_profile` for that viewer — add `not blocked_either_way(auth.uid(), id)` to the profile select policy).
  - After unblocking, the match stays gone and the deck still excludes them.
  - `report_user` freezes exactly 30 context rows around the message (seed 50 messages), marks `urgent` for `danger`, refuses an 8th reason (23514), refuses reporting yourself (P0002).
  - The reporter can't read `reports` or `report_context` (staff only, Task 9).
  - A report with `also_block` also blocks.
- [ ] **Step 2:** Fail → migration → pass.
- [ ] **Step 3:** UI. Local sample e2e: the report sheet has 7 reasons, a note with a count and "Also block" checked; it's axe clean. CI e2e: A blocks B from the chat header, and B's Chats list no longer has A without reload on refresh; A unblocks in Settings.
- [ ] **Step 4:** Commit.

### Task 9: Moderation in the database ⭐

**Files:** Create `supabase/migrations/20261202000007_moderation.sql`, `supabase/tests/086_moderation.test.sql`, `scripts/add-staff.mjs` (service-role script: `node scripts/add-staff.mjs <email> [moderator|admin]`) and a section in `docs/HOW_AMOR_WORKS.md`

**Interfaces:**
- Produces:
  - `staff(user_id pk → auth.users on delete cascade, role check in ('moderator','admin'), added_at)`; `is_staff(uid) returns boolean`.
  - `profiles.suspended_until timestamptz` and `profiles.warning text` (cleared when seen). `is_visible_profile`, `can_see_people` and `match_live` treat `suspended_until > app_now()` like banned.
  - `banned_emails(email text pk, banned_at, reason)`.
  - `moderation_actions(id, report_id, target, staff_id, action check in ('warn','suspend','ban','dismiss','lift'), days int, reason text not null, created_at)`.
  - `appeals(id, ban_action_id unique → moderation_actions, member uuid, body text 20-2000, status check in ('open','upheld','lifted'), decided_by, decided_at)`.
  - Functions (security definer, staff only, raising 42501 otherwise, and P0003 for "your own report or match"):
    - `mod_queue() returns table(report_id, reported_id, reported_name, reason, urgent, created_at, due_at, overdue boolean, earlier_reports int)`, ordered urgent first, then oldest. `due_at` = created + 1h if urgent, else + 24h.
    - `mod_report(report_id) returns jsonb` (report, context rows, history).
    - `mod_act(report_id uuid, action text, reason text, days int default null)`. `ban` sets status `banned`, inserts `banned_emails` (lower-cased from `auth.users`) and `banned_identities` from `identity_verifications`, and expires all their matches. `suspend` sets `suspended_until = app_now() + days` (days in 1, 3, 7, 30). `warn` sets `profiles.warning`. All of these close the report and log an action.
    - `appeal_ban(body text)`: member, once per ban.
    - `mod_appeals()`, and `mod_decide_appeal(appeal_id, decision text, reason text)`. The decider must differ from the banning staff (P0003); `lifted` restores status `active` and removes the email ban.
    - `my_moderation_state() returns jsonb` (member: `banned`, `suspended_until`, `warning`, `can_appeal`).
    - `ack_warning()`.
  - `erase_account(uid)` changes: report rows and context are kept (no cascade from the reported member); messages they sent are deleted; the `banned_emails` row is kept.
  - Reports and context are readable by staff only.

- [ ] **Step 1:** pgTAP 086:
  - A non-staff member calling `mod_queue` → 42501.
  - The queue order is urgent first, then oldest; `due_at` is 1h / 24h; `overdue` is true past due under a controlled `app_now()`.
  - Staff Ada can't act on a report she filed or one about her match (P0003).
  - `suspend 3` hides the member from decks and chats until +3 days, then they're back.
  - `ban` → status banned, `banned_emails` has the lower-cased email, and their matches are gone.
  - `appeal_ban` works once, a second time → 23505.
  - The banning moderator deciding → P0003; another moderator `lifted` → active, and the email is unbanned.
  - `erase_account` on a reported member keeps the `reports` and `report_context` rows, deletes their messages, and the partner's `my_chats` shows `deleted`.
- [ ] **Step 2:** Fail → migration → pass. `add-staff.mjs`: run it against nothing locally (prints usage); documented. Commit.

### Task 10: Moderation dashboard and what members see

**Files:**
- Create:
  - the moderation pages `src/app/app/moderation/layout.tsx`, `page.tsx` (queue), `reports/[id]/page.tsx`, `appeals/page.tsx`;
  - `src/lib/moderation/{data,actions}.ts`;
  - `src/components/moderation/*`;
  - the member-facing pages `src/app/app/suspended/page.tsx`, `src/app/app/banned/page.tsx` (with the one appeal form), and `src/components/app/WarningNotice.tsx`;
  - the samples `src/app/app/moderation/sample/page.tsx`, `reports/sample/page.tsx`;
  - `tests/unit/auth/banned-email.test.ts`.
- Modify:
  - `src/lib/auth/access.ts`: `/moderation` is members-only but exempt from the onboarding redirect; the page checks `is_staff` and shows not-found otherwise.
  - The app layout: after sign-in, `my_moderation_state` sends banned members to `/banned` and suspended ones to `/suspended`, and shows the warning once.
  - The sign-in action: refuse a banned email before sending a code, with the generic "We couldn't sign you in with that email." — check via the admin client `banned_emails` with `normalizeEmail`.
  - `check_profile_onboarding` (backstop: a profile insert for a banned email → 23514, in a new migration `20261202000008_ban_backstop.sql`).
  - Nav: a "Moderation" entry for staff only.

**Interfaces:**
- Consumes: Task 9 functions.
- Produces: `normalizeEmail(s: string): string` (trim, lower-case); `modAct(form)`, `decideAppeal(form)`, `appealBan(form)`.

- [ ] **Step 1:** Unit `normalizeEmail(" Ada@Test.Amor ") === "ada@test.amor"`. pgTAP in 086 or a new 087: the profile insert backstop.
- [ ] **Step 2:** Local sample e2e (`moderation-sample.spec.ts`):
  - The queue shows an urgent report first with a red overdue timer.
  - The report view shows the frozen chat with a money-flag mark.
  - The action form needs a reason; "Suspend" shows 1/3/7/30.
  - Axe clean at 1440 and 390; screenshots.
- [ ] **Step 3:** CI e2e (`moderation.spec.ts`):
  - A reports B for `danger` and staff S sees it first in the queue.
  - S bans B; B's next page load shows `/banned`; B sends one appeal and the form is gone after.
  - S can't decide it ("a different moderator decides"); staff T lifts it, and B is back to Discover.
  - Signing up again with B's email while banned is refused.
- [ ] **Step 4:** Fail → implement → pass. Commit.

### Task 11: Wrap-up

**Files:** `docs/HOW_AMOR_WORKS.md` (section 5e Chats & safety, section on staff/moderation, test counts), `docs/ARCHITECTURE.md`, `docs/THREAT_MODEL.md` (chat access, report evidence, bans by email, push), `docs/CONTENT_DRAFTS.md` (openers marked used; safety tips), `docs/PLAN.md` (Phase 4 done items), screenshots.

- [ ] Docs. Screenshots at 360 / 390 / 1440 (chat list, thread with a voice note and a safety tip, report sheet, moderation queue and report view, banned screen). Push and get CI green. Whole-branch review by a fresh reviewer, plus a security review of chat and moderation (the plan's 🛑). Fix Critical/Important with RED→GREEN tests. Launch-readiness checklist for Lagos v1 in `docs/LAUNCH_CHECKLIST.md`: deploy host, env (`SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, VAPID), schedules (erasure daily, expiry every 15 min), live migrations, Supabase Pro / Vercel Pro, legal. Report to the owner and ask before applying migrations live.
