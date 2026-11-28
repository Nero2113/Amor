# Amor

Nigerian dating where everyone is NIN-verified. Swipe, match and plan a real date.
Discovering, liking, chatting, verification and every safety tool are free.

- Website: `amor.example` (placeholder) · App: `app.amor.example`
- Stack: Next.js 16, Supabase, Tailwind CSS, Playwright
- Design: `design/amor.fig` (open in OpenPencil or Figma), see `design/README.md`

## Run it locally

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Website: http://localhost:3000 · App: http://app.localhost:3000

## Tests

```bash
pnpm test          # unit tests
pnpm db:test       # database tests (pgTAP)
pnpm test:e2e      # browser tests at 360, 390 and 1440px
```

## Docs

Start with `docs/HOW_AMOR_WORKS.md`. Product spec, architecture, threat model and the phase plan are in `docs/`.
