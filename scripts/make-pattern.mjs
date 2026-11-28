// Generates Amor's doodle background: a repeating tile of our own line doodles
// (design/doodles.mjs) with a slight hand-drawn wobble, in two colourways.
//   node scripts/make-pattern.mjs  →  public/patterns/doodles-light.svg, doodles-dark.svg
import { writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const TILE = 480;

import { DOODLES } from "../design/doodles.mjs";

// Deterministic randomness so the pattern never changes between builds.
let seed = 20261128;
const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const names = Object.keys(DOODLES);
const bodies = DOODLES;

// Scatter doodles at random (toroidal distance, so the tile repeats seamlessly),
// keeping a minimum gap. Anything crossing an edge is also drawn on the opposite side.
const placed = [],
  parts = [];
const torus = (a, b) => {
  const d = Math.abs(a - b);
  return Math.min(d, TILE - d);
};
const order = [...names];
let tries = 0;
while (placed.length < 105 && tries++ < 30000) {
  const size = 18 + Math.pow(rand(), 1.4) * 20; // mostly small-to-medium, some large
  const x = rand() * TILE,
    y = rand() * TILE;
  if (placed.some((p) => Math.hypot(torus(p.x, x), torus(p.y, y)) < (p.size + size) / 2 + 6))
    continue;
  placed.push({
    x,
    y,
    size,
    rot: Math.round((rand() - 0.5) * 70),
    name: order[placed.length % order.length],
  });
}
for (const p of placed.sort(() => rand() - 0.5)) {
  const s = (p.size / 24).toFixed(3),
    h = p.size / 2;
  for (const dx of [-TILE, 0, TILE])
    for (const dy of [-TILE, 0, TILE]) {
      const cx = p.x + dx,
        cy = p.y + dy;
      if (cx + h < 0 || cy + h < 0 || cx - h > TILE || cy - h > TILE) continue;
      parts.push(
        `<g transform="translate(${(cx - h).toFixed(1)} ${(cy - h).toFixed(1)}) rotate(${p.rot} ${h.toFixed(1)} ${h.toFixed(1)}) scale(${s})">${bodies[p.name]}</g>`,
      );
    }
}
// Fillers in the gaps: dots, little rings and plus signs.
let fillers = 0;
for (let i = 0; i < 4000 && fillers < 170; i++) {
  const fx = 4 + rand() * (TILE - 8),
    fy = 4 + rand() * (TILE - 8);
  if (placed.some((p) => Math.hypot(torus(p.x, fx), torus(p.y, fy)) < p.size / 2 + 5)) continue;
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

const make = (ink, opacity) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}">` +
  `<defs><filter id="wobble" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="1.6"/></filter></defs>` +
  `<g filter="url(#wobble)" fill="none" stroke="${ink}" stroke-opacity="${opacity}" fill-opacity="${opacity}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">` +
  parts.join("").replaceAll('fill="INK"', `fill="${ink}"`) +
  `</g></svg>\n`;

// Colourways: wine ink on light backgrounds, peach ink on wine backgrounds (Lagos Sunset tokens).
await writeFile(path.join(root, "public/patterns/doodles-light.svg"), make("#6B1D2F", 0.14));
await writeFile(path.join(root, "public/patterns/doodles-dark.svg"), make("#FFEDE4", 0.12));
console.log(`pattern: ${placed.length} doodles, ${fillers} fillers, ${parts.length} marks`);
