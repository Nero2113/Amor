// App › Phase 2: sign in, code, onboarding steps, profile, settings.
// Phone 390×844 for every screen; desktop 1440×900 for sign in, one onboarding step, profile, settings.
const page = await pageNamed("App");
const C = APP;
const O = C.onboarding.steps;
const Y0 = 2400;
const built = [];
const fresh = (name) => {
  const old = findByName(page, name);
  if (old) old.remove();
};

// ---------- helpers ----------
const phone = async (name, col, row, bg = "color/bg/app") => {
  fresh(name);
  const f = figma.createFrame();
  f.name = name;
  page.appendChild(f);
  f.resize(390, 844);
  f.x = col * 470;
  f.y = Y0 + row * 960;
  f.clipsContent = true;
  f.layoutMode = "VERTICAL";
  f.primaryAxisSizingMode = "FIXED";
  f.counterAxisSizingMode = "FIXED";
  f.fills = [await paint(bg)];
  await pad(f, "spacing/4", "spacing/4");
  await gap(f, "spacing/6");
  built.push(name);
  return f;
};
const desktop = (name, col) => {
  fresh(name);
  const f = figma.createFrame();
  f.name = name;
  page.appendChild(f);
  f.resize(1440, 900);
  f.x = col * 1540;
  f.y = Y0 + 3 * 960;
  f.clipsContent = true;
  built.push(name);
  return f;
};
const icon = (path, color = "#6B1D2F", size = 24, extra = "") => {
  const n = figma.createNodeFromSvg(
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="${path}" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>${extra}</svg>`,
  );
  n.fills = [];
  return n;
};
const GEAR =
  "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z";
const BACK = "M15 18l-6-6 6-6";
const stepTop = async (f, n, total = 8) => {
  const r = AL("HORIZONTAL", f, "Step header", { fill: true });
  r.counterAxisAlignItems = "CENTER";
  await gap(r, "spacing/3");
  const b = AL("HORIZONTAL", r, "Back");
  b.resize(44, 44);
  b.primaryAxisSizingMode = "FIXED";
  b.counterAxisSizingMode = "FIXED";
  b.primaryAxisAlignItems = "CENTER";
  b.counterAxisAlignItems = "CENTER";
  b.appendChild(icon(BACK));
  const track = figma.createFrame();
  track.name = "Progress";
  r.appendChild(track);
  track.layoutGrow = 1;
  track.resize(200, 6);
  await radius(track, "radius/full");
  track.fills = [await paint("color/bg/accent-soft")];
  const fill = figma.createRectangle();
  fill.resize(Math.max(12, (n / total) * 290), 6);
  fill.cornerRadius = 3;
  fill.fills = [await paint("color/bg/accent")];
  track.appendChild(fill);
  await text(
    r,
    C.onboarding.progress.replace("{n}", n).replace("{total}", total),
    "Label/S",
    "color/text/secondary",
  );
};
const heading = async (f, title, body) => {
  const h = AL("VERTICAL", f, "Heading", { fill: true });
  await gap(h, "spacing/2");
  await text(h, title, "Heading/L", "color/text/primary", { fill: true });
  if (body) await text(h, body, "Body/M", "color/text/secondary", { fill: true });
  return h;
};
const spacer = (f) => {
  const s = figma.createFrame();
  s.name = "Spacer";
  s.fills = [];
  s.resize(10, 10);
  f.appendChild(s);
  s.layoutGrow = 1;
  return s;
};
const cta = (f, label, variant = "Primary") => button(f, variant, "Large", label, true);
const input = async (parent, label, value, hint, state = "Default") => {
  const i = comp("Input")
    .children.find((c) => c.name === `State=${state}`)
    .createInstance();
  parent.appendChild(i);
  i.layoutSizingHorizontal = "FILL";
  i.findOne((n) => n.name === "Label").characters = label;
  i.findOne((n) => n.name === "Value").characters = value;
  i.findOne((n) => n.name === "Hint").characters = hint ?? "";
  return i;
};
const chips = async (parent, label, options, selected) => {
  const g = AL("VERTICAL", parent, label, { fill: true });
  await gap(g, "spacing/2");
  await text(g, label, "Label/S", "color/text/primary");
  const r = AL("HORIZONTAL", g, "Options", { fill: true });
  await gap(r, "spacing/2");
  for (const o of options) {
    const on = selected.includes(o);
    const c = AL("HORIZONTAL", r, o);
    c.layoutGrow = 1;
    c.primaryAxisAlignItems = "CENTER";
    c.counterAxisAlignItems = "CENTER";
    c.counterAxisSizingMode = "FIXED";
    c.resize(100, 48);
    await radius(c, "radius/md");
    c.fills = [await paint(on ? "color/bg/brand" : "color/bg/surface")];
    if (!on) {
      c.strokes = [await paint("color/border/default")];
      c.strokeWeight = 1.5;
    }
    await text(c, o, "Label/M", on ? "color/text/on-brand" : "color/text/primary");
  }
  return g;
};
const sunsetThumb = async (parent, w, h) => {
  const t = figma.createFrame();
  t.name = "Photo";
  parent.appendChild(t);
  t.resize(w, h);
  t.clipsContent = true;
  await radius(t, "radius/md");
  t.fills = [await paint("color/bg/brand")];
  const sun = figma.createEllipse();
  sun.resize(w * 0.45, w * 0.45);
  sun.x = w * 0.18;
  sun.y = h * 0.18;
  sun.fills = [await paint("color/bg/accent")];
  t.appendChild(sun);
  return t;
};
const toggle = async (parent, on) => {
  const t = figma.createFrame();
  t.name = on ? "Switch on" : "Switch off";
  parent.appendChild(t);
  t.resize(52, 32);
  t.cornerRadius = 16;
  t.fills = [await paint(on ? "color/bg/brand" : "color/border/default")];
  const k = figma.createEllipse();
  k.resize(24, 24);
  k.y = 4;
  k.x = on ? 24 : 4;
  k.fills = [await paint("color/bg/surface")];
  t.appendChild(k);
  return t;
};
const listRow = async (parent, label, right) => {
  const r = AL("HORIZONTAL", parent, label, { fill: true });
  r.counterAxisAlignItems = "CENTER";
  r.minHeight = 52;
  await pad(r, "spacing/4", "spacing/3");
  const t = await text(r, label, "Body/M", "color/text/primary");
  t.layoutGrow = 1;
  if (right === true || right === false) await toggle(r, right);
  return r;
};
const card = async (parent, name, bg = "color/bg/surface") => {
  const c = AL("VERTICAL", parent, name, { fill: true });
  c.fills = [await paint(bg)];
  await radius(c, "radius/lg");
  await pad(c, "spacing/4", "spacing/4");
  await gap(c, "spacing/3");
  return c;
};
const profileCard = async (parent, verified) => {
  const pc = comp("ProfileCard").createInstance();
  parent.appendChild(pc);
  const vb = pc.findAll((n) => n.type === "TEXT" && n.characters === "✓ Verified")[0];
  if (vb && !verified) {
    const chip = vb.parent;
    chip.swapComponent(comp("Badge").children.find((c) => c.name === "Tone=Neutral"));
    chip.findOne((n) => n.type === "TEXT").characters = C.profile.notVerified;
  }
  // On your own profile, compatibility and "Your type" don't apply (they're about the viewer).
  for (const t of pc.findAll(
    (n) => n.type === "TEXT" && (/compatible$/.test(n.characters) || n.characters === "Your type"),
  ))
    t.parent.visible = false;
  const pick = pc.findOne((n) => n.name === "Top pick");
  if (pick) pick.visible = false;
  return pc;
};
const sidebarActive = (sb, label) => {
  const nav = comp("NavItem");
  for (const inst of sb.children.filter((n) => n.type === "INSTANCE")) {
    const t = inst.findOne((n) => n.type === "TEXT");
    if (!t) continue;
    const want = t.characters === label ? "Active" : "Default";
    const cur = inst.mainComponent?.name ?? "";
    if (!cur.startsWith(`State=${want}`)) {
      const keep = t.characters;
      inst.swapComponent(nav.children.find((c) => c.name === `State=${want}, Layout=Side`));
      inst.setProperties({ [labelKey(inst)]: keep });
    }
  }
};
const navBar = (f) => {
  const bn = comp("BottomNav").createInstance();
  f.appendChild(bn);
  bn.layoutPositioning = "ABSOLUTE";
  bn.x = 0;
  bn.y = 844 - 76;
  bn.resize(390, 76);
  return bn;
};

// Scrapbook profile (owner's pick). Mirrors src/components/profile/ProfileScrapbook.tsx.
const SUNSET_STOPS = [
  [
    ["#FF9A6B", 0],
    ["#E0482B", 0.38],
    ["#8A3346", 0.72],
    ["#2E0A14", 1],
  ],
  [
    ["#FFB547", 0],
    ["#FF6B4A", 0.55],
    ["#6B1D2F", 1],
  ],
  [
    ["#FFD9CC", 0],
    ["#E0482B", 1],
  ],
];
const hex = (h, a = 1) => ({
  r: parseInt(h.slice(1, 3), 16) / 255,
  g: parseInt(h.slice(3, 5), 16) / 255,
  b: parseInt(h.slice(5, 7), 16) / 255,
  a,
});
const polaroids = async (parent, W, H) => {
  const box = figma.createFrame();
  box.name = "Polaroids";
  parent.appendChild(box);
  box.resize(W, H);
  box.fills = [];
  box.clipsContent = false;
  const spots = [
    [0.02, 16, 0.48, H - 30, 6],
    [0.44, 0, 0.4, (H - 30) * 0.83, -5],
    [0.6, H * 0.48, 0.36, H * 0.48, 3],
  ];
  for (const [i, [x, y, w, h, rot]] of spots.entries()) {
    const p = figma.createFrame();
    p.name = `Polaroid ${i + 1}`;
    box.appendChild(p);
    p.resize(W * w, h);
    p.x = W * x;
    p.y = y;
    p.cornerRadius = 4;
    p.fills = [await paint("color/bg/surface")];
    p.effects = [
      {
        type: "DROP_SHADOW",
        color: hex("#2E0A14", 0.18),
        offset: { x: 0, y: 3 },
        radius: 10,
        spread: 0,
        visible: true,
        blendMode: "NORMAL",
      },
    ];
    const ph = figma.createRectangle();
    ph.name = "Photo";
    p.appendChild(ph);
    ph.x = 6;
    ph.y = 6;
    ph.resize(W * w - 12, h - 26);
    ph.cornerRadius = 2;
    ph.fills = [
      {
        type: "GRADIENT_LINEAR",
        gradientTransform: [
          [0.6, 0.4, 0],
          [-0.4, 0.6, 0.4],
        ],
        gradientStops: SUNSET_STOPS[i].map(([c, position]) => ({ color: hex(c), position })),
      },
    ];
    const tape = figma.createRectangle();
    tape.name = "Tape";
    p.appendChild(tape);
    tape.resize(40, 14);
    tape.x = (W * w) / 2 - 20;
    tape.y = -7;
    tape.fills = [{ type: "SOLID", color: hex("#FFB547"), opacity: 0.75 }];
    p.rotation = rot; // Figma turns anticlockwise; CSS rotate(-6deg) = 6 here
  }
  return box;
};
const stickyNote = async (parent, q, a, i) => {
  const n = AL("VERTICAL", parent, "Sticky note", { fill: true });
  n.fills = [{ type: "SOLID", color: hex(i % 2 ? "#FFD9CC" : "#FFE7B8") }];
  n.cornerRadius = 3;
  await pad(n, "spacing/4", "spacing/3");
  n.itemSpacing = 4;
  await text(n, q, "Label/S", "color/text/secondary", { fill: true });
  await text(n, a, "Label/M", "color/text/primary", { fill: true });
  return n;
};
const cassette = async (parent, label) => {
  const c = AL("HORIZONTAL", parent, "Cassette", { fill: true });
  c.fills = [await paint("color/bg/brand-strong")];
  await radius(c, "radius/md");
  await pad(c, "spacing/4", "spacing/3");
  c.counterAxisAlignItems = "CENTER";
  c.primaryAxisAlignItems = "SPACE_BETWEEN";
  const reel = () => {
    const r = figma.createEllipse();
    r.name = "Reel";
    r.resize(20, 20);
    r.fills = [];
    r.strokes = [{ type: "SOLID", color: hex("#FFB547") }];
    r.strokeWeight = 3;
    c.appendChild(r);
  };
  reel();
  await text(c, label, "Label/S", "color/text/on-brand");
  reel();
  return c;
};
const typeChips = async (parent, items) => {
  const w = AL("VERTICAL", parent, "My type", { fill: true });
  w.itemSpacing = 8;
  await text(w, C.profile.myType, "Label/S", "color/text/secondary");
  const r = AL("HORIZONTAL", w, "Chips", { fill: true });
  r.itemSpacing = 8;
  for (const t of items) {
    const ch = AL("HORIZONTAL", r, t);
    ch.fills = [await paint("color/bg/surface")];
    ch.cornerRadius = 999;
    ch.strokes = [await paint("color/border/strong")];
    ch.strokeWeight = 2;
    ch.dashPattern = [4, 3];
    ch.paddingLeft = ch.paddingRight = 12;
    ch.paddingTop = ch.paddingBottom = 4;
    await text(ch, t, "Label/S", "color/text/brand");
  }
  return w;
};
const SAMPLE = {
  prompts: [
    ["My perfect Lagos Saturday looks like…", "Suya at Yaba, then live music in Lekki"],
    ["Jollof, fried rice or ofada?", "Party jollof. No contest."],
  ],
  type: ["Ambitious", "Funny", "Loves an owambe"],
};
const scrapbookDetails = async (parent) => {
  const who = AL("VERTICAL", parent, "Name and area");
  who.itemSpacing = 6;
  await text(who, "Temi, 27", "Display/L", "color/text/primary");
  const meta = AL("HORIZONTAL", who, "Meta");
  meta.itemSpacing = 8;
  meta.counterAxisAlignItems = "CENTER";
  await text(meta, "Yaba, Lagos", "Body/M", "color/text/secondary");
  badge(meta, "Compatibility", C.profile.notVerified); // the gold chip
  for (const [i, [q, a]] of SAMPLE.prompts.entries()) {
    const n = await stickyNote(parent, q, a, i);
    n.rotation = i % 2 ? -1.2 : 1.5;
  }
  await cassette(parent, `${C.profile.voice} · 0:24`);
  await typeChips(parent, SAMPLE.type);
};
const bottomActive = async (bn, label) => {
  const nav = comp("NavItem");
  for (const inst of bn.children.filter((n) => n.type === "INSTANCE")) {
    const t = inst.findOne((n) => n.type === "TEXT");
    if (!t) continue;
    const on = t.characters === label;
    const keep = t.characters;
    inst.swapComponent(
      nav.children.find((c) => c.name === `State=${on ? "Active" : "Default"}, Layout=Bottom`),
    );
    inst.setProperties({ [labelKey(inst)]: keep });
    const ic = inst.findOne((n) => n.type === "INSTANCE");
    const color = await paint(on ? "color/text/brand" : "color/text/secondary");
    for (const v of ic.findAll((n) => n.type === "VECTOR")) {
      if (v.name === "Accent") v.visible = on;
      else v.strokes = [color];
    }
  }
};
// ---------- 1. Sign in ----------
{
  const f = await phone("Sign in — Mobile 390", 0, 0, "color/bg/brand");
  f.paddingTop = 64;
  await text(f, "amor", "Display/L", "color/text/accent-on-brand");
  const c = await card(f, "Form");
  c.paddingTop = c.paddingBottom = 24;
  await gap(c, "spacing/4");
  await text(c, C.signIn.title, "Heading/L", "color/text/primary", { fill: true });
  await text(c, C.signIn.body, "Body/M", "color/text/secondary", { fill: true });
  await input(c, C.signIn.emailLabel, "temi@example.com", C.signIn.emailHint);
  cta(c, C.signIn.submit);
  await text(c, C.signIn.legal, "Body/S", "color/text/secondary", { fill: true });
}
// ---------- 2. Code ----------
{
  const f = await phone("Enter code — Mobile 390", 1, 0);
  const r = AL("HORIZONTAL", f, "Top");
  r.appendChild(icon(BACK));
  await heading(f, C.code.title, C.code.body.replace("{email}", "temi@example.com"));
  const boxes = AL("HORIZONTAL", f, "Code boxes", { fill: true });
  await gap(boxes, "spacing/2");
  for (const d of ["4", "8", "2", "1", "", ""]) {
    const b = AL("HORIZONTAL", boxes, "Digit");
    b.layoutGrow = 1;
    b.counterAxisSizingMode = "FIXED";
    b.resize(50, 60);
    b.primaryAxisAlignItems = "CENTER";
    b.counterAxisAlignItems = "CENTER";
    await radius(b, "radius/md");
    b.fills = [await paint("color/bg/surface")];
    b.strokes = [await paint(d ? "color/border/strong" : "color/border/default")];
    b.strokeWeight = d ? 2 : 1.5;
    if (d) await text(b, d, "Heading/L", "color/text/primary");
  }
  cta(f, C.code.submit);
  const links = AL("VERTICAL", f, "Links", { fill: true });
  links.counterAxisAlignItems = "CENTER";
  await gap(links, "spacing/2");
  await text(links, C.code.resend, "Label/M", "color/text/brand");
  await text(links, C.code.changeEmail, "Label/M", "color/text/secondary");
}
// ---------- 3. Consent ----------
{
  const f = await phone("Consent — Mobile 390", 2, 0);
  await stepTop(f, 1);
  await heading(f, O.consent.title, O.consent.body);
  const c = await card(f, "Checks");
  for (const it of O.consent.items) {
    const r = AL("HORIZONTAL", c, it, { fill: true });
    r.counterAxisAlignItems = "CENTER";
    await gap(r, "spacing/3");
    r.minHeight = 44;
    const box = figma.createFrame();
    box.name = "Checkbox";
    r.appendChild(box);
    box.resize(24, 24);
    box.cornerRadius = 6;
    box.fills = [await paint("color/bg/brand")];
    box.appendChild(icon("M5 12l5 5 9-10", "#FFFFFF", 24));
    const t = await text(r, it, "Body/M", "color/text/primary");
    t.layoutGrow = 1;
    t.layoutSizingHorizontal = "FILL";
    t.textAutoResize = "HEIGHT";
  }
  spacer(f);
  cta(f, O.consent.cta);
}
// ---------- 4. About you ----------
{
  const f = await phone("About you — Mobile 390", 3, 0);
  await stepTop(f, 2);
  await heading(f, O.about.title);
  await input(f, O.about.firstName, "Temi", O.about.firstNameHint);
  await input(f, O.about.dob, "14 / 03 / 1998", O.about.dobHint);
  await chips(
    f,
    O.about.gender,
    [O.about.genders.woman, O.about.genders.man],
    [O.about.genders.woman],
  );
  await chips(
    f,
    O.about.interestedIn,
    [O.about.interests.men, O.about.interests.women, O.about.interests.everyone],
    [O.about.interests.men],
  );
  spacer(f);
  cta(f, C.onboarding.next);
}
// ---------- 5. Area ----------
{
  const f = await phone("Area — Mobile 390", 4, 0);
  await stepTop(f, 3);
  await heading(f, O.area.title, O.area.body);
  await input(f, O.area.city, "Lagos", "");
  const c = await card(f, "Areas");
  c.itemSpacing = 0;
  c.paddingTop = c.paddingBottom = 4;
  for (const [i, a] of [
    "Yaba",
    "Surulere",
    "Lekki Phase 1",
    "Ikeja",
    "Victoria Island",
  ].entries()) {
    const r = await listRow(c, a);
    if (i === 0) {
      r.fills = [await paint("color/bg/accent-soft")];
      await radius(r, "radius/md");
      r.appendChild(icon("M5 12l5 5 9-10", "#6B1D2F"));
    }
  }
  await text(f, O.area.other, "Label/M", "color/text/brand");
  spacer(f);
  cta(f, C.onboarding.next);
}
// ---------- 6. Verification coming soon ----------
{
  const f = await phone("Verification — Mobile 390", 0, 1);
  await stepTop(f, 4);
  f.counterAxisAlignItems = "CENTER";
  spacer(f);
  const shield = icon("M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z", "#6B1D2F", 72);
  f.appendChild(shield);
  const h = await heading(f, O.verify.title, O.verify.body);
  for (const t of h.children) t.textAlignHorizontal = "CENTER";
  badge(f, "Your type", C.profile.notVerified);
  spacer(f);
  cta(f, O.verify.cta);
}
// ---------- 7. Photos ----------
{
  const f = await phone("Photos — Mobile 390", 1, 1);
  await stepTop(f, 5);
  await heading(f, O.photos.title, O.photos.body);
  for (let row = 0; row < 2; row++) {
    const r = AL("HORIZONTAL", f, `Photos row ${row + 1}`, { fill: true });
    await gap(r, "spacing/2");
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col;
      if (idx < 2) {
        const t = await sunsetThumb(r, 113, 150);
        if (idx === 0) {
          const m = badge(t, "Compatibility", O.photos.main);
          m.x = 8;
          m.y = 8;
        }
      } else {
        const e = AL("VERTICAL", r, "Empty slot");
        e.resize(113, 150);
        e.primaryAxisSizingMode = "FIXED";
        e.counterAxisSizingMode = "FIXED";
        e.primaryAxisAlignItems = "CENTER";
        e.counterAxisAlignItems = "CENTER";
        await radius(e, "radius/md");
        e.fills = [await paint("color/bg/surface")];
        e.strokes = [await paint("color/border/default")];
        e.strokeWeight = 1.5;
        e.dashPattern = [6, 4];
        e.appendChild(icon("M12 5v14M5 12h14", "#6B1D2F"));
        await text(e, O.photos.add, "Label/S", "color/text/brand");
      }
    }
  }
  await text(f, O.photos.privacy, "Body/S", "color/text/secondary", { fill: true });
  spacer(f);
  cta(f, C.onboarding.next);
}
// ---------- 8. Prompts ----------
{
  const f = await phone("Prompts — Mobile 390", 2, 1);
  await stepTop(f, 6);
  await heading(f, O.prompts.title, O.prompts.body);
  const P = [
    [
      "My perfect Lagos Saturday looks like…",
      "Suya in Yaba, a long walk at the Lekki Conservation Centre, then arguing about jollof until midnight.",
    ],
    [
      "Jollof, fried rice or ofada? Defend your answer.",
      "Party jollof. The smoky bottom of the pot is the best part, no debate.",
    ],
    [null, null],
  ];
  for (const [q, a] of P) {
    const c = await card(f, q ?? "Empty prompt");
    c.itemSpacing = 6;
    if (q) {
      await text(c, q, "Label/S", "color/text/brand", { fill: true });
      await text(c, a, "Body/M", "color/text/primary", { fill: true });
    } else {
      c.strokes = [await paint("color/border/default")];
      c.strokeWeight = 1.5;
      c.dashPattern = [6, 4];
      c.fills = [];
      const r = AL("HORIZONTAL", c, "Add");
      r.counterAxisAlignItems = "CENTER";
      await gap(r, "spacing/2");
      r.appendChild(icon("M12 5v14M5 12h14"));
      await text(r, O.prompts.choose, "Label/M", "color/text/brand");
    }
  }
  spacer(f);
  cta(f, C.onboarding.next);
}
// ---------- 9. Voice ----------
{
  const f = await phone("Voice intro — Mobile 390", 3, 1);
  await stepTop(f, 7);
  await heading(f, O.voice.title, O.voice.body);
  const c = await card(f, "Recorder");
  c.counterAxisAlignItems = "CENTER";
  c.paddingTop = c.paddingBottom = 32;
  await gap(c, "spacing/6");
  const wave = AL("HORIZONTAL", c, "Waveform");
  wave.counterAxisAlignItems = "CENTER";
  wave.itemSpacing = 4;
  for (const hgt of [10, 22, 34, 18, 40, 28, 14, 36, 24, 12, 30, 20, 38, 16, 26]) {
    const b = figma.createRectangle();
    b.resize(5, hgt);
    b.cornerRadius = 3;
    b.fills = [await paint("color/bg/brand-soft")];
    wave.appendChild(b);
  }
  await text(c, "0:12 / 0:30", "Heading/M", "color/text/primary");
  const rec = AL("HORIZONTAL", c, "Record button");
  rec.resize(80, 80);
  rec.primaryAxisSizingMode = "FIXED";
  rec.counterAxisSizingMode = "FIXED";
  rec.primaryAxisAlignItems = "CENTER";
  rec.counterAxisAlignItems = "CENTER";
  rec.cornerRadius = 40;
  rec.fills = [await paint("color/bg/accent")];
  const sq = figma.createRectangle();
  sq.resize(26, 26);
  sq.cornerRadius = 6;
  sq.fills = [await paint("color/text/on-accent")];
  rec.appendChild(sq);
  await text(c, O.voice.stop, "Label/M", "color/text/primary");
  spacer(f);
  cta(f, C.onboarding.next);
  const sk = await text(f, C.onboarding.skip, "Label/M", "color/text/secondary");
  sk.layoutAlign = "CENTER";
}
// ---------- 10. Review ----------
{
  const f = await phone("Review — Mobile 390", 4, 1);
  await stepTop(f, 8);
  await heading(f, O.review.title, O.review.body);
  await profileCard(f, false);
  spacer(f);
  cta(f, O.review.cta);
}
// ---------- 11. Profile (own): Scrapbook ----------
{
  const f = await phone("Profile — Mobile 390", 0, 2);
  f.paddingBottom = 92;
  f.itemSpacing = 10;
  const top = AL("HORIZONTAL", f, "Top bar", { fill: true });
  top.primaryAxisAlignItems = "SPACE_BETWEEN";
  top.counterAxisAlignItems = "CENTER";
  await text(top, C.profile.title, "Heading/L", "color/text/primary");
  const gear = AL("HORIZONTAL", top, "Settings button");
  gear.resize(44, 44);
  gear.primaryAxisSizingMode = "FIXED";
  gear.counterAxisSizingMode = "FIXED";
  gear.primaryAxisAlignItems = "CENTER";
  gear.counterAxisAlignItems = "CENTER";
  gear.appendChild(icon(GEAR));
  await polaroids(f, 358, 176);
  await scrapbookDetails(f);
  button(f, "Primary", "Large", C.profile.edit);
  await bottomActive(navBar(f), "Profile");
}
// ---------- 12. Settings ----------
{
  const f = await phone("Settings — Mobile 390", 1, 2);
  f.paddingBottom = 92;
  await gap(f, "spacing/4");
  const top = AL("HORIZONTAL", f, "Top bar", { fill: true });
  top.counterAxisAlignItems = "CENTER";
  await gap(top, "spacing/2");
  top.appendChild(icon(BACK));
  await text(top, C.settings.title, "Heading/L", "color/text/primary");
  const p = await card(f, "Pause");
  p.itemSpacing = 4;
  const pr = AL("HORIZONTAL", p, "Row", { fill: true });
  pr.counterAxisAlignItems = "CENTER";
  const pt = await text(pr, C.settings.pause.title, "Heading/S", "color/text/primary");
  pt.layoutGrow = 1;
  await toggle(pr, false);
  await text(p, C.settings.pause.body, "Body/S", "color/text/secondary", { fill: true });
  const n = await card(f, "Notifications");
  n.itemSpacing = 0;
  n.paddingLeft = n.paddingRight = 0;
  const nt = await text(n, C.settings.notifications.title, "Heading/S", "color/text/primary");
  nt.x = 16;
  for (const k of ["matches", "messages", "expiry", "dateNight", "mixers"])
    await listRow(n, C.settings.notifications[k], k !== "mixers");
  const d = await card(f, "Delete");
  d.itemSpacing = 4;
  await text(d, C.settings.delete.title, "Heading/S", "color/text/danger");
  await text(d, C.settings.delete.body, "Body/S", "color/text/secondary", { fill: true });
  const so = await text(f, C.settings.signOut, "Label/M", "color/text/brand");
  navBar(f);
}

// ---------- Desktop ----------
{
  const f = desktop("Sign in — Desktop 1440", 0);
  f.layoutMode = "HORIZONTAL";
  f.primaryAxisSizingMode = "FIXED";
  f.counterAxisSizingMode = "FIXED";
  f.fills = [await paint("color/bg/app")];
  const left = AL("VERTICAL", f, "Brand panel");
  left.layoutGrow = 1;
  left.layoutSizingVertical = "FILL";
  left.fills = [await paint("color/bg/brand")];
  left.paddingLeft = left.paddingRight = 96;
  left.primaryAxisAlignItems = "CENTER";
  await gap(left, "spacing/6");
  await text(left, "amor", "Display/L", "color/text/accent-on-brand");
  const h = await text(left, SITE.home.title, "Display/XL", "color/text/on-brand");
  const l = await text(left, SITE.home.intro, "Body/L", "color/text/on-brand");
  l.resize(460, l.height);
  l.textAutoResize = "HEIGHT";
  const right = AL("VERTICAL", f, "Form side");
  right.layoutGrow = 1;
  right.layoutSizingVertical = "FILL";
  right.primaryAxisAlignItems = "CENTER";
  right.counterAxisAlignItems = "CENTER";
  const c = AL("VERTICAL", right, "Form");
  c.resize(440, 100);
  c.counterAxisSizingMode = "FIXED";
  c.primaryAxisSizingMode = "AUTO";
  c.fills = [await paint("color/bg/surface")];
  await radius(c, "radius/lg");
  await pad(c, "spacing/8", "spacing/8");
  await gap(c, "spacing/4");
  await text(c, C.signIn.title, "Heading/L", "color/text/primary", { fill: true });
  await text(c, C.signIn.body, "Body/M", "color/text/secondary", { fill: true });
  await input(c, C.signIn.emailLabel, "temi@example.com", C.signIn.emailHint);
  cta(c, C.signIn.submit);
  await text(c, C.signIn.legal, "Body/S", "color/text/secondary", { fill: true });
}
{
  const f = desktop("About you — Desktop 1440", 1);
  f.layoutMode = "VERTICAL";
  f.primaryAxisSizingMode = "FIXED";
  f.counterAxisSizingMode = "FIXED";
  f.primaryAxisAlignItems = "CENTER";
  f.counterAxisAlignItems = "CENTER";
  f.fills = [await paint("color/bg/app")];
  const c = AL("VERTICAL", f, "Step card");
  c.resize(520, 100);
  c.counterAxisSizingMode = "FIXED";
  c.primaryAxisSizingMode = "AUTO";
  c.fills = [await paint("color/bg/surface")];
  await radius(c, "radius/lg");
  await pad(c, "spacing/8", "spacing/8");
  await gap(c, "spacing/6");
  await stepTop(c, 2);
  await heading(c, O.about.title);
  await input(c, O.about.firstName, "Temi", O.about.firstNameHint);
  await input(c, O.about.dob, "14 / 03 / 1998", O.about.dobHint);
  await chips(
    c,
    O.about.gender,
    [O.about.genders.woman, O.about.genders.man],
    [O.about.genders.woman],
  );
  await chips(
    c,
    O.about.interestedIn,
    [O.about.interests.men, O.about.interests.women, O.about.interests.everyone],
    [O.about.interests.men],
  );
  cta(c, C.onboarding.next);
}
for (const [i, which] of [
  [2, "Profile"],
  [3, "Settings"],
]) {
  const f = desktop(`${which} — Desktop 1440`, i);
  f.layoutMode = "HORIZONTAL";
  f.primaryAxisSizingMode = "FIXED";
  f.counterAxisSizingMode = "FIXED";
  f.fills = [await paint("color/bg/app")];
  const sb = comp("Sidebar").createInstance();
  f.appendChild(sb);
  sb.layoutSizingVertical = "FILL";
  sidebarActive(sb, "Profile");
  const main = AL("VERTICAL", f, "Main");
  main.layoutGrow = 1;
  main.layoutSizingVertical = "FILL";
  main.counterAxisAlignItems = "CENTER";
  await pad(main, "spacing/12", "spacing/12");
  const col = AL("VERTICAL", main, "Column");
  col.resize(640, 100);
  col.counterAxisSizingMode = "FIXED";
  col.primaryAxisSizingMode = "AUTO";
  await gap(col, "spacing/6");
  if (which === "Profile") {
    col.resize(960, 100);
    const top = AL("HORIZONTAL", col, "Top", { fill: true });
    top.primaryAxisAlignItems = "SPACE_BETWEEN";
    top.counterAxisAlignItems = "CENTER";
    await text(top, C.profile.title, "Display/L", "color/text/primary");
    button(top, "Primary", "Medium", C.profile.edit);
    const row = AL("HORIZONTAL", col, "Scrapbook", { fill: true });
    row.itemSpacing = 48;
    await polaroids(row, 416, 288);
    const right = AL("VERTICAL", row, "Details");
    right.layoutGrow = 1;
    right.itemSpacing = 16;
    await scrapbookDetails(right);
  } else {
    await text(col, C.settings.title, "Display/L", "color/text/primary");
    const p = await card(col, "Pause");
    p.itemSpacing = 4;
    const prr = AL("HORIZONTAL", p, "Row", { fill: true });
    prr.counterAxisAlignItems = "CENTER";
    const pt = await text(prr, C.settings.pause.title, "Heading/S", "color/text/primary");
    pt.layoutGrow = 1;
    await toggle(prr, false);
    await text(p, C.settings.pause.body, "Body/S", "color/text/secondary", { fill: true });
    const n = await card(col, "Notifications");
    n.itemSpacing = 0;
    await text(n, C.settings.notifications.title, "Heading/S", "color/text/primary");
    for (const k of ["matches", "messages", "expiry", "dateNight", "mixers"])
      await listRow(n, C.settings.notifications[k], k !== "mixers");
    const d = await card(col, "Delete");
    d.itemSpacing = 4;
    await text(d, C.settings.delete.title, "Heading/S", "color/text/danger");
    await text(d, C.settings.delete.body, "Body/S", "color/text/secondary", { fill: true });
  }
}
return built;
