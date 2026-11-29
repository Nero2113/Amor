// Helpers shared by screen scripts (appended after _prelude.js by build.sh).
const ds = figma.root.children.find((p) => p.name === "Design system");
const comp = (name) =>
  ds.findOne((n) => (n.type === "COMPONENT_SET" || n.type === "COMPONENT") && n.name === name);
const button = (parent, variant, size, label, fill) => {
  const i = comp("Button")
    .children.find((c) => c.name === `Variant=${variant}, Size=${size}`)
    .createInstance();
  i.setProperties({ [labelKey(i)]: label });
  parent.appendChild(i);
  if (fill) i.layoutSizingHorizontal = "FILL";
  if (variant !== "Ghost") i.rotation = 1.2; // taped label tilt (CSS rotate(-1.2deg))
  return i;
};
const badge = (parent, tone, label) => {
  const i = comp("Badge")
    .children.find((c) => c.name === `Tone=${tone}`)
    .createInstance();
  i.findOne((n) => n.type === "TEXT").characters = label;
  parent.appendChild(i);
  return i;
};
const screen = (page, name, width) => {
  let maxX = 0;
  for (const c of page.children) maxX = Math.max(maxX, c.x + c.width);
  const W = AL("VERTICAL", page, name);
  W.resize(width, 100);
  W.counterAxisSizingMode = "FIXED";
  W.primaryAxisSizingMode = "AUTO";
  W.x = maxX ? maxX + 160 : 0;
  W.y = 0;
  return W;
};
const card = async (
  parent,
  name,
  bg,
  padX = "spacing/6",
  padY = "spacing/6",
  gapName = "spacing/3",
) => {
  const c = AL("VERTICAL", parent, name);
  c.fills = [await paint(bg)];
  await radius(c, "radius/lg");
  await pad(c, padX, padY);
  await gap(c, gapName);
  return c;
};
const numberDot = async (parent, n) => {
  const d = figma.createFrame();
  d.name = "Number";
  parent.appendChild(d);
  d.layoutMode = "HORIZONTAL";
  d.primaryAxisAlignItems = "CENTER";
  d.counterAxisAlignItems = "CENTER";
  d.resize(36, 36);
  d.primaryAxisSizingMode = "FIXED";
  d.counterAxisSizingMode = "FIXED";
  await radius(d, "radius/full");
  d.fills = [await paint("color/bg/brand")];
  await text(d, String(n), "Label/M", "color/text/on-brand");
  return d;
};
// Copy comes from src/content/site.json (injected as SITE by build.sh), shared with the Next.js pages.
const COPY = {
  h1: SITE.home.title,
  lede: SITE.home.intro,
  cta: SITE.cta,
  nav: SITE.nav.map((n) => n.label),
  footer: SITE.footer.map((n) => n.label),
  steps: SITE.steps.map((s) => [s.title, s.short]),
  safety: SITE.safety.map((s) => [s.title, s.body]),
  dates: SITE.dateFeatures.map((d) => [
    d.title,
    d.body,
    { brand: "color/bg/brand", accent: "color/bg/accent", surface: "color/bg/surface" }[d.tone],
    { brand: "color/text/on-brand", accent: "color/text/on-accent", surface: "color/text/primary" }[
      d.tone
    ],
  ]),
  free: SITE.plans.free.items,
  plus: SITE.plans.plus.items,
};

// ----- Shared website chrome -----
const siteHeader = async (W, desktop, activeLabel) => {
  const h = AL("HORIZONTAL", W, "Header", { fill: true });
  h.counterAxisAlignItems = "CENTER";
  h.fills = [await paint("color/bg/surface")];
  h.strokes = [await paint("color/border/subtle")];
  h.strokeBottomWeight = 1;
  h.strokeTopWeight = h.strokeLeftWeight = h.strokeRightWeight = 0;
  if (desktop) {
    h.paddingLeft = h.paddingRight = 120;
    h.paddingTop = h.paddingBottom = 18;
    await gap(h, "spacing/8");
  } else {
    h.primaryAxisAlignItems = "SPACE_BETWEEN";
    await pad(h, "spacing/4", "spacing/3");
  }
  await text(h, "amor", "Heading/L", "color/text/brand", { name: "Logo" });
  if (desktop) {
    const nav = AL("HORIZONTAL", h, "Nav", { grow: true });
    nav.primaryAxisAlignItems = "CENTER";
    await gap(nav, "spacing/8");
    for (const l of COPY.nav) {
      const t = await text(
        nav,
        l,
        "Label/M",
        l === activeLabel ? "color/text/brand" : "color/text/primary",
      );
      if (l === activeLabel) {
        t.textDecoration = "UNDERLINE";
      }
    }
    button(h, "Primary", "Medium", COPY.cta);
  } else {
    const menu = AL("HORIZONTAL", h, "Menu button");
    menu.counterAxisAlignItems = "CENTER";
    menu.primaryAxisAlignItems = "CENTER";
    menu.resize(92, 44);
    menu.primaryAxisSizingMode = "FIXED";
    menu.counterAxisSizingMode = "FIXED";
    await gap(menu, "spacing/2");
    menu.strokes = [await paint("color/border/strong")];
    menu.strokeWeight = 1.5;
    await radius(menu, "radius/md");
    const b = figma.createNodeFromSvg(
      '<svg width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M4 6h16M4 12h16M4 18h16" stroke="#6B1D2F" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
    );
    b.fills = [];
    b.name = "icon/menu";
    menu.appendChild(b);
    await text(menu, "Menu", "Label/S", "color/text/brand");
  }
  return h;
};
const siteFooter = async (W, desktop) => {
  const f = AL(desktop ? "HORIZONTAL" : "VERTICAL", W, "Footer", { fill: true });
  f.fills = [await paint("color/bg/brand-strong")];
  if (desktop) {
    f.paddingLeft = f.paddingRight = 120;
    f.paddingTop = 32;
    f.paddingBottom = 48;
    f.counterAxisAlignItems = "CENTER";
    await gap(f, "spacing/8");
  } else {
    await pad(f, "spacing/4", "spacing/8");
    await gap(f, "spacing/4");
  }
  await text(f, "amor", "Heading/M", "color/text/accent-on-brand");
  const links = AL("HORIZONTAL", f, "Links", desktop ? { grow: true } : { fill: true });
  if (desktop) await gap(links, "spacing/6");
  else {
    links.layoutWrap = "WRAP";
    links.itemSpacing = 16;
    links.counterAxisSpacing = 12;
  }
  for (const l of COPY.footer) await text(links, l, "Body/S", "color/text/on-brand");
  await text(f, SITE.copyright, "Body/S", "color/text/on-brand");
  return f;
};
// A full-width band with page padding.
const band = async (W, name, bg, desktop) => {
  const s = AL("VERTICAL", W, name, { fill: true });
  s.fills = [await paint(bg)];
  if (desktop) {
    s.paddingLeft = s.paddingRight = 120;
    s.paddingTop = s.paddingBottom = 80;
    await gap(s, "spacing/8");
  } else {
    await pad(s, "spacing/4", "spacing/10");
    await gap(s, "spacing/6");
  }
  return s;
};
// Lay out children in rows of n equal columns (desktop) or a single column (mobile).
const grid = async (parent, name, n, desktop) => {
  const rows = [];
  return {
    async cell(i) {
      const r = Math.floor(i / (desktop ? n : 1));
      if (!rows[r]) {
        rows[r] = AL("HORIZONTAL", parent, `${name} row ${r + 1}`, { fill: true });
        await gap(rows[r], "spacing/4");
      }
      return rows[r];
    },
    finish() {
      for (const r of rows)
        for (const c of r.children) {
          c.layoutGrow = 1;
          c.layoutSizingVertical = "FILL";
        }
    },
  };
};
const ctaBand = async (W, desktop, title, body) => {
  const c = await band(W, "Closing CTA", "color/bg/brand-strong", desktop);
  c.counterAxisAlignItems = desktop ? "CENTER" : "MIN";
  await text(
    c,
    title,
    desktop ? "Display/L" : "Heading/L",
    "color/text/on-brand",
    desktop ? {} : { fill: true },
  );
  if (body) await text(c, body, "Body/L", "color/text/on-brand", desktop ? {} : { fill: true });
  button(c, "Primary", "Large", COPY.cta, !desktop);
  return c;
};
