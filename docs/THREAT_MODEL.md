# Amor — Threat Model

> Status: **Draft for approval (Phase 0)**. Method: STRIDE + abuse cases, written by hand (no `claude-security:threat-model` skill is available). A `claude-security` code scan runs at the end of Phases 2, 4, 6, 7 and 8 against the real code.

## What we protect (most → least sensitive)
1. **Identity data:** NIN-linked results, date of birth, legal name, temporary selfies/passport images (biometric = NDPA *sensitive personal data*)
2. **Safety of people meeting in person:** whereabouts, date plans, share-my-date details
3. **Private chats and voice notes**
4. **Payment records** and entitlements
5. **Admin/moderator powers** (ban, view identity data)

## Attackers we expect
Romance scammers ("send me ₦20k"), catfish, stalkers/ex-partners, harassers, bots/mass-likers, fraudsters faking payments, curious or malicious insiders (moderators), outside attackers after the identity database.

## Threats and defences

| # | Threat | How it could happen | Defences | Phase |
|---|---|---|---|---|
| T-01 | **Identity data leak** | DB breach, leaked backup, over-broad query | No raw NIN stored (keyed HMAC only, pepper kept outside the DB). Selfies deleted after verification (≤7 days if under review). `identity_verifications` unreadable by users. Moderator views go through an audited function only. EU region with encryption at rest. | 2 |
| T-02 | **Bypassing the verification gate** | Calling the Supabase API directly while unverified | RLS on every people-facing table checks `is_active_verified()`. pgTAP + API tests (⭐). | 2 |
| T-03 | **Fake / duplicate accounts** | Reusing a NIN, someone else's NIN, photo spoofing | Dojah liveness + face match. Unique NIN hash. Banned hash list. 3 attempts/day. Phone OTP. | 2 |
| T-04 | **Catfish photo swap after onboarding** | User replaces the main photo with someone else's | *Owner decided: no re-check after onboarding.* Mitigation: reports for "not the person in photos" are prioritised, and moderators can force re-verification. **Residual risk accepted.** | 2/4 |
| T-05 | **Forged Dojah result** | Attacker posts a fake "verified" to our webhook | Verify Dojah's signature/secret. Re-fetch the result from Dojah server-side. The browser can never set `verification_status`. | 2 |
| T-06 | **Romance / money scams** | Requests for money, bank details, gift cards, moving to WhatsApp | Automatic pattern warnings to the recipient (English). Report in one tap. Permanent NIN ban. Safety tips on the website. | 4 |
| T-07 | **Harassment / abusive messages** | Repeated unwanted messages, explicit content | Match-only chat. Two-way block. Report with chat context. Urgent 1h target. NIN ban. | 4 |
| T-08 | **Ban evasion** | Banned user signs up again | NIN hash on the banned list survives account deletion. New phone numbers don't help. | 2/4 |
| T-09 | **Stalking via location** | Inferring where someone is or lives | No GPS anywhere. Area-level only. Event check-ins store **no coordinates** (⭐ test), tags show for 14 days only, and only to verified co-attendees. Event codes are valid only during the event. | 6 |
| T-10 | **Event code abuse** | Code leaked online so people fake attendance | Codes expire when the event ends. Organiser can rotate the code. One check-in per user per event. Admin can remove check-ins. | 6 |
| T-11 | **Unsafe date, no one alerted** | User misses the check-in | *Owner decided: no automatic friend alert.* The friend has details via WhatsApp. The app checks in at the end time. **Residual risk accepted** and stated honestly in the UI ("Amor won't contact your friend"). | 6 |
| T-12 | **Chat/voice note data exposure** | Guessable storage URLs, cached files | Private buckets. Short-lived signed URLs only for match members. Blocked → access removed. | 4 |
| T-13 | **Payment fraud** | Fake success in the browser, forged/replayed webhooks | Credit only from Paystack webhooks with a valid HMAC-SHA512 signature. Re-verify the transaction via Paystack's API. Unique event id = exactly once (⭐). | 6/7 |
| T-14 | **Insider abuse** | A moderator snoops on identity data or chats | Role-based access. Moderators see chat context only for reported conversations. Every identity view logged. Appeals go to a different moderator. | 4 |
| T-15 | **Bots & mass-liking** | Scripts swiping everyone | 50 likes/day. OTP. Verification cost. Rate limits on functions. **Phase 3 (done):** likes, passes and rewinds only through `like_user` / `pass_user` / `rewind_pass` (no direct writes); 50 likes and 3 rewinds per Lagos day enforced in the same transaction (pgTAP, incl. the midnight boundary); repeated likes aren't counted; only people who could appear in your deck can be liked (`is_deck_candidate`). | 3 |
| T-16 | **Account takeover** | SIM swap, OTP brute force | Email codes: 6 digits, 10-minute expiry, Supabase per-IP verify limit (30 per 5 min), one send per 60s per address in the cloud. The pending email lives in an httpOnly cookie, not the URL. Notify on new device login **[Claude's call]**. Session revocation in Settings. | 2 |
| T-17 | **Malicious uploads** | Oversized/malformed images or audio, EXIF GPS in photos | Size/type limits. Re-encode images and **strip EXIF (removes GPS)**. Audio length limits. **Photos (done, phase 2):** the server decodes with a pixel cap (60 MP) and refuses non-photos, files under 300px and files over 15 MB. It re-encodes every photo to WebP (≤1600px) with all metadata removed (unit-tested, and checked in e2e on the stored file). The bucket is private, WebP only, 5 MB per file. Members write only to their own folder (storage RLS, pgTAP-tested). Server actions accept at most 6 MB. Reads go only through signed URLs that expire after 1 hour. **Voice intros (done, phase 2):** the server checks the file signature (WebM, Ogg or MP4 only), the length (at most 30 s) and the size (at most 600 KB). Storage is a private bucket that only accepts audio, members write only to their own folder (pgTAP-tested), and the same 1-hour signed URLs are used for reads. | 2/4 |
| T-18 | **NDPA non-compliance** | No consent, no erasure, no DPIA | Explicit biometric consent screen. 14-day erasure job. DPIA + legal review on the launch checklist. **Erasure (done, phase 2):** hide now, 14-day undo, then the daily job deletes files and the account; only a banned NIN hash is kept (pgTAP with `app_now()`, e2e with the job). The job needs a 32+ character secret, compared in constant time. | 2/8 |
| T-19 | **Secrets leakage** | Keys in git or the browser bundle | `.env` only, `.env.example` committed. Secret scanning in CI. Service keys only in Edge Functions. | 1 |
| T-21 | **Open redirect after sign-in** | Crafted `?next=//evil.example` link used for phishing | `safeNextPath` accepts only plain app paths (no other hosts, `//`, backslashes, encoded slashes or control characters); unit + browser tests. | 2 |
| T-22 | **Forged login cookie** | Hand-made cookie to reach member pages | The proxy uses `getClaims()`, which checks the token's signature; pages re-check before showing private data. Browser test with a forged cookie. | 2 |
| T-20 | **Minors** | Under-18 signs up | Age from verified DOB only. Urgent report category. | 2 |
| T-23 | **Location inference** | Working out where a member is from distances shown (trilateration, as shown against several dating apps in 2024); claiming a false area to reach people elsewhere | Area-level only: no GPS stored, trip times between area centres and rounded, no people on maps, area changes limited and logged (see `docs/research/LOCATION_AND_MAPS.md`) **Phase 3 (done):** cards show only the area and a trip time between neighbourhood centres, rounded to 5 min (10 over an hour); no coordinates stored; 'Use my location' runs on the phone only (e2e checks no request carries it). Area changes limited and logged: still to do. **Full profile (2026-11-30):** loves / can't-stands come from a fixed list (no free text to abuse) and are readable only under the same visibility rules as photos and prompts (pgTAP: paused members' and waitlisted viewers' reads return nothing). | 3 |
| T-24 | **Skipping onboarding rules / reading private profile fields** (found in the Phase 2 security review) | A member calling the database API directly to go onboarding → paused → active (skipping consent, prompts and photos), or reading other members' exact date of birth and deletion details | Fixed in `20261129000006_security_fixes.sql`: only the status changes the app offers are allowed; other members can read only the columns the app shows (name, gender, interests, city, area, status, verification); age comes from `person_age()`, which returns just the age and only for people you may see; your own private fields come from `my_profile()`. pgTAP tests failed before the fix and pass after. | 2 |

## Accepted residual risks (owner decisions)
- **Testing period only (2026-11-28): verification switched off** (`REQUIRE_VERIFICATION=false`) and email login instead of phone. During this period T-02, T-03, T-08 and T-20 are NOT mitigated (anyone with an email can join, age is self-declared). Acceptable only for closed testing with invited people; the switch must be on with Dojah live before public launch.
- T-04: no main-photo re-check after onboarding.
- T-11: no automatic friend alert on a missed check-in.
- Safety patterns are English-only, so Pidgin scam phrasing will be missed.
- Free tiers have no backups. **Must be resolved before any real user data.**
