# How Amor Works (plain-language guide)

> Updated at the end of every phase. **Current: end of Phase 1** (foundation, design system, website, installable app shell). Sign-up, verification and everything people do in the app arrive from Phase 2.

## 1. The big picture

Amor is **one Next.js project** that answers on two web addresses:

| Address | What it serves | Code lives in |
|---|---|---|
| `amor.example` (locally `localhost:3000`) | The **website**: Home, How it works, Safety, Real dates, Pricing, FAQ, Privacy, Terms | `src/app/(site)/` |
| `app.amor.example` (locally `app.localhost:3000`) | The **app**: welcome screen, the five tabs (Discover, Likes, Dates, Chats, Profile), offline page. Installable on a phone's home screen. | `src/app/app/` |

Behind both sits **Supabase**: the database, login, real-time chat and file storage. In Phase 1 it's connected but stores nothing yet.

## 2. How one project serves two addresses

Every request first goes through **`src/proxy.ts`** (Next 16 calls middleware "proxy"). It asks `resolveHostRoute()` in `src/lib/routing/host.ts` what to do:

- **Website address:** show the page as-is.
- **App address:** quietly *rewrite* the request into the internal `/app` folder. So `app.amor.example/discover` shows `src/app/app/(tabs)/discover/page.tsx`, but the address bar still says `/discover`.
- **`/app/...` typed on the website address:** redirect to the app address, so the internal folder name is never exposed.
- **Shared files** (`/_next/…`, `/icons/…`, `/sw.js`, the favicon) pass straight through on both addresses.
- **Unknown addresses** (e.g. Vercel preview links) are treated as the website.

One gotcha, fixed: inside the app, Next reports the *internal* path (`/app/discover`). The nav converts it back with `toPublicAppPath()` so the right tab lights up.

## 3. Design → code: how they stay linked

The design is the source of truth, and it lives **in the repo**:

```
design/amor.fig        ← the design file (open in OpenPencil or Figma)
design/scripts/*.js    ← scripts that build it: tokens, components, every screen
design/exports/*.png   ← rendered screens for review
design/icon.svg        ← the app icon
```

`pnpm design:build` rebuilds the design file and the PNGs with the OpenPencil command-line tool. Three links keep design and code in step:

1. **Colours.** `pnpm design:tokens` writes `src/app/tokens.css` straight from the design file's variables. The app never hand-types a colour. A unit test fails if anyone does, and another checks that every text/background pair is readable (WCAG AA).
2. **Words.** All website copy is in `src/content/site.json`, and app copy in `src/content/app.json`. The design scripts *and* the pages read these files, so the text in the design and on the site is always the same.
3. **Names.** Design variable `color/bg/accent` is CSS `var(--color-bg-accent)`, the Tailwind class is `bg-accent`, and text style `Heading/L` is the class `text-heading-l`. Each design component's description names its React file.

**The clickable prototype** (owner request, 2026-12-02: always up to date with every new feature): https://claude.ai/artifact/5XpoNMBy6SdgWpvkxGg8WW. `pnpm prototype` rebuilds it from the running app: every preview page captured at 390×844, short recordings of the real motion, and tap areas measured from the real buttons; the screens and what each tap does are listed in `design/prototype/screens.ts` and `flow.json`. Six onboarding steps that need a real database come from the design file. It is republished whenever features land (`design/prototype/README.md`).

**Brand: "Lagos Sunset".** Wine `#6B1D2F`, deep wine `#2E0A14`, sunset coral `#FF6B4A` (main buttons, always with dark text), golden hour `#FFB547` (compatibility, Top Picks), peach `#FFEDE4` (app background). Font: **Nunito** everywhere (ExtraBold headings, Bold labels, Regular text), served from our own domain (no requests to Google from users' phones).

## 4. Folder tour

```
src/
  proxy.ts                    every request starts here (host routing)
  lib/routing/host.ts         the routing decisions, unit-tested
  lib/site/urls.ts            appUrl(): where "Join Amor free" points
  lib/supabase/               database connection helpers (used from Phase 2)
  content/site.json           website words (shared with the design)
  content/app.json            app words (shared with the design)
  app/
    layout.tsx                fonts, page title, theme colour
    globals.css               imports tokens.css; Tailwind theme; text styles; focus + reduced motion
    tokens.css                GENERATED from the design file
    (site)/                   website pages + header/footer layout
    app/                      the app (installable)
      layout.tsx              manifest link + service worker registration
      page.tsx                Welcome
      (tabs)/                 Discover, Likes, Chats, Profile + bottom nav / sidebar
      offline/                shown when there's no connection
      manifest.webmanifest/   the install manifest
      design/                 living component gallery (hidden in production)
  components/
    ui/                       Button, Input, Badge, ProfileCard, ChatBubble, EmptyState, icons, AppNav
    site/                     SiteHeader, SiteNav (mobile menu), SiteFooter, page blocks
    app/                      RegisterSW, RetryButton
public/sw.js                  the service worker (offline fallback)
public/icons/                 app icons (generated by pnpm icons)
supabase/                     database: migrations, tests, test-only Supabase stand-in
tests/unit/                   logic tests (Vitest)
tests/e2e/                    browser tests (Playwright) at 360, 390 and 1440px
design/                       the design (see section 3)
docs/                         spec, architecture, threat model, plans, this guide
```

## 5. The installable app (PWA)

- **Manifest** (`/manifest.webmanifest`, app address only) tells phones the app's name, colours and icons, so it can be added to the home screen.
- **Service worker** (`public/sw.js`) is a small script the browser keeps running for the app. Right now it does one job: if you open a page with no connection, it shows the Amor offline page instead of the browser's error. It deliberately caches nothing else, so nobody ever sees stale profiles or messages.

## 5b. Signing in (email code)

1. **Email step** (`/sign-in`): the person types their email. A server action asks Supabase to email a 6-digit code (it creates the account the first time). The email is kept in a short-lived, httpOnly cookie (`amor_signin`, 10 minutes) so it never appears in the address bar.
2. **Code step** (`/sign-in/code`): one real input drawn as six boxes (paste and phone auto-fill work). Supabase checks the code; if it's right, it sets the login cookies and we send the person to the page they were trying to open.
3. **Members only:** on every app page the proxy (`src/proxy.ts`) checks the login cookie's signature and refreshes it when needed. Signed-out visitors to Discover, Likes, Chats, Profile, Settings or onboarding go to `/sign-in?next=…`. The `next` value is checked by `safeNextPath` so a crafted link can't send anyone to another site. Signed-in members skip the welcome and sign-in screens.
4. **Sign out** is on the Profile tab for now (it moves to Settings in task 9).

The code email is `supabase/templates/code.html`, used locally, in CI and in the cloud (`pnpm cloud:auth`). Verification (NIN + selfie) is still switched off (`REQUIRE_VERIFICATION`), so the "✓ Verified" badge was removed from the app header until profiles show the real status.

## 5c. Onboarding ("build your scrapbook")

Ten steps, each adding a piece to your scrapbook: consent (an index card of promises), about you (a "HELLO, my name is" tag, a ticket-stub birthday, stickers), area (a doodle map of Lagos, or the waitlist if you're elsewhere), verification (a postcard; switched off for now), photos, prompts (sticky notes), loves and can't stand (stickers), **what matters to you** (5 values questions, Phase 5), voice intro (a cassette), and review (your finished scrapbook).

- **Saved as you go:** every step writes to the database as you, so closing the app and coming back resumes at the right step (`src/lib/onboarding/steps.ts`). You can go back to earlier steps but not skip ahead.
- **Rules the app can't skip** live in the database: 18+ only, an area must belong to the chosen city, and onboarding can't finish without consent, 3 prompt answers, 2 photos (one in frame 1) and 3 loves (`supabase/migrations/20261129000001_onboarding.sql`). Consent records what you agreed to and when (NDPA).
- **Routing without a database lookup:** when you finish, the database marks your login token "onboarded" (app_metadata, which members can't edit). The proxy uses that to send unfinished members to onboarding and finished ones past it.
- **Photos (step 5):** six numbered polaroids in reading order (1 2 3 / 4 5 6); frame 1 is your main photo. Tap an empty frame (or, on a computer, drag a photo onto it) and the photo opens full screen in the **darkroom** (`src/components/photos/PhotoEditor.tsx`):
  - **Crop:** the whole photo sits under a white 4:5 polaroid window; drag, pinch, scroll or use the slider to choose what shows. Arrow keys and + / − work too. The crop (a focus point and a zoom) is saved with the photo, and every frame, whatever its shape, shows that part (`src/lib/photos/crop.ts`).
  - **Whole photo:** a toggle to see the photo uncropped, with double-tap or pinch zoom.
  - **Friendly quality check:** if the photo looks blurry, dark or very small (under 600px), a sticky note says so. "Choose another" reopens the picker; "Use it anyway" keeps it. It's advice only (`src/lib/photos/quality.ts`, checked on the device).
  - **Tape it in** puts it in the frame. Tap a filled frame to reopen the darkroom: adjust the crop, **Make main** (swaps with frame 1) or **Remove** (the frame becomes empty). Picking several photos at once goes through them one by one, filling the next empty frames.
  - You need at least 2 photos, one of them in frame 1.
- **Rotate (2026-12-22):** the darkroom has a ↻ Rotate button that turns a photo a quarter clockwise on the phone (`rotateQuarter` in `src/lib/photos/shrink.ts`). A photo already in a frame is fetched, turned, and taped back into the same frame as a replacement.
- **Full-screen viewer:** tapping a polaroid on a profile opens the photo full screen, uncropped, with zoom and previous / next (`src/components/photos/PhotoViewer.tsx`).
- How a photo is handled:
  1. The device shrinks it (longest side 2000px) so it uploads quickly on mobile data (`src/lib/photos/shrink.ts`).
  2. The server re-encodes it whatever was sent: turned upright, at most 1600px, saved as WebP, with **all location and camera data removed**. Files that aren't photos, are under 300px, or are over 15 MB are refused with a clear message (`src/lib/photos/process.ts`).
  3. The server stores it (members can't upload files themselves, so nothing skips the cleaning) in a **private** bucket, in the member's own folder. Other members can read it only while you're active and visible to them, and only through links that expire after an hour (`supabase/migrations/20261129000002_photos.sql`, `src/lib/photos/`).
  4. The database refuses to finish onboarding with fewer than 2 photos. "Make main" is a single database step, so two photos never share a frame.
- **Short clips (2026-12-21 tester fix):** frames 2–6 can hold a clip instead of a photo ("Add clip"), up to **2 clips of 15 seconds**, MP4 or MOV, up to 25 MB. Never frame 1 (the main photo), and clips don't count toward the 2 photos (`supabase/migrations/20261221000004_video_clips.sql`).
  1. The phone checks the length and size first, then uploads the file **straight to storage** with a one-time link the server makes (`startClip`). Clips are too big to pass through the app's own server. The file lands in the member's `incoming/` folder, which only the server reads.
  2. The server (`finishClip`) checks it's a real MP4/MOV with an H.264 or HEVC picture, at most 15 s, then **removes every tag box** (`udta`, `meta`, `uuid`: QuickTime and Apple location, 3GPP `loci`, XMP, device names), zeroes the recording dates and fixes the chunk offsets so it still plays. Frames are copied byte for byte, never re-encoded (`src/lib/photos/video.ts`). The clean copy goes in the same private bucket; the upload is always deleted.
  3. Profiles, the full profile and the photo board play clips **muted, looping and inline** (`src/components/photos/Clip.tsx`), with a sound button; people who ask their phone for less motion get a still frame and a play button. Clips don't open in the full-screen viewer.
  4. Not done yet: trimming in the app, and a sweep for uploads abandoned before step 2 (they sit in the member's `incoming/` folder and go when the account is erased).
- **Voice intro (step 7, optional):** recorded onto a cassette (`src/components/voice/VoiceRecorder.tsx`). Tap Record (the phone asks for the microphone), talk for up to 30 seconds while the tape winds and a countdown runs; it stops by itself at 30 s. Listen back, Record again, then **Tape it in**. "Skip for now" carries on without one.
  - Recorded on the device as Opus (WebM/Ogg, ~32 kbps, about 120 KB for 30 s), or AAC (MP4) on iPhones that can't record Opus.
  - The server checks the file really is audio (by its first bytes, never the name), at most 30 s and 600 KB (`src/lib/voice/check.ts`), then stores it in a **private** `voice` bucket, in the member's own folder. Re-recording replaces the old file; Remove deletes it.
  - Others can hear it only while the member is active and visible to them, through links that expire after an hour (`supabase/migrations/20261129000004_voice.sql`).
  - Without a microphone (or if it's blocked), a note explains and the step can be skipped.
  - On the profile, the cassette strip is a play button; the reels speed up while it plays.
- **Testing:** the full journey runs in CI on real Supabase. This build machine has no Supabase data API, so those browser tests report as skipped here rather than pretending to pass.

## 5d. Discover, likes and matches (Phase 3)

- **The deck** (`src/components/discover/Deck.tsx`): taped polaroid cards with the main photo (your crop), name and age, the verification mark, "Yaba · ~25 min away" and the first prompt on a sticky note. Swipe right to like, left to pass: drag with a finger or mouse ("LIKE" / "NOPE" stamps fade in; short drags spring back), use the Pass / Rewind / Like buttons, or press ← / → on a keyboard. Each decision is saved before the next, so a double tap or a fast fling counts once. More cards load when 5 are left; with nobody left, a friendly note says so.
- **Chats, WhatsApp-style (2026-12-22):** one header (back, their photo and name, "typing…", 📅 Plan a date, Report or block); day separators ("Today", "Yesterday"); bubbles with the time and, on yours, ✓ sent · ✓✓ delivered (their phone got it: they opened the chat list or the chat) · blue ✓✓ read. Settings → Chats → **Read receipts** turns blue ticks off both ways (read positions are only kept while both people have them on; `chat_reads`, `mark_chat`, `set_read_receipts`). 📎 sends a **photo** (cleaned like profile photos) or a **video** up to 30 s / 25 MB (uploaded straight to storage, then checked and stripped of location and dates like profile clips), with a caption, into a private `chat-media` bucket only the two people can open. Swipe a message right, or ⋯ / long-press → **Reply** (quoted above your message; tap the quote to jump), one of six **reactions** (❤️ 😂 😮 😢 🙏 👍), **Delete for me**, or **Delete for everyone** (your own, within an hour; leaves "This message was deleted"). "typing…" is sent live over the chat's channel and never saved. Not included: online / last seen, calls, forwarding, status, groups (`20261222000004_chat_revamp.sql`, `src/components/chats/`).
- **Prompts in chats (2026-12-22):** prompts are conversation starters, so you can reply to one directly. 💬 next to the message box opens the other person's prompts (and an empty chat shows them up front); tap **Reply** on one and it sits above your message box, then on your sent message as "💬 Tolu's prompt" with the question and their answer (they see "Your prompt"). The database only accepts a quote that matches a prompt the other person really answered (`send_message` `p_quote_question` / `p_quote_answer`, `20261222000005_prompt_replies.sql`); deleting a message for everyone clears its quote. The prompts step now starts with a short **Why prompts?** note (what they're for, that matches can reply to them in the chat, and that specific answers work best). The chat list also knows when the last message was deleted for everyone (a deleted photo no longer says "📷 Photo"), and skips messages you deleted just for yourself.
- **Dates in the chat (2026-12-22):** every step of a plan (suggested, time set, changed, cancelled, expired) is posted into the conversation as a date card by a database trigger (`20261222000001_date_messages.sql`), so it reaches both phones live and stays in the history. A slim bar under the header shows the current plan ("Elegushi Beach · Your turn: pick a time"; tap to jump to its card), and the full card with its buttons sits in the conversation, so the message box is always usable. When a card arrives, the bar refreshes for both people. The planner goes step by step (① Spots ② Map ③ Times): picking a spot moves on to the times, and the footer sums up the plan (📍 spot · 🕒 times) above Send. The map now redraws whenever its box changes size (it used to be made while the sheet was still opening and stay blank).
- **Back arrows (2026-12-22):** every inner app page has a ‹ back arrow at the top (`src/components/ui/PageBack.tsx`, in the tabs layout); the main tabs don't. It goes back to where you came from, or, opened directly, to the page `backFor` names (`src/lib/routing/back.ts`): one level up, except Settings → Profile, What's on → Dates and Check-in → What's on. Organise and Venues have one in their own header, back to Settings.
- **Sent likes (2026-12-22):** the Likes tab has two tabs, **Likes you** and **Sent**. Sent shows everyone you've liked who hasn't liked you back yet, newest first, with your note or ⭐ Super Like; free for everyone; tap to open their profile (`my_sent_likes()` in `20261222000002_sent_likes.sql`; paused, hidden, banned, matched and blocked people aren't listed).
- **The Dates tab** (`src/app/app/(tabs)/dates/page.tsx`, `src/components/dates/DatesTab.tsx`): its own tab in the bottom bar and the PC side menu, between Likes and Chats (calendar-with-a-heart icon). **Your dates** lists each date you've suggested or set (spot and time, or "Waiting for a time") and opens its chat. **Plan a date** lists your matches without a date; tapping one opens that chat with the Plan a date sheet already open (`?plan=1`). **Mixers & events** is the full What's on for your city, Amor mixers first. Dates are still planned inside a chat, so every rule there (same city, safe spots, reminders) applies.
- **Who you see** (`is_deck_candidate`, one rule for the deck and for liking): visible members in your city, whose gender and interests match yours both ways, whom you haven't liked, passed (unless rewound) or matched. Waitlisted, paused, deleting, banned and (with the switch on) unverified people never appear. Age never hides anyone: since the tester fixes (`20261221000001_height_age_type.sql`) the age range is a soft preference in My Type, and the old Discover Filters button is now a "My type" link.
- **Order** (`discover_deck`): people who liked you **with a note** first, with the note pinned on their card; then everyone else, with **people close to you coming up more often**: travel time between neighbourhoods plus a small daily shuffle, so nearby people mostly come first and some from further away are mixed in. Plain likes aren't marked and don't change the order: seeing who liked you is Amor Plus (Phase 7).
- **Closeness, behind the scenes** (`supabase/migrations/20261130000001_areas_travel.sql`): 57 Lagos neighbourhoods with approximate centre points and Island/Mainland side; travel times estimated from the distance between centres (×1.4 for roads, 22 km/h, +15 min across the bridge). Cards show trip times rounded to 5 minutes (10 over an hour), never exact. Onboarding has an optional "Use my location": the phone picks the nearest neighbourhood itself, and the location is never saved or sent. No GPS is stored anywhere.
- **Limits** (per day, starting midnight in Lagos): 50 likes (then a note says more come at midnight; passing still works) and 3 rewinds. Rewind brings back today's most recent pass. Otherwise a passed person never reappears.
- **The full profile** (owner request 2026-11-30; `src/components/profile/FullProfile.tsx`): tap a card's photo or **"See {name}'s profile"** to see everything before deciding: every photo big, one at a time (‹ › buttons, swipe, ← / →, "Photo 2 of 4"; tap a photo for edge to edge with zoom), name, age, area and trip time, the verified mark, **Loves** and **Can't stand** stickers, all 3 prompts and the voice intro. Full screen on phones, a large panel on laptops (photos left, details right). Pass / **Like with a note** (1–140 characters) / Like stay pinned at the bottom; closing returns to the same card. Matches opened from Likes use the same view, without Pass / Like.
- **Loves and can't stand** (`supabase/migrations/20261201000001_tastes.sql`): one fixed, Naija-flavoured list, refreshed on 2026-12-21 to 78 items young people actually love or can't stand (`20261221000003_fresh_tastes.sql`: Detty December, shawarma, K-dramas, running clubs… ghosting, dry texting, situationships, NEPA taking light). Each item has a side: love-only, can't-stand-only or either; each list shows its own side first, then the either-way ones, and My Type's "Loves we share" only offers loves. Nothing was removed, and a pick you already have keeps working even if its side changed. Members tap 3–5 loves and up to 5 can't-stands (never both) in a new onboarding step after the prompts (onboarding now has 9 steps), and can change them from Profile ("Edit loves"). Saved only through `save_tastes`; others see them under the same rules as photos and prompts. Finishing onboarding needs 3 loves; un-pausing never does, so members from before this change aren't blocked.
- **Matches:** a like back makes exactly one match. Whoever completes it sees **"It's a match!"** straight away (both polaroids taped together, falling hearts); the other person sees it once, the next time they open Discover. The **Likes tab** lists your matches, newest first. Chats arrive in Phase 4.
- Members never write likes, passes or matches directly: only `like_user`, `pass_user` and `rewind_pass` can, so the rules and limits can't be skipped.

## 5e. Chats and safety (Phase 4)

- **Chats tab** (`src/app/app/(tabs)/chats`): your live chats, newest first, with the last message. A new match with no message yet shows how long is left to say hi (the **72-hour rule**). Opening one gives the chat full screen: bubbles (yours in wine on the right), voice notes as mini cassettes, and the message box (Enter sends; up to 1,000 characters).
- **Who can chat:** only the two people in a match, and only while it's live: not expired, not blocked, the other person not banned or suspended. Paused or deleting members keep their chats; an erased member shows as **"Deleted member"**, and their messages and voice notes are erased with them. All of this is one database rule (`chat_visible`).
- **Sending:** only the server writes messages (`send_message`, service role), after running the safety rules and, for voice notes, checking the file (Opus/AAC, up to 60 s and 1.2 MB, uploaded by the server to the private `chat-voice` bucket). Members read through row security.
- **Live delivery:** Supabase Realtime rings when a message lands in a chat you're viewing; the page then fetches what's new through the server. While the live connection is down it checks every 5 seconds. The connection carries the member's login, so row security applies to it too.
- **Openers:** an empty chat suggests up to 3 first messages built from the other person's prompt answers, voice intro and area (templates in `docs/CONTENT_DRAFTS.md` §7). Tapping one fills the message box; nothing is sent until you press Send. No AI, nothing shared.
- **The 72-hour rule:** a match with no message from either person by 72 hours disappears for both, and they never meet in the deck again. The first message stops the clock. Reads hide it on time; the job (`POST /api/jobs/expire-matches` with `CRON_SECRET`, every 15 minutes in production) marks it expired and sends one "12 hours left" push to each person. Countdowns show on the Chats tab, the Likes tab and the match moment ("Say hi" opens the chat).
- **Money and off-app safety tips** (`src/lib/safety/patterns.ts`): English rules spot money requests (₦ amounts, "send me 20k", account numbers, bank names, gift cards, crypto) and moves off the app (WhatsApp, Telegram, Nigerian phone numbers). The **person receiving** sees a tip under the message (or the like note). Nobody is punished automatically; the flag goes into any report.
- **Report or block** (one tap from a chat, a full profile or `/people`): a **block** makes both people vanish from each other everywhere at once (deck, profiles, photos, voice, picks, chats), ends the match, and tells nobody; Settings → Blocked people can undo it (the match doesn't come back). A **report** asks what's wrong (7 reasons; "threats / unsafe" and "might be under 18" are urgent), takes an optional note, blocks by default, and keeps its own copy of the last 30 messages (and copies of any voice notes) for moderators.
- **Notifications (web push):** Settings → "Turn on notifications" saves this device. Pushes go out for a new match, a new message (not while you're looking at that chat) and the 12-hours-left warning, each following the notification switches. iPhones need iOS 16.4+ and Amor added to the Home Screen. Needs `VAPID_*` keys in env (see `.env.example`); without them, pushes are only logged (`push_log`).

## 5f. Moderation (Phase 4)

- **Staff** are listed in the `staff` table (moderator or admin; the same powers for now). The owner adds someone, after they've signed in to Amor once, with `node scripts/add-staff.mjs someone@example.com` (needs the project URL and service-role key in the environment; `remove` takes them off). Staff don't need a dating profile; they reach **/moderation** from a card in Settings.
- **Queue:** open reports, urgent first, then oldest, each with its target (1 hour urgent, 24 hours otherwise) and "Overdue" in red once past. Urgent reports also push every staff member.
- **A report:** the reason and note, the copied chat with money / off-app flags marked, and earlier actions about that person. Actions: **warn** (they see it once next time they open the app), **suspend** 1 / 3 / 7 / 30 days (hidden and shown a "paused by our moderators until…" screen), **ban** (permanent: hidden everywhere, matches ended, their email, and their NIN hash once verification is on, can't sign up again), or **dismiss**. Every action needs a reason and is logged.
- **Rules the database enforces:** only staff see reports; nobody handles a report they filed, about themselves, or about one of their matches; a ban's **one appeal** (written from the ban screen) can only be decided by a **different** staff member; lifting a ban restores the account and unbans the email.
- **Erasure keeps evidence:** erasing a reported member keeps the report and its copied chat (until resolved, forever if banned); the banned-email list survives erasure.

## 5g. Better matching (Phase 5)

- **What matters to you** (onboarding step 8, editable from Profile; `supabase/migrations/20261203000001_values.sql`): five questions (faith, kids, relocation, career, family), one answer each, plus an optional **"This is a dealbreaker"** switch. Wording, weights and fit tables are in `docs/CONTENT_DRAFTS.md` §3. All five are needed to finish onboarding; members who finished before this change are never blocked and see a Discover nudge instead. Saved only through `save_values`; nobody can read anyone else's answers. Values and My Type can each be changed 3 times a Lagos day, so nobody can quickly work out someone's answers by re-saving theirs and watching the % (see `docs/THREAT_MODEL.md` T-25).
- **Compatibility %** (`compatibility()`): for each question both people answered, fit × weight, added up, divided by the total weight of those questions, rounded to a whole % (the worked example gives 63%). No questions in common: no % shown. Cards show a golden **"82% compatible"** sticker; the full profile adds a short **"why"** line naming up to two areas where your answers fit perfectly (kids, moving, work and family, family). It never names faith and never names differences, so raw answers can't be worked out.
- **Dealbreakers:** if either person marked a question as a dealbreaker and the fit is 0, they never appear in each other's deck, and can't like or pass each other (`is_deck_candidate`).
- **About me and My Type** (optional, Profile → "About me & My Type"; `20261203000002_traits.sql`): your exact height (a slider in feet and inches, 4'6" to 7'0"), build, style and up to 3 personality traits; and for the people you like, an age range and a height range (sliders; the far ends mean "any"), plus builds, styles, personalities and loves. Saving goes back to your profile, or to Discover if you came from there. Height, style and personality show on your profile as stickers; **build is private** and used only for matching; My Type is private. Someone **fits your type** when every category you filled in matches (age included) (loves need one in common). Fits come earlier in the deck with a **"Your type"** badge. Nobody is hidden for not fitting.
- **Deck order** (`discover_deck`): Super Likes you received → likes with a note → everyone else by trip time + daily shuffle, 20 minutes earlier for a type fit, and up to 10 minutes earlier or later for compatibility (`deck_score`).
- **Top Picks** (`20261203000005_top_picks.sql`): 5 a day, **10 on Fridays**, the most compatible people you haven't swiped (then the closest). Chosen the first time you open Discover each Lagos day and kept until midnight, shown as a board of small taped polaroids above the deck (a scroll row on phones, a row of five on PC). Tap one for the full profile with Pass / Note / ⭐ / Like. Today's picks never also appear in the deck; a pick you swipe leaves the board and isn't replaced. People who Super Liked you or liked you with a note are never picks: they're already at the top of your deck. A pick who does so later in the day moves off the board to the top of the deck, with their sticker and note.
- **Super Like** (`20261203000004_super_like.sql`): **1 free a Lagos day**, on its own counter (not one of the 50 likes; Amor Plus can raise it in Phase 7). The ⭐ button, the **↑ key**, the ⭐ in the full profile, or "Send as a Super Like" with a note. The other person sees you at the very top of their deck with a **"⭐ Super Liked you"** sticker; a like back makes a match. You can't Super Like someone you already liked.
- **Quiet-chat game cards** (`src/lib/chats/games.ts`): in a chat with at least one message where nobody has written for 24 hours, a "Quiet in here… try one of these" card offers one game prompt (14 from `CONTENT_DRAFTS.md` §5), the same all day for that chat. **Send it** puts it in the message box (nothing is sent until you press Send); **Another one** shows the next. It goes as soon as someone writes.
- **Previews:** `/discover/sample` (stickers, Super Like, Top Picks), `/onboarding/values/sample`, `/profile/traits/sample`, `/chats/sample-quiet`. None of them save anything.

## 5h. Plan a date (Phase 6A)

- **From the chat** (`src/components/dates/`): "Plan a date" opens a sheet with **Spots**, **Map** and **Times**. Pick a spot and offer 1 to 3 times (the next 14 days, starting on the half hour between 07:00 and 22:00 Lagos, 1 to 6 hours long). Sending pins a **date card** at the top of the chat. The other person taps the time that works, and the date is **set**, or taps "Suggest changes" to send their own. Either person can cancel. One plan per chat at a time. A proposal whose times have all passed lapses. Rules live in the database (`20261204000004_date_plans.sql`): only the two people in a live chat can see or act on it.
- **Suggestions** (`suggest_spots`): about 1,000 Lagos spots imported from **Overture Maps Places** (`scripts/spots/import_overture.py`; cafés, eateries, restaurants, grills, lounges, bars, cinemas, galleries, theatres, parks, beaches, malls; never hotels, places of worship or homes). Ranked by a **fair trip for both** (the longer of the two trips, plus a penalty for an uneven one, from the same neighbourhood travel times as the deck), with spots of a kind **you both love** first ("You both love Suya"). Can't-stands steer away (Loud music: no lounges or bars; Smoking: no lounges; Traffic: fairness counts more; Late nights: daytime times listed first). You can also search by name.
- **Each spot's look:** a doodle stamp for its kind (suya skewers for grills, a beach umbrella, a palm tree for parks, a picture frame for galleries…), from Amor's doodle set (`design/doodles.mjs`). Every spot has **Look it up ↗** (a web search for its name and area) and **Open in Maps ↗**. Members can flag "**Closed or wrong?**".
- **The map** (MapLibre with OpenFreeMap tiles): the suggested spots as doodle pins, and each person's neighbourhood as a soft circle with its name (already shown on their card). Never a person, never anyone's location. The pins are drawn by Amor over the map, so they still show if the tiles can't load.
- **Once a date is set:** the card shows the time, spot and trips, **Get directions** (to the spot's position), and **Tell a friend**: a WhatsApp message the member sends themselves, with the match's first name, the spot, the time and "If you don't hear from me by {end + 30 min}, please check on me." Amor never contacts the friend (threat model T-11). Setting a date counts as starting the chat, so the 72-hour rule can't end it.
- **Reminders and "Home safe?"** (`POST /api/jobs/date-reminders` with `CRON_SECRET`, every 15 minutes in production): a push at 09:00 Lagos on the day, and "Home safe?" at the end time (push and a banner at the top of the app). **Yes, I'm home** closes it; **I need help** shows 112 and 767 (Lagos State) and what to do. "Home safe?" is always sent; the other date pushes follow the new **Dates** switch in Settings. Each push is recorded before it's sent, so a re-run never sends twice.
- **If the chat ends on the day** (one person blocks or reports the other): the person who blocked or reported keeps a read-only date card on the Chats tab and still gets "Home safe?". The other person's card goes; a banned or suspended person gets nothing. Reports keep a copy of the date plan for moderators. Plans are deleted 30 days after the date (or after a cancel), unless a report needs them.
- **Venue admin** (`/venues`, staff with the new `venue_admin` role, or admins; added with `node scripts/add-staff.mjs someone@example.com venue_admin`): search and filter spots, edit, hide (with a reason) or add them, and work through members' flags. Every change is logged. Hiding a spot lapses proposals there (the proposer is told) and marks set dates "This spot may have changed" (both people are told once). Venue admins don't see moderation.
- **Previews:** `/chats/sample-plan` (the sheet, spots, map, times), `/chats/sample-date` (pick a time, the set date, Home safe?), `/venues/sample`. None of them save anything.

## 5i. Events and date night (Phase 6B)

- **Organisers** (`/organise`, any signed-in account, no dating profile needed; Settings → "Run events on Amor"): apply with name, organisation, phone, a https link and a note. The owner or an admin approves or declines (with a reason) in the staff area (`/moderation/organisers`), and can remove an organiser later, which cancels their upcoming events. Rules: `20261205000001_organisers.sql`.
- **Events** (`20261205000002_events.sql`): an approved organiser creates, edits and cancels their own events (start within 90 days, at most 18 hours, https link; no edits once check-in opens, an hour before the start). Each gets a **6-character check-in code** (no 0/O or 1/I), working from 1 hour before the start to 1 hour after the end. **New code** stops the old one at once. Each event has a printable **poster** with the code and a QR link to `/check-in?code=…`. Organisers see the number of check-ins **only after the event ends**, never who, and **can't check in to their own events**.
- **What's on** (`/events`, linked from Discover and Settings): upcoming and ongoing Lagos events, soonest first, never who's going. **Check in** (`/check-in`): type the code (or scan the poster). Wrong codes get a plain message; 10 wrong tries in an hour pauses checking in for a while. **No location or device data is collected.**
- **"You were both at {event}"**: a sticker on a full profile when both people checked in to the same event that ended in the last 14 days (`both_at()`), only where you can already see that person. An admin can remove an event's check-ins (logged with a reason), which removes the stickers too.
- **Friday date night** (7–11pm Lagos, `20261205000003_date_night.sql`, `src/lib/dates/night.ts`): a banner on Discover with how many people in Lagos swiped in the last 10 minutes, **rounded down to 10 and shown only from 20** (refreshed every minute). Chats that have started get the week's **themed game** (Throwback Friday, Foodie Friday, Dream holiday, rotating weekly) instead of the quiet-chat game; "Not now" hides it for the night. New matches keep their openers. At 19:00 a "Date night is on" push (`POST /api/jobs/date-night` with `CRON_SECRET`) goes once to members with the **Friday date night** switch on who used Amor in the last 30 days.
- **Previews:** `/events/sample`, `/check-in/sample` (code `K7MQ3P` works), `/organise/sample`, `/moderation/organisers/sample`, `/discover/sample?night=140`, `/chats/sample-night`. None of them save anything.

## 5j. Payments and Amor mixers (Phase 6C)

- **Mixers** (`/moderation/mixers`, admins): Amor's own evenings. Each has **ticket classes** (for example Standard and VIP) with their own price, places (one number, or separate places for men and women) and a list of what's included. VIP classes can switch on **See who's coming** and **Ask to sit with someone**. A class's price locks once a ticket is sold; places can't drop below what's sold. Rules: `20261207000001`–`000004`.
- **Buying** (`/mixers/<id>`, listed first in What's on as "Amor Mixer"): members who can see people (verified only, once verification is switched on) pick a class and pay on **Paystack's checkout page** (card, transfer, USSD). They pay the price **plus Paystack's fee**, shown as its own line (for example ₦10,000 + ₦253.81 fee); the fee is worked out only by the database (`checkout_amount`). Starting checkout holds the place for **15 minutes**. One ticket per member per mixer.
- **How a payment counts:** only when Paystack's server confirms it. Paystack's **webhook** (`POST /api/paystack/webhook`) must carry a valid signature made with our secret key; Amor then **re-checks the payment with Paystack's verify API** and applies it through one database function that counts each payment and each Paystack event **exactly once**, and only for the exact amount and currency Amor asked for. A job also re-checks payments still waiting after 10 minutes, in case a webhook was lost. The return page never issues anything.
- **Full classes and the waitlist:** when a class (or its men's or women's side) is full, members join its waitlist. A freed place is offered to the next person (push and in-app) for **24 hours**, with a reminder 2 hours before it ends. New buyers queue behind people already waiting.
- **Refunds:** none, except when **Amor cancels** (everyone is refunded automatically, fee included), when a **date, time or venue changes** (holders can ask for a refund within 48 hours), or when a payment arrives after its place has gone. Tickets removed by staff, bans and deleted accounts are never refunded (the delete screen warns).
- **The ticket:** a printed ticket with a personal **QR code**; staff scan it at the door (`/moderation/mixers/<id>/door`, with the phone's camera on Android, or by typing the code). **"Show me to VIP guests"** is off by default. VIPs see guests who switched it on (never anyone blocked either way) and can ask up to 3 people **"I'd like to sit with…"**; it only happens if that person says yes, and a no looks exactly like no answer. Requests close 2 hours before the start. People scanned in at the same mixer get **"You were both at…"** for 14 days.
- **Descriptions and pictures:** each mixer has a **short description** (one line on its What's on card, up to 120 characters) and a **long description** (the mixer page, up to 2,000, with paragraphs), plus up to **6 pictures** added in the mixer editor (the first is the cover on What's on; all show as a polaroid strip on the mixer page). Pictures go through the same processing as profile photos (upright, WebP, location and camera data removed) into a private `mixer-photos` bucket; members only get short links after the database confirms they may see the mixer. The editor reminds staff to use venue, food and décor shots and only include people who have agreed.
- **Receipts:** Settings → **Purchases** shows each payment with the ticket price, Paystack's fee, the total and Paystack's reference. Payment records are kept (without the person) after an account is deleted.
- **The job** `POST /api/jobs/mixers` (every 5 minutes, `CRON_SECRET`): moves holds and offers on, sends mixer pushes once each, re-checks waiting payments, and sends refunds.
- **Tests** use a stand-in Paystack (`tests/e2e/support/fake-paystack.mjs`) with a test-only key, so no test ever calls the real Paystack or moves money.
- **Previews:** `/mixers/sample` (`?paid=x`, `?as=vip`, `&changed=1`), `/settings/purchases/sample`, `/moderation/mixers/sample`, `/moderation/mixers/door-sample`.

## 5k. Amor Plus (Phase 7A)

- **₦6,000 a month** (`/plus`; linked from Likes and Settings), plus Paystack's fee shown as its own line. Two ways to pay (owner): **Renew automatically** (card) or **Pay for one month** (card, transfer or USSD), both on Paystack's page. Plus starts only when Paystack confirms the payment, through the same exactly-once path as mixer tickets (`apply_payment` → `apply_plus_payment`).
- **Card renewals** are charged by Amor's own hourly job (`POST /api/jobs/plus`) with the reusable card token Paystack returns from the first card payment (never the card itself). Each renewal is an ordinary payment, verified with Paystack and applied once; a charge whose result isn't known yet is never repeated. A refused card gets **3 days of grace** (Plus stays on, retried daily), then Plus lapses. A push goes 3 days before each card renewal; one-month members get reminders 3 days and 1 day before the end. Paying again adds a month after the current one.
- **Cancel anytime:** auto-renew off, the card token forgotten, Plus kept to the end of the paid month; no refunds for part-months. A ban, suspension or deletion request also stops auto-renew and forgets the card (no refund).
- **Likes you** (Likes tab, first section): with Plus, everyone who liked you whom your deck would show (same filters and blocks), with Like back and Pass (ordinary likes and passes: the 50-a-day limit and rewind apply). Free members see only the number and blank shapes; those people still turn up in Discover.
- **5 Super Likes a week** (after the free one a day) and **one 30-minute Boost a week** (weeks start Monday, Lagos time); a boosted member comes right after Super Likes and note-likes in other people's decks. Discover shows a Plus strip with both.
- **Nothing free becomes paid:** pgTAP 121 checks a member without Plus can like (50 a day), Super Like (1 a day), pass, rewind, chat, report and buy a mixer ticket.
- **Previews:** `/plus/sample` (`?as=plus`, `&card=no`, `?paid=x`), `/likes/sample` (`?plus=1`), `/discover/sample?plus=1`.

## 5l. Cities: Abuja and Port Harcourt (Phase 7B)

- **Three Amor cities:** Lagos (open), Abuja and Port Harcourt (both ready, closed until staff open them). Each has its own neighbourhoods with travel times (Abuja: 28, Port Harcourt: 23; distance only, the Island/Mainland penalty is Lagos's), date spots from Overture Maps (390 and 129), and a doodle map in onboarding.
- **Onboarding** starts the area step with a city choice (Lagos, Abuja, Port Harcourt, Somewhere else). "Use my location" finds the nearest neighbourhood in any city, on the phone. Typing an Amor city under "Somewhere else" ("FCT", "PH"...) shows that city's map instead.
- **While a city is closed** its members finish their whole profile and see a waiting card in Discover ("Amor opens in Abuja soon", one total count, never split by gender), with "Polish my profile" and "Invite friends". Likes you and Events say the same in a line; Chats keep working. New Amor Plus isn't offered there (an existing membership carries on). Everyone else in a closed city stays hidden from everyone, both ways.
- **Opening a city** (admins, `/moderation/cities`): women and men waiting (and how many are verified), people who typed the city under "Somewhere else", other cities people asked for. "Open city" (with a confirmation) opens it once; `POST /api/jobs/cities` (every 5 minutes) then sends each waiting member one push ("Amor is open in Abuja"); people who typed the city get "Pick your area" (`/city`). No opening email yet: the app has no email sender (owner informed).
- **Moving city** goes through support (owner): Settings → Move city (new city, area, an optional note; one open request). Staff decide at `/moderation/moves` (approve, or decline with a reason) and the member gets a push. Matches, chats, mixer tickets and Plus all stay; likes and passes from the old city simply stop mattering (the deck shows your city only). Members can't change their own city or area once onboarded (database rule), except joining an Amor city from "Somewhere else" once.
- **Matches always see each other** (profile, photos, voice, prompts, loves, age), even when one has moved into a closed city; blocks, bans and expired chats still hide them. Plan a Date only suggests spots in the city both live in; across cities the button gives way to a note.
- **Events and mixers** run in every city (organisers and admins pick an area in any city; staff can prepare a launch mixer before a city opens); members see only their own city's.
- **Wording:** the voice-intro tip and What's on (also in the Dates tab) name the member's city (Lagos members see exactly what they did before). Each city has its own "My perfect … Saturday" prompt. **One of the 3 can be your own question** (2026-12-22): "✏️ Write your own question" at the top of the sheet, 10–80 characters, no links, phone numbers or money (`validatePrompts`). It's saved as a prompt owned by you that's never offered to anyone else (`prompts.owner`, `20261222000003_own_prompts.sql`), so profiles, Discover and the data export show it like any prompt. Prompts are picked from a sheet of sticky notes (not the phone's dropdown); one already used on another note is greyed out (`src/components/onboarding/PromptsForm.tsx`, preview at `/design/prompts`). The general prompts were refreshed on 2026-12-21 (32 new ones, `docs/CONTENT_DRAFTS.md` §2); retired prompts stay on the profiles of people who answered them and stay pickable for them. "Get help now" shows 112 to everyone and the Lagos State line to Lagos members; FCT and Rivers numbers wait for the owner to confirm them.
- **Previews:** `/design/area?city=abuja`, `/discover/sample?waiting=abuja` (`?waiting=elsewhere&typed=port-harcourt`), `/moderation/cities/sample`, `/moderation/moves/sample`, `/settings/sample` (Move city).

## 5m. Launch prep (soft launch, 2026-12-11)

- **Sign-up is open to anyone** (email + code). NIN verification is still off, so nothing on the website or in the app claims members are verified: it's described as "coming soon". `tests/unit/content/claims.test.ts` fails if a verification claim comes back while it's off (copy meant for when it's on lives under `verification` keys).
- **Legal pages that match the app:** Privacy, Terms, Refund policy and Cookie policy (`src/components/site/LegalPage.tsx`), each marked "Draft" until a lawyer reviews it. Business details (company, CAC, address, emails) live in one place, `site.json` → `business`, currently placeholders, shown in the footer and on every legal page.
- **Cookies:** only the sign-in cookies (Supabase's and `amor_signin`), no analytics or tracking, so there's no cookie banner.
- **Download my data** (Settings → Your data): `GET /api/me/export` returns a JSON file of everything Amor holds about you (`my_data_export()`): your profile, prompts, photos and voice file names, loves, values, likes and passes you made, matches by first name, messages you sent (never theirs), date plans, check-ins, tickets, payments, Plus (never the card token), reports you made, blocks, city moves.
- **Logo (owner's pick, 2026-12-11): the heart pin**, a coral map pin with a heart cut out ("someone near you, somewhere to meet"), beside "amor" in Nunito Black, wine. One component (`src/components/ui/Logo.tsx`) in every header, the sidebar, the footer and event posters; `design/icon.svg` makes the app icons and favicon (`pnpm icons`: wine background, pin inside the maskable safe zone) and the sign-in email's small pin (`public/icons/pin-email.png`); `design/logo.svg` is the full logo for anything outside the app. The offline page shows the pin too.
- **Sample pictures** on the homepage and in previews are Amor's own illustrations (`scripts/make-samples.mjs`, `public/samples/CREDITS.md`), with alt text.

## 6. Tests and CI

| Command | What it checks | Count (now) |
|---|---|---|
| `pnpm test` | Logic: host routing, safe sign-in redirects, who can open which page (including other members' profiles), trip labels, nearest area, swipe decisions, age range, loves / can't-stand picking, values and trait lists, quiet-chat games, date times and share text, spot doodles and links, money / off-app safety rules, openers, push delivery, colour contrast, offline page, photo cleaning, crop, quality check, voice file check | 242 |
| `pnpm db:test` | Database (pgTAP) against a throwaway Postgres + Supabase stand-in | 494 |
| `pnpm test:e2e` | Real browser at 360×800, 390×844, 1440×900: every page, nav, mobile menu by keyboard, 44px tap targets, accessibility (axe), reduced motion, install + offline, and the full email-code sign-in (codes read from the test mailbox) | 453 listed (some skip here without the data API, and phone-only or desktop-only checks skip on the other sizes) |
| `pnpm lint` / `pnpm typecheck` / `pnpm format:check` | Code quality | — |

**CI (GitHub Actions)** runs all of it on every push, plus a secret scan (gitleaks), and runs the database and browser tests on the **real** Supabase stack (local, with Mailpit catching the code emails): https://github.com/Nero2113/Amor/actions

## 7. Run it locally

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Website: http://localhost:3000 · App: http://app.localhost:3000 · Component gallery: http://app.localhost:3000/design

To change the design: edit `design/scripts/*.js` (or the copy in `src/content/*.json`), run `pnpm design:build`, check `design/exports/`, then `pnpm design:tokens` if colours changed. Building the design needs `npm i -g @open-pencil/cli` and network access to the font hosts.

## 8. Decisions and workarounds worth knowing

- **Design tool:** Figma's free plan allows only 20 AI tool calls a month, so the design moved to OpenPencil (open source, Figma-compatible `.fig` files). An early Figma copy exists but is out of date.
- **Local database tests** use plain PostgreSQL plus a tiny stand-in for Supabase's `auth.uid()`, because this build environment can't download the full Supabase stack. CI runs the same tests on real Supabase.
- **Before real users:** Supabase Pro (backups) and Vercel Pro (commercial use) are required, plus legal review of Privacy/Terms and a DPIA. These are on the launch checklist.
- **Doodle background:** the WhatsApp-style wallpaper is made of 58 doodles we drew ourselves (`design/doodles.mjs`: jollof, danfo, gele, Third Mainland Bridge, a dinner for two and more). `pnpm pattern` arranges them into one 480px square that repeats with no visible seam and writes `public/patterns/doodles-light.svg` (wine on peach, for app screens and page headers) and `doodles-dark.svg` (cream on wine, for the hero and closing bands). The website and the app both serve `/patterns/`.
- **Tab icons:** Discover, Likes, Chats and Profile are our own "Lagos sunset" doodles (a sunrise over the lagoon, a heart with Cupid's arrow, chat bubbles with a heart, a face in a gele). The current tab fills its accent shape with coral. Code and design file share the same drawings (`TAB_ICONS` in `src/components/ui/icons.tsx`); a unit test fails if they drift apart.
- **Your profile = a scrapbook** (`src/components/profile/ProfileScrapbook.tsx`): taped polaroids for photos (with your crop), prompt answers on sticky notes, the voice intro as a playable cassette, and "My type" as dashed stickers. Anything not filled in yet shows as an empty slot inviting you to add it. The Profile tab shows your own; **Preview my profile** opens it the way other members see it.
- **Other members' profiles** (`/people/{id}`, `src/app/app/people/[id]/page.tsx`): open full screen with a back arrow, read as you, so the database decides who you can see. Paused members, people still onboarding, made-up links and (with the verification switch on) anyone unverified all show the same "This profile isn't available" page, so nothing about a hidden person leaks. You need a finished profile to open one.
- **What other members can read:** only what the app shows. The database lets members read other people's name, gender, interests, city, area, status and verification, never the exact birthday or bookkeeping such as deletion dates; age comes from `person_age()` (age only, only for people you may see), and your own private fields from `my_profile()`. Members can only make the status changes the app offers (finish onboarding, pause, resume, delete, undo).
- **Verification badge** (`src/components/profile/VerificationBadge.tsx`): verified members get an ink "✓ Verified" rubber stamp; everyone else gets a gold "Not verified yet" sticker. While the switch is off (testing), unverified members are visible but always carry the sticker; once it's on (launch), they can't be seen at all, and they can't see anyone either.
- **Settings** (`/settings`, from the Profile tab; `src/app/app/(tabs)/settings/page.tsx`):
  - **Pause:** hidden from everyone straight away; resume any time.
  - **Notifications:** on/off for matches, messages, "match about to expire", Friday date night and mixers (saved now; delivered once push notifications arrive in Phase 4).
  - **Delete:** asks to confirm, then hides you straight away and shows the date you'll be erased (14 days later); "Keep my account" undoes it and returns you to how you were (visible or paused). The database sets the date from its own clock, so it can't be backdated, and during the 14 days your NIN can't open another account (`supabase/migrations/20261129000005_settings.sql`).
  - **Erasure:** a daily job (`POST /api/jobs/erase-accounts` on the app host, needs `Authorization: Bearer $CRON_SECRET`) finds accounts whose 14 days are up, deletes their photo and voice files through the Storage API, then erases the account: login, profile, photos, voice, prompts, consents and preferences all go. Only a banned person's NIN hash is kept. It needs `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` on the server, and a daily schedule (set up at deploy: Vercel Cron, or Supabase `pg_cron` + `pg_net` calling the URL).
  - **Sign out** lives here now.
- **Buttons are "taped labels"** (owner's pick): each is a slightly tilted label held on with a strip of gold tape, straightening on hover and pressing in on tap. Quiet links have a dashed coral underline. One place to change it: `src/components/ui/Button.tsx` (the offline page copies the look in plain CSS).
- **Website scrapbook touches:** cards are taped notes with a gentle tilt (the same angle every visit, from the title), the steps are sticky notes with hand-drawn numbers, page titles get a coral doodle underline that draws itself in, and the home hero is a taped polaroid collage. Same on PC and phone.
- **Photos in polaroids** are cropped to fill the frame whatever their shape (never stretched), keeping the part just above the middle where faces usually are.
- **Motion:** headlines rise, the hero card floats with drifting hearts, cards slide up as you scroll to them (`Reveal`), the empty-screen sun rises, the chosen tab bounces and the main button has a shine. Anyone whose phone is set to "reduce motion" gets a still page with the decorations hidden; a browser test checks this.
