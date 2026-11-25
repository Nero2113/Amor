// Website › Home at 390px (phones).
const page = await pageNamed("Website");
const old = findByName(page, "Home — Mobile 390");
if (old) old.remove();
const W = screen(page, "Home — Mobile 390", 390);
W.fills = [await paint("color/bg/surface")];
const section = async (name, bg) => {
  const s = AL("VERTICAL", W, name, { fill: true });
  s.fills = [await paint(bg)];
  await pad(s, "spacing/4", "spacing/12");
  await gap(s, "spacing/6");
  return s;
};

const header = AL("HORIZONTAL", W, "Header", { fill: true });
header.primaryAxisAlignItems = "SPACE_BETWEEN";
header.counterAxisAlignItems = "CENTER";
await pad(header, "spacing/4", "spacing/3");
header.fills = [await paint("color/bg/surface")];
header.strokes = [await paint("color/border/subtle")];
header.strokeBottomWeight = 1;
header.strokeTopWeight = header.strokeLeftWeight = header.strokeRightWeight = 0;
await text(header, "amor", "Heading/L", "color/text/brand", { name: "Logo" });
const menu = AL("HORIZONTAL", header, "Menu button");
menu.counterAxisAlignItems = "CENTER";
menu.primaryAxisAlignItems = "CENTER";
menu.resize(92, 44);
menu.primaryAxisSizingMode = "FIXED";
menu.counterAxisSizingMode = "FIXED";
await gap(menu, "spacing/2");
menu.strokes = [await paint("color/border/strong")];
menu.strokeWeight = 1.5;
await radius(menu, "radius/md");
const burger = figma.createNodeFromSvg(
  '<svg width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M4 6h16M4 12h16M4 18h16" stroke="#6B1D2F" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
);
burger.name = "icon/menu";
menu.appendChild(burger);
await text(menu, "Menu", "Label/S", "color/text/brand");

const hero = await section("Hero", "color/bg/brand");
await text(hero, COPY.h1, "Display/L", "color/text/on-brand", { name: "H1", fill: true });
await text(hero, COPY.lede, "Body/M", "color/text/on-brand", { fill: true });
button(hero, "Primary", "Large", COPY.cta, true);
const trust = AL("HORIZONTAL", hero, "Trust", { fill: true });
trust.layoutWrap = "WRAP";
trust.itemSpacing = 8;
trust.counterAxisSpacing = 8;
badge(trust, "Neutral", "NIN + live selfie for everyone");
badge(trust, "Neutral", "Safety tools always free");
const pc = comp("ProfileCard").createInstance();
hero.appendChild(pc);

const how = await section("How it works", "color/bg/surface");
await text(how, "From swipe to a real date", "Heading/L", "color/text/primary", { fill: true });
for (const [i, [h, b]] of COPY.steps.entries()) {
  const r = AL("HORIZONTAL", how, `Step ${i + 1}`, { fill: true });
  await gap(r, "spacing/4");
  await numberDot(r, i + 1);
  const c = AL("VERTICAL", r, "Copy", { grow: true });
  c.itemSpacing = 4;
  await text(c, h, "Heading/S", "color/text/primary", { fill: true });
  await text(c, b, "Body/S", "color/text/secondary", { fill: true });
}

const safety = await section("Safety", "color/bg/app");
await text(safety, "Safe by design, and always free", "Heading/L", "color/text/primary", {
  fill: true,
});
for (const [h, b] of COPY.safety.slice(0, 5)) {
  const c = await card(safety, h, "color/bg/surface", "spacing/4", "spacing/4", "spacing/1");
  c.layoutSizingHorizontal = "FILL";
  await text(c, h, "Heading/S", "color/text/primary", { fill: true });
  await text(c, b, "Body/S", "color/text/secondary", { fill: true });
}

const dates = await section("Real dates", "color/bg/surface");
await text(dates, "Chats that turn into dates", "Heading/L", "color/text/primary", { fill: true });
for (const [h, b, bg, fg] of COPY.dates) {
  const c = await card(dates, h, bg);
  c.layoutSizingHorizontal = "FILL";
  if (bg === "color/bg/surface") {
    c.strokes = [await paint("color/border/subtle")];
    c.strokeWeight = 1.5;
  }
  await text(c, h, "Heading/M", fg, { fill: true });
  await text(c, b, "Body/M", fg, { fill: true });
}

const price = await section("Pricing", "color/bg/app");
await text(price, "Free where it matters", "Heading/L", "color/text/primary", { fill: true });
for (const [title, amount, items, dark] of [
  ["Free forever", "₦0", COPY.free.slice(0, 4), false],
  ["Amor Plus", "₦6,000/month", COPY.plus.slice(0, 3), true],
]) {
  const c = await card(price, title, dark ? "color/bg/brand" : "color/bg/surface");
  c.layoutSizingHorizontal = "FILL";
  await text(c, title, "Heading/S", dark ? "color/text/on-brand" : "color/text/primary", {
    fill: true,
  });
  await text(c, amount, "Heading/L", dark ? "color/text/accent-on-brand" : "color/text/brand", {
    fill: true,
  });
  for (const it of items)
    await text(c, `✓  ${it}`, "Body/M", dark ? "color/text/on-brand" : "color/text/primary", {
      fill: true,
    });
}

const cta = await section("Final CTA", "color/bg/brand-strong");
await text(cta, "Ready to meet someone real?", "Heading/L", "color/text/on-brand", { fill: true });
button(cta, "Primary", "Large", COPY.cta, true);
const footer = AL("VERTICAL", W, "Footer", { fill: true });
footer.fills = [await paint("color/bg/brand-strong")];
await pad(footer, "spacing/4", "spacing/8");
await gap(footer, "spacing/4");
await text(footer, "amor", "Heading/M", "color/text/accent-on-brand");
const links = AL("HORIZONTAL", footer, "Links", { fill: true });
links.layoutWrap = "WRAP";
links.itemSpacing = 16;
links.counterAxisSpacing = 12;
for (const l of COPY.footer) await text(links, l, "Body/S", "color/text/on-brand");
await text(footer, "© 2026 Amor. Made in Lagos.", "Body/S", "color/text/on-brand");
return { id: W.id, height: W.height };
