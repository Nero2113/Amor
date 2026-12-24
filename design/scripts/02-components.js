// Core components, bound to the Lagos Sunset tokens. Mirrors src/components/ui/*.
const page = await pageNamed("Design system");
if (findByName(page, "Button", "COMPONENT_SET")) return { skipped: "components exist" };
const out = {};
const rnd = async (n, name) => radius(n, name);

// ---------- Button: Variant × Size ----------
// "Taped label" (owner's pick): a label held on with a strip of tape. Screens tilt each
// instance by 1.2° (see button() in _screen.js). Ghost = quiet link with a dashed coral underline.
const BTN = {
  Primary: [{ token: "color/bg/accent" }, "color/text/on-accent", { hex: "#FFB547", a: 0.8 }],
  Secondary: [{ hex: "#FFE7B8" }, "color/text/primary", { hex: "#FF6B4A", a: 0.55 }],
  Ghost: [null, "color/text/brand", null],
  Gold: [{ token: "color/bg/highlight" }, "color/text/on-accent", { hex: "#FF6B4A", a: 0.55 }],
};
const rgb = (h) => ({
  r: parseInt(h.slice(1, 3), 16) / 255,
  g: parseInt(h.slice(3, 5), 16) / 255,
  b: parseInt(h.slice(5, 7), 16) / 255,
});
const btns = [];
for (const [variant, [bg, fg, tape]] of Object.entries(BTN))
  for (const size of ["Medium", "Large"]) {
    const c = figma.createComponent();
    c.name = `Variant=${variant}, Size=${size}`;
    c.layoutMode = "HORIZONTAL";
    c.primaryAxisAlignItems = "CENTER";
    c.counterAxisAlignItems = "CENTER";
    c.resize(160, size === "Medium" ? 44 : 52);
    c.primaryAxisSizingMode = "AUTO";
    c.counterAxisSizingMode = "FIXED";
    c.clipsContent = false;
    await pad(c, size === "Medium" ? "spacing/5" : "spacing/6", "spacing/2");
    await gap(c, "spacing/2");
    c.cornerRadius = 6;
    c.fills = !bg
      ? []
      : bg.token
        ? [await paint(bg.token)]
        : [{ type: "SOLID", color: rgb(bg.hex) }];
    if (bg)
      c.effects = [
        {
          type: "DROP_SHADOW",
          color: { r: 0.18, g: 0.04, b: 0.08, a: 0.2 },
          offset: { x: 0, y: 3 },
          radius: 8,
          spread: 0,
          visible: true,
          blendMode: "NORMAL",
        },
      ];
    if (!bg) {
      c.paddingLeft = c.paddingRight = 4;
      c.cornerRadius = 0;
      c.strokes = [await paint("color/bg/accent")];
      c.strokeTopWeight = c.strokeLeftWeight = c.strokeRightWeight = 0;
      c.strokeBottomWeight = 2;
      c.dashPattern = [5, 3];
    }
    await text(c, "Join Amor free", "Label/M", fg, { name: "Label" });
    if (tape) {
      const t = figma.createRectangle();
      t.name = "Tape";
      c.appendChild(t);
      t.layoutPositioning = "ABSOLUTE";
      t.resize(34, 14);
      t.x = 14;
      t.y = -8;
      t.rotation = 6;
      t.fills = [{ type: "SOLID", color: rgb(tape.hex), opacity: tape.a }];
    }
    btns.push(c);
  }
const btnSet = figma.combineAsVariants(btns, page);
btnSet.name = "Button";
const bk = btnSet.addComponentProperty("Label", "TEXT", "Join Amor free");
for (const c of btnSet.children)
  c.findOne((n) => n.type === "TEXT").componentPropertyReferences = { characters: bk };
btnSet.description =
  'Code: src/components/ui/Button.tsx — <Button variant="primary|secondary|ghost|gold" size="md|lg" href?>. Taped label: tilted 1.2°, gold tape, straightens on hover/tap. Primary = sunset coral with deep-wine text. Min height 44px.';
btnSet.children.forEach((c, i) => {
  c.x = 24 + (i % 2) * 200;
  c.y = 24 + Math.floor(i / 2) * 72;
});
btnSet.resize(424, 312);
btnSet.x = 0;
btnSet.y = 0;
out.Button = btnSet.id;

// ---------- Badge: Tone ----------
const BADGE = {
  Verified: ["color/bg/brand", "color/text/on-brand", "✓ Verified"],
  Compatibility: ["color/bg/highlight", "color/text/on-accent", "82% compatible"],
  "Your type": ["color/bg/accent-soft", "color/text/on-accent", "Your type"],
  Neutral: ["color/bg/app", "color/text/primary", "Yaba"],
};
const badges = [];
for (const [tone, [bg, fg, label]] of Object.entries(BADGE)) {
  const c = figma.createComponent();
  c.name = `Tone=${tone}`;
  c.layoutMode = "HORIZONTAL";
  c.primaryAxisSizingMode = "AUTO";
  c.counterAxisSizingMode = "AUTO";
  c.paddingTop = 4;
  c.paddingBottom = 4;
  c.setBoundVariable("paddingLeft", await v("spacing/3"));
  c.setBoundVariable("paddingRight", await v("spacing/3"));
  await rnd(c, "radius/full");
  c.fills = [await paint(bg)];
  await text(c, label, "Label/S", fg, { name: "Label" });
  badges.push(c);
}
const badgeSet = figma.combineAsVariants(badges, page);
badgeSet.name = "Badge";

badgeSet.description =
  'Code: src/components/ui/Badge.tsx — <Badge tone="verified|compat|type|neutral">.';
badgeSet.children.forEach((c, i) => {
  c.x = 24 + i * 150;
  c.y = 24;
});
badgeSet.resize(624, 80);
badgeSet.x = 480;
badgeSet.y = 0;
out.Badge = badgeSet.id;

// ---------- Input: State ----------
const INPUT = {
  Default: ["color/border/default", "We'll text you a 6-digit code.", "color/text/secondary"],
  Focus: ["color/border/focus", "We'll text you a 6-digit code.", "color/text/secondary"],
  Error: [
    "color/border/danger",
    "Enter an 11-digit Nigerian number, e.g. 0803 123 4567.",
    "color/text/danger",
  ],
};
const inputs = [];
for (const [state, [border, hint, hintColor]] of Object.entries(INPUT)) {
  const c = figma.createComponent();
  c.name = `State=${state}`;
  c.layoutMode = "VERTICAL";
  c.resize(320, 100);
  c.primaryAxisSizingMode = "AUTO";
  c.counterAxisSizingMode = "FIXED";
  await gap(c, "spacing/2");
  c.fills = [];
  await text(c, "Phone number", "Label/S", "color/text/primary", { name: "Label" });
  const field = AL("HORIZONTAL", c, "Field", { fill: true });
  field.counterAxisSizingMode = "FIXED";
  field.resize(320, 48);
  field.counterAxisAlignItems = "CENTER";
  field.setBoundVariable("paddingLeft", await v("spacing/4"));
  field.setBoundVariable("paddingRight", await v("spacing/4"));
  await rnd(field, "radius/md");
  field.fills = [await paint("color/bg/surface")];
  field.strokes = [await paint(border)];
  field.strokeWeight = state === "Default" ? 1.5 : 2;
  await text(field, "0803 000 0000", "Body/M", "color/text/primary", { name: "Value" });
  await text(c, hint, "Body/S", hintColor, { name: "Hint", fill: true });
  inputs.push(c);
}
const inputSet = figma.combineAsVariants(inputs, page);
inputSet.name = "Input";
inputSet.description =
  "Code: src/components/ui/Input.tsx — <Input label hint error>. Label always visible; focus ring coral-600.";
inputSet.children.forEach((c, i) => {
  c.x = 24 + i * 360;
  c.y = 24;
});
inputSet.resize(1104, 160);
inputSet.x = 0;
inputSet.y = 360;
out.Input = inputSet.id;

// ---------- SunsetPattern + ProfileCard ----------
const pattern = (w, h, parent) => {
  const f = figma.createFrame();
  f.name = "Sunset pattern";
  f.resize(w, h);
  f.clipsContent = true;
  parent.appendChild(f);
  return f;
};
const card = figma.createComponent();
card.name = "ProfileCard";
card.resize(342, 480);
card.clipsContent = true;
await rnd(card, "radius/lg");
card.fills = [await paint("color/bg/brand")];
const ph = pattern(342, 480, card);
ph.name = "Photo";
ph.fills = [await paint("color/bg/brand")];
for (let i = -480; i < 342 + 480; i += 28) {
  const r = figma.createRectangle();
  r.resize(14, 960);
  r.rotation = -45;
  r.x = i;
  r.y = -240;
  r.fills = [await paint("color/bg/brand-soft")];
  r.opacity = 0.35;
  ph.appendChild(r);
}
for (const [cx, cy, d] of [
  [103, 154, 144],
  [246, 336, 88],
]) {
  const e = figma.createEllipse();
  e.resize(d, d);
  e.x = cx - d / 2;
  e.y = cy - d / 2;
  e.fills = [await paint("color/bg/accent")];
  e.opacity = 0.85;
  ph.appendChild(e);
}
const meta = AL("VERTICAL", card, "Meta");
meta.resize(342, 150);
meta.counterAxisSizingMode = "FIXED";
meta.primaryAxisSizingMode = "AUTO";
await pad(meta, "spacing/4", "spacing/4");
meta.setBoundVariable("paddingTop", await v("spacing/6"));
await gap(meta, "spacing/1");
meta.fills = [
  {
    type: "GRADIENT_LINEAR",
    gradientTransform: [
      [0, 1, 0],
      [-1, 0, 1],
    ],
    gradientStops: [
      { position: 0, color: { ...hex("#2E0A14"), a: 0 } },
      { position: 0.45, color: { ...hex("#2E0A14"), a: 0.92 } },
    ],
  },
];
await text(meta, "Temi, 27", "Heading/L", "color/text/on-brand", { name: "Name" });
await text(meta, "Yaba, Lagos", "Body/M", "color/text/on-brand", { name: "Area" });
const chips = AL("HORIZONTAL", meta, "Badges");
chips.itemSpacing = 6;
chips.paddingTop = 8;
const badge = (tone, label, parent) => {
  const i = badgeSet.children.find((c) => c.name === `Tone=${tone}`).createInstance();
  i.findOne((n) => n.type === "TEXT").characters = label;
  parent.appendChild(i);
  return i;
};
badge("Compatibility", "82% compatible", chips);
badge("Verified", "✓ Verified", chips);
badge("Your type", "Your type", chips);
meta.x = 0;
meta.y = 480 - meta.height;
const pick = badge("Compatibility", "Top pick", card);
pick.name = "Top pick";
pick.x = 16;
pick.y = 16;
card.description =
  "Code: src/components/ui/ProfileCard.tsx — <ProfileCard name age area compatibility isYourType topPick photoUrl>. No photo → sunset pattern.";
card.x = 0;
card.y = 600;
out.ProfileCard = card.id;

// ---------- ChatBubble: From ----------
const bubbles = [];
for (const from of ["Them", "Me"]) {
  const c = figma.createComponent();
  c.name = `From=${from}`;
  c.layoutMode = "VERTICAL";
  c.resize(260, 60);
  c.counterAxisSizingMode = "FIXED";
  c.primaryAxisSizingMode = "AUTO";
  await pad(c, "spacing/4", "spacing/3");
  await gap(c, "spacing/1");
  await rnd(c, "radius/lg");
  if (from === "Me") c.bottomRightRadius = 6;
  else c.bottomLeftRadius = 6;
  c.fills = [await paint(from === "Me" ? "color/bg/brand" : "color/bg/surface")];
  await text(
    c,
    from === "Me"
      ? "Party jollof, no contest. When are we testing that theory?"
      : "Okay, your Saturday answer has me curious. Suya in Yaba?",
    "Body/M",
    from === "Me" ? "color/text/on-brand" : "color/text/primary",
    { name: "Message", fill: true },
  );
  const t = await text(
    c,
    "8:42 pm",
    "Label/S",
    from === "Me" ? "color/text/on-brand" : "color/text/secondary",
    { name: "Time" },
  );
  t.opacity = 0.8;
  bubbles.push(c);
}
const bubbleSet = figma.combineAsVariants(bubbles, page);
bubbleSet.name = "ChatBubble";
bubbleSet.description =
  'Code: src/components/ui/ChatBubble.tsx — <ChatBubble from="me|them" time safetyTip?>.';
bubbleSet.children.forEach((c, i) => {
  c.x = 24 + i * 300;
  c.y = 24;
});
bubbleSet.resize(624, 140);
bubbleSet.x = 400;
bubbleSet.y = 600;
out.ChatBubble = bubbleSet.id;

// ---------- NavItem, BottomNav, Sidebar ----------
// Tab icons: Amor's "Lagos sunset" doodles. Same paths as src/components/ui/icons.tsx (TAB_ICONS);
// tests/unit/design/tab-icons.test.ts checks they match. Accent = the shape that fills coral on the current tab.
const ICONS = {
  Discover: {
    line: "M5.5 15a6.5 6.5 0 0 1 13 0M12 4.5v2M5.8 8.3l1.4 1.4M18.2 8.3l-1.4 1.4M2.5 15h2M19.5 15h2M3 18.6c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0",
    accent: "M5.5 15a6.5 6.5 0 0 1 13 0Z",
  },
  Likes: {
    line: "M12 19s-6.2-3.9-8-7.4C2.8 9 4.4 6 7.3 6c1.8 0 3.1.9 4.7 2.7C13.6 6.9 14.9 6 16.7 6c2.9 0 4.5 3 3.3 5.6C18.2 15.1 12 19 12 19ZM2.5 21.5 5.8 18.2M18.2 5.8l3.3-3.3M21.5 2.5h-3.2M21.5 2.5v3.2",
    accent:
      "M12 19s-6.2-3.9-8-7.4C2.8 9 4.4 6 7.3 6c1.8 0 3.1.9 4.7 2.7C13.6 6.9 14.9 6 16.7 6c2.9 0 4.5 3 3.3 5.6C18.2 15.1 12 19 12 19Z",
  },
  Dates: {
    line: "M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5ZM4 9.5h16M8.5 3v4M15.5 3v4M12 17.5s-2.8-1.7-2.8-3.4c0-.9.7-1.6 1.5-1.6.5 0 1 .3 1.3.7.3-.4.8-.7 1.3-.7.8 0 1.5.7 1.5 1.6 0 1.7-2.8 3.4-2.8 3.4Z",
    accent:
      "M12 17.5s-2.8-1.7-2.8-3.4c0-.9.7-1.6 1.5-1.6.5 0 1 .3 1.3.7.3-.4.8-.7 1.3-.7.8 0 1.5.7 1.5 1.6 0 1.7-2.8 3.4-2.8 3.4Z",
  },
  Chats: {
    line: "M3 6.5A2.5 2.5 0 0 1 5.5 4h8A2.5 2.5 0 0 1 16 6.5v4a2.5 2.5 0 0 1-2.5 2.5H8.5l-4 3.3V13A2.5 2.5 0 0 1 3 10.5ZM16.5 9h2A2.5 2.5 0 0 1 21 11.5v4a2.5 2.5 0 0 1-1.5 2.3V21l-3.3-2.5H13A2.5 2.5 0 0 1 10.5 16v-.5",
    accent:
      "M9.5 10.8s-2.3-1.4-2.3-2.8c0-.8.6-1.4 1.3-1.4.4 0 .8.2 1 .6.2-.4.6-.6 1-.6.7 0 1.3.6 1.3 1.4 0 1.4-2.3 2.8-2.3 2.8Z",
  },
  Profile: {
    line: "M8.6 11.5a3.4 3.4 0 1 0 6.8 0M6.3 10.2C6.3 6.7 8.8 4 12 4s5.7 2.7 5.7 6.2c-1.6-.9-3.6-1.4-5.7-1.4s-4.1.5-5.7 1.4ZM16.6 5.4 19 3.8M17.6 7.2l2.6-.5M5 21c1-2.8 3.8-4.5 7-4.5s6 1.7 7 4.5",
    accent: "M6.3 10.2C6.3 6.7 8.8 4 12 4s5.7 2.7 5.7 6.2c-1.6-.9-3.6-1.4-5.7-1.4s-4.1.5-5.7 1.4Z",
  },
};
// Icons as components, so nav items can swap them with an INSTANCE_SWAP property.
const iconComps = {};
let ix = 1700;
for (const [name, icon] of Object.entries(ICONS)) {
  const svgOf = (d, attrs) =>
    figma.createNodeFromSvg(
      `<svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="${d}" ${attrs}/></svg>`,
    );
  const c = figma.createComponent();
  c.name = `icon/${name.toLowerCase()}`;
  c.resize(24, 24);
  c.fills = [];
  const acc = svgOf(icon.accent, 'fill="#FF6B4A" stroke="none"');
  for (const ch of [...acc.children]) {
    ch.name = "Accent";
    ch.fills = [await paint("color/bg/accent")];
    ch.strokes = [];
    ch.visible = false; // shown only on the current tab
    c.appendChild(ch);
  }
  acc.remove();
  const line = svgOf(
    icon.line,
    'fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"',
  );
  for (const ch of [...line.children]) {
    ch.name = "Line";
    c.appendChild(ch);
  }
  line.remove();
  const p = await paint("color/text/secondary");
  for (const vec of c.findAll((x) => x.type === "VECTOR" && x.name !== "Accent")) {
    vec.strokes = [p];
    vec.fills = [];
  }
  c.description = `Icon: ${name}. Code uses the same SVG path.`;
  c.x = ix;
  c.y = 1120;
  ix += 48;
  iconComps[name] = c;
}
const tint = async (inst, colorName, active = false) => {
  const p = await paint(colorName);
  for (const vec of inst.findAll((x) => x.type === "VECTOR")) {
    if (vec.name === "Accent") {
      vec.visible = active;
      continue;
    }
    vec.strokes = [p];
    vec.fills = [];
  }
};
const navItems = [];
for (const state of ["Default", "Active"])
  for (const layout of ["Bottom", "Side"]) {
    const c = figma.createComponent();
    c.name = `State=${state}, Layout=${layout}`;
    c.layoutMode = layout === "Bottom" ? "VERTICAL" : "HORIZONTAL";
    c.primaryAxisAlignItems = layout === "Bottom" ? "CENTER" : "MIN";
    c.counterAxisAlignItems = "CENTER";
    c.resize(layout === "Bottom" ? 76 : 216, layout === "Bottom" ? 56 : 48);
    c.primaryAxisSizingMode = "FIXED";
    c.counterAxisSizingMode = "FIXED";
    await gap(c, layout === "Bottom" ? "spacing/1" : "spacing/3");
    if (layout === "Side") {
      c.setBoundVariable("paddingLeft", await v("spacing/4"));
      await rnd(c, "radius/md");
    }
    c.fills = state === "Active" && layout === "Side" ? [await paint("color/bg/app")] : [];
    const color = state === "Active" ? "color/text/brand" : "color/text/secondary";
    const ic = iconComps.Discover.createInstance();
    ic.name = "Icon";
    c.appendChild(ic);
    await tint(ic, color, state === "Active");
    await text(c, "Discover", "Label/S", color, { name: "Label" });
    navItems.push(c);
  }
const navSet = figma.combineAsVariants(navItems, page);
navSet.name = "NavItem";
const nk = navSet.addComponentProperty("Label", "TEXT", "Discover");
const ik = navSet.addComponentProperty("Icon", "INSTANCE_SWAP", iconComps.Discover.id);
for (const c of navSet.children) {
  c.findOne((n) => n.type === "TEXT").componentPropertyReferences = { characters: nk };
  c.findOne((n) => n.name === "Icon").componentPropertyReferences = { mainComponent: ik };
}
navSet.description =
  "Code: src/components/ui/BottomNav.tsx + Sidebar.tsx. Bottom below 1024px, Side at 1024px and up. Active = aria-current=page.";
navSet.children.forEach((c, i) => {
  c.x = 24 + (i % 2) * 260;
  c.y = 24 + Math.floor(i / 2) * 80;
});
navSet.resize(544, 200);
navSet.x = 1060;
navSet.y = 600;
out.NavItem = navSet.id;
const variant = (state, layout) =>
  navSet.children.find((c) => c.name === `State=${state}, Layout=${layout}`);
const LABELS = ["Discover", "Likes", "Chats", "Profile"];
const navInstance = async (state, layout, label) => {
  const inst = variant(state, layout).createInstance();
  inst.setProperties({ [nk]: label, [ik]: iconComps[label].id });
  await tint(
    inst.findOne((n) => n.type === "INSTANCE"),
    state === "Active" ? "color/text/brand" : "color/text/secondary",
    state === "Active",
  );
  return inst;
};

const bn = figma.createComponent();
bn.name = "BottomNav";
bn.layoutMode = "HORIZONTAL";
bn.primaryAxisAlignItems = "SPACE_BETWEEN";
bn.counterAxisAlignItems = "CENTER";
bn.resize(390, 76);
bn.primaryAxisSizingMode = "FIXED";
bn.counterAxisSizingMode = "FIXED";
bn.paddingLeft = 12;
bn.paddingRight = 12;
bn.paddingBottom = 12;
bn.fills = [await paint("color/bg/surface")];
bn.strokes = [await paint("color/border/subtle")];
bn.strokeTopWeight = 1;
bn.strokeBottomWeight = 0;
bn.strokeLeftWeight = 0;
bn.strokeRightWeight = 0;
for (const [i, l] of LABELS.entries())
  bn.appendChild(await navInstance(i === 0 ? "Active" : "Default", "Bottom", l));
bn.description = "Phone navigation, fixed to the bottom, with safe-area padding.";
bn.x = 0;
bn.y = 1120;
out.BottomNav = bn.id;

const sb = figma.createComponent();
sb.name = "Sidebar";
sb.layoutMode = "VERTICAL";
sb.resize(248, 640);
sb.primaryAxisSizingMode = "FIXED";
sb.counterAxisSizingMode = "FIXED";
await pad(sb, "spacing/4", "spacing/6");
await gap(sb, "spacing/2");
sb.fills = [await paint("color/bg/surface")];
sb.strokes = [await paint("color/border/subtle")];
sb.strokeRightWeight = 1;
sb.strokeLeftWeight = 0;
sb.strokeTopWeight = 0;
sb.strokeBottomWeight = 0;
await text(sb, "amor", "Heading/L", "color/text/brand", { name: "Logo" });
const spacer = figma.createFrame();
spacer.name = "Spacer";
spacer.resize(10, 16);
spacer.fills = [];
sb.appendChild(spacer);
for (const [i, l] of LABELS.entries())
  sb.appendChild(await navInstance(i === 0 ? "Active" : "Default", "Side", l));
sb.description = "Desktop navigation (1024px and up).";
sb.x = 440;
sb.y = 1120;
out.Sidebar = sb.id;

return out;
