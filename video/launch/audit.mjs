// Render one still per listed frame for both compositions, with a single bundle.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
const frames = process.argv.slice(2).map(Number);
const browserExecutable = process.env.REMOTION_BROWSER;
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
for (const id of ["AmorLaunchVertical", "AmorLaunchLandscape"]) {
  const composition = await selectComposition({ serveUrl, id, browserExecutable });
  for (const f of frames) {
    await renderStill({
      composition,
      serveUrl,
      frame: f,
      output: `out/review/${id}-${String(f).padStart(3, "0")}.png`,
      browserExecutable,
    });
  }
}
console.log("done", frames.length * 2);
