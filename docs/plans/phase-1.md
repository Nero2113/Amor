# Phase 1: Foundation, Adire Design System, Website, PWA — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working Next.js project that serves the Amor marketing website on the site host and an empty, navigable app shell on the app host, built on the Adire design system, installable as a PWA, with tests and CI.

**Architecture:** One Next.js 16 (App Router) project. `src/proxy.ts` (Next 16's name for middleware) reads the hostname and either serves website routes from `src/app/(site)/` or rewrites app-host requests into the internal `src/app/app/` segment. Tailwind v4 holds the Adire tokens. A local Supabase (Docker) with a pgTAP smoke test is wired up but has no tables yet.

**Tech Stack:** Node 22, pnpm, Next.js 16.4.x, React 19, TypeScript (strict), Tailwind CSS 4, ESLint (next + jsx-a11y) + Prettier, Vitest + Testing Library, @playwright/test **1.63.0**, @axe-core/playwright, Supabase CLI (local) + pgTAP, GitHub Actions, gitleaks.

**Spec:** `docs/PRODUCT_SPEC.md` (§11 Website, §14 Brand), `docs/ARCHITECTURE.md`, `docs/PLAN.md` (Phase 1), `docs/brand/directions.html` (Direction A).

## Global Constraints

- Hosts: website `amor.example` / app `app.amor.example` in production; `localhost:3000` / `app.localhost:3000` locally. Read from env `SITE_HOST` and `APP_HOST`; never hard-code.
- Colours (exact, "Lagos Sunset", see PRODUCT_SPEC §14): tokens named as in the Figma file (`--color-bg-app`, `--color-bg-brand`, `--color-bg-accent`, `--color-bg-highlight`, `--color-text-primary`, ...).
- Coral `#FF6B4A` and golden `#FFB547` always carry deep-wine `#2E0A14` text, never white (contrast).
- Type: Fraunces SemiBold (headings), Plus Jakarta Sans (body/UI), loaded with `next/font/google` (self-hosted, no runtime Google requests).
- Decorative motif: soft sunset circles + diagonal stripes, used sparingly, never behind body text.
- Viewports for all browser tests: 360×800 (touch), 390×844 (touch), 1440×900. No horizontal page scroll at any of them.
- Interactive targets ≥ 44×44 px. Visible keyboard focus everywhere. `prefers-reduced-motion` disables non-essential animation.
- Copy: sentence case, active voice, plain language. Main CTA is exactly **"Join Amor free"**. Prices: **Amor Plus ₦6,000/month**; **mixer tickets ₦10,000**. Free list: discovering, liking, chatting, verification, every safety tool.
- Privacy and Terms pages carry the banner **"Draft — needs legal review before launch."**
- No secrets in git. Every env var appears in `.env.example` with a dummy value.
- Every commit ends with the session's Co-Authored-By / Claude-Session trailer lines.

## Review Focus

1. **Unknown host** (e.g. a Vercel preview URL `amor-git-x.vercel.app`) → serve the website, never crash or loop. Test in Task 2.
2. **App paths on the website host** (`amor.example/app/...`) → redirect to the app host, never expose the internal segment. Test in Task 2.
3. **Keyboard-only use of the mobile menu** → opens with Enter/Space, Esc closes it and returns focus to the button, links are reachable by Tab. Test in Task 7.
4. **Offline launch of the installed app** → the offline page shows instead of the browser's error. Test in Task 8.
5. **Reduced motion** → the mobile menu and card hover effects don't animate when `prefers-reduced-motion: reduce`. Test in Task 5.

---

## File Structure

```
src/
  proxy.ts                         # host routing (calls resolveHostRoute)
  lib/routing/host.ts              # pure resolveHostRoute()
  lib/supabase/{browser,server}.ts # client factories (unused until Phase 2)
  app/
    layout.tsx                     # root: fonts, globals.css, <html lang="en">
    globals.css                    # Tailwind v4 @theme Adire tokens
    (site)/layout.tsx              # SiteHeader + SiteFooter
    (site)/page.tsx                # Home
    (site)/how-it-works/page.tsx
    (site)/safety/page.tsx
    (site)/real-dates/page.tsx
    (site)/pricing/page.tsx
    (site)/faq/page.tsx
    (site)/privacy/page.tsx
    (site)/terms/page.tsx
    app/layout.tsx                 # AppShell (BottomNav / Sidebar), manifest link, SW registration
    app/page.tsx                   # Welcome placeholder ("Sign-up opens in Phase 2")
    app/discover|likes|chats|profile/page.tsx  # placeholders
    app/design/page.tsx            # design-system gallery (404 in production)
    app/offline/page.tsx
    app/manifest.ts                # served on app host only (proxy rewrites)
  components/ui/                   # Button, Input, Badge, ProfileCard, ChatBubble, BottomNav, Sidebar, AdirePattern
  components/site/                 # SiteHeader (with MobileMenu), SiteFooter, Section
public/sw.js, public/icons/*
supabase/config.toml, supabase/tests/000_smoke.test.sql
tests/unit/**, tests/e2e/**
.github/workflows/ci.yml, .env.example, playwright.config.ts, vitest.config.ts
```

---

### Task 1: Project scaffold and tooling

**Files:** Create `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `.prettierrc`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`, `.gitignore`, `src/app/layout.tsx`, `src/app/globals.css` (empty theme), `src/app/(site)/page.tsx` (h1 "Amor").

**Interfaces — Produces:** scripts `dev`, `build`, `start`, `lint`, `typecheck`, `format`, `test` (vitest run), `test:e2e` (playwright test --trace off), `db:start`, `db:test`. Playwright projects named `mobile-360`, `mobile-390`, `desktop-1440`. `webServer` runs `pnpm build && pnpm start` on port 3000 with `SITE_HOST=localhost:3000`, `APP_HOST=app.localhost:3000`.

- [ ] **Step 1:** Scaffold with `pnpm create next-app@16.4 . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-pnpm` (move docs aside first if the tool refuses a non-empty dir). Enable `strict` and `noUncheckedIndexedAccess`.
- [ ] **Step 2:** Add dev deps: `prettier`, `eslint-config-prettier`, `eslint-plugin-jsx-a11y`, `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@playwright/test@1.63.0`, `@axe-core/playwright`, `supabase`. Wire `jsx-a11y/recommended` into the ESLint flat config.
- [ ] **Step 3:** `.env.example`: `SITE_HOST=localhost:3000`, `APP_HOST=app.localhost:3000`, `NEXT_PUBLIC_SITE_URL=http://localhost:3000`, `NEXT_PUBLIC_APP_URL=http://app.localhost:3000`, `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy-local-anon-key`.
- [ ] **Step 4:** Verify: `pnpm lint && pnpm typecheck && pnpm build` → all exit 0.
- [ ] **Step 5:** Commit `chore: scaffold Next.js 16 project with lint, format and test tooling`.

### Task 2: Host routing ⭐

**Files:** Create `src/lib/routing/host.ts`, `src/proxy.ts`, `tests/unit/routing/host.test.ts`, `tests/e2e/host-routing.spec.ts`, `src/app/app/page.tsx` (h1 "Welcome to Amor").

**Interfaces — Produces:**
```ts
type HostRoute =
  | { kind: 'site' }                              // serve as-is
  | { kind: 'rewrite'; pathname: string }         // internal path under /app
  | { kind: 'redirect'; url: string };            // absolute URL, 308
export function resolveHostRoute(input: { host: string; pathname: string; siteHost: string; appHost: string; protocol: 'http' | 'https' }): HostRoute;
```

- [ ] **Step 1: Write failing unit tests** in `tests/unit/routing/host.test.ts`:
  - app host `/` → `{kind:'rewrite', pathname:'/app'}`
  - app host `/discover` → `{kind:'rewrite', pathname:'/app/discover'}`
  - app host `/manifest.webmanifest` → `{kind:'rewrite', pathname:'/app/manifest.webmanifest'}`
  - app host `/_next/static/x.js`, `/sw.js`, `/icons/192.png` → `{kind:'site'}` (shared assets pass through)
  - site host `/pricing` → `{kind:'site'}`
  - site host `/app/discover` → `{kind:'redirect', url:'http://app.localhost:3000/discover'}`
  - site host `/app` → redirect to `http://app.localhost:3000/`
  - unknown host `amor-git-x.vercel.app` `/faq` → `{kind:'site'}`
  - host matching is case-insensitive (`APP.localhost:3000`)
- [ ] **Step 2:** `pnpm test tests/unit/routing` → FAIL (module not found). Show output.
- [ ] **Step 3:** Implement `resolveHostRoute`. Shared pass-through prefixes: `/_next/`, `/sw.js`, `/icons/`, `/favicon`, `/fonts/`.
- [ ] **Step 4:** `pnpm test tests/unit/routing` → PASS.
- [ ] **Step 5:** Implement `src/proxy.ts` mapping `HostRoute` to `NextResponse.next()` / `.rewrite()` / `.redirect(url, 308)`, using `SITE_HOST`/`APP_HOST` from env.
- [ ] **Step 6: E2E** `tests/e2e/host-routing.spec.ts`: `localhost:3000/` shows h1 "Amor". `app.localhost:3000/` shows "Welcome to Amor". `localhost:3000/app/discover` ends on URL `http://app.localhost:3000/discover`. Run red first (before Step 5 wiring, the app-host test fails), then green. Show both.
- [ ] **Step 7:** Commit `feat: route website and app by hostname`.

### Task 3: Local Supabase and database test runner

**Files:** Create `supabase/config.toml` (via `pnpm supabase init`), `supabase/tests/000_smoke.test.sql`, `src/lib/supabase/browser.ts`, `src/lib/supabase/server.ts`.

**Interfaces — Produces:** `createBrowserClient(): SupabaseClient` and `createServerClient(): Promise<SupabaseClient>` (via `@supabase/ssr`, cookies from `next/headers`). `pnpm db:test` = `supabase test db`.

- [ ] **Step 1:** `pnpm supabase init`. Set the project id `amor`. Leave auth providers off.
- [ ] **Step 2:** Write `000_smoke.test.sql`: `begin; select plan(2); select has_schema('public'); select has_extension('pgcrypto'); select * from finish(); rollback;` and add migration `supabase/migrations/<ts>_extensions.sql` creating `pgcrypto` *after* first running the test red.
- [ ] **Step 3:** `pnpm db:start` then `pnpm db:test` → FAIL on `has_extension`. Add the migration, `supabase db reset`, re-run → PASS.
- [ ] **Step 4:** Add `@supabase/ssr` + `@supabase/supabase-js` and the two client factories (not used by any page yet). `pnpm typecheck` → 0.
- [ ] **Step 5:** Commit `chore: local Supabase with pgTAP runner`.

### Task 4: CI and secret scanning

**Files:** Create `.github/workflows/ci.yml`, `.gitleaks.toml` (default rules, allowlist `.env.example`).

**CI jobs:** `quality` (install, lint, typecheck, unit tests), `db` (supabase start, `supabase test db`), `e2e` (`pnpm exec playwright install --with-deps chromium`, `pnpm test:e2e`, upload `test-results/` artifact on failure), `secrets` (gitleaks-action). Triggers: every push and pull request.

- [ ] **Step 1:** Write the workflow.
- [ ] **Step 2:** Verify syntax: `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:latest` → no errors. Run `gitleaks detect --no-git -s .` via Docker → no leaks.
- [ ] **Step 3:** Commit `ci: run lint, unit, database and browser tests on every push`. (The first real CI run happens once the GitHub repo is attached; report its result then.)

### Task 5: Lagos Sunset design tokens and UI components

**Files:** Modify `src/app/globals.css`, `src/app/layout.tsx`. Create `src/components/ui/{Button,Input,Badge,ProfileCard,ChatBubble,AdirePattern}.tsx`, `src/app/app/design/page.tsx`, `tests/e2e/design-system.spec.ts`.

**Interfaces — Produces:**
- Tailwind colour tokens: `indigo`, `night`, `pale`, `marigold`, `white`, `ink-muted` (grey for secondary text, AA on white and pale), `danger`. Font tokens `font-display`, `font-body`.
- `Button({ variant: 'primary'|'secondary'|'ghost'|'gold', size?: 'md'|'lg', asChild?: boolean, ...ButtonHTMLAttributes })`. `asChild` renders a styled `<a>` for links. Min height 44px.
- `Input({ label: string, hint?: string, error?: string, ...InputHTMLAttributes })`. The label is always visible and linked via `htmlFor`/`id`; errors use `aria-describedby`.
- `Badge({ tone: 'verified'|'compat'|'type'|'neutral', children })`.
- `ProfileCard({ name: string, age: number, area: string, compatibility?: number, isVerified: true, isYourType?: boolean, topPick?: boolean, photoUrl?: string })`. With no photo it shows the Adire pattern placeholder.
- `ChatBubble({ from: 'me'|'them', children, time: string, safetyTip?: string })`
- `AdirePattern({ className })`: decorative SVG, `aria-hidden`.
- Global CSS: `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; } }` and a 2px Marigold-on-Indigo/Indigo-on-light focus ring via `:focus-visible`.

- [ ] **Step 1: Write the failing e2e test** `design-system.spec.ts` on `app.localhost:3000/design`: every component variant renders (`getByRole('button', {name:'Primary'})` etc.). `AxeBuilder` finds no `serious`/`critical` violations. Every `button` and `a` has a bounding box ≥ 44×44. With `page.emulateMedia({reducedMotion:'reduce'})`, a `.transition` element's computed `transition-duration` is `1e-05s` (0.01ms). Screenshot `screenshots/design-<project>.png`.
- [ ] **Step 2:** Run → FAIL (404). Show output.
- [ ] **Step 3:** Implement tokens, fonts and components. Return `notFound()` from the gallery when `process.env.NODE_ENV === 'production' && !process.env.SHOW_DESIGN` (CI/e2e sets `SHOW_DESIGN=1`).
- [ ] **Step 4:** Run → PASS in all 3 projects. Look at each screenshot and fix visual problems.
- [ ] **Step 5:** Commit `feat: Adire design tokens and core UI components`.

### Task 6: App shell navigation

**Files:** Create `src/components/ui/{BottomNav,Sidebar}.tsx`, `src/app/app/layout.tsx`, `src/app/app/{discover,likes,chats,profile}/page.tsx`, `tests/e2e/app-shell.spec.ts`.

**Interfaces — Produces:** `NAV_ITEMS: { href: '/discover'|'/likes'|'/chats'|'/profile'; label: 'Discover'|'Likes'|'Chats'|'Profile'; icon: ReactNode }[]` in `src/components/ui/nav-items.ts`. BottomNav shows below 1024px, Sidebar at 1024px and up. The active item has `aria-current="page"`. Each placeholder page has h1 = label plus one line saying which phase builds it.

- [ ] **Step 1: Failing e2e:** at 360 and 390, a `navigation` named "Main" is fixed at the bottom (its box bottom = viewport height) and the Sidebar isn't visible. At 1440, Sidebar is visible and BottomNav isn't. Clicking each item navigates (URL + h1) and sets `aria-current`. Tab key reaches all 4 links. Items ≥ 44px. Screenshots.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Bottom padding on `<main>` keeps content clear of BottomNav (+ `env(safe-area-inset-bottom)`).
- [ ] **Step 4:** Run → PASS (3 projects).
- [ ] **Step 5:** Commit `feat: app shell with bottom nav on phones and sidebar on desktop`.

### Task 7: The Amor website ⭐

**Files:** Create `src/components/site/{SiteHeader,MobileMenu,SiteFooter,Section}.tsx`, `src/app/(site)/layout.tsx`, the 8 page files, `src/lib/site/pages.ts`, `tests/e2e/website.spec.ts`.

**Interfaces — Produces:** `SITE_PAGES: { path: string; navLabel: string; h1: string }[]` in `src/lib/site/pages.ts`. It's the single source for header nav, footer and the test:

| path | navLabel | h1 |
|---|---|---|
| `/` | Home | Real people. Real dates. |
| `/how-it-works` | How it works | How Amor works |
| `/safety` | Safety | Verified, and safe by design |
| `/real-dates` | Real dates | From chat to a real date |
| `/pricing` | Pricing | Free where it matters |
| `/faq` | FAQ | Questions, answered |
| `/privacy` | (footer only) | Privacy policy |
| `/terms` | (footer only) | Terms of use |

**Content (from spec):**
- **Home:** hero (h1 above, "Everyone on Amor is NIN-verified, so the person you match with is who they say they are." + "Join Amor free" → `NEXT_PUBLIC_APP_URL`), a Discover card preview, "How it works" summary, a safety promise, a real-dates teaser, the free-vs-paid strip, CTA.
- **How it works:** 5 ordered steps: verify with NIN + live selfie → build your profile (photos, prompts, voice intro) → discover (swipe, Top Picks, compatibility %) → match and chat (72 hours to say hello) → meet (date booking, Friday date night, mixers). This is a real sequence, so numbered markers are fine here.
- **Safety:** what's verified, what we store (no raw NIN, selfie deleted), money-request warnings, one-tap report/block, NIN bans, no live location ever, share-my-date. Safety is always free.
- **Real dates:** date booking (suggested spots), share-my-date, same-event tags, Friday 7–11pm date night, monthly mixers (₦10,000, verified members only).
- **Pricing:** free list vs Amor Plus ₦6,000/month (see who liked you, 5 Super Likes/week, 1 Boost/week). Mixer tickets ₦10,000. "Safety tools are never paid."
- **FAQ:** at least 8 Q&As as `<details>`, including "Why do you need my NIN?", "Do you keep my selfie?", "Is Amor free?", "Which cities?" (Lagos first, then Abuja and Port Harcourt; others join a waitlist), "What happens if nobody messages after a match?"
- **Privacy / Terms:** NDPA-shaped placeholder sections with the legal-review banner.

- [ ] **Step 1: Write failing e2e** `website.spec.ts`, looping over `SITE_PAGES` in every project:
  - page returns 200 and shows the exact h1
  - no console errors, `document.documentElement.scrollWidth <= innerWidth`
  - Axe: no serious/critical violations
  - all `a`/`button` in header, footer and main CTAs ≥ 44×44
  - navigation: from Home, reach every header page by clicking its link (mobile: open the menu button named "Menu" first), and every footer link resolves
  - "Join Amor free" `href` equals `NEXT_PUBLIC_APP_URL` + `/`
  - Review Focus 3: mobile menu opens with keyboard (focus button, press Enter), Esc closes it, focus returns to the "Menu" button
  - full-page screenshot `screenshots/site-<slug>-<project>.png`
- [ ] **Step 2:** Run → FAIL. Show output.
- [ ] **Step 3:** Implement header (desktop inline links ≥1024px; below that a "Menu" button with `aria-expanded`/`aria-controls`), footer, Section, pages. Use the Adire pattern only in the hero and footer.
- [ ] **Step 4:** Run → PASS (3 projects). Review every screenshot and fix anything that looks broken or crowded.
- [ ] **Step 5:** Commit `feat: Amor marketing website`.

### Task 8: PWA basics

**Files:** Create `src/app/app/manifest.ts`, `public/sw.js`, `public/icons/{icon.svg,192.png,512.png,maskable-512.png,apple-touch-icon.png}`, `src/app/app/offline/page.tsx`, `src/components/app/RegisterSW.tsx`, `scripts/make-icons.mjs`, `tests/e2e/pwa.spec.ts`.

**Interfaces — Produces:** manifest `{ name: 'Amor', short_name: 'Amor', start_url: '/', scope: '/', display: 'standalone', background_color: '#E3E7F6', theme_color: '#1F2B6B', icons: [192, 512, maskable 512] }`, served at `app.localhost:3000/manifest.webmanifest`. `sw.js` precaches `/offline` and the icons on install, serves network-first for navigations, and falls back to `/offline`. No other caching yet. The website host gets no manifest and no service worker.

- [ ] **Step 1: Failing e2e:** manifest fetch on the app host returns the fields above and each icon URL returns 200 `image/png`. The website host has no `link[rel=manifest]`. On the app host, `navigator.serviceWorker.ready` resolves. Then `context.setOffline(true)` and navigate to `/chats` → offline page h1 "You're offline" (Review Focus 4).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Generate the icons from `icon.svg` (lowercase "a" in Bricolage-style on Indigo, Marigold dot) with `scripts/make-icons.mjs` using `sharp`. Implement manifest, `sw.js`, `RegisterSW` (registers only on the app host, only in production builds), offline page.
- [ ] **Step 4:** Run → PASS (3 projects). Also run Lighthouse's installability check: `pnpm dlx lighthouse http://app.localhost:3000 --only-categories=best-practices --chrome-path=/opt/pw-browsers/chromium --chrome-flags="--headless --no-sandbox"` and confirm the manifest has no warnings.
- [ ] **Step 5:** Commit `feat: installable PWA with offline fallback`.

### Task 9: Phase wrap-up

- [ ] **Step 1:** Run the full suite: `pnpm lint && pnpm typecheck && pnpm test && pnpm db:test && pnpm test:e2e`. All green. Save the output for the report.
- [ ] **Step 2:** Update `docs/ARCHITECTURE.md` (proxy.ts, internal `/app` segment, final folder tree) and `docs/HOW_AMOR_WORKS.md` (how to run locally, how host routing works, the design system, how tests run, what CI does).
- [ ] **Step 3:** `superpowers:requesting-code-review` on the phase. Fix findings, then `superpowers:verification-before-completion`.
- [ ] **Step 4:** Commit `docs: Phase 1 how-it-works and architecture update`. Push if the GitHub repo is attached.
- [ ] **Step 5:** 🛑 Send the owner screenshots of every website page and app screen at 360, 390 and 1440. Wait for approval.
