# Clickable prototype

The owner's always-current, tap-through version of the Amor app:
**https://claude.ai/artifact/5XpoNMBy6SdgWpvkxGg8WW** (private to the owner).

It is rebuilt from the real app, so it shows every feature as built: screens are captured from the
app's preview pages (which never save anything), key screens are short recordings of the real
motion, and the tap areas are measured from the real buttons.

| Path                | What it is                                                                           |
| ------------------- | ------------------------------------------------------------------------------------ |
| `screens.ts`        | The screens, in journey order, and how to reach each one (URL, taps before the shot) |
| `flow.json`         | What each tap does: go to another screen, and/or show a short explanation            |
| `player/index.html` | The prototype page itself (phone frame, screen list, Back / Next)                    |
| `design-screens/`   | Design-file images for the onboarding steps that need a real database to render      |
| `capture.spec.ts`   | Captures everything into `site/` (git-ignored)                                       |

## Updating it (every time features land)

1. Add or update the new screens in `screens.ts` (a preview page with a `url`, plus any taps in
   `prepare`) and their taps in `flow.json`.
2. With the local auth stack running and the app started with `SHOW_DESIGN=1` on port 3000
   (see `docs/HOW_AMOR_WORKS.md` §7), run `pnpm prototype`. It signs in test members, captures
   every screen and writes `design/prototype/site/`.
3. Republish `site/` to the same artifact link (Claude does this with its Artifact tool: the page
   `site/index.html`, with every other file in `site/` as supporting files).
