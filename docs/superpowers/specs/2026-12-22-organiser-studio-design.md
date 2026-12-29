# Staff shortcuts + Organiser Studio: design

Date: 2026-12-22. Asked by the owner after logging in as an admin.

## Why

- The owner, as an admin, found Settings' staff card offers only "Reports", and the staff area has no way back to
  the dating app. Staff should reach every page they're allowed from Settings, and get back in one tap.
- Organisers are the people who bring real-world events (and so real dates) to Amor. Today they apply and then hear
  nothing; they work from a single page inside the dating app; and an event is a plain text card. The owner wants
  organisers to feel looked after: told the decision, given their own space, and able to make an event look
  appealing (a custom poster and a trailer).

Success: an admin moves between staff pages and the app without hunting; an applicant learns the decision without
reopening the page; an approved organiser publishes an event with a poster and trailer that members see on
What's on once staff have checked them.

## Goals

1. **Settings → staff card** lists every staff page the person may open:
   - moderators and admins: Reports, Appeals, City moves;
   - admins also: Organisers, Mixers, Cities, Event media (new, below);
   - admins and venue admins: Date spots (moved into this card; the separate Date spots card goes).
2. **Staff area header** gets a "← Back to Amor" link (to `/discover`), first in the header, on every staff page
   (`/moderation/**`, `/venues`).
3. **Organisers are told the decision**:
   - a push notification when an admin approves or declines (new kind `organiser_decision`; always sent, like other
     account notices, when the person has notifications on);
   - an in-app card on the next visit (Discover for members; Studio/apply page for non-members) showing the decision,
     and the reason when declined, with "Got it" to dismiss (stored, shown once);
   - the same for **removal** (reason shown).
4. **Organiser Studio** (`/studio`), a space of its own:
   - its own plain header like the staff area (Amor logo, "Studio", "← Back to Amor"), no dating tabs;
   - only approved organisers see Studio; anyone else at `/studio` sees the **apply page** (the current application
     form, plus their pending / declined / removed status);
   - Studio home: "My events" (upcoming first, then past), each with status chips (Live, Media waiting for check,
     Media declined, Cancelled), and a big "New event" button;
   - each event: Edit, Check-in poster & code (the existing printable sign), New code, Cancel, and after the event
     the check-in count (unchanged rules).
   - `/organise` redirects to `/studio` (old links keep working).
   - Settings shows "Run events on Amor" (to `/studio`) to everyone as today; approved organisers see "Organiser
     Studio" instead.
5. **Richer event creation**, a step-by-step sheet (like the date plan sheet):
   1. **Basics:** name (≤80), category (Party, Games night, Brunch, Talk, Speed dating, Outdoors, Other), area
      (any city), venue (≤80), start and end (existing rules: within 90 days, ≤18 hours).
   2. **Look:** custom poster (photo, cropped 4:5, stored as WebP, location data stripped, ≤10 MB in) and an
      optional trailer (MP4/MOV, ≤30 s, ≤40 MB, checked and cleaned by the existing clip checker). Both optional.
   3. **Details:** description (≤1,000, was 300), price ("Free" or ₦ amount, whole naira ≤ 1,000,000), ticket/info
      link (https, as today), dress code (≤60, optional), age range (min 18, max ≤ 99, min ≤ max, optional),
      capacity (1–10,000, optional; shown as information only, not enforced).
   4. **Preview:** the event exactly as members will see it, then **Publish** (or **Save changes**).
   Editing follows today's rules (no edits once check-in opens).
6. **Media check by staff before it shows** (owner's choice):
   - an event goes live at once with a plain card (category colour + name); its poster/trailer show only once
     approved;
   - new or replaced media sets that item to **waiting**; staff see it in **Event media** (`/moderation/media`,
     admins and moderators) with Approve / Decline (reason required);
   - the organiser sees the state per item in Studio; a decline sends a push and shows the reason; they can upload a
     new one (back to waiting);
   - every decision is logged (who, when, reason) in the existing organiser log.
7. **What's on** (`/events`) shows the approved poster on each card (plain card otherwise), category, price, area and
   time; the event page plays the approved trailer (muted autoplay off, tap to play), with the extra details.

8. **Keeping media (Claude's call):** posters and trailers are deleted 30 days after the event ends, at once when the
   event is cancelled, and with the account when it's erased; the data export lists the organiser's events and media.

## Non-goals

- No ticket selling for organiser events (the link goes to their own ticketing; Amor's own paid events stay
  "mixers").
- No guest lists or who's going (privacy rules unchanged: organisers never see who checked in).
- No changes to mixers.
- Capacity is not enforced.

## Anti-goals (a failure even if it works)

- Unchecked media visible to members, even briefly, or reachable by guessing a URL.
- Media keeping location data or other metadata.
- A decline that leaves the organiser not knowing why.
- Staff pages reachable by non-staff, or Studio by non-organisers.

## Constraints

- Next.js 16 app on Vercel, Supabase (RLS, security-definer functions); all limits enforced in the database, the
  screens only mirror them.
- Media in a **new private bucket `event-media`**; reads only through short-lived signed URLs handed out by the
  server: to the organiser and staff always, to members only when approved and the event is live.
- Reuse the existing photo cleaner (EXIF strip, WebP) and clip checker (MP4/MOV, length, cleaning), with the trailer
  limit at 30 s and 40 MB.
- Test-first; pgTAP for every database rule; Playwright + axe at 360, 390, 1440; previews (`/studio/sample`,
  `/moderation/media/sample`) that save nothing; website untouched except docs.
- Live database changes need the owner's go-ahead (asked at the end of the build).

## Approaches considered

- **A. New private bucket + signed URLs, reusing the photo/clip pipeline (chosen).** Same safety as profile media;
  unapproved media is never reachable. Costs a little server work per page view (signing URLs).
- **B. Public bucket.** Simpler and cacheable, but unchecked media would be reachable by URL: breaks the anti-goal.
- **C. Trailer as a YouTube/Instagram link.** No storage cost, but no checking, no control, and it pulls members
  off Amor. Rejected.
- For Studio itself: **its own area with its own header (chosen)** versus a sixth tab in the dating app (organisers
  may not have a dating profile, so a tab doesn't fit).

## Decided by the owner

- Staff approve posters and trailers before members see them.
- Everything else above is Claude's proposal (approved together with this document).

## Left to the builder

- Exact copy, colours of category cards, icons.
- How the step sheet is split into components.
- Storage paths and function names.
