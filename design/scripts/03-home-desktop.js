// Website › Home at 1440px.
const page = await pageNamed("Website");
const old = findByName(page, "Home — Desktop 1440");
if (old) old.remove();
const W = screen(page, "Home — Desktop 1440", 1440);
W.fills = [await paint("color/bg/surface")];
const section = async (name, bg) => {
  const s = AL("VERTICAL", W, name, { fill: true });
  s.fills = [await paint(bg)];
  s.paddingLeft = s.paddingRight = 120;
  s.paddingTop = s.paddingBottom = 88;
  await gap(s, "spacing/8");
  return s;
};

const header = AL("HORIZONTAL", W, "Header", { fill: true });
header.paddingLeft = header.paddingRight = 120;
header.paddingTop = header.paddingBottom = 18;
header.counterAxisAlignItems = "CENTER";
await gap(header, "spacing/8");
header.fills = [await paint("color/bg/surface")];
header.strokes = [await paint("color/border/subtle")];
header.strokeBottomWeight = 1;
header.strokeTopWeight = header.strokeLeftWeight = header.strokeRightWeight = 0;
await text(header, "amor", "Heading/L", "color/text/brand", { name: "Logo" });
const nav = AL("HORIZONTAL", header, "Nav", { grow: true });
nav.primaryAxisAlignItems = "CENTER";
await gap(nav, "spacing/8");
for (const l of COPY.nav) await text(nav, l, "Label/M", "color/text/primary");
button(header, "Primary", "Medium", COPY.cta);

const hero = AL("HORIZONTAL", W, "Hero", { fill: true });
hero.fills = [await paint("color/bg/brand")];
hero.paddingLeft = hero.paddingRight = 120;
hero.paddingTop = hero.paddingBottom = 96;
hero.counterAxisAlignItems = "CENTER";
hero.itemSpacing = 64;
const ht = AL("VERTICAL", hero, "Hero text", { grow: true });
await gap(ht, "spacing/6");
await text(ht, COPY.h1, "Display/XL", "color/text/on-brand", { name: "H1", fill: true });
const lede = await text(ht, COPY.lede, "Body/L", "color/text/on-brand");
lede.resize(520, lede.height);
lede.textAutoResize = "HEIGHT";
const ctas = AL("HORIZONTAL", ht, "CTAs");
ctas.counterAxisAlignItems = "CENTER";
await gap(ctas, "spacing/6");
button(ctas, "Primary", "Large", COPY.cta);
await text(ctas, "See how it works", "Label/M", "color/text/on-brand");
const trust = AL("HORIZONTAL", ht, "Trust");
await gap(trust, "spacing/2");
trust.paddingTop = 12;
badge(trust, "Neutral", "NIN + live selfie for everyone");
badge(trust, "Neutral", "Safety tools always free");
badge(trust, "Neutral", "Lagos first");
hero.appendChild(comp("ProfileCard").createInstance());

const how = await section("How it works", "color/bg/surface");
await text(how, "From swipe to a real date", "Display/L", "color/text/primary", { fill: true });
const steps = AL("HORIZONTAL", how, "Steps", { fill: true });
await gap(steps, "spacing/4");
for (const [i, [h, b]] of COPY.steps.entries()) {
  const c = await card(steps, `Step ${i + 1}`, "color/bg/app");
  c.layoutGrow = 1;
  await numberDot(c, i + 1);
  await text(c, h, "Heading/S", "color/text/primary", { fill: true });
  await text(c, b, "Body/S", "color/text/secondary", { fill: true });
}
for (const c of steps.children) c.layoutSizingVertical = "FILL";

const safety = await section("Safety", "color/bg/app");
const sh = AL("VERTICAL", safety, "Heading", { fill: true });
await gap(sh, "spacing/3");
await text(sh, "Safe by design, and always free", "Display/L", "color/text/primary", {
  fill: true,
});
await text(
  sh,
  "Every safety tool is free, forever. Nobody pays to be protected.",
  "Body/L",
  "color/text/secondary",
  { fill: true },
);
for (let r = 0; r < 2; r++) {
  const row = AL("HORIZONTAL", safety, `Safety row ${r + 1}`, { fill: true });
  await gap(row, "spacing/4");
  for (const [h, b] of COPY.safety.slice(r * 3, r * 3 + 3)) {
    const c = await card(row, h, "color/bg/surface", "spacing/6", "spacing/6", "spacing/2");
    c.layoutGrow = 1;
    await text(c, h, "Heading/S", "color/text/primary", { fill: true });
    await text(c, b, "Body/M", "color/text/secondary", { fill: true });
  }
  for (const c of row.children) c.layoutSizingVertical = "FILL";
}

const dates = await section("Real dates", "color/bg/surface");
await text(dates, "Chats that turn into dates", "Display/L", "color/text/primary", { fill: true });
const drow = AL("HORIZONTAL", dates, "Date features", { fill: true });
await gap(drow, "spacing/4");
for (const [h, b, bg, fg] of COPY.dates) {
  const c = await card(drow, h, bg, "spacing/8", "spacing/8");
  c.layoutGrow = 1;
  if (bg === "color/bg/surface") {
    c.strokes = [await paint("color/border/subtle")];
    c.strokeWeight = 1.5;
  }
  await text(c, h, "Heading/M", fg, { fill: true });
  await text(c, b, "Body/M", fg, { fill: true });
}
for (const c of drow.children) c.layoutSizingVertical = "FILL";

const price = await section("Pricing", "color/bg/app");
await text(price, "Free where it matters", "Display/L", "color/text/primary", { fill: true });
const prow = AL("HORIZONTAL", price, "Plans", { fill: true });
await gap(prow, "spacing/6");
const plan = async (title, amount, items, dark) => {
  const c = await card(
    prow,
    title,
    dark ? "color/bg/brand" : "color/bg/surface",
    "spacing/8",
    "spacing/8",
    "spacing/4",
  );
  c.layoutGrow = 1;
  await text(c, title, "Heading/M", dark ? "color/text/on-brand" : "color/text/primary", {
    fill: true,
  });
  await text(c, amount, "Display/L", dark ? "color/text/accent-on-brand" : "color/text/brand", {
    fill: true,
  });
  for (const it of items)
    await text(c, `✓  ${it}`, "Body/M", dark ? "color/text/on-brand" : "color/text/primary", {
      fill: true,
    });
};
await plan("Free forever", "₦0", COPY.free, false);
await plan("Amor Plus", "₦6,000/month", COPY.plus, true);
for (const c of prow.children) c.layoutSizingVertical = "FILL";

const cta = await section("Final CTA", "color/bg/brand-strong");
cta.counterAxisAlignItems = "CENTER";
await text(cta, "Ready to meet someone real?", "Display/L", "color/text/on-brand");
button(cta, "Primary", "Large", COPY.cta);
const footer = AL("HORIZONTAL", W, "Footer", { fill: true });
footer.fills = [await paint("color/bg/brand-strong")];
footer.paddingLeft = footer.paddingRight = 120;
footer.paddingTop = 32;
footer.paddingBottom = 48;
footer.counterAxisAlignItems = "CENTER";
await gap(footer, "spacing/8");
await text(footer, "amor", "Heading/M", "color/text/accent-on-brand");
const links = AL("HORIZONTAL", footer, "Links", { grow: true });
await gap(links, "spacing/6");
for (const l of COPY.footer) await text(links, l, "Body/S", "color/text/on-brand");
await text(footer, "© 2026 Amor. Made in Lagos.", "Body/S", "color/text/on-brand");
return { id: W.id, height: W.height };
