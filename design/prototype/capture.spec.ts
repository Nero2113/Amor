/**
 * Captures the clickable prototype from the running app: every screen at 390×844 (2×), short
 * recordings of the real motion on key screens, and the position of every tappable thing.
 * Run with `pnpm prototype` (see README.md). Writes design/prototype/site/.
 */
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { newEmail } from "../../tests/e2e/support/mailbox";
import { signIn } from "../../tests/e2e/support/sign-in";
import { SCREENS, type Who } from "./screens";

const APP = "http://app.localhost:3000";
const OUT = `${__dirname}/site/`;
const VIEW = { width: 390, height: 844 };

type Hot = { label: string; kind: string; x: number; y: number; w: number; h: number };

async function hotspots(page: Page): Promise<Hot[]> {
  return page.evaluate(() => {
    const out: Hot[] = [];
    const sel =
      "a, button, input:not([type=hidden]), textarea, select, [role=switch], [role=radio]";
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      if (!r.width || !r.height || s.visibility === "hidden" || s.display === "none") continue;
      if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
      // Hidden behind a sheet or the tab bar? Only keep what a tap at its centre would reach.
      const cx = Math.min(innerWidth - 1, Math.max(0, r.x + r.width / 2));
      const cy = Math.min(innerHeight - 1, Math.max(0, r.y + r.height / 2));
      const top = document.elementFromPoint(cx, cy);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) continue;
      const label = (
        el.getAttribute("aria-label") ||
        (el.tagName === "INPUT" || el.tagName === "TEXTAREA"
          ? (el as HTMLInputElement).labels?.[0]?.textContent || el.getAttribute("placeholder")
          : el.textContent) ||
        el.id ||
        ""
      )
        .trim()
        .replace(/\s+/g, " ");
      out.push({
        label,
        kind: el.tagName.toLowerCase(),
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
      });
    }
    return out;
  });
}

/** Records the screen while `run` happens, as an animated WebP that plays once. */
async function record(page: Page, id: string, run: () => Promise<void>, holdMs: number) {
  const cdp = await page.context().newCDPSession(page);
  const frames: { buf: Buffer; t: number }[] = [];
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    frames.push({ buf: Buffer.from(data, "base64"), t: metadata.timestamp ?? Date.now() / 1000 });
    await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 90,
    maxWidth: 780,
    maxHeight: 1688,
  });
  await run();
  await page.waitForTimeout(holdMs);
  await cdp.send("Page.stopScreencast");
  await cdp.detach();
  // Drop blank frames from before the page painted; at most ~25 fps.
  const kept: typeof frames = [];
  for (const f of frames.filter((f) => f.buf.length > 20000))
    if (!kept.length || f.t - kept[kept.length - 1]!.t >= 0.04) kept.push(f);
  if (kept.length < 2) return false;
  const sized = await Promise.all(
    kept.map((f) => sharp(f.buf).resize(780, 1688, { fit: "cover", position: "top" }).toBuffer()),
  );
  const delay = kept.map((f, i) =>
    i < kept.length - 1 ? Math.max(40, Math.round((kept[i + 1]!.t - f.t) * 1000)) : 3000,
  );
  await sharp(sized, { join: { animated: true } })
    .webp({ quality: 78, loop: 1, delay, effort: 4 })
    .toFile(`${OUT}${id}.anim.webp`);
  return true;
}

async function session(browser: Browser, who: Who) {
  const ctx = await browser.newContext({
    viewport: VIEW,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await ctx.newPage();
  if (who === "fresh") await signIn(page, newEmail("proto"), undefined, { onboarded: false });
  if (who === "member") await signIn(page, newEmail("proto"));
  // The Discover nudges are dismissed so Top Picks and the deck are in view.
  if (who === "member")
    await page.evaluate(() => localStorage.setItem("amor:nudge-dismissed", "1"));
  return { ctx, page };
}

test("capture the prototype", async ({ browser }) => {
  await mkdir(OUT, { recursive: true });
  // The player page and the design-file screens are committed; site/ is rebuilt each run.
  await copyFile(`${__dirname}/player/index.html`, `${OUT}index.html`);
  for (const s of SCREENS.filter((s) => !s.url))
    await copyFile(`${__dirname}/design-screens/${s.id}.webp`, `${OUT}${s.id}.webp`);
  const pages: Partial<Record<Who, Page>> = {};
  const index: Record<string, { anim: boolean; hots: Hot[] }> = {};
  for (const s of SCREENS) {
    if (!s.url) continue; // a design-file screen (already in site/)
    pages[s.who] ??= (await session(browser, s.who)).page;
    const page = pages[s.who]!;
    const open = async () => {
      await page.goto(`${APP}${s.url}`);
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);
      await s.prepare?.(page);
    };
    let anim = false;
    if (s.anim) anim = await record(page, s.id, open, s.anim);
    else await open();
    await page.waitForTimeout(s.settle ?? 700);
    await sharp(await page.screenshot())
      .webp({ quality: 82 })
      .toFile(`${OUT}${s.id}.webp`);
    index[s.id] = { anim, hots: await hotspots(page) };
    console.log(`${s.id}: ${index[s.id]!.hots.map((h) => h.label).join(" | ")}`);
  }
  // One file for the player: the screens in order (design-file ones with their saved tap
  // areas), and what each tap does (flow.json).
  const design = JSON.parse(
    await readFile(`${__dirname}/design-screens/hotspots.json`, "utf8"),
  ) as Record<
    string,
    { label?: string; kind: string; x: number; y: number; w: number; h: number }[]
  >;
  const flow = JSON.parse(await readFile(`${__dirname}/flow.json`, "utf8"));
  const screens = SCREENS.map((s) => {
    const live = index[s.id];
    return {
      id: s.id,
      name: s.name,
      group: s.group,
      live: !!live,
      anim: live?.anim ?? false,
      hots: live?.hots ?? (design[s.id] ?? []).map((h) => ({ ...h, label: h.label ?? "" })),
    };
  });
  await writeFile(
    `${OUT}prototype.json`,
    JSON.stringify({ captured: new Date().toISOString(), screens, flow }),
  );
});
