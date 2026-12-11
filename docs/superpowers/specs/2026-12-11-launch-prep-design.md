# Launch prep (soft launch) — design

Status: approved by the owner, 2026-12-11 ("yes go ahead, use placeholders for now").

## Why
Amor is ready to soft-launch to the few people who know about it. Sign-up stays open to anyone (email + code, no
invite codes). NIN verification isn't built yet (it needs Dojah), so the switch stays off and nothing may claim
otherwise. The owner shared a "20 things so your site doesn't get sued" checklist; this phase closes every gap it
found, plus the tidy-ups left from 7A/7B and the chat/moderation security review on the launch checklist.
Passport (Nigerians abroad) is deferred.

## Goals
1. **Honest claims:** no page or screen says members are NIN-verified, that names/ages come from a verified ID, or
   that mixers are for "verified members". Verification is described as "coming soon". A test fails if the old
   claims come back while verification is off.
2. **Legal pages that match the app:** Privacy (email not phone; push; report copies; Paystack; OpenFreeMap; date
   plans; "Tell a friend"; Supabase hosting; rights incl. data download), Terms (no passport; refunds as decided:
   only when Amor cancels, or within 48 h of a date/time/venue change; Plus cancel rules), a new **Refund policy**
   page and a new **Cookie policy** page (sign-in cookies only, no tracking, so no banner). Linked from the footer.
3. **Business details** in one place (`site.json` → `business`) with clearly marked placeholders: company name,
   CAC number, address, contact emails. Used by every legal page and the footer. Launch checklist: replace them.
4. **Form consent:** a one-line notice under the sign-in email box linking Terms and Privacy.
5. **Download my data:** Settings → "Download my data" returns a JSON file of the member's own data (profile,
   prompts, loves, values, traits, likes/passes they made, matches, their own messages, date plans, tickets,
   payments, Plus, reports they filed, blocks, notification settings; photo/voice as file names). Built on a
   member-only database function.
6. **Images:** the two homepage photos (unknown origin) are replaced by Amor's own illustrations; every
   meaningful image has alt text; `public/samples/CREDITS.md` records where each comes from.
7. **Tidy-ups (7A/7B deferred minors):** /city only lets a "Somewhere else" member join the city they typed or an
   open city; approving a move re-checks the member (active/paused, still in the from-city); Plan a Date refuses a
   spot outside the pair's shared city; reopening a city returns false instead of erroring; moderators don't see
   admin-only links; Move city shows the right message for a second request and refreshes after a failed cancel;
   the Moves queue drops items another staff member already decided; duplicate spots removed; ₦6,000 comes from
   the database; Likes you shows an error (not "no likes") when it fails to load; a pgTAP check for the 1-day
   Plus reminder.
8. **Security review** of chats and moderation by a fresh reviewer; Critical/Important findings fixed with tests.

## Non-goals
NIN verification itself; Passport; invite codes; going live (separate, step by step with the owner's approval);
a lawyer's review (stays on the checklist — Claude is not a lawyer).

## Approach
One sensible way: content changes in `site.json`/`app.json` guarded by a unit test; new pages follow the existing
`(site)/privacy` pattern; data export is one security-definer function returning JSONB for `auth.uid()` only, served
by an authenticated route handler as a download. Each fix lands with a test that fails first.
