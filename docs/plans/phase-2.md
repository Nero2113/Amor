# Phase 2: Sign-up, Profiles, Verification Gate — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** People can sign up with an email code, build a profile, and use the app, with a database-enforced verification gate that is switched off for testing and can be switched on (with Dojah) without code changes.

**Architecture:** Supabase Auth (email one-time code) with sessions in cookies via `@supabase/ssr`; all rules in Postgres (RLS + SQL functions); a single `app_settings.require_verification` flag read by the RLS helper `can_see_people()`. Photos and voice intros in private Supabase Storage buckets, served by short-lived signed URLs. UI designed first in `design/amor.fig`, copy in `src/content/app.json`.

**Spec:** `docs/PRODUCT_SPEC.md` §2–4, §12 (as re-scoped 2026-11-28), `docs/THREAT_MODEL.md` T-01…T-03, T-08, T-16, T-17, T-20, `docs/ARCHITECTURE.md` §4–5.

## Global Constraints

- Login: email + 6-digit code only (no passwords, no SMS for now).
- `REQUIRE_VERIFICATION` lives in the database (`app_settings`), default **false**; every people-facing RLS policy goes through `can_see_people(auth.uid())`.
- Never store a raw NIN. `identity_verifications.id_hash` = HMAC-SHA256(NIN, server pepper). (Dojah wiring is deferred; the tables and rules are built and tested now.)
- 18+: enforced in the database on `profiles.dob` (self-declared while verification is off).
- Photos: 2–6, JPEG/PNG/WebP/HEIC in, re-encoded to WebP server-side with **all metadata (EXIF/GPS) stripped**; max 10 MB upload.
- Voice intro: optional, ≤ 30 s, recorded in the browser (Opus/WebM), ≤ 400 KB.
- Badges: "✓ Verified" only for `verification_status = 'verified'`; otherwise "Not verified yet".
- Supabase project `amor` (ref `dhercadkifmtstsurcwo`, eu-west-1). Secrets never in git; the publishable key and project URL go in `.env.example` with placeholders.
- Everything from Phase 1 still applies (design first, shared content files, 44px targets, 3 viewports, WCAG AA).

## Testing approach (environment constraint)

- **Database rules:** pgTAP locally (`pnpm db:test`) and on real Supabase in CI. ⭐ items below are proven here first.
- **Login, onboarding, uploads (browser):** Playwright **in CI** against `supabase start` (real Auth + Storage + Mailpit inbox for the code). This container can't download the Supabase stack, so the red→green proof for these comes from CI runs; each run is linked in the report.
- **Pure logic** (validation, age, redirects, EXIF stripping): Vitest locally.

## Review Focus

1. A logged-out visitor opens an app tab directly → sent to sign-in, then back to that tab after login.
2. Someone enters a date of birth that makes them 17 → clear error, nothing saved (database refuses too).
3. A photo with GPS in its EXIF → stored copy has no location data.
4. Switch flipped ON while people are mid-session → unverified users immediately see nobody (no cached leak).
5. Expired or wrong 6-digit code → plain-language error, can request a new code (rate-limited by Supabase).

---

### Task 1: Connect the Supabase project
- `.env.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (placeholders); add to `REQUIRED_ENV`.
- `scripts/supabase-cloud.mjs` (Management API via the saved token): `push` applies `supabase/migrations/*.sql` not yet recorded in `supabase_migrations`; `auth` sets email-OTP config: 6-digit code template (`{{ .Token }}`), OTP expiry 10 min, site URL + redirect URLs, phone and anonymous sign-ins off.
- Verify: `GET /v1/projects/{ref}/config/auth` shows the settings; migrations table lists every migration.

### Task 2: Database schema, RLS and the verification gate ⭐
Migrations: `cities`, `areas` (Lagos list from CONTENT_DRAFTS §1), `app_settings(require_verification)`, `profiles`, `identity_verifications`, `banned_identities`, `prompts` (CONTENT_DRAFTS §2) + `prompt_answers`, `photos`, `voice_intros`, `city_waitlist`, `notification_prefs`; functions `is_onboarded(uid)`, `can_see_people(uid)`, `register_verification(id_hash, …)`; `app_now()` overridable clock.
pgTAP (write first, watch fail): 
- switch ON: unverified user selects other profiles → 0 rows; verified → sees active others
- switch OFF: onboarded user sees others; not-yet-onboarded sees nobody
- paused / pending-deletion / banned profiles never visible to others
- dob under 18 → insert/update rejected
- users can update only their own profile; can't set their own `verification_status`
- second passed verification with the same `id_hash` → rejected; `id_hash` in `banned_identities` → rejected

### Task 3: Design the Phase 2 screens (OpenPencil) and get owner approval
Sign in (email), enter code, consent, about you, area / waitlist, verification ("coming soon" while off), photos, prompts, voice intro, review, own profile, settings; phone + desktop. Copy in `src/content/app.json`.

### Task 4: Email-code sign-in and protected app ⭐
`/sign-in` → `/sign-in/code` → session; proxy refreshes the session cookie on the app host; tabs redirect logged-out users to `/sign-in?next=…`; sign out.
Tests: unit (safe `next` redirect: only same-origin app paths); CI e2e: sign up with a new email, read the code from Mailpit, land on onboarding; wrong code shows an error; logged-out tab visit redirects and returns.

### Task 5: Onboarding steps ⭐
Consent → about you (first name, DOB, gender, interested in) → area (non-Lagos → waitlist screen) → verification step → photos → prompts → voice intro → review → app. Server actions; each step saved; resumes where you left off.
Tests: unit validation; CI e2e full flow at 390 and 1440; under-18 blocked.

### Task 6: Photos (Storage) ⭐
Private bucket `photos`; upload via server action → `sharp` re-encode to WebP, strip metadata, max 1600 px; 2–6 rule; reorder; main photo; signed URLs (1 h).
Tests: unit — EXIF/GPS removed from a fixture JPEG; pgTAP/storage policies — only owner writes, only visible-people readers; CI e2e upload.

### Task 7: Voice intro
Recorder (MediaRecorder, Opus), 30 s cap with countdown, re-record, upload to private bucket `voice`, playback; works without microphone (skip).
Tests: CI e2e with Chromium fake media device.

### Task 8: Profiles and badges
Own profile preview; `/people/[id]` (used by the gate tests); ProfileCard shows "Not verified yet" unless verified.
Tests: CI e2e — switch ON → another user's profile 404s for unverified; switch OFF → visible with "Not verified yet".

### Task 9: Settings
Pause (hidden from everyone instantly), delete (hide now, erase after 14 days via pg_cron job, undo within 14 days), notification preferences.
Tests: pgTAP with `app_now()` — erasure after 14 days, not before; NIN hash kept only if banned; CI e2e pause/delete.

### Task 10: Wrap-up
claude-security review on identity data and auth; fix findings; docs (HOW_AMOR_WORKS, ARCHITECTURE); fresh code review; screenshots; owner approval.
