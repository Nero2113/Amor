// Doodle wallpaper (same tile as public/patterns, made by `pnpm pattern`), laid over the same places
// the code uses it: dark on the home hero, closing CTA bands and wine app screens; light on page
// headers and peach app screens. Runs last so it covers every screen built before it.
const img = (b64) => figma.createImage(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))).hash;
const HASH = { light: img(PATTERNS.light), dark: img(PATTERNS.dark) };
const tile = (kind) => ({
  type: "IMAGE",
  imageHash: HASH[kind],
  scaleMode: "TILE",
  scalingFactor: 0.5, // 960px PNG → 480px tile, matching background-size: 480px in code
});
const solid = (n) => n.fills && n.fills.find((f) => f.type === "SOLID");
const isWine = (f) => f && f.color.r < 0.5; // wine #6B1D2F / deep #2E0A14
const isPeach = (f) => f && f.color.r > 0.99 && f.color.g > 0.9 && f.color.g < 0.95; // #FFEDE4
const addTile = (n, kind) => {
  const base = n.fills.filter((f) => f.type !== "IMAGE");
  n.fills = [...base, tile(kind)];
  done.push(`${n.name}:${kind}`);
};
const done = [];
for (const page of figma.root.children) {
  if (page.name === "Design system") continue;
  await figma.setCurrentPageAsync(page);
  for (const s of page.children) {
    if (s.type !== "FRAME") continue;
    if (page.name === "Website") {
      for (const c of s.children) {
        if (c.name === "Hero" || /CTA$/.test(c.name)) addTile(c, "dark");
        if (c.name === "Page hero") addTile(c, "light");
      }
    } else {
      const f = solid(s);
      if (isWine(f)) addTile(s, "dark");
      else if (isPeach(f)) addTile(s, "light");
      for (const c of s.children) {
        const cf = solid(c);
        if (c.name === "Brand panel" && isWine(cf)) addTile(c, "dark");
        if (c.name === "Main" && isPeach(cf)) addTile(c, "light");
      }
    }
  }
}
return { count: done.length, done };
