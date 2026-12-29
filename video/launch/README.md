# Amor launch video (Remotion)

18 s launch video in two shapes: `AmorLaunchVertical` (1080×1920) and `AmorLaunchLandscape` (1920×1080).
Story: "Day 47 of the talking stage" → logo → "It's a match!" (72 hours) → Plan a date → before/after money
shot ("📌 Date set · Sat 3 Jan, 6:00pm with Dez") → "Real people. Real dates." + "Join Amor free".
All on-screen labels are real app copy (`src/theme.ts` lists the source key for each).

```bash
npm install
npm run studio                                   # preview
npx remotion render src/index.ts AmorLaunchVertical out/v.mp4 --codec=h264 --crf=18
node audit.mjs 0 150 300 470                     # stills of chosen frames, both shapes
```

In this cloud environment set `REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`.
Finished files: `docs/brand/launch-video/`.
