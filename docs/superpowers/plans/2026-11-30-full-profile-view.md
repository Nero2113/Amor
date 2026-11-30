# Full profile view and "loves / can't stand" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tap a Discover card to see the whole person (all photos large, loves / can't stand, prompts, voice) before deciding; members pick loves and can't-stands from a fixed list.

**Architecture:** Two new tables (`tastes` list, `profile_tastes` picks) guarded by the existing visibility rules, saved atomically through `save_tastes`. A new onboarding step `tastes` after `prompts`, editable from the Profile tab. One shared `FullProfile` component renders the person; `ProfileSheet` (Discover) wraps it with the Pass / Like bar, `/people/[id]` uses it without a bar.

**Tech Stack:** Next.js 16 App Router (server actions, `PageProps`), React 19, Tailwind v4, Supabase Postgres (RLS, security definer/invoker functions), pgTAP, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-full-profile-view-design.md`

## Global Constraints

- Loves: at least 3, at most 5. Can't stand: 0 to 5. The same item can't be in both.
- 3-5 loves is checked by the database only when a profile goes `onboarding` → `active`; un-pausing is never blocked.
- Every save keeps 3-5 loves (editing can't drop below 3).
- List items have stable slug ids (`jollof`); about 40 items; one list for both kinds; draft in `docs/CONTENT_DRAFTS.md`.
- Others' picks are readable only when `can_see_people(auth.uid()) and is_visible_profile(user_id)` (or they're yours).
- All copy in `src/content/app.json`. Sample people use scenery photos and made-up names only.
- Screens 360 / 390 / 1440 with screenshots; axe: no serious/critical; no sideways scroll.
- No live Supabase changes without the owner's approval.
- Read `node_modules/next/dist/docs/` before using a Next API you haven't used in this repo.

## Review Focus

1. **A member who finished before this change** (0 loves) pauses and un-pauses, edits prompts, or opens Discover → nothing blocks them; their full view simply has no Loves section. (Task 1: pgTAP pause → active with 0 loves lives.)
2. **Tapping a 6th love or a love that's already a can't-stand** → the picker won't select it (and the database refuses it anyway). (Task 1 pgTAP 23514; Task 2 e2e: 6th button disabled.)
3. **A hidden person's picks** (paused, banned, waitlisted viewer) → not readable. (Task 1 pgTAP.)
4. **A person with 1 photo, no voice intro, no loves** → full view shows what exists: no arrows or dots, no empty sections. (Task 4 e2e on the sample with Ngozi: no photo, no prompt.)
5. **Keyboard user on a laptop** → can open the full view from the card, flip photos with ← / → inside it without swiping the deck, and Esc returns to the same card. (Task 4 e2e.)

---

### Task 1: Loves and can't-stands in the database ⭐

**Files:**
- Create: `supabase/migrations/20261201000001_tastes.sql`, `supabase/tests/077_tastes.test.sql`
- Modify: `docs/CONTENT_DRAFTS.md` (the list), `tests/e2e/support/admin.ts` (`activateProfile` adds 3 loves), any pgTAP test that moves `onboarding` → `active` (add 3 loves to its setup)

**Interfaces:**
- Produces: `public.tastes(id text primary key, label text not null, emoji text not null, position int not null, active boolean not null default true)`, readable by `authenticated`; `public.profile_tastes(user_id uuid references profiles on delete cascade, taste_id text references tastes on delete cascade, kind text check in ('love','hate'), primary key (user_id, taste_id))`; `public.save_tastes(loves text[], hates text[]) returns void` (security definer, on `auth.uid()` only; errcode `23514` for: loves not 3-5, hates over 5, overlap, unknown/inactive id); `check_profile_onboarding` raises `'pick at least 3 things you love before finishing onboarding'` (23514) on onboarding → active with < 3 loves.

- [ ] **Step 1: Write `077_tastes.test.sql`** with made-up members (like 072): the list has ≥ 35 active items with unique slugs; a member reads the list but can't insert into it (42501); `save_tastes('{jollof,suya,owambe}', '{traffic}')` lives and stores 3 love + 1 hate rows; saving again replaces (not appends); 2 loves → 23514; 6 loves → 23514; 6 hates → 23514; `jollof` in both → 23514; unknown id `'nope'` → 23514; direct insert into `profile_tastes` → 42501; onboarding → active with 2 loves → 23514 with the message above; with 3 loves → lives; an active member with 0 loves can pause and un-pause (lives); Ada reads Bayo's picks (both active, compatible not required, same as prompts); a paused member's picks → 0 rows; a waitlisted viewer reads 0 rows.
- [ ] **Step 2: Run `pnpm db:test`.** Expected: 077 fails (tables missing).
- [ ] **Step 3: Write the migration.** The list: the draft from the spec (jollof, suya, owambe, Afrobeats, amapiano, beach days, clubbing, karaoke, church, football, Nollywood, gym, books, travel, cooking, gaming, fashion, art, podcasts, early mornings, late nights, dogs, cats, traffic, loud music, smoking, lateness, bad network, NEPA, …) to about 40, each with an emoji. RLS on `profile_tastes`: select own, or `can_see_people(auth.uid()) and is_visible_profile(user_id)`; no write policies and no table write grants; `save_tastes` is security definer, acts only on `auth.uid()`, executable by `authenticated` only. Replace `check_profile_onboarding` with the Phase 2 body plus the loves check.
- [ ] **Step 4: Run `pnpm db:test`.** Expected: PASS (fix any earlier test whose onboarding → active setup now needs 3 loves).
- [ ] **Step 5:** `activateProfile` also posts 3 `profile_tastes` love rows (`jollof`, `suya`, `beach-days`) with the service role, so test members' full views have loves (it inserts the profile as `active` directly, so the finish check doesn't run). Copy the list into `docs/CONTENT_DRAFTS.md` under "Loves and can't stand".
- [ ] **Step 6: Commit.**

### Task 2: The onboarding step "Loves and can't stand" ⭐

**Files:**
- Create: `src/app/app/onboarding/tastes/page.tsx`, `src/components/onboarding/TastesForm.tsx`, `src/lib/tastes/data.ts`, `src/lib/tastes/actions.ts`, `src/lib/tastes/pick.ts`, `tests/unit/tastes/pick.test.ts`
- Modify: `src/lib/onboarding/steps.ts` (STEPS gains `"tastes"` between `"prompts"` and `"voice"`), `tests/unit/onboarding/steps.test.ts`, `src/lib/onboarding/actions.ts` (prompts now continue to `/onboarding/tastes`), `src/content/app.json` (`onboarding.steps.tastes`), `tests/e2e/onboarding.spec.ts`

**Interfaces:**
- Consumes: Task 1 tables and `save_tastes`.
- Produces: `type Taste = { id: string; label: string; emoji: string }`; `loadTastes(supabase): Promise<Taste[]>` and `loadMyTastes(supabase, uid): Promise<{ loves: string[]; hates: string[] }>` in `src/lib/tastes/data.ts`; `togglePick(state: { loves: string[]; hates: string[] }, kind: "love" | "hate", id: string): { loves: string[]; hates: string[] }` in `pick.ts` (adding to one list removes it from the other; refuses beyond 5 by returning the state unchanged); server action `saveTastes(_prev: { error?: string }, form: FormData): Promise<{ error?: string }>` (form fields `love` and `hate`, repeated) with option `form.get("next")` = `"onboarding"` (advance + redirect to `/onboarding/voice`) or `"profile"` (redirect to `/profile`); `<TastesForm tastes initial next />`.

- [ ] **Step 1: Unit tests** `pick.test.ts`: toggle on/off; 6th love returns unchanged; picking `jollof` as hate moves it out of loves; and `steps.test.ts` updated: 9 steps, `nextStep("prompts") === "tastes"`, `nextStep("tastes") === "voice"`.
- [ ] **Step 2: Run `pnpm test`.** Expected: those fail.
- [ ] **Step 3: Implement** `pick.ts`, the STEPS change, data + action (map 23514 to "Pick 3 to 5 things you love, and up to 5 you can't stand."), the page (guarded like `prompts/page.tsx`) and `TastesForm`: two sections, "Things I love (3 to 5)" and "Things I can't stand (up to 5)", each a wrap of sticker-style toggle buttons (`aria-pressed`, emoji + label), a live count "3 of 5", Continue disabled until 3 loves; at 5 the unpicked buttons in that section are disabled.
- [ ] **Step 4: Run `pnpm test`.** Expected: PASS.
- [ ] **Step 5: e2e** in `onboarding.spec.ts`: after prompts the tastes step shows; Continue disabled with 2 loves; a 6th love is disabled; pick 3 loves + 1 can't-stand → voice step; going back shows them still picked. Step count text updates (9 steps). Run locally where the spec runs; otherwise CI.
- [ ] **Step 6: Commit.**

### Task 3: Picks on the scrapbook, editable from Profile

**Files:**
- Modify: `src/components/profile/ProfileScrapbook.tsx` (`ScrapbookProfile` gains `loves?: Taste[]; hates?: Taste[]`, rendered as two sticker rows "Loves" / "Can't stand"; viewer "self" with none shows "Add what you love" link to `/profile/tastes`), `src/lib/profile/data.ts` (`loadScrapbook` also returns `photos` **all** of them and `loves` / `hates`), `src/app/app/(tabs)/profile/page.tsx` (an "Edit" link by the stickers), `src/app/app/(tabs)/profile/sample/page.tsx` (sample loves)
- Create: `src/app/app/(tabs)/profile/tastes/page.tsx` (TastesForm with `next="profile"`)
- Test: `tests/e2e/profile-scrapbook.spec.ts`

**Interfaces:**
- Consumes: Task 2 `Taste`, `loadTastes`, `loadMyTastes`, `TastesForm`, `saveTastes`.
- Produces: `ScrapbookProfile.loves`, `ScrapbookProfile.hates`; `ScrapbookProfile.photos` holds every photo (the scrapbook still shows its first 3 polaroids).

- [ ] **Step 1: e2e first:** the profile sample shows "Loves" stickers with the sample's labels; (data API, CI) a member edits picks from Profile and sees them back on the Profile tab.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: pass; `pnpm test`, `pnpm lint`, typecheck clean.
- [ ] **Step 5: Commit.**

### Task 4: The full view on Discover and for matches ⭐

**Files:**
- Create: `src/components/profile/FullProfile.tsx`, `src/components/profile/PhotoCarousel.tsx`
- Modify: `src/components/discover/ProfileSheet.tsx` (renders `FullProfile`; panel `w-[min(64rem,calc(100vw-1.5rem))]` on large screens, full screen on phones), `src/components/discover/Sheet.tsx` (size prop if needed), `src/components/discover/DeckCard.tsx` (a "See {name}'s profile" button under the prompt; the photo tap already opens it), `src/components/discover/Deck.tsx` (`DeckActions` gains `profile: typeof profileAction`, passed to `ProfileSheet`), `src/components/discover/SampleDeck.tsx` (sample profiles: scenery photos, made-up loves/prompts), `src/app/app/people/[id]/page.tsx` (uses `FullProfile`, no action bar), `src/content/app.json` (`discover.deck.seeProfile`, `profile.loves`, `profile.hates`, carousel labels)
- Test: `tests/e2e/discover-sample.spec.ts` (local), `tests/e2e/discover.spec.ts`, `tests/e2e/people.spec.ts` (CI)

**Interfaces:**
- Consumes: Task 3 `ScrapbookProfile` (all photos, loves, hates), Phase 2 `PhotoViewer({ photos, index, onClose })`, `CroppedPhoto`.
- Produces: `<FullProfile profile={ScrapbookProfile} />` — two columns at `lg` (carousel left, details right), one column below; `<PhotoCarousel photos={{ src; alt; width; height }[]} onOpen={(i) => void} />` — one large photo (aspect 4/5, the whole photo visible, not the crop), < > buttons labelled "Previous photo" / "Next photo", dots, "Photo 2 of 4", swipe on touch, ← / → when focused; tapping opens `PhotoViewer` at that index.

- [ ] **Step 1: e2e first** (`discover-sample.spec.ts`, at 360/390/1440): on the preview, clicking "See Chioma's profile" opens a dialog with "Chioma, 27", "Photo 1 of 2", Loves stickers, 3 prompts; "Next photo" → "Photo 2 of 2"; clicking the photo opens the edge-to-edge viewer, Esc closes it; ← / → inside the dialog flips photos and does **not** swipe the deck; Like inside the dialog → dialog closes, Tolu is on top; no server calls; axe clean; no sideways scroll; screenshot `full-profile-<project>.png`. Ngozi (no photo, no prompt): no arrows, no dots, no empty sections. `people.spec.ts`: a match's page shows the carousel and no Pass/Like.
- [ ] **Step 2: Run `discover-sample.spec.ts`.** Expected: fail.
- [ ] **Step 3: Implement** the components and wiring above. The deck's arrow-key handler already ignores keys while a `dialog[open]` exists; keep it that way.
- [ ] **Step 4: Run** the sample spec (pass), `pnpm test`, lint, typecheck, `pnpm db:test`.
- [ ] **Step 5: Commit.**

### Task 5: Wrap-up

**Files:** `docs/HOW_AMOR_WORKS.md` (section 5d + onboarding step list + test counts), `docs/ARCHITECTURE.md` (tastes tables), `docs/THREAT_MODEL.md` (T-23: tastes are visible only under the profile rules), screenshots.

- [ ] Docs; screenshots at 360 / 390 / 1440 of the full view, the tastes step and Profile; push and get CI green; whole-branch review of these tasks with a fresh reviewer; fix Critical/Important with RED→GREEN tests; report to the owner with screenshots, and ask before applying migrations live.
