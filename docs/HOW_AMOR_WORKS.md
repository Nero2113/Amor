# How Amor Works (plain-language guide)

> Updated at the end of every phase. **Current: end of Phase 0. No code yet, only planning.**

## The big picture
Amor is one Next.js project that serves two things:
- **The website** (`amor.example`): pages that explain Amor and send people to sign up.
- **The app** (`app.amor.example`): the product itself, installable on a phone's home screen like an app (a "PWA").

Behind both sits **Supabase**, which is four things in one: a **Postgres database** (where profiles, likes, matches and messages live), **login** (phone number + SMS code), **realtime** (pushes new chat messages instantly), and **file storage** (photos, voice notes).

## The most important design idea
**The database enforces the rules, not the screens.** For example, "you can't see anyone until you're verified" is written as a rule on the database tables themselves (called Row-Level Security). So even if someone skips our screens and talks to the database directly, they get nothing back.

## Outside services
- **Dojah** checks a NIN and a live selfie. We never keep the NIN itself, only a scrambled fingerprint of it (a "keyed hash"). That's enough to stop the same NIN signing up twice and to enforce bans.
- **Termii** sends the SMS login codes.
- **Paystack** takes payments. We only believe a payment happened when Paystack's server tells our server, with a signature we check.

## Where to read more
- `PRODUCT_SPEC.md`: what Amor does, feature by feature
- `ARCHITECTURE.md`: the technical layout, data tables and a diagram
- `THREAT_MODEL.md`: what could go wrong and how we defend against it
- `PLAN.md`: what gets built in each phase
- `CONTENT_DRAFTS.md`: prompts, values questions, games and safety phrases awaiting approval
