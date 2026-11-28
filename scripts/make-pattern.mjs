// Generates Amor's doodle background: a repeating tile of our own line doodles
// (design/doodles.mjs) with a slight hand-drawn wobble and a few coral/gold accents.
//   node scripts/make-pattern.mjs  →  public/patterns/doodles-light.svg, doodles-dark.svg
//   plus design/patterns/*.png (2x) for the design file, and the inline copy in public/offline.html.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { DOODLES } from "../design/doodles.mjs";

const root = path.resolve(import.meta.dirname, "..");
const TILE = 480;
const SCENES = new Set([
  "dinner-for-two",
  "lagos-skyline",
  "bouquet",
  "teddy",
  "love-lock",
  "selfie",
  "vinyl",
  "fan-dancer",
  "lekki-boat",
  "palm-wine",
  "danfo",
  "third-mainland",
  "gele",
  "jollof-pot",
]);

// Deterministic randomness so the pattern never changes between builds.
let seed = 20261128;
const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const shuffle = (a) =>
  a
    .map((v) => [rand(), v])
    .sort((x, y) => x[0] - y[0])
    .map(([, v]) => v);
const torus = (a, b) => Math.min(Math.abs(a - b), TILE - Math.abs(a - b));

// Every doodle appears at least once per tile; scenes are drawn larger.
const queue = [
  ...shuffle(Object.keys(DOODLES)),
  ...shuffle(Object.keys(DOODLES)),
  ...shuffle(Object.keys(DOODLES)),
];
const placed = [];
const fits = (x, y, r, gap) =>
  !placed.some((p) => Math.hypot(torus(p.x, x), torus(p.y, y)) < p.r + r + gap);
for (const name of queue) {
  if (placed.length >= 128) break;
  const big = SCENES.has(name);
  for (let t = 0; t < 400; t++) {
    const size = big ? 34 + rand() * 12 : 20 + Math.pow(rand(), 1.3) * 14;
    const x = rand() * TILE,
      y = rand() * TILE;
    if (!fits(x, y, size / 2, 3)) continue;
    placed.push({ x, y, r: size / 2, size, name, rot: Math.round((rand() - 0.5) * 56) });
    break;
  }
}

// Draw a mark at (x, y) and at its wrapped copies, so the tile repeats with no seam.
const parts = [];
const wrapped = (x, y, r, draw) => {
  for (const dx of [-TILE, 0, TILE])
    for (const dy of [-TILE, 0, TILE]) {
      const cx = x + dx,
        cy = y + dy;
      if (cx + r < 0 || cy + r < 0 || cx - r > TILE || cy - r > TILE) continue;
      parts.push(draw(cx, cy));
    }
};
for (const p of placed) {
  const s = (p.size / 24).toFixed(3),
    h = p.r.toFixed(1);
  wrapped(
    p.x,
    p.y,
    p.r,
    (cx, cy) =>
      `<g transform="translate(${(cx - p.r).toFixed(1)} ${(cy - p.r).toFixed(1)}) rotate(${p.rot} ${h} ${h}) scale(${s})">${DOODLES[p.name]}</g>`,
  );
}

// Accents: small filled coral hearts and golden sparkles in the gaps.
const HEART =
  "M0 3.2C-1.6 1.2-4 .8-4 -1.4-4 -2.9-2.9-3.8-1.7-3.8-.9-3.8-.4-3.3 0 -2.7.4-3.3.9-3.8 1.7-3.8 2.9-3.8 4-2.9 4-1.4 4 .8 1.6 1.2 0 3.2z";
const SPARK = "M0 -4C.5 -1.2 1.2 -.5 4 0 1.2 .5.5 1.2 0 4-.5 1.2-1.2.5-4 0-1.2-.5-.5-1.2 0-4z";
const accents = [];
for (let i = 0, n = 0; i < 5000 && n < 34; i++) {
  const x = 6 + rand() * (TILE - 12),
    y = 6 + rand() * (TILE - 12),
    size = 0.9 + rand() * 0.7;
  if (!fits(x, y, 5, 2)) continue;
  placed.push({ x, y, r: 5 });
  const heart = n % 3 !== 0;
  accents.push(
    `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round((rand() - 0.5) * 40)}) scale(${size.toFixed(2)})" d="${heart ? HEART : SPARK}" fill="${heart ? "CORAL" : "GOLD"}"/>`,
  );
  n++;
}
// Fillers: dots, little rings and plus signs.
let fillers = 0;
for (let i = 0; i < 6000 && fillers < 190; i++) {
  const fx = 4 + rand() * (TILE - 8),
    fy = 4 + rand() * (TILE - 8);
  if (!fits(fx, fy, 2, 2)) continue;
  placed.push({ x: fx, y: fy, r: 2 });
  const kind = rand();
  fillers++;
  parts.push(
    kind < 0.5
      ? `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="1.1" fill="INK" stroke="none"/>`
      : kind < 0.8
        ? `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="2.1"/>`
        : `<path d="M${(fx - 2.4).toFixed(1)} ${fy.toFixed(1)}h4.8M${fx.toFixed(1)} ${(fy - 2.4).toFixed(1)}v4.8"/>`,
  );
}

const make = ({ ink, line, accent }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}">` +
  `<style>path,circle,ellipse,rect{vector-effect:non-scaling-stroke}</style>` +
  `<defs><filter id="wobble" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.6"/></filter></defs>` +
  `<g filter="url(#wobble)" fill="none" stroke="${ink}" stroke-opacity="${line}" fill-opacity="${line}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">` +
  parts.join("").replaceAll('fill="INK"', `fill="${ink}"`) +
  `</g>` +
  `<g fill-opacity="${accent}">` +
  accents.join("").replaceAll('"CORAL"', '"#FF6B4A"').replaceAll('"GOLD"', '"#FFB547"') +
  `</g></svg>\n`;

// Colourways: wine ink on light backgrounds, peach ink on wine backgrounds (Lagos Sunset tokens).
const light = make({ ink: "#6B1D2F", line: 0.17, accent: 0.4 });
const dark = make({ ink: "#FFEDE4", line: 0.14, accent: 0.45 });
await writeFile(path.join(root, "public/patterns/doodles-light.svg"), light);
await writeFile(path.join(root, "public/patterns/doodles-dark.svg"), dark);
// 2x PNGs for the design file (OpenPencil tiles images, not SVGs).
for (const [name, svg] of [
  ["light", light],
  ["dark", dark],
])
  await sharp(Buffer.from(svg), { density: 144 })
    .png({ compressionLevel: 9 })
    .toFile(path.join(root, `design/patterns/doodles-${name}.png`));
// The offline page can't load other files, so it carries its own copy of the light pattern.
const offlinePath = path.join(root, "public/offline.html");
const offline = await readFile(offlinePath, "utf8");
const uri = `url("data:image/svg+xml;base64,${Buffer.from(light).toString("base64")}")`;
await writeFile(
  offlinePath,
  offline.replace(
    /\/\* doodles:start \*\/[\s\S]*?\/\* doodles:end \*\//,
    `/* doodles:start */ ${uri} /* doodles:end */`,
  ),
);
const used = new Set(placed.filter((p) => p.name).map((p) => p.name));
console.log(
  `pattern: ${placed.filter((p) => p.name).length} doodles (${used.size}/${Object.keys(DOODLES).length} kinds), ${accents.length} accents, ${fillers} fillers`,
);
