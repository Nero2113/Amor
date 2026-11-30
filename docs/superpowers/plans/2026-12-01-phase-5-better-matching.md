# Phase 5: Better matching — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Values questions with compatibility % and dealbreakers, About me / My Type with a deck boost and "Your type" badge, daily Top Picks, a free daily Super Like, and game cards for quiet chats.

**Architecture:** Postgres owns the rules, as in Phases 1–4:
- the values tables, fit table and `compatibility()`;
- the dealbreaker rule inside `is_deck_candidate`;
- the trait tables and `fits_type()`;
- Super Like inside the swipe functions;
- Top Picks stored per viewer per Lagos day.

`discover_deck` returns the new fields and the new order. The UI adds:
- the values step and Profile edit;
- the About me / My Type editor;
- the card stickers and the Top Picks board;
- the ⭐ button and ↑ key;
- the quiet-chat card.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, Supabase Postgres, pgTAP, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-phase-5-better-matching-design.md` (and `docs/PRODUCT_SPEC.md` §5–6, `docs/CONTENT_DRAFTS.md` §3–5)

## Global Constraints

- Values content is exactly `CONTENT_DRAFTS.md` §3: 5 questions, weights 25/25/15/15/20, the fit tables, and the worked example = **63%**.
- Formula: Σ(fit × weight) / Σ(weight) over questions both answered, rounded half-up to a whole %; null when there's no overlap.
- Dealbreaker: if either person marked a question and the fit is 0, they never appear in each other's deck, and can't be liked, super-liked or passed.
- About me: height band, build, style, and personality (up to 3). **Build is private.** My Type: any number per category plus loves. A person fits when every category you filled in matches, and loves need at least one shared.
- My Type never hides anyone. Only dealbreakers hide.
- The "why" line names at most two perfect fits from kids, relocation, career and family. It never names faith or differences.
- Top Picks: 5 a day (10 on Fridays, Lagos time). They are the most compatible eligible people not yet swiped, fixed for the Lagos day, and never repeated in the deck below.
- Super Like: 1 free per Lagos day, separate from the 50 likes. An optional note of 1–140 characters. No upgrading an earlier like. The receiver sees it at the very top with a ⭐ sticker.
- Quiet chat: at least one message and none for 24 hours → a game card from `CONTENT_DRAFTS.md` §5, rotating daily. It fills the box and never sends by itself.
- Onboarding finishing requires all 5 values answers. Un-pausing is never blocked.
- Copy goes in `src/content/app.json`. Test at 360 / 390 / 1440 with axe and no sideways scroll. Previews must make no server calls.
- No live Supabase change without the owner's approval.

## Review Focus

1. **One person answered values, the other didn't (or no overlap)** → no % sticker and no "why"; ordering treats it as neutral (50). (Task 1 pgTAP null case; Task 4 sample card without %.)
2. **A dealbreaker plus a like already in flight** → liking someone who is now a dealbreaker clash is refused (P0002), and the card just goes. (Task 1 pgTAP `like_user` refused.)
3. **Top Picks after midnight in Lagos, or on a Friday** → a new set (and 10 on Fridays); yesterday's picks you didn't swipe can come back. (Task 6 pgTAP with `app_now()`.)
4. **Super Like twice in a day; Super Like with the daily 50 likes used up** → the second is refused (P0001); a Super Like still works when likes are used up. (Task 5 pgTAP.)
5. **Someone sees your profile** → never your build, values answers, dealbreakers or My Type. (Tasks 1 and 3 pgTAP: those tables can't be read by others.)

---

### Task 1: Values and compatibility in the database ⭐

**Files:** `supabase/migrations/20261203000001_values.sql`, `supabase/tests/090_values.test.sql`

**Interfaces:**
- Produces:
  - `values_questions(id int pk, slug text, position, text, weight int)`, seeded with `faith` 25, `kids` 25, `relocation` 15, `career` 15, `family` 20.
  - `values_options(question_id, key text ('A'..'E'), label, position)`.
  - `values_fit(question_id, a text, b text, fit numeric)`, symmetric, both orders stored.
  - `values_answers(user_id → profiles cascade, question_id, answer text, dealbreaker bool default false, pk(user_id, question_id))`. Read your own only; no direct writes.
  - `save_values(answers jsonb)`: an array of 5 `{question_id, answer, dealbreaker}`, atomic, raises 23514 unless exactly the 5 questions with valid keys.
  - `compatibility(a uuid, b uuid) returns int` (null if no overlap) and `compat_why(a uuid, b uuid) returns text[]` (slugs of at most 2 perfect-fit questions from kids, relocation, career, family). Both are security definer and revoked from members; used inside `discover_deck` and `my_compat(target uuid) returns jsonb {percent, why}` for members, which needs the target to be visible.
  - `dealbreaker_clash(a uuid, b uuid) returns boolean`.
  - `is_deck_candidate` re-created with `and not public.dealbreaker_clash(viewer, target)`.
  - `check_profile_onboarding` re-created to require 5 values answers (`'answer the 5 values questions before finishing onboarding'`, last check), keeping all earlier rules.

- [ ] **Step 1: pgTAP 090.**
  - The worked example: Ada (C, A, B, A, B) and Tunde (A, A, C, C, A) = **63**, and `compat_why` = `{kids}`.
  - Identical answers = 100. A half overlap (Tunde answered only faith and kids) = (12.5 + 25) / 50 = 75. No overlap → null.
  - Dealbreaker: Uche answers faith A and marks it a dealbreaker; Bayo answers faith B (A–B fit 0) → they're not in each other's deck, and `like_user` → P0002. Chidi answers faith C (A–C fit 0.5) → still shown.
  - `save_values` with 4 answers → 23514; with key 'Z' → 23514.
  - Members read only their own answers; Bayo reads 0 of Ada's.
  - Members can't call `compatibility` (42501); `my_compat` works for a visible target and returns null for an invisible one.
  - Finishing onboarding without values → 23514 with the message; un-pausing without values → lives.
  - Update earlier finish-setup tests (020, 030, 060, 077) with 5 answers, as was done for loves.
- [ ] **Step 2:** Run `pnpm db:test`. Expected: 090 fails.
- [ ] **Step 3:** Write the migration (seed exactly per `CONTENT_DRAFTS.md` §3).
- [ ] **Step 4:** Run `pnpm db:test`. Expected: PASS. `activateProfile` (e2e helper) gains 5 neutral answers (C, B, B, C, B). Commit.

### Task 2: The values step and Profile edit

**Files:** `src/lib/onboarding/steps.ts` (STEPS gains `"values"` after `"tastes"`), `tests/unit/onboarding/steps.test.ts` (10 steps), `src/lib/values/{data,actions}.ts`, `src/components/onboarding/ValuesForm.tsx`, `src/app/app/onboarding/values/page.tsx` + `sample/page.tsx`, `src/app/app/(tabs)/profile/values/page.tsx`, `src/lib/tastes/actions.ts` (tastes → `/onboarding/values`), `src/content/app.json` (`onboarding.steps.values`), `tests/e2e/values-sample.spec.ts`, `tests/e2e/onboarding.spec.ts`

**Interfaces:**
- `loadValues(supabase): Promise<{ id: number; text: string; options: { key: string; label: string }[] }[]>`
- `loadMyValues(supabase, uid)`
- `saveValues(_prev, form): Promise<{ error?: string }>` with fields `q<id>` and `deal<id>`, plus `next` = `onboarding` | `profile`
- `ValuesForm` shows one card per question: answers as large radio stickers, and a "This is a dealbreaker for me" switch. Continue is disabled until all 5 are answered.
- The sample list comes from a generated `src/lib/values/sample.ts`, kept equal to the migration by a unit test (like tastes).

- [ ] Unit (steps: 10, `nextStep("tastes") === "values"`, `nextStep("values") === "voice"`; sample-equals-migration) → RED → implement → GREEN.
- [ ] Local e2e on the preview (signed in as someone still onboarding): Continue waits for 5 answers; the dealbreaker switch toggles; axe; screenshots. CI onboarding e2e answers the step. Commit.

### Task 3: About me and My Type

**Files:** `supabase/migrations/20261203000002_traits.sql`, `supabase/tests/091_traits.test.sql`, `src/lib/traits/{lists,data,actions}.ts`, `src/components/profile/TraitsForm.tsx`, `src/app/app/(tabs)/profile/traits/page.tsx` + `sample`, `src/components/profile/ProfileScrapbook.tsx` + `FullProfile.tsx` (About me stickers: height, style, personality), `src/lib/profile/data.ts`, `src/components/discover/Nudge.tsx` (Discover nudge for values, if missing, and for About me / My Type), `tests/e2e/traits-sample.spec.ts`

**Interfaces:**
- `profile_traits(user_id pk → profiles cascade, height text, build text, style text, personality text[] ≤3)`, readable only by its owner.
- `public_traits(pid uuid) returns table(height, style, personality)` (definer; visible profiles or self).
- `my_type(user_id pk, heights text[], builds text[], styles text[], personalities text[], loves text[])`, owner only.
- `save_traits(t jsonb)` and `save_my_type(t jsonb)` validate against the lists (`traitKeys` in `lists.ts` and SQL check constraints).
- `fits_type(viewer uuid, target uuid) returns boolean`: false when the viewer has no type; otherwise every non-empty category matches the target's traits, and loves overlap the target's loves.
- Trait keys are slugs (`h160_170`, `slim`, `afro_native`, `calm`…); labels are in `app.json` (`traits.*`) from `CONTENT_DRAFTS.md` §4.

- [ ] pgTAP 091:
  - Others can't read `profile_traits` or `my_type`; `public_traits` gives height, style and personality but never build; personality is capped at 3.
  - `fits_type` true or false cases, including an empty category ignored and loves overlap.
  - Invalid keys → 23514.
- [ ] RED → migration → GREEN.
- [ ] UI and e2e: the preview editor; About me stickers on the profile sample (no build); the Discover nudge on the deck preview. Commit.

### Task 4: The deck shows %, why, type, and orders by them ⭐

**Files:** `supabase/migrations/20261203000003_deck_v2.sql`, `supabase/tests/092_deck_v2.test.sql`, `src/lib/discover/deck.ts` (`DeckCard` gains `compat: number | null; why: string[]; yourType: boolean; superLike: boolean`), `DeckCard.tsx`, `FullProfile` / `ProfileSheet` (compat line), `src/components/discover/sample`, `tests/e2e/discover-sample.spec.ts`

**Interfaces:** `discover_deck(p_limit, p_only)` is re-created (drop and recreate) to return the earlier columns plus `compat int, why text[], your_type boolean, super_liked boolean`, and to leave out today's Top Picks. Order:
1. received Super Likes (newest first);
2. note-likes (newest first);
3. then `coalesce(trip,120) + shuffle − (your_type ? 20 : 0) − (coalesce(compat,50) − 50) / 5`;
4. then `id`.

- [ ] pgTAP 092:
  - Of two otherwise equal people, the one 100% compatible comes before the 0% one.
  - A type fit comes before a non-fit at the same distance.
  - A Super Like comes before a note-like.
  - Today's Top Picks aren't in the deck.
- [ ] UI:
  - A "82% compatible" sticker (golden hour) on the card when there's a %.
  - A "Your type" badge.
  - A "⭐ Super Liked you" sticker.
  - The full profile shows the % and "You agree on kids and family".
- [ ] Sample e2e checks each sticker shows, and doesn't show when null. Commit.

### Task 5: Super Like ⭐

**Files:** `supabase/migrations/20261203000004_super_like.sql`, `supabase/tests/093_super_like.test.sql`, `src/lib/discover/actions.ts` (`superLikeAction(id, note?)`), `SwipeControls.tsx` (⭐ button), `Deck.tsx` (↑ key, `DeckActions.superLike`), `ProfileSheet.tsx` (Super Like button), `NoteSheet.tsx` (super mode), `SampleDeck`

**Interfaces:**
- `swipes.super boolean default false`.
- `daily_usage.super_likes int default 0`.
- `super_like_user(target uuid, note text default null) returns jsonb {matched, match_id}`:
  - raises P0001 after 1 per Lagos day;
  - raises P0002 if not a candidate or already swiped;
  - takes the same pair lock as `like_user`;
  - a like back from the other person makes a match.
- `like_user` treats a super swipe as a like for matching.
- `SwipeResult` gains `superLimit?: true`.

- [ ] pgTAP 093:
  - 1 a day; the 2nd → P0001; the next Lagos day works.
  - Works after 50 plain likes.
  - The receiver's deck has the person first with `super_liked`.
  - A like back from the receiver makes a match.
  - A Super Like on someone already liked → P0002.
- [ ] UI:
  - ⭐ between Pass and Like, with a "⭐ Super Like {name}" label.
  - ↑ key.
  - A limit message ("Your free Super Like comes back at midnight").
- [ ] Sample e2e: ⭐ removes the card; ↑ works; no server calls. Commit.

### Task 6: Top Picks ⭐

**Files:** `supabase/migrations/20261203000005_top_picks.sql`, `supabase/tests/094_top_picks.test.sql`, `src/lib/discover/picks.ts`, `src/components/discover/TopPicks.tsx`, `src/app/app/(tabs)/discover/page.tsx`, sample

**Interfaces:**
- `top_picks(viewer uuid, day date, target uuid, position int, pk(viewer, day, target))`, server/definer only.
- `my_top_picks() returns setof (same columns as discover_deck)`:
  - On the first call of the Lagos day it fills the set: the top N candidates by `coalesce(compat, -1) desc`, then trip, then shuffle. N = 10 on Friday (Lagos), otherwise 5.
  - It returns today's picks that are still candidates (not swiped since), in order.

- [ ] pgTAP 094:
  - 5 on a Wednesday, 10 on a Friday (with `app_now()`).
  - The same set on a second call the same day.
  - A new set the next day.
  - Most compatible first.
  - A swiped pick leaves the board.
  - Picks never appear in `discover_deck`.
- [ ] UI: a "Top Picks for you" board of small taped polaroids above the deck (a scroll row on phones, a grid on PC). Tapping one opens the full profile sheet with Pass / Note / ⭐ / Like. Hidden when empty. Sample e2e + screenshot. Commit.

### Task 7: Game cards for quiet chats

**Files:** `src/lib/chats/games.ts`, `tests/unit/chats/games.test.ts`, `src/components/chats/QuietCard.tsx`, `ChatThread.tsx`, `src/content/app.json` (`chats.games`: the prompts from `CONTENT_DRAFTS.md` §5, Friday themes excluded), chat preview (a sample "quiet" thread at `/chats/sample-quiet`)

**Interfaces:**
- `isQuiet(lastAt: string | null, now: Date): boolean` (true when there's a message and it's ≥ 24 h old).
- `gameFor(matchId: string, day: string, offset = 0): string` (a stable daily pick; offset for "Another one").

- [ ] Unit: `isQuiet` (23h59 false, 24h true, null false); `gameFor` is stable for the same day, different on another day or with an offset, and always from the list.
- [ ] RED → implement → GREEN.
- [ ] Sample e2e: the quiet thread shows the card; "Send it" fills the box (no send); "Another one" changes the prompt; the card goes once a message is sent. Commit.

### Task 8: Wrap-up

- [ ] Docs:
  - `HOW_AMOR_WORKS.md`: a section on better matching, onboarding now 10 steps, test counts.
  - `ARCHITECTURE.md`: the new tables.
  - `THREAT_MODEL.md`: values and traits privacy.
  - `CONTENT_DRAFTS.md`: mark what's in use.
  - `PLAN.md`.
- [ ] Screenshots at 360 / 390 / 1440.
- [ ] CI green.
- [ ] Whole-branch review with a fresh reviewer; fix Critical/Important findings RED → GREEN.
- [ ] Report to the owner with screenshots, and ask before applying migrations live.
