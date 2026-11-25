# Amor design

The design source of truth. Open `amor.fig` in [OpenPencil](https://github.com/open-pencil/open-pencil)
(web app or desktop) — or import it into Figma.

| Path            | What it is                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| `amor.fig`      | The design file: Lagos Sunset tokens, text styles, components, screens                                |
| `scripts/*.js`  | The scripts that build `amor.fig` (Figma Plugin API, run by the OpenPencil CLI)                       |
| `exports/*.png` | Rendered screens for review                                                                           |
| `build.sh`      | Rebuilds `amor.fig` and the PNGs: `pnpm design:build` (or `pnpm design:build 03-home` for one script) |
| `tokens.sh`     | Writes `src/app/tokens.css` from the design's variables: `pnpm design:tokens`                         |

How design and code stay linked:

- **Tokens**: the app's colours come from `src/app/tokens.css`, generated from this file. A unit test fails if anyone hand-types colours into the app.
- **Names**: design variable `color/bg/accent` = CSS `var(--color-bg-accent)`; text style `Heading/L` = Tailwind class `text-heading-l`.
- **Components**: each design component's description names its React file (e.g. Button → `src/components/ui/Button.tsx`).

Needs: `npm i -g @open-pencil/cli`, and network access to fonts.google.com / api.fontsource.org (fonts).
