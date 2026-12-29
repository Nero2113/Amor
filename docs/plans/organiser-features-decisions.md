# Organiser features: decisions and what's left (28 December 2026)

Built from `docs/plans/organiser-features.md`. Every task was built, reviewed, fixed and re-reviewed, and then the whole build was reviewed once more.

## Decisions you made

- Build all four ideas: paid tickets in Amor, organiser stats, public organiser pages, door team and promo codes. Plus **Pay for me**, for events and Mixers, by link or by sending the request to a match.
- Amor keeps **10%** of each ticket.
- Organisers' money is **held until 24 hours after the event**, then sent to their bank by Paystack Transfer. You changed this from the first plan, which paid organisers instantly through a Paystack split.
- Date, time and venue changes are organiser-only. You left this to me ("Whatever you think is best").

## Decisions I made for you (change any of them)

**Money**

1. **One ticket per member per event.** Every guest needs their own Amor account for check-in and "You were both at". *Cost:* groups buy separately.
2. **Cancelling an event during it** refunds everyone, including people already scanned in. *Cost:* an organiser who cancels late gets nothing.
3. **An event can't be cancelled once it has ended.** It happened, so the organiser is paid. Before this was fixed, cancelling afterwards would have left the money with nobody.
4. **Deleting your own account doesn't refund your ticket**, the same as Mixers. If the event is later cancelled, you're still refunded to your card. *Cost:* someone who deletes their account loses the ticket money unless the event is cancelled.
5. **Mixer holds now end at the Mixer's start time.** A payment that arrives after the start follows the usual late-payment rule. *Cost:* none.
6. **Payouts that can't go out are shown to staff.** That covers removed, banned or deleted organisers and failed transfers. Staff pay these by hand; there's no "mark settled" button yet.

**Pay for me**

7. **A place is held for 24 hours** while someone pays. You answered that question by adding another option, so I used the recommended default.
8. **Anti-scam rules.** Requests to matches are limited to 3 a week. You can't ask people to pay for an event you run or help run. The money only ever buys that ticket, never goes to the member, and tickets can't be transferred or cashed. Every request shows a "only pay if you know them" warning.

**Door team**

9. **Co-hosts can edit events and tickets, but can't cancel** or change the date, time or venue. Door staff can only scan.
10. **The team list shows whether an email was added**, so an organiser can tell whether an email has an Amor account. *Cost:* small. Organisers are approved by staff, and they need the exact email.
11. **If an organiser is banned during their event**, their team can't scan anyone in. *Cost:* those ticket holders can't get in. Staff can remove the organiser instead, which cancels the event and refunds everyone.

**Door scanning**

12. **Each ticket shows a short 8-character code** under the QR, for typing in when the camera doesn't work, plus an iPhone-friendly camera reader. *Cost:* one new small library.
13. **Banned or suspended members are refused at the door**, the same as Mixers.

**Stats and pages**

14. **Co-hosts can see stats for past events for 30 days.**
15. **The matches count only appears after the event, and only from 5 check-ins.**
16. **Pushes about organisers' new events use the Mixers switch**, now called "Mixers and events". A follower gets at most 1 push per organiser per day, and only if they're in the event's city.

## Small things left for later (not launch blockers)

- What's on makes one extra database call per paid event. That's fine now; it should be batched as events grow.
- Some screens quietly fall back when a load fails, without logging the error.
- If you leave Studio for "Add bank account", any unsaved event draft is lost.
- If a ticket save fails and you retry, the poster and trailer are uploaded again and wait for another check.
- The code behind two Studio editors is duplicated.
- If you switch an event to Free in its last hour, its ticket types are removed even though the event save is refused.
- A Pay for me request to a match stays open for up to 24 hours if:
  - the person asking is banned, or
  - the match deletes their account.
- Each Pay for me attempt starts a Paystack checkout. A per-device limit would be stronger than the current per-link one.
- An organiser can keep adding and removing emails to test them; there's no daily limit.
- A co-host's preview doesn't show the poster or trailer. The event itself is unaffected.
- The door link also shows on free events with no tickets.
- Staff see the account holder's current email in team lists, not the one the organiser typed.
- Payout records aren't in "Download my data" yet. That's your call.
- A retried payout can show an old failure message.

## Before paid tickets go live (only you can do these)

1. **Paystack dashboard:**
   - Enable **Transfers** and turn off the **OTP for transfers**.
   - Keep enough balance to cover payouts.
   - Make sure the webhook receives transfer events.
2. **Ask Paystack** whether a new transfer can reuse the reference of a failed or reversed one. If not, those payouts land on the staff list.
3. **Test the door scanner by hand** on an Android phone and an iPhone, with both the camera and the typed code.
4. **Approve the live database changes** (14 of them), soon after the site update. Mixer tickets already show the typed code, and the live Mixer door only accepts it once these are applied.
