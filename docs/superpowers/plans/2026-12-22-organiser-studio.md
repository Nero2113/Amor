# Staff shortcuts + Organiser Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Staff reach every staff page from Settings and get back to Amor in one tap; organisers are told
decisions, work in their own Studio, and publish richer events with a poster and trailer that staff approve first.

**Architecture:** Database rules in new migrations (`20261222000016…19`), each with pgTAP tests; server actions in
`src/lib/studio/*` reuse the photo cleaner and clip checker; the screens move from `/organise` to a new `/studio`
area with its own header; staff get `/moderation/media`.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4, Supabase (RLS, security-definer functions, Storage),
sharp, Vitest, Playwright + axe, pgTAP.

**Spec:** `docs/superpowers/specs/2026-12-22-organiser-studio-design.md`

## Global Constraints

- Categories, exactly: `party`, `games`, `brunch`, `talk`, `speed_dating`, `outdoors`, `other` (labels "Party",
  "Games night", "Brunch", "Talk", "Speed dating", "Outdoors", "Other").
- Name ≤80, venue ≤80, description ≤1,000, dress code ≤60, price whole naira 0–1,000,000 (0 = "Free"),
  age min ≥18, age max ≤99, min ≤ max, capacity 1–10,000 (optional, not enforced), link https ≤300.
- Poster: photo in, ≤10 MB, stored WebP, 4:5 (centre crop, 1080×1350 max), all metadata stripped.
- Trailer: MP4/MOV, ≤30 s, ≤40 MB, cleaned by `cleanVideo`.
- Media visible to members only when approved AND event live; signed URLs (1 hour) only.
- Media deleted 30 days after the event ends, at once on cancel, and with the account.
- All copy in `src/content/app.json`; every screen tested at 360, 390, 1440 with axe.
- Live database changes only with the owner's go-ahead.

## Review Focus

1. Organiser replaces an approved poster → old one must stop showing at once; new one waits. (Task 4 pgTAP)
2. Event cancelled while media waits → media gone from the staff queue and storage. (Task 4 pgTAP + job)
3. A non-organiser or another organiser calls the upload or media functions → refused. (Task 4/5)
4. Removed organiser opens `/studio` → apply page with the removal reason, no events. (Task 6 e2e)
5. Decision notice shown once: "Got it" hides it for good, a later new decision shows again. (Task 2 pgTAP)

---

### Task 1: Staff shortcuts in Settings + "Back to Amor"

**Files:** Modify `src/app/app/(tabs)/settings/page.tsx`, `src/app/app/moderation/layout.tsx`,
`src/app/app/venues/layout.tsx`, `src/content/app.json`; Create `src/components/settings/StaffCard.tsx`;
Test `tests/e2e/staff-shortcuts.spec.ts`.

**Interfaces:** Produces `StaffCard({ staff, admin, venues }: { staff: boolean; admin: boolean; venues: boolean })`.

- [ ] Write e2e (preview `/settings/sample?staff=admin` and `/moderation/sample`): staff card links Reports
  `/moderation`, Appeals `/moderation/appeals`, City moves `/moderation/moves`, Organisers, Mixers, Cities,
  Event media `/moderation/media`, Date spots `/venues`; moderator variant (`?staff=moderator`) has no admin links;
  staff header has link "Back to Amor" → `/discover`. Run: fails.
- [ ] Build: Settings calls `i_am_admin` too; StaffCard replaces the moderation and venues cards; header link
  first in both staff layouts. Run e2e + axe at 3 widths: pass. Commit.

### Task 2: Organiser decision notice (database + push + card)

**Files:** Create `supabase/migrations/20261222000016_organiser_notice.sql`, `supabase/tests/155_organiser_notice.sql`,
`src/components/studio/DecisionNotice.tsx`; Modify `src/lib/push/core.ts`, `src/lib/moderation/organisers.ts`,
`src/lib/organise/actions.ts`, `src/app/app/(tabs)/discover/page.tsx`.

**Interfaces:** `organisers.notice_seen_at timestamptz`; `my_organiser()` returns `(status, reason, decided_at,
notice_unseen boolean)` where unseen = status in (approved, declined, removed) and (seen is null or seen < decided_at);
`seen_organiser_notice() returns void`; NotifyKind `organiser_decision` (pref null; also `event_media`, pref null).

- [ ] pgTAP: unseen after decide; `seen_organiser_notice()` clears it; a later removal makes it unseen again; pending
  never unseen; another user can't read it. Run: fails. Migration. Run: passes.
- [ ] Push sent in decide/remove actions (`notify(userId, "organiser_decision", {title, body, url: "/studio"})`),
  vitest for the payload builder `decisionPush(status, reason)`. DecisionNotice card on Discover (members) and Studio.
  Commit.

### Task 3: Richer event fields (database)

**Files:** Create `supabase/migrations/20261222000017_event_details.sql`, `supabase/tests/156_event_details.sql`.

**Interfaces:** `events` adds `category text not null default 'other'`, `price_naira int`, `dress_code text`,
`age_min int`, `age_max int`, `capacity int`; description check → 1,000. `organiser_save_event(p_event, p)` accepts
these keys (validates per Global Constraints, raises 23514). `organiser_events()` and `whats_on()` return them.

- [ ] pgTAP: valid full event saves; each bound rejected (description 1001, price -1 / 1,000,001, age 17, min>max,
  capacity 0 / 10,001, dress code 61, unknown category); old 7-key payload still saves (defaults). Fails → migrate →
  passes. Commit.

### Task 4: Event media (database + storage + retention)

**Files:** Create `supabase/migrations/20261222000018_event_media.sql`, `supabase/tests/157_event_media.sql`.

**Interfaces:**
- bucket `event-media` private (webp, mp4, quicktime; 41,943,040 bytes);
- table `event_media(id uuid, event_id uuid fk cascade, kind text poster|trailer, storage_path text, status text
  waiting|approved|declined, reason text, decided_by uuid, decided_at, created_at)`, unique (event_id, kind); RLS on,
  no direct access;
- `organiser_set_media(p_event uuid, p_kind text, p_path text) returns text` (old path to delete, or null): own live
  event only, path must start `{uid}/`; replaces row, status waiting;
- `organiser_media(p_event uuid)` → kind, status, reason, storage_path (own event);
- `admin_media_queue()` (staff) → waiting items with event name, organiser name, kind, path;
- `admin_decide_media(p_id uuid, p_approve bool, p_reason text) returns uuid` (organiser id; reason required on
  decline; logged to organiser_log);
- `event_media_paths(p_ids uuid[])` → approved paths for live events (used by What's on);
- `expired_event_media() returns setof text` (service role): deletes rows for events cancelled or ended >30 days and
  returns their paths; cancel also deletes via the same function.

- [ ] pgTAP: another organiser can't set/see; replace resets to waiting and returns old path; moderator approves;
  decline needs reason; waiting/declined not returned by `event_media_paths`; cancelled event's media returned by
  `expired_event_media`; ended 31 days returned, ended 29 not. Fails → migrate → passes. Commit.

### Task 5: Upload actions (poster + trailer)

**Files:** Create `src/lib/studio/media.ts`, `src/lib/studio/poster.ts`, tests `src/lib/studio/poster.test.ts`,
`src/lib/studio/media.test.ts`; Modify `src/lib/photos/video.ts` (only if `maxSeconds` needs exporting), the jobs
route that runs `amor-erase-accounts` (adds `expired_event_media` file removal).

**Interfaces:** `processPoster(input: Buffer): Promise<{data: Buffer; contentType: "image/webp"}>` (4:5 centre
crop, ≤1080×1350, metadata stripped, ≤10 MB in); `uploadPoster(eventId: string, form: FormData)`;
`startTrailer(eventId: string, size: number): Promise<{path?; token?; error?}>`;
`finishTrailer(eventId: string, incoming: string)`; all return `{ media?: EventMedia[]; error?: string }`;
`mediaUrls(paths: string[]): Promise<Record<string,string>>` (1-hour signed).

- [ ] Vitest: poster output is 4:5 WebP with no EXIF; >10 MB refused; trailer 31 s refused (`inspectVideo` with
  `maxSeconds: 30`); incoming path must be `{uid}/incoming/…`. Fails → build → passes. Commit.

### Task 6: Organiser Studio

**Files:** Create `src/app/app/studio/layout.tsx`, `page.tsx`, `sample/page.tsx`, `src/components/studio/*`
(StudioHome, EventSheet with steps Basics/Look/Details/Preview, ApplyPage moved from Organise.tsx); Modify
`src/app/app/organise/page.tsx` (redirect `/studio`), Settings organise card label, `src/lib/organise/*` types/actions
for the new fields; Test `tests/e2e/studio.spec.ts` (replaces organise e2e).

- [ ] E2e on `/studio/sample` (+ `?as=applicant|pending|declined|removed`): header "Back to Amor"; My events with
  status chips; New event walks 4 steps, preview shows category, price "Free"/₦, poster "Waiting for a check";
  declined shows reason; removed shows apply page with reason. Fails → build → passes at 3 widths with axe. Commit.

### Task 7: Staff Event media page

**Files:** Create `src/app/app/moderation/media/page.tsx`, `sample/page.tsx`, `src/components/moderation/MediaQueue.tsx`,
`src/lib/moderation/media.ts`; Modify moderation nav (link for staff); Test `tests/e2e/media-queue.spec.ts`.

- [ ] E2e on sample: poster and trailer shown, Approve removes item, Decline needs a reason. Push `event_media` to the
  organiser on decline. Fails → build → passes. Commit.

### Task 8: What's on shows posters, trailers and details

**Files:** Modify `src/lib/events/data.ts`, `src/lib/events/types.ts`, `src/components/events/WhatsOn.tsx`,
`src/components/events/sample.ts`; Test `tests/e2e/events.spec.ts`.

- [ ] E2e on `/events/sample`: card with poster shows image; card without shows category colour; "More" opens
  details with price, dress code, ages, capacity and a trailer player. Fails → build → passes. Commit.

### Task 9: Docs, data export, full suites, live

- [ ] Data export includes events + media list; HOW_AMOR_WORKS, ADMIN_GUIDE (Event media), LAUNCH_CHECKLIST.
- [ ] Full pgTAP, vitest, e2e preview suites; push; CI green; ask owner before applying migrations live.
