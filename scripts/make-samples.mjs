// Draws Amor's own sample pictures (no people, no third-party photos), used by the homepage and design previews:
//   node scripts/make-samples.mjs  →  public/samples/lagoon-wide.jpg (1600×900), palm-tall.jpg (800×1400)
// Everything here is drawn from shapes in code, so Amor owns it outright (see public/samples/CREDITS.md).
import path from "node:path";
import sharp from "sharp";

const out = path.resolve(import.meta.dirname, "..", "public", "samples");

// A small deterministic random, so the pictures come out the same every time.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function sky(w, h, id) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#3B1230"/><stop offset="0.35" stop-color="#9E2F4A"/>
    <stop offset="0.62" stop-color="#FF6B4A"/><stop offset="0.82" stop-color="#FFB547"/>
    <stop offset="1" stop-color="#FFD9A0"/></linearGradient>`;
}

function lagoon() {
  const W = 1600,
    H = 900,
    horizon = 560;
  const towers = [];
  let x = 120;
  while (x < 1500) {
    const w = 30 + rnd() * 60,
      h = 40 + rnd() * 150;
    towers.push(
      `<rect x="${x.toFixed(0)}" y="${(horizon - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" rx="3"/>`,
    );
    x += w + 6 + rnd() * 26;
  }
  const ripples = Array.from({ length: 46 }, (_, i) => {
    const y = horizon + 14 + i * 7.4,
      half = 40 + rnd() * 160 * (1 - i / 60),
      cx = 1040 + (rnd() - 0.5) * 60;
    return `<rect x="${(cx - half).toFixed(0)}" y="${y.toFixed(0)}" width="${(half * 2).toFixed(0)}" height="3" rx="1.5" fill="#FFD9A0" opacity="${(0.75 - i / 70).toFixed(2)}"/>`;
  }).join("");
  const boats = `<path d="M300 690 q60 18 120 0 l-14 14 h-92z" fill="#2E0A14"/><path d="M356 690 v-70 l40 64z" fill="#2E0A14" opacity="0.85"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>${sky(W, H, "s")}<linearGradient id="w" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#C2475A"/><stop offset="1" stop-color="#3B1230"/></linearGradient>
      <radialGradient id="g" cx="0.65" cy="0.6" r="0.35"><stop offset="0" stop-color="#FFE7B8" stop-opacity="0.9"/>
      <stop offset="1" stop-color="#FFE7B8" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${horizon}" fill="url(#s)"/><rect width="${W}" height="${H}" fill="url(#g)"/>
    <circle cx="1040" cy="${horizon - 40}" r="92" fill="#FFE7B8"/>
    <g fill="#5A1A33" opacity="0.92">${towers.join("")}</g>
    <path d="M820 ${horizon - 2} q220 -70 440 0z" fill="#5A1A33" opacity="0.9"/>
    <rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#w)"/>${ripples}${boats}</svg>`;
}

function palm() {
  const W = 800,
    H = 1400;
  const fronds = Array.from({ length: 9 }, (_, i) => {
    const a = (-160 + i * 40 + (rnd() - 0.5) * 12) * (Math.PI / 180),
      len = 250 + rnd() * 70;
    const ex = 470 + Math.cos(a) * len,
      ey = 470 + Math.sin(a) * len * 0.75 + len * 0.35;
    const cx = 470 + Math.cos(a) * len * 0.55,
      cy = 470 + Math.sin(a) * len * 0.55 - 40;
    return `<path d="M470 470 Q${cx.toFixed(0)} ${cy.toFixed(0)} ${ex.toFixed(0)} ${ey.toFixed(0)}" stroke="#2E0A14" stroke-width="${(26 - i).toFixed(0)}" fill="none" stroke-linecap="round"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>${sky(W, H, "s")}</defs><rect width="${W}" height="${H}" fill="url(#s)"/>
    <circle cx="260" cy="980" r="120" fill="#FFE7B8"/>
    <path d="M0 1080 q400 -60 800 -10 v330 h-800z" fill="#6B1D2F"/>
    <path d="M0 1160 q400 -40 800 10 v240 h-800z" fill="#3B1230"/>
    <path d="M470 470 C450 700 520 900 430 1180" stroke="#2E0A14" stroke-width="34" fill="none" stroke-linecap="round"/>
    ${fronds}<circle cx="470" cy="478" r="22" fill="#2E0A14"/></svg>`;
}

await sharp(Buffer.from(lagoon()))
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile(path.join(out, "lagoon-wide.jpg"));
await sharp(Buffer.from(palm()))
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile(path.join(out, "palm-tall.jpg"));
console.log("wrote public/samples/lagoon-wide.jpg and palm-tall.jpg");
