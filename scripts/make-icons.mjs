// Generates the PWA icons and favicon from design/icon.svg.  Run: pnpm icons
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
console.log("icons written");
