// App › shell (Discover tab), Welcome and Offline, phone (390×844) and desktop (1440×900).
const page = await pageNamed("App");
const navSet = comp("NavItem");
const bottomNav = comp("BottomNav"),
  sidebar = comp("Sidebar");
const built = [];
const frame = (name, w, h, x, y) => {
  const old = findByName(page, name);
  if (old) old.remove();
  const f = figma.createFrame();
  f.name = name;
  page.appendChild(f);
  f.resize(w, h);
  f.x = x;
  f.y = y;
  f.clipsContent = true;
  return f;
};
const emptyState = async (parent, title, body, desktop) => {
  const c = AL("VERTICAL", parent, "Empty state");
  c.counterAxisAlignItems = "CENTER";
  await gap(c, "spacing/4");
  c.layoutGrow = 1;
  c.primaryAxisAlignItems = "CENTER";
  const art = figma.createFrame();
  art.name = "Sunset mark";
  art.resize(96, 96);
  art.fills = [];
  c.appendChild(art);
  const sun = figma.createEllipse();
  sun.resize(72, 72);
  sun.x = 12;
  sun.y = 4;
  sun.fills = [await paint("color/bg/accent")];
  art.appendChild(sun);
  const ground = figma.createRectangle();
  ground.resize(96, 28);
  ground.y = 68;
  ground.fills = [await paint("color/bg/brand")];
  await radius(ground, "radius/sm");
  art.appendChild(ground);
  await text(c, title, desktop ? "Display/L" : "Heading/L", "color/text/primary");
  const b = await text(c, body, "Body/M", "color/text/secondary");
  b.textAlignHorizontal = "CENTER";
  b.resize(desktop ? 420 : 300, b.height);
  b.textAutoResize = "HEIGHT";
  return c;
};
// Shell: Discover tab
const discoverTab = APP.tabs[0];
{
  // phone
  const f = frame("Discover — Mobile 390", 390, 844, 0, 0);
  f.layoutMode = "VERTICAL";
  f.primaryAxisSizingMode = "FIXED";
  f.fills = [await paint("color/bg/app")];
  const top = AL("HORIZONTAL", f, "Top bar", { fill: true });
  top.primaryAxisAlignItems = "SPACE_BETWEEN";
  top.counterAxisAlignItems = "CENTER";
  await pad(top, "spacing/4", "spacing/3");
  top.fills = [await paint("color/bg/surface")];
  await text(top, "amor", "Heading/L", "color/text/brand");
  badge(top, "Verified", "✓ Verified");
  const main = AL("VERTICAL", f, "Main", { fill: true });
  main.layoutGrow = 1;
  main.counterAxisAlignItems = "CENTER";
  main.primaryAxisAlignItems = "CENTER";
  await pad(main, "spacing/4", "spacing/6");
  await emptyState(main, discoverTab.label, discoverTab.body, false);
  const bn = bottomNav.createInstance();
  f.appendChild(bn);
  bn.layoutSizingHorizontal = "FILL";
  built.push(f.name);
}
{
  // desktop
  const f = frame("Discover — Desktop 1440", 1440, 900, 560, 0);
  f.layoutMode = "HORIZONTAL";
  f.primaryAxisSizingMode = "FIXED";
  f.counterAxisSizingMode = "FIXED";
  f.fills = [await paint("color/bg/app")];
  const sb = sidebar.createInstance();
  f.appendChild(sb);
  sb.layoutSizingVertical = "FILL";
  const main = AL("VERTICAL", f, "Main");
  main.layoutGrow = 1;
  main.layoutSizingVertical = "FILL";
  main.counterAxisAlignItems = "CENTER";
  main.primaryAxisAlignItems = "CENTER";
  await pad(main, "spacing/16", "spacing/12");
  await emptyState(main, discoverTab.label, discoverTab.body, true);
  built.push(f.name);
}
// Welcome + Offline (no navigation)
for (const [key, x] of [
  ["welcome", 0],
  ["offline", 2160],
]) {
  const d = APP[key];
  for (const desktop of [false, true]) {
    const f = frame(
      `${key === "welcome" ? "Welcome" : "Offline"} — ${desktop ? "Desktop 1440" : "Mobile 390"}`,
      desktop ? 1440 : 390,
      desktop ? 900 : 844,
      x + (desktop ? 560 : 0),
      1100,
    );
    f.layoutMode = "VERTICAL";
    f.primaryAxisSizingMode = "FIXED";
    f.counterAxisSizingMode = "FIXED";
    f.counterAxisAlignItems = "CENTER";
    f.primaryAxisAlignItems = "CENTER";
    f.fills = [await paint(key === "welcome" ? "color/bg/brand" : "color/bg/app")];
    await pad(f, "spacing/6", "spacing/12");
    await gap(f, "spacing/6");
    if (key === "welcome") {
      await text(f, "amor", "Display/L", "color/text/accent-on-brand");
      await text(f, d.title, desktop ? "Display/XL" : "Display/L", "color/text/on-brand");
      const b = await text(f, d.body, "Body/L", "color/text/on-brand");
      b.textAlignHorizontal = "CENTER";
      b.resize(desktop ? 520 : 320, b.height);
      b.textAutoResize = "HEIGHT";
      // Matches src/app/app/page.tsx: "Get started" → sign-in, then a quiet link back to the website.
      const actions = AL("VERTICAL", f, "Actions");
      await gap(actions, "spacing/3");
      actions.resize(320, 10);
      actions.counterAxisSizingMode = "FIXED";
      actions.primaryAxisSizingMode = "AUTO"; // resize() fixed the height; let it hug the buttons
      button(actions, "Primary", "Large", d.start, true);
      const back = button(actions, "Ghost", "Large", d.back, true);
      back.findOne((n) => n.type === "TEXT").fills = [await paint("color/text/on-brand")];
    } else {
      const c = await emptyState(f, d.title, d.body, desktop);
      c.layoutGrow = 0;
      button(f, "Primary", "Large", d.retry);
    }
    built.push(f.name);
  }
}
return built;
