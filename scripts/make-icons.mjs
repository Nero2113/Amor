// Generates the PWA icons and favicon from design/icon.svg (the heart pin), and the email's pin.  Run: pnpm icons
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const svg = await readFile(path.join(root, "design/icon.svg"));
const out = (f) => path.join(root, f);
const render = (size, file) =>
  sharp(svg, { density: 384 }).resize(size, size).png().toFile(out(file));

await render(192, "public/icons/192.png");
await render(512, "public/icons/512.png");
await render(512, "public/icons/maskable-512.png"); // mark sits inside the 80% safe zone
await render(180, "public/icons/apple-touch-icon.png");
await render(48, "src/app/icon.png");
// The heart pin alone (transparent), for the sign-in email's header (email apps don't show inline SVG).
const pin = `<svg xmlns="http://www.w3.org/2000/svg" width="74" height="100" viewBox="0 0 74 100">
  <path d="M37 98 C37 98 4 62 4 37 A33 33 0 0 1 70 37 C70 62 37 98 37 98Z" fill="#FF6B4A"/>
  <path d="M37 52 C29 46 23 41 23 34 A7 7 0 0 1 37 31 A7 7 0 0 1 51 34 C51 41 45 46 37 52Z" fill="#FFFFFF"/></svg>`;
await sharp(Buffer.from(pin), { density: 384 })
  .resize(48, 64)
  .png()
  .toFile(out("public/icons/pin-email.png"));
console.log("icons written");
