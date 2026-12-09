# Phase 7A: Amor Plus (design)

Sources: `docs/PRODUCT_SPEC.md` §6.3 (Super Like), §5 deck order and Boost, §9 (Amor Plus), `docs/PLAN.md` Phase 7
item 3–4, the Phase 6C payment core (`docs/superpowers/specs/2026-12-07-phase-6c-payments-mixers-design.md`).
Owner decisions 2026-12-09 are marked **(owner)**; the rest are Claude's calls and say so.

## Intent

Amor's monthly income: **Amor Plus, ₦6,000 a month**, for members who want to see who already likes them and
stand out more. It must never take anything away from free members: discovering, liking, chatting, verification
and every safety tool stay free, and free members still meet the people who like them in their deck.

Success:
- A member subscribes in under a minute by card, transfer or USSD and gets Plus the moment Paystack confirms.
- Card payers renew without doing anything; transfer and USSD payers get reminded and pay again easily.
- "Likes you" shows everyone who liked a Plus member; free members see only a count and blank shapes.
- Nobody is ever charged twice, or charged after cancelling, or loses Plus they paid for.

## Goals

1. **Two ways to pay (owner: option C).**
   - **"Renew automatically"** (card only): the first payment saves Paystack's reusable card token; Amor charges it
     each month (approach B below).
   - **"Pay for one month"** (card, transfer or USSD): a one-off month, like a mixer ticket.
   - Both through Paystack's checkout page; members pay ₦6,000 plus Paystack's fee, shown as its own line
     (same rule and `checkout_amount` as 6C).
2. **Plus periods.** Plus runs from payment to the same time one month later. Paying again (either way) before it
   ends adds a month on top of what's left. A renewal is charged when the period ends.
3. **Failed renewal (Claude's call, owner agreed):** if a card renewal fails, the member gets a push and has
   **3 days** of grace (Plus stays on) to update the card or pay for a month; the job retries the card once a day.
   After 3 days, Plus lapses and auto-renew switches off.
4. **Reminders for one-month payers:** pushes 3 days and 1 day before Plus ends ("Renew Amor Plus").
5. **Cancel anytime:** turns auto-renew off; Plus lasts until the paid period ends. **No refunds for part-months**
   (Claude's call, owner agreed). The saved card token is forgotten on cancel.
6. **"Likes you"** (Likes tab, owner agreed):
   - **Plus:** everyone who liked you and whom you haven't answered, newest first (photo, name, age, area, any note),
     with **Like back** (an instant match) and **Pass**. Same visibility rules as the deck (blocks, paused, banned,
     waitlist).
   - **Free:** the number and blank polaroid shapes, never blurred photos (Claude's call: blurred photos can be
     recognised), and a "See who with Amor Plus" button. Free members still meet these people in the deck as today.
7. **5 Super Likes a week** for Plus (Claude's call: reset Monday 00:00 Lagos), used after the free one a day.
8. **Boost:** one a week for Plus (same Monday reset). "Boost me" puts the member right after Top Picks and
   note-likes in other people's decks for **30 minutes**, with a countdown.
9. **Receipts:** every Plus payment in Settings → Purchases (price, fee, total, reference), next to mixer tickets.
10. **Notifications:** Plus started, renewed, renewal failed (always sent); renewal reminders (follow a new
    "Amor Plus" switch in Settings).
11. **"Nothing free becomes paid" guard:** tests prove free members can discover, like (50/day), Super Like (1/day),
    rewind, chat, report, block, verify and use date and safety tools with no Plus.
12. **Prototype:** Plus card and checkout, Likes you (Plus and free), Boost, Super Likes left, cancel.

## Non-goals

- Abuja and Port Harcourt (7B), passport verification (7C).
- Yearly plans, discounts, promo codes, gifting Plus, trials.
- Refunds for part-months.
- Hiding read receipts, incognito, or any other Plus perk not listed above.

## Anti-goals

- Charging a card after the member cancelled, or twice for one month.
- Plus granted from the browser or the return page (only from Paystack-confirmed payments, exactly once).
- Free members losing anything they have today (likes, Super Like, rewinds, chats, safety, dates, events).
- Showing a free member anything that identifies who liked them.
- Card details touching Amor (only Paystack's reusable token, kept server-side and forgotten on cancel).

## Constraints

- Reuses the 6C payment core: `payments` (new `kind` 'plus_month' / 'plus_renewal'), `apply_payment`-style
  exactly-once rule, signed webhook + verify API, reconcile job, stand-in Paystack in tests.
- Rules in Postgres (RLS on, no member policies, security-definer functions, `app_now()`, Lagos time), pgTAP for
  every rule.
- Jobs follow `POST /api/jobs/...` with `CRON_SECRET`; each push sent once.
- Screens 360 / 390 / 1440, axe, no sideways scroll, copy in `app.json`, previews with no server calls, scrapbook look.
- Live database changes need the owner's approval.

## Approaches (Claude's pick, owner left the how to Claude)

- **A. Paystack's subscriptions (plans).** Paystack schedules and charges; Amor handles `subscription.create`,
  `invoice.update`, `invoice.payment_failed`, `subscription.disable` webhooks. Less to run, but Paystack's retry
  rules decide what happens after a failure, and each extra webhook needs its own exactly-once handling.
- **B. Amor renews with the saved card token (picked).** The first card payment returns Paystack's reusable
  `authorization_code`; Amor's job charges it with `charge_authorization` when a period ends. Every renewal is an
  ordinary payment through the same verify-then-apply, exactly-once path as mixers; Amor controls the 3-day grace
  exactly; the stand-in Paystack can test all of it.

## Settled after the builder check (Claude's calls, in line with the owner's earlier decisions)

1. **Bans, suspensions, pauses, deleted accounts.** Auto-renew only charges members whose account is active or
   paused; a ban, a suspension or a deletion **turns auto-renew off and forgets the card token** at once, with
   **no refund** of the current month (the same rule as mixer tickets, owner decision 2026-12-07). A pause doesn't
   stop the clock (Plus keeps running; nothing is charged for days that weren't used either way). Erasure deletes
   the Plus state and the token; payment records are kept without the person (as in 6C).
2. **"Update card" = pay for a month with "Renew automatically" ticked**: it adds a month and saves the new card
   (no small test charges or instant refunds). A payment made **during grace** starts its month from the **old end
   date** (the grace days were Plus already).
3. **"Likes you" uses the same rules as the deck**, filters included (city, who's looking for whom, age range,
   dealbreakers, not already matched, blocks, paused, banned, waitlist), so the free count is exactly the people
   a free member will meet in Discover. Built on the existing deck rules, not a new list.
4. **Payments stack, never overlap.** Every confirmed payment adds one month to the end of the current period, so
   no two payments ever cover the same month. The renewal job only charges a card whose period has ended (or is in
   grace) and takes a per-member lock, so a manual payment and a renewal can't both land for the same period; a
   second checkout started while one is open answers "you've just paid, check Purchases".
5. **A heads-up before each card renewal:** a push 3 days before ("Amor Plus renews on {date} for {amount}. Cancel
   anytime in Settings."), always sent (it's about money). Reminders to one-month payers follow the "Amor Plus"
   switch.
6. **The Likes tab has two sections:** "Likes you" first, then "Matches" (today's list, unchanged).
7. **Like back and Pass in "Likes you" are ordinary likes and passes:** they count toward the free 50 likes a day
   and a Pass can be rewound like any other (no new perk, nothing taken away).

## Left to the builder

- Table layout (a `plus` state per member, renewal attempts), the push copy, the Plus card's look.
- How Boost places a member in decks (within the existing `deck_rows` ordering).
- Retry timing within the grace window (once a day is the guide).
