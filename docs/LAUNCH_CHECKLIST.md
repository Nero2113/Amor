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

## Hosting and settings (owner, with Claude's help)

- [ ] Pick the host (Vercel Pro for a commercial app) and connect the repository.
- [ ] Set the server env (never in git): `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` (32+ characters), `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_SUBJECT` (generate the keys with `npx web-push generate-vapid-keys`), plus the public values in `.env.example`.
- [ ] Schedules, calling with `Authorization: Bearer <CRON_SECRET>`:
  - `POST /api/jobs/erase-accounts`, daily.
  - `POST /api/jobs/expire-matches`, every 15 minutes.
  - `POST /api/jobs/date-reminders`, every 15 minutes (date reminders, "Home safe?", lapsed plans, cleanup).
  - `POST /api/jobs/date-night`, Fridays at 19:00 Lagos (18:00 UTC): "Date night is on" (sent once a Friday; a re-run within the evening is safe).
  - `POST /api/jobs/mixers`, every 5 minutes (holds, waitlist offers, mixer pushes, payment re-checks, refunds).
  - `POST /api/jobs/plus`, hourly (card renewals, grace and lapsing, Plus reminders).
  - `POST /api/jobs/cities`, every 5 minutes (the one push to everyone waiting when a city opens).
- [ ] Paystack (owner): activate the business on Paystack; set **live** `PAYSTACK_SECRET_KEY` in the host's settings (never in git; the app refuses to start payments without it) and `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`; in Paystack's dashboard set the webhook URL to `https://app.<domain>/api/paystack/webhook`. Do one small real purchase and refund before announcing mixers.
- [ ] Domains: the website and `app.` host.
- [ ] A real email sender for login codes (e.g. Resend) on the Supabase project.
- [ ] Supabase Pro (backups, no pausing).

## Before opening Abuja or Port Harcourt (owner)

- [ ] Confirm the FCT and Rivers State emergency numbers for "Get help now" (CONTENT_DRAFTS §cities); until then members there see 112 only.
- [ ] Check the city's date spots (venue admins can fix or hide any at `/venues`) and plan a launch mixer if wanted.
- [ ] Decide the website's wording once a city opens ("Real people, real dates in Lagos").

## Business and legal details (owner)

- [ ] Replace the placeholders in `src/content/site.json` → `business`: registered company name, CAC number, registered address, and the contact emails (general, privacy/DPO, legal). They show in the footer and on every legal page.
- [ ] Have a Nigerian lawyer review the Privacy policy, Terms, Refund policy and Cookie policy (all marked "Draft"), then remove the draft notes (`draft` in each page's content).
- [ ] DPIA (data protection impact assessment) under the NDPA; register with the NDPC if Amor's size requires it.

## People (owner)

- [ ] Choose the first moderators. Each signs in to Amor once, then is added with `node scripts/add-staff.mjs their@email moderator`.
- [ ] Agree who covers urgent reports (the target is 1 hour) and how they get pushes (notifications on in Settings).

## Product and legal (owner)

- [ ] Approve the copy in `docs/CONTENT_DRAFTS.md`: openers, safety tips, report reasons, and the loves list.
- [ ] Legal review of the Privacy policy and Terms; a DPIA (NDPA).
- [ ] Verification: today it's switched off for testing. Before real members: a NIN provider account (Dojah) with live keys, then `REQUIRE_VERIFICATION` on, so bans also cover the NIN hash.

## Checked by Claude before launch

- [ ] CI green on the launch commit (unit, database on real Supabase and plain Postgres, browser at 360 / 390 / 1440, secret scan).
- [x] Security review of chat and moderation (Phase 4 🛑): done 2026-12-11, Important findings fixed with tests (pgTAP 134). Left for later: staff can read appeals and actions directly through the API (independence is enforced on every action), and two moderators acting on one report at the same instant.
- [ ] Smoke test on the live host: sign in, onboarding, deck, match, chat (text and voice), push on a phone, report, block, moderation queue.
