const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const FPS = 30, out = __dirname + "/frames";
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await p.goto("file://" + __dirname + "/trailer2.html", { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  const dur = await p.evaluate(() => window.DUR);
  const n = Math.round(dur * FPS);
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => seek(t), i / FPS);
    await p.screenshot({ path: `${out}/${String(i).padStart(5, "0")}.jpg`, type: "jpeg", quality: 92 });
    if (i % 300 === 0) console.log("frame", i, "/", n);
  }
  await b.close();
})();
