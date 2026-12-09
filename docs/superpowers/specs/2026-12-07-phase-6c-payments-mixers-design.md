# Phase 6C: Payments and Amor mixers (design)

Sources: `docs/PRODUCT_SPEC.md` §8 (monthly mixers), §9 (Paystack), §10 (notifications), `docs/PLAN.md` Phase 6
items 5–6, `docs/THREAT_MODEL.md` T-13. Owner decisions 2026-12-07 are marked **(owner)**; everything else is
Claude's call and says so.

## Intent

Amor's own monthly in-person mixers, paid in naira through Paystack. Mixers are where members meet for
real, and the first money Amor makes. The payment core built here is reused by Amor Plus in Phase 7, so it
must be right: a payment counts only when Paystack's server confirms it, and exactly once.

Success:
- Staff create a mixer with its ticket classes and prices in a few minutes.
- A member buys a ticket on Paystack's page and sees it in Amor within seconds of paying.
- The last place can never be sold twice; a full class has a fair waitlist.
- VIPs can ask to sit with someone, and it only happens if that person says yes.
- Nobody can get a ticket without paying, or pay without getting a ticket (or their money back).

## Goals

1. **Mixers (staff).** Admins create, edit and cancel mixers: name, venue name and neighbourhood, start
   and end (like 6B events), a description, and **ticket classes**.
2. **Ticket classes (owner).** Each mixer has one or more classes (e.g. Standard, VIP). Each class has a
   name, a **price set per mixer (owner)**, a number of places (one shared number, or separate places for men
   and women: the optional gender balance), and a short list of benefits shown on the ticket. A price can
   change until the first ticket in that class is sold, then it's locked (Claude's call).
   - Standard: entry and name tag; "You were both at…" afterwards.
   - VIP: also reserved seating, early entry and the after-party (handled at the venue, only shown on the
     ticket), **see who's coming** and **"I'd like to sit with…"** (in the app).
   - Which perks a class has: the venue ones are free text; the two app perks are on/off per class.
3. **Who can buy (owner: option B).** Members who can see people (active, in a live city). While
   `REQUIRE_VERIFICATION` is off, any such member; when it's on, verified members only. One ticket per
   member per mixer.
4. **Buying (owner: approach A).** "Get a ticket" holds a place for **15 minutes** (Claude's call) and sends
   the member to **Paystack's checkout page** (card, transfer, USSD). They come back to the mixer page, which
   shows "Confirming your payment…" until the ticket is issued. If they don't pay within the hold, the
   place goes back.
5. **Waitlist.** When a class (or its men/women side) is full, members can join its waitlist. When a place
   frees up (an expired hold, an expired offer, a removed ticket), the next person gets a push and in-app
   offer and has **24 hours** to pay (Claude's call), then it moves on.
6. **Refunds (owner).** **No refunds**, except when **Amor cancels a mixer** (every paid ticket refunded
   through Paystack automatically, holders told) or **changes its date, time or venue** (holders may ask for a
   refund within 48 hours). See "Settled after the builder check".
7. **See who's coming and "I'd like to sit with…" (owner, with consent).**
   - Every ticket has a switch **"Show me to VIP guests"**, **off by default** (Claude's call).
   - VIPs see the ticket holders who switched it on (first name, age, main photo, link to their profile under
     the usual profile rules). Blocked people never appear, in either direction.
   - A VIP can send **"I'd like to sit with…"** to someone on that list: **at most 3 per mixer** (Claude's
     call). The person gets a push and says yes or no. Only a yes is shown to the sender; a no looks the same
     as no answer. Requests close **2 hours before the start** (Claude's call) so staff can plan seating.
8. **The door (Claude's call).** Each ticket has a personal QR code. Staff scan it at the door (`/door` for
   that mixer, staff only) and it's marked used. Staff see the door list: names, classes and agreed seat pairs.
   Nobody else sees the full list.
9. **After.** People scanned in at a mixer get "You were both at {mixer}" with each other for 14 days
   (reusing 6B's sticker rule).
10. **Receipts.** Settings → "Purchases": each payment with mixer, class, amount, date, Paystack reference,
    and refunded if so.
11. **Notifications.** Pushes for: ticket confirmed, waitlist offer (and a reminder 2 hours before it
    expires), sit-with request and its yes, mixer cancelled and refunded, a reminder on the day. They follow
    the existing **Mixers** switch in Settings, except ticket confirmed and refunds, which always send.
12. **Prototype:** mixer page with classes, checkout return, ticket with QR, waitlist offer, who's coming and
    sit-with requests, staff mixer editor and door list, purchases.

## Non-goals

- Amor Plus, Super Like packs and Boosts (Phase 7; it reuses this payment core).
- Refunds for any reason other than Amor cancelling.
- Transferring or reselling tickets; buying for someone else; more than one ticket per member.
- Paystack's in-page pop-up (can be added on top later).
- Organisers from 6B selling paid tickets.

## Anti-goals

- A ticket issued because the browser said "paid", or a payment counted twice.
- Selling more places than a class has.
- Anyone placed next to someone who didn't agree, or learning that someone said no.
- Anyone except staff seeing the full attendee list; anyone appearing to VIPs without switching it on.
- Card details or Paystack's secret key touching the browser or the repository.
- Any free feature (discovering, liking, chatting, verification, safety tools) becoming paid.

## Constraints

- Rules live in Postgres (RLS on, no member policies, security-definer functions, `app_now()`, Lagos time),
  pgTAP for every rule, as in Phases 3–6B.
- Money in kobo (integers). Currency NGN only.
- **Webhooks (T-13):** `POST /api/paystack/webhook` checks the `x-paystack-signature` HMAC-SHA512 of the
  raw body with the secret key, then **re-checks the transaction with Paystack's verify API** (amount,
  currency, reference must match a payment Amor started), then applies it through one database function
  that records Paystack's event and the payment reference as unique, so a repeat changes nothing.
- A payment that arrives after its hold expired: issue the ticket if a place is still free; otherwise refund it
  automatically (Claude's call; the member never pays for nothing).
- Secret key from `PAYSTACK_SECRET_KEY` on the server only; Paystack's address from `PAYSTACK_API_URL`
  (defaults to Paystack) so tests can point at a stand-in. CI never calls real Paystack; a manual sandbox check
  is run from the dev session with the test key.
- Jobs (expire holds, offer waitlist places, offer reminders, refunds, day reminders) follow the existing
  `POST /api/jobs/...` + `CRON_SECRET` pattern, each push sent once.
- Screens at 360 / 390 / 1440, axe, no sideways scroll, copy in `app.json`, previews with no server calls,
  the scrapbook look (tickets as printed tickets with a stub).
- Live database changes need the owner's approval.

## Settled after the builder check

**Owner decisions (2026-12-07):**
- **Tickets taken away are never refunded:** staff removing someone, a ban or suspension before the night, or the
  member deleting their account. The delete-account screen warns about unused tickets. Staff get a "Remove
  ticket" action (with a reason, logged); the place goes to the waitlist.
- **Members pay Paystack's fee.** Checkout shows the price and the fee as separate lines (e.g. ₦10,000 + ₦250
  fee). The fee follows Paystack's Nigerian card pricing (1.5% + ₦100, the ₦100 waived under ₦2,500, capped
  at ₦2,000), grossed up so Amor receives the class price; the formula lives in one place, is unit-tested, and
  is a setting so it can follow Paystack's pricing. Amor stores the price and fee separately, and the
  webhook check expects exactly price + fee. Receipts show both.
- **Refunds Amor owes return everything the member paid, fee included** (Claude's call: it's Amor's doing, so
  Amor bears the fee Paystack keeps).
- **Date, time or venue can change after sales.** Every ticket holder is told, and anyone can ask for a refund
  within **48 hours** of the notice (in the app, one tap). After that the ticket stands.

**Answered by the spec:**
- **Payment records outlive the account.** `PRODUCT_SPEC.md` keeps "payment records the law requires" after
  erasure. Payments and refunds are kept with the member's link set to empty (no cascade delete); tickets,
  waitlist places and sit-with requests are deleted with the account. Receipts show only while the account
  exists. Threat model and erasure tests updated.

**Claude's calls:**
- **A lost or late webhook.** A job every few minutes re-checks payments still waiting after 10 minutes with
  Paystack's verify API, from the server, and applies them through the same exactly-once function. The spec's
  rule is that success is never trusted from the browser; a server-side check with Paystack is as trustworthy
  as the webhook, and nobody is left paid without a ticket. The return page never issues anything.
- **Testing.** CI and local tests use a stand-in Paystack and a test-only secret to sign fake webhooks. In
  production `PAYSTACK_SECRET_KEY` must be set in the app's settings (the signature check needs it inside
  the app; the dev session's network proxy only covers outgoing calls). The manual sandbox check from the
  dev session covers starting a payment and the verify call.
- **Places can't drop below** the tickets sold plus places held.

## Approaches (owner picked A)

- **A. Paystack's checkout page; the webhook handled by the Amor app (picked).** One deploy, the same
  tools and tests as everything else; the whole payment path is testable in CI with a stand-in Paystack.
- B. Same checkout; webhook in a separate Supabase Edge Function. Keeps payments apart, but a second deploy in
  a setup our tests don't cover. (The architecture doc assumed this; it's updated to A.)
- C. Paystack's pop-up inside the page. Smoother, but loads Paystack's code in the app and still needs A or B
  behind it. Possible later polish.

## Claude's calls (summary)

15-minute hold; 24-hour waitlist offer; prices lock after the first sale; "Show me to VIP guests" off by
default; 3 sit-with requests per VIP per mixer, closing 2 hours before; personal QR tickets scanned by staff;
mixers listed in What's on, marked "Amor Mixer"; late payments refunded if no place is left; staff = admins.

## Left to the builder

- Table layout, the QR library (reuse 6B's), the staff screens' layout (matching moderation and venues).
- How the return page waits for the ticket (polling is fine).
- How refunds are queued and retried.

## Addition (owner, 2026-12-07): descriptions and pictures

Approved by the owner: so members get excited before they buy.
- **Short description** (≤ 120 characters): one line on the mixer's card in What's on.
- **Long description** (≤ 2,000 characters, paragraphs kept): the full story on the mixer page (the night, dress
  code, what's included). It replaces the old, unused 500-character description.
- **Pictures:** up to 6 per mixer, uploaded by admins in the mixer editor, reorderable; the first is the cover
  (on the What's on card); all show as a polaroid strip at the top of the mixer page. Only signed-in members who
  can see people see them. Uploads go through the existing photo pipeline (upright, ≤ 1600 px, WebP, all
  metadata, including location, removed).
- **Faces (Claude's call, owner agreed):** the editor says "Use venue, food and décor shots. Only include people
  who have agreed." Previews and the prototype use scenery only.
- **Claude's calls:** a private `mixer-photos` bucket with no member access; the server signs short-lived links
  after the database confirms the member may see the mixer (no storage policies to get wrong).
