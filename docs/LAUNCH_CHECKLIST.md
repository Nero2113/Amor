# Lagos first version: launch checklist

Phases 1–4 make Amor's first version for Lagos. Each item says who does it. Nothing on this list
changes the live project without the owner's go-ahead.

## Live database (owner approves, Claude applies)

- [x] Phase 1–2 migrations (`20261125000000` – `20261129000007`) are on the live project.
- [x] Phase 3 and the full profile view: `20261130000001` – `20261130000007`, `20261201000001` – `20261201000002`.
- [x] Phase 4: `20261202000001` – `20261202000008` (chats, voice notes, the 72-hour job, push, block and report, moderation, banned emails).
- [x] Check Realtime is on for `messages` (the Phase 4 migration adds it to the `supabase_realtime` publication).
- [x] Phase 5: `20261203000001` – `20261203000006` (values, traits, deck, Super Like, Top Picks, review fixes).
- [x] Phase 6A: `20261204000001` – `20261204000008` (date spots and the Lagos import, suggestions, date plans, date jobs, kept dates, venue admin, review fixes).
- [x] Phase 6B: `20261205000001` – `20261205000004` (organisers, events and check-ins, date night, review fixes).
- [x] Phase 6C: `20261207000001` – `20261207000006` (mixers and classes, tickets and payments, VIP guests and the door, the admin mixer read, review fixes, descriptions and pictures; creates the private `mixer-photos` bucket).
- [x] Phase 7A: `20261209000001` – `20261209000006` (Amor Plus, renewals, perks, the Plus notification switch, card-refused status, review fixes).
- [x] Phase 7B: `20261210000001` – `20261210000011` (Abuja and Port Harcourt neighbourhoods and travel times, their date spots, Plan a Date in one city, matches see each other across cities, city status, opening a city, moving city, events and mixers per city, the city prompts). Abuja and Port Harcourt stay closed until an admin opens them.

- [x] Launch prep: `20261211000001` – `20261211000004` (Download my data, tidy-ups from 7A/7B, duplicate spots removed, chat and moderation security fixes).
- [x] Applied 2026-12-21 (all 71 migrations live). The project had paused (free plan, a week idle) and was restored first. Checked after: Lagos open, Abuja and Port Harcourt closed, row security on all 73 tables, no owner-run function callable by signed-out visitors, 5 storage buckets, Realtime on `messages`, 1,427 date spots, verification switch off.
- [ ] Upgrade the project to Supabase Pro so it never pauses again (a paused project takes the whole app offline).

## Hosting on Vercel (owner chose it 2026-12-22, free Hobby plan for testing)

**Vercel's free plan is for non-commercial use only.** Fine for testing; before Amor takes real payments,
upgrade to Vercel Pro (US$20/month) or move back to Netlify (free plan allows commercial use). Its own
scheduler runs only once a day, so Amor's timed jobs run from Supabase instead (below).

One Vercel project serves both the website and the app (they're told apart by address, like on Netlify).

1. [x] (done by Claude 2026-12-22 through the Vercel connector: project `amor`, Node 22, functions in Dublin, Vercel login wall off) **vercel.com → Add New → Project → Import** `Nero2113/Amor`. Framework: Next.js (found automatically;
   `vercel.json` sets pnpm and the build). Don't deploy yet: open **Environment Variables** first.
2. [x] (done by Claude 2026-12-22 at the owner's request: public ones, addresses and the three secrets, Sensitive; `CRON_SECRET` is new, not Netlify's) **Environment Variables** (Production and Preview): the same values as on Netlify (Netlify → the app
   site → Site configuration → Environment variables shows them), except the four addresses:
   - `SITE_HOST` = `amor-ng.vercel.app` · `APP_HOST` = `amor2113.vercel.app`
   - `NEXT_PUBLIC_SITE_URL` = `https://amor-ng.vercel.app` · `NEXT_PUBLIC_APP_URL` = `https://amor2113.vercel.app`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (sensitive)
   - `CRON_SECRET` (sensitive), `VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`
     (sensitive), `VAPID_SUBJECT`, `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY` (sensitive)
   (If `amor-ng` / `amor2113` are taken on vercel.app, pick other names and use them everywhere here.)
3. [x] Builds from `launch-prep` are Vercel preview builds (Vercel's production branch is `main`); both addresses are linked to `launch-prep`, so every push updates them by itself (checked 2026-12-22).
4. [x] **Settings → Domains → Add**: `amor-ng.vercel.app` and `amor2113.vercel.app` (both to Production).
5. [x] (done 2026-12-22: 18 migrations applied and checked, sign-in pointed at amor2113.vercel.app) **Live database** (Claude, with your OK): apply every migration since 2026-12-21 (the January batch,
   `20261221000002` … `20261222000015`), then point Supabase's sign-in settings at the new app address
   (`scripts/supabase-cloud.mjs auth` with `NEXT_PUBLIC_APP_URL=https://amor2113.vercel.app`).
6. [x] (done by Claude 2026-12-22; first runs answered 200 at 20:45 UTC) **Timed jobs** (owner, Supabase → SQL Editor, once; paste your own CRON_SECRET, never in chat):
   `select vault.create_secret('https://amor2113.vercel.app', 'amor_app_url');`
   `select vault.create_secret('<the CRON_SECRET value>', 'amor_cron_secret');`
   Supabase → Integrations → Cron shows the seven `amor-…` jobs and each run.
7. [x] (done 2026-12-22: `CRON_SECRET` removed from both Netlify sites and their automatic builds stopped; it takes full effect on Netlify's next build, which won't happen while builds are stopped. Until then its scheduled functions may still call the old Netlify app; harmless, the work is in the database) **Turn off Netlify's jobs** so they don't run twice: Netlify → the app site → Site configuration →
   Environment variables → delete `CRON_SECRET` (its jobs then stop with an error; or delete the Netlify
   sites once Vercel works).
8. [ ] Paystack (when used): webhook URL `https://amor2113.vercel.app/api/paystack/webhook`.

## Hosting on Netlify (previous host) (owner, with Claude's help)

No domain yet, so Amor launches on two free Netlify addresses: the website at **amor-ng.netlify.app** and the
app at **amor2113.netlify.app** (both live since 2026-12-21, account `tamilore-omoniyi`, branch `launch-prep`). Both are Netlify sites built
from this repository with the same settings (`netlify.toml`); Amor tells them apart by `SITE_HOST` / `APP_HOST`.

- [x] Sign up at netlify.com with GitHub (the free plan allows commercial use).
- [x] Both sites created, all 13 settings saved on each (by Claude through Netlify's API, 2026-12-21; the free plan
  can't mark settings "secret", which only hides them in the dashboard: they stay private to the account), first
  deploys succeeded, and Supabase sign-in points at https://amor2113.netlify.app.
- [x] Live sites made public (Netlify's default team-login protection now covers previews only) and the website
  site given Netlify's Next.js support (declared in `netlify.toml`); both serve pages, checked 2026-12-21.
- [x] Pull-request preview builds turned off on both sites (2026-12-21): only `launch-prep` builds, so each push
  costs two builds, not four. The free plan's monthly build credits ran out on 2026-12-21 and Netlify skipped
  publishing commit 54e3097 (the Dates tab). Once credits are back (monthly reset, or a paid plan), Claude
  re-runs the latest build.
- [ ] **Netlify build credits** (owner): free credits ran out on 2026-12-21. Either wait for the monthly reset or
  upgrade under Netlify → Billing. Until then, pushes reach GitHub but the live sites don't change.
- [ ] `PAYSTACK_SECRET_KEY` on both sites (owner: Paystack → Settings → API Keys & Webhooks; test key first).
- [ ] **Add new site → Import an existing project → GitHub → Nero2113/Amor**, the branch Claude names. Netlify reads
  the build settings from `netlify.toml` (`pnpm build`, Node 22) and adds its Next.js support by itself.
- [ ] **Site configuration → Change site name**: the app site (e.g. `amor2113`). Repeat both steps for the website
  site (e.g. `amor-ng`).
- [ ] **Site configuration → Environment variables**, the same on **both** sites (secret ones marked secret):
  - `SITE_HOST` = amor-ng.netlify.app · `APP_HOST` = amor2113.netlify.app
  - `NEXT_PUBLIC_SITE_URL` = https://amor-ng.netlify.app · `NEXT_PUBLIC_APP_URL` = https://amor2113.netlify.app
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Supabase → Project Settings → API)
  - `SUPABASE_SERVICE_ROLE_KEY` (secret)
  - `CRON_SECRET` (secret, 32+ characters; Claude generates it)
  - `VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (secret), `VAPID_SUBJECT` = mailto:your
    contact email (Claude generates the pair with `npx web-push generate-vapid-keys`)
  - `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY` (secret): test keys first, live ones after the check
- [ ] **Deploys → Trigger deploy** on both sites; Claude reads the build log with you.
- [ ] Background jobs run by themselves: Netlify scheduled functions (`netlify/functions/job-*.mts`) call each
  `POST /api/jobs/<name>` with `Authorization: Bearer <CRON_SECRET>`, only from the app's site (so each runs once).
  Netlify → the app site → **Logs → Functions** shows each run. Schedules (UTC; Lagos is UTC+1):
  - `erase-accounts` daily at 02:15 (03:15 Lagos)
  - `expire-matches` and `date-reminders` every 15 minutes
  - `date-night` Fridays at 18:00 (19:00 Lagos)
  - `mixers` and `cities` every 5 minutes; `plus` hourly
- [ ] Supabase login settings for the app address (Claude runs `scripts/supabase-cloud.mjs auth` with
  `NEXT_PUBLIC_APP_URL` set): site address, allowed addresses, the Amor code email.
- [x] **Login code emails didn't arrive (fixed 2026-12-24):** a leftover "send email" hook from another app ("Crea", schema `dev_outbox`) had been switched on in the live project since 2026-11-21, so every code email was stored in the database instead of sent (25 emails). With the owner's approval: hook switched off, `dev_outbox` and its 25 stored emails deleted. Codes now go out through **Brevo** SMTP (smtp-relay.brevo.com:587, sender "Amor" <amor.nigeria@gmail.com>; Brevo's "block unknown IP addresses" must stay off because Supabase's servers change). If codes stop again, first check Authentication → Hooks: "Send Email" must be off.
- [x] Email for login codes (done 2026-12-21, re-done 2026-12-24 after a spell on Gmail: Brevo SMTP, sender "Amor" <amor.nigeria@gmail.com>, login emails limited to 100 an hour): Supabase's own sender only manages a few an hour. Without a domain, use **Brevo**
  (free, 300 a day) with a sender address you own: Brevo → Senders → add and confirm it; SMTP & API → SMTP key;
  Supabase → Authentication → Emails → SMTP Settings → Custom SMTP (smtp-relay.brevo.com, port 587, sender name Amor).
- [ ] Paystack (owner): activate the business; set the **live** keys on both sites (the app refuses to start
  payments without a secret key) and, in Paystack, the webhook URL `https://amor2113.netlify.app/api/paystack/webhook`.
  Do one small real purchase and refund before announcing mixers.
- [ ] Supabase Pro (backups, no pausing).
- [ ] **CAPTCHA on sign-in** (from the 2026-12-22 attack review; Amor already stops checking an email's
  codes after 5 wrong ones, and Supabase limits code checks): a free **Cloudflare Turnstile** check ("I'm not
  a robot", usually invisible) so bots can't mass-request or mass-guess codes.
  1. Owner: sign up at dash.cloudflare.com (free) → Turnstile → Add widget → name "Amor", hostnames
     `amor2113.netlify.app` (and `amor.ng` / `app.amor.ng` later), mode **Managed**. Keep the **site key**
     (public) and the **secret key** (private) for the next steps; never paste the secret key in chat.
  2. Owner: Supabase → Authentication → Attack Protection → enable CAPTCHA protection → provider Turnstile →
     paste the **secret key** there.
  3. Owner: Netlify → the app site → Environment variables → `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = the **site
     key** (public, safe to show).
  4. Claude: add the Turnstile widget to the sign-in screen and send its token with each code request
     (test-first, with Cloudflare's published test keys), then deploy. Do steps 2 and 4 together: once step 2 is
     on, sign-in needs the widget.
- [ ] Later, with a domain (e.g. amor.ng): add it to the website site and `app.` to the app site, change the four
  address variables and redeploy, send Brevo mail from the domain, update the Paystack webhook, rerun the Supabase
  login settings.

## Before opening Abuja or Port Harcourt (owner)

- [ ] Confirm the FCT and Rivers State emergency numbers for "Get help now" (CONTENT_DRAFTS §cities); until then members there see 112 only.
- [ ] Check the city's date spots (venue admins can fix or hide any at `/venues`) and plan a launch mixer if wanted.
- [ ] Decide the website's wording once a city opens ("Real people, real dates in Lagos").

## Business and legal details (owner)

- [ ] Replace the placeholders in `src/content/site.json` → `business`: registered company name, CAC number, registered address, and the contact emails (general, privacy/DPO, legal). They show in the footer and on every legal page.
- [ ] Have a Nigerian lawyer review the Privacy policy, Terms, Refund policy and Cookie policy (all marked "Draft"), then remove the draft notes (`draft` in each page's content).
- [ ] DPIA (data protection impact assessment) under the NDPA; register with the NDPC if Amor's size requires it (a dating app processing sensitive data is likely a "data controller of major importance" once it grows).
- [ ] Privacy policy rewritten 2026-12-22 from a data inventory (NDPA 2023 + GAID 2025): lawyer to review, especially the legal bases, the EU/US transfer safeguards (Supabase EU, Netlify US, Google), how long payment records are kept, and the 30-day reply time. Replace the company name, RC number and address placeholders once CAC registration is done.
- [ ] DPO: the owner is the DPO (privacy email amor.nigeria@gmail.com for now; switch to privacy@amor.ng with the domain). The NDPC expects the DPO to be trained/certified for larger controllers.
- [ ] Explicit consent for sensitive data (faith answer, who you're interested in): built 2026-12-22 (4th tick at sign-up; members who joined before are asked once). Lawyer to confirm the wording.

## People (owner)

- [ ] Choose the first moderators. Each signs in to Amor once, then is added (steps in `docs/ADMIN_GUIDE.md`).
- [ ] Agree who covers urgent reports (the target is 1 hour) and how they get pushes (notifications on in Settings).

## Product and legal (owner)

- [ ] Approve the copy in `docs/CONTENT_DRAFTS.md`: openers, safety tips, report reasons, and the loves list.
- [ ] Legal review of the Privacy policy and Terms; a DPIA (NDPA).
- [ ] Verification: today it's switched off for testing. Before real members: a NIN provider account (Dojah) with live keys, then `REQUIRE_VERIFICATION` on, so bans also cover the NIN hash.

## Checked by Claude before launch

- [ ] CI green on the launch commit (unit, database on real Supabase and plain Postgres, browser at 360 / 390 / 1440, secret scan).
- [x] Security review of chat and moderation (Phase 4 🛑): done 2026-12-11, Important findings fixed with tests (pgTAP 134). Left for later: staff can read appeals and actions directly through the API (independence is enforced on every action), and two moderators acting on one report at the same instant.
- [ ] Smoke test on the live host: sign in, onboarding, deck, match, chat (text and voice), push on a phone, report, block, moderation queue.
