# Launch prep Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Close the legal/compliance gaps for a soft launch, finish 7A/7B tidy-ups, and review chat/moderation security.
**Spec:** `docs/superpowers/specs/2026-12-11-launch-prep-design.md`
**Tech:** Next.js 16, Supabase (pgTAP), Vitest, Playwright + axe.

## Global Constraints
- Migrations from `20261211000001`; pgTAP from `132_`. Nothing applied to the live project.
- Copy lives in `src/content/site.json` / `app.json`. Placeholders are visibly marked `[placeholder: …]`.
- No real NINs, selfies or personal data in tests; scenery/illustration images only.
- Test at 360 / 390 / 1440 with axe.

## Review Focus
1. Data export leaking anyone else's data (other people's messages, their private fields, someone who blocked you).
2. A verification claim surviving somewhere the content test doesn't scan (components with hard-coded strings).
3. Legal pages contradicting the app (refunds, retention, what's collected).
4. A tidy-up changing behaviour that existing tests rely on.
5. Security review findings left unfixed.

### Task 1: Honest claims
- Test `tests/unit/content/claims.test.ts`: scans every string in site.json and app.json plus `src/**/*.tsx` text for
  "NIN-verified", "passed a NIN check", "verified ID", "verified members", "verified guests", "verified name"; fails
  on any hit outside strings marked for when verification is on (`verification.*` keys).
- Reword the copy; FAQ answers about NIN say "coming soon".
### Task 2: Business details and legal pages
- `site.json.business` (placeholders), privacy + terms rewritten, new `refunds` and `cookies` pages, footer links.
- e2e `tests/e2e/legal-pages.spec.ts`: each page loads at 3 widths, passes axe, shows the business block; terms
  mention the 48-hour change refund; privacy mentions email, Paystack, OpenFreeMap, push, report copies.
### Task 3: Form consent on sign-in
- e2e: sign-in page shows the notice with links to /terms and /privacy.
### Task 4: Download my data
- pgTAP `132_data_export.test.sql`: own data present; another member's messages/profile fields absent; anon refused.
- `my_data_export()` migration; route `GET /api/me/export` (signed-in only, `Content-Disposition: attachment`);
  Settings card + preview; e2e preview + unit test for the filename.
### Task 5: Images and alt text
- Replace `public/samples/lagoon-wide.jpg`, `palm-tall.jpg` with Amor's own illustrations (same names); add
  `public/samples/CREDITS.md`; alt text on the homepage polaroids. e2e: homepage images have non-empty alt.
### Task 6: Tidy-ups
- Each item in spec §7 with a failing test first (pgTAP 133 for database ones; unit/e2e for UI ones).
### Task 7: Security review of chats and moderation
- Fresh reviewer (opus) on chats/moderation code and migrations; fix Critical/Important with tests.
### Task 8: Docs, checklist, prototype
- HOW_AMOR_WORKS, THREAT_MODEL, LAUNCH_CHECKLIST (replace placeholders; lawyer review; images), prototype rebuilt.
