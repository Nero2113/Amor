# Phase 6C addition: mixer descriptions and pictures — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admins give each mixer a short and a long description and up to 6 pictures; members see the cover and short line in What's on and the pictures and long description on the mixer page.

**Architecture:** New columns on `mixers`, a `mixer_photos` table and a private `mixer-photos` bucket (no member storage policies). Admin functions add, remove and reorder photo rows; the server action processes the file with `processPhoto`, uploads with the service role after the database confirms the caller is an admin, and deletes the file if the row can't be added. Members read photo paths through `mixer_photos()`; the server signs 1-hour links with the service role.

**Tech Stack:** as Phase 6C; `sharp` via `src/lib/photos/process.ts`.

**Spec:** `docs/superpowers/specs/2026-12-07-phase-6c-payments-mixers-design.md` (section "Addition (owner, 2026-12-07)").

## Global Constraints

- Short description ≤ 120 characters; long description ≤ 2,000 (newlines kept, shown as paragraphs); at most 6 pictures per mixer, WebP after processing, ≤ 5 MB stored.
- Only admins upload, remove or reorder; only members who can see people (and admins) get picture links; pictures of a cancelled or ended mixer aren't listed to members.
- Editor note: "Use venue, food and décor shots. Only include people who have agreed." Previews use scenery only.
- Screens 360 / 390 / 1440, axe, no sideways scroll, copy in `app.json`. Live database untouched.

## Review Focus

1. **A seventh picture** → refused, and its uploaded file deleted (Task 1 pgTAP + Task 2 code).
2. **A member or moderator calling the photo admin functions** → 42501 (Task 1 pgTAP).
3. **Reordering with someone else's or a missing photo id** → refused, nothing changes (Task 1 pgTAP).
4. **A 121-character short description or 2,001-character long one** → 23514 (Task 1 pgTAP).
5. **A member of another city or a paused member** → no picture links (Task 1 pgTAP: `mixer_photos` empty).

---

### Task 1: Descriptions and pictures (database) ⭐

**Files:** Create `supabase/migrations/20261207000006_mixer_details.sql`; Test `supabase/tests/117_mixer_details.test.sql`

**Interfaces — produces:**
- `mixers.short_description text` (≤ 120); `mixers.description` check widened to ≤ 2,000.
- `mixer_photos(id, mixer_id cascade, storage_path text unique, width int, height int, position int, created_at)`; bucket `mixer-photos` (private, 5 MB, image/webp).
- `admin_add_mixer_photo(p_mixer uuid, p_path text, p_width int, p_height int) returns uuid` (admin; P0001 when 6 exist; path must start with `{mixer}/`); `admin_remove_mixer_photo(p_photo uuid) returns text` (the path); `admin_order_mixer_photos(p_mixer uuid, p_ids uuid[])` (exactly the mixer's photo ids, else P0002).
- `mixer_photos(p_mixer uuid) returns table(id, storage_path, width, height)` (members who can see people, mixer live, in their city; admins always), ordered.
- `admin_save_mixer` reads `p.short_description`; `mixers_on()` adds `short_description, description, cover_path` (drop and recreate); `admin_mixer()` adds `short_description` and `photos`.

- [ ] **Step 1: Failing pgTAP 117 (plan 12):** save with short/long descriptions; 121 chars → 23514; 2,001 → 23514; `mixers_on` shows the short description and the cover path (first by position); add 6 photos, a 7th → P0001; a moderator adding → 42501; reorder puts the third first (cover changes); reorder with a foreign id → P0002; remove returns the path; a paused member gets no `mixer_photos`; an active Lagos member gets them in order.
- [ ] **Step 2: Run** `pnpm -s db:test` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): mixer descriptions and pictures`.

### Task 2: Editor, What's on and the mixer page

**Files:** Modify `src/lib/mixers/{types,data,admin-actions}.ts`, `src/components/moderation/MixerAdmin.tsx` (descriptions + a picture manager: upload, move earlier, remove), `src/components/events/WhatsOn.tsx` (cover + short line), `src/components/mixers/MixerPage.tsx` (polaroid strip + long description), the samples and pages; copy `app.mixers.*`, `moderation.mixers.form.*`; Test `tests/e2e/mixers-sample.spec.ts`, `tests/e2e/mixers-admin-sample.spec.ts`

**Interfaces — produces:** `addMixerPhotoAction(mixerId: string, form: FormData): Promise<{ photos?: MixerPhoto[]; error?: string }>`, `removeMixerPhotoAction(photoId)`, `orderMixerPhotosAction(mixerId, ids)`; `MixerPhoto = { id; url; width; height }`; `MixerSummary` gains `shortDescription: string | null`, `description: string | null`, `coverUrl: string | null`, `photos: MixerPhoto[]`.

- [ ] **Step 1: Failing e2e (preview):** What's on mixer card shows the cover image (alt = mixer name) and the short line; the mixer page shows the pictures strip (3 images) and the long description as paragraphs; the editor has the short (maxlength 120) and long (maxlength 2000) fields, the faces note, and a picture list where "Move earlier" reorders and "Remove" removes; axe clean at 360/390/1440, no sideways scroll.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** (upload: admin check via `admin_mixer`, `processPhoto`, upload with the admin client to `{mixer}/{uuid}.webp`, then `admin_add_mixer_photo`; delete the file if that fails).
- [ ] **Step 4: Run** at all sizes — Expected: PASS.
- [ ] **Step 5: Commit** `feat: mixer descriptions and pictures in the editor, What's on and the mixer page`.

### Task 3: Docs, prototype, CI, review

- [ ] Docs: HOW_AMOR_WORKS 5j, ARCHITECTURE (`mixer_photos`, bucket), LAUNCH_CHECKLIST (migration `20261207000006`).
- [ ] Prototype recapture and republish; `pnpm -s test && pnpm -s db:test && pnpm -s lint && pnpm -s format:check`; CI green.
- [ ] Fresh review of this addition, one fix pass, report to the owner.
