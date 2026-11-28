// Generates Amor's doodle background: an original repeating tile of line-art icons
// (Lucide icons, ISC licence, plus hand-drawn Lagos doodles), in two colourways.
//   node scripts/make-pattern.mjs  →  public/patterns/doodles-light.svg, doodles-dark.svg
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const LUCIDE = path.join(root, "node_modules/lucide-static/icons");
const TILE = 480;

// Our own doodles (24×24, stroke only): the things that make Amor Nigerian.
const CUSTOM = {
  "jollof-pot":
    '<path d="M4 11h16v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M6 11c0-3 3-5 6-5s6 2 6 5"/><path d="M2 12h2M20 12h2"/><path d="M9 2.5c0 1 1 1 1 2M14 2.5c0 1 1 1 1 2"/>',
  danfo:
    '<path d="M3 7h15l3 4v6H3z"/><path d="M5 9h3v3H5zM10 9h3v3h-3zM15 9h2l2 3h-4z"/><path d="M3 14h18"/><circle cx="7" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  suya: '<path d="M3 21 21 3"/><circle cx="8" cy="16" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="16" cy="8" r="2.2"/>',
  "palm-tree":
    '<path d="M12 22c0-5 1-9 0-13"/><path d="M12 9C9 6 5 6 3 8M12 9c3-3 7-3 9-1M12 9c-2-4-1-7 1-8M12 9c-4-1-6 1-7 4M12 9c4-1 6 1 7 4"/>',
  rings:
    '<circle cx="9" cy="14" r="5"/><circle cx="15" cy="14" r="5"/><path d="M13 5l2-2 2 2-2 3z"/>',
  gele: '<path d="M5 15c0-5 3-8 7-8s7 3 7 8"/><path d="M4 15c3-2 13-2 16 0"/><path d="M8 8c2-3 6-3 8 0"/><path d="M12 7l2-4"/><path d="M8 18c1 2 7 2 8 0"/>',
  "love-letter":
    '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="m3 8 9 6 9-6"/><path d="M12 3.5c-.6-.7-1.8-.6-2 .3-.3 1 1.2 1.8 2 2.4.8-.6 2.3-1.4 2-2.4-.2-.9-1.4-1-2-.3z"/>',
};
const LUCIDE_ICONS = [
  "heart",
  "heart-handshake",
  "music",
  "guitar",
  "headphones",
  "coffee",
  "cup-soda",
  "camera",
  "gift",
  "cake-slice",
  "party-popper",
  "sun",
  "bike",
  "plane",
  "ticket",
  "calendar-heart",
  "message-circle",
  "message-circle-heart",
  "phone",
  "sparkles",
  "flower",
  "flower-2",
  "gem",
  "crown",
  "umbrella",
  "ice-cream-cone",
  "pizza",
  "mic",
  "popcorn",
  "dice-5",
  "gamepad-2",
  "book-open",
  "glasses",
  "moon",
  "smile",
  "laugh",
  "cherry",
  "wine",
  "star",
];

// Deterministic randomness so the pattern never changes between builds.
let seed = 20261128;
const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const inner = async (name) => {
  if (CUSTOM[name]) return CUSTOM[name];
  const svg = await readFile(path.join(LUCIDE, `${name}.svg`), "utf8");
  return svg.slice(svg.indexOf(">", svg.indexOf("<svg")) + 1, svg.lastIndexOf("</svg>")).trim();
};

const names = [...Object.keys(CUSTOM), ...Object.keys(CUSTOM), ...LUCIDE_ICONS]; // Lagos doodles appear twice as often
const bodies = Object.fromEntries(
  await Promise.all([...new Set(names)].map(async (n) => [n, await inner(n)])),
);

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
  `<g fill="none" stroke="${ink}" stroke-opacity="${opacity}" fill-opacity="${opacity}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">` +
  parts.join("").replaceAll('fill="INK"', `fill="${ink}"`) +
  `</g></svg>\n`;

// Colourways: wine ink on light backgrounds, peach ink on wine backgrounds (Lagos Sunset tokens).
await writeFile(path.join(root, "public/patterns/doodles-light.svg"), make("#6B1D2F", 0.14));
await writeFile(path.join(root, "public/patterns/doodles-dark.svg"), make("#FFEDE4", 0.12));
console.log(`pattern: ${placed.length} doodles, ${fillers} fillers, ${parts.length} marks`);
