// Pages, Lagos Sunset colour tokens, spacing/radius tokens and text styles.
const PAGES = ["Design system", "Website", "App"];
figma.root.children[0].name = PAGES[0];
for (const n of PAGES.slice(1))
  if (!figma.root.children.find((p) => p.name === n)) {
    const p = figma.createPage();
    p.name = n;
  }

if ((await figma.variables.getLocalVariableCollectionsAsync()).length)
  return { skipped: "variables exist" };

const prim = figma.variables.createVariableCollection("Primitives");
const pm = prim.modes[0].modeId;
prim.renameMode(pm, "Value");
const P = {
  "wine/500": "#6B1D2F",
  "wine/900": "#2E0A14",
  "wine/400": "#8A3346",
  "peach/100": "#FFEDE4",
  "coral/500": "#FF6B4A",
  "coral/100": "#FFD9CC",
  "coral/600": "#E0482B",
  "golden/400": "#FFB547",
  "clay/600": "#7A4A42",
  "clay/400": "#A97A6E",
  "clay/200": "#F3DDD5",
  white: "#FFFFFF",
  "red/600": "#B42318",
  "red/100": "#FDE7E5",
  "green/600": "#16794C",
};
const pv = {};
for (const [name, val] of Object.entries(P)) {
  const x = figma.variables.createVariable(name, prim, "COLOR");
  x.setValueForMode(pm, hex(val));
  x.scopes = [];
  x.setVariableCodeSyntax("WEB", `var(--${name.replace("/", "-")})`);
  pv[name] = x;
}

const col = figma.variables.createVariableCollection("Color");
const cm = col.modes[0].modeId;
col.renameMode(cm, "Light");
const BG = ["FRAME_FILL", "SHAPE_FILL"],
  TX = ["TEXT_FILL"],
  ST = ["STROKE_COLOR"];
const S = {
  "color/bg/app": ["peach/100", BG],
  "color/bg/surface": ["white", BG],
  "color/bg/brand": ["wine/500", BG],
  "color/bg/brand-strong": ["wine/900", BG],
  "color/bg/brand-soft": ["wine/400", BG],
  "color/bg/accent": ["coral/500", BG],
  "color/bg/accent-soft": ["coral/100", BG],
  "color/bg/highlight": ["golden/400", BG],
  "color/bg/danger-soft": ["red/100", BG],
  "color/text/primary": ["wine/900", TX],
  "color/text/secondary": ["clay/600", TX],
  "color/text/brand": ["wine/500", TX],
  "color/text/on-brand": ["white", TX],
  "color/text/accent-on-brand": ["golden/400", TX],
  "color/text/on-accent": ["wine/900", TX],
  "color/text/danger": ["red/600", TX],
  "color/text/success": ["green/600", TX],
  "color/border/default": ["clay/400", ST],
  "color/border/subtle": ["clay/200", ST],
  "color/border/strong": ["wine/500", ST],
  "color/border/focus": ["coral/600", ST],
  "color/border/danger": ["red/600", ST],
};
for (const [name, [p, scopes]] of Object.entries(S)) {
  const x = figma.variables.createVariable(name, col, "COLOR");
  x.setValueForMode(cm, { type: "VARIABLE_ALIAS", id: pv[p].id });
  x.scopes = scopes;
  x.setVariableCodeSyntax("WEB", `var(--${name.replaceAll("/", "-")})`);
}

const sp = figma.variables.createVariableCollection("Spacing");
const sm = sp.modes[0].modeId;
sp.renameMode(sm, "Value");
const NUM = {
  "spacing/1": 4,
  "spacing/2": 8,
  "spacing/3": 12,
  "spacing/4": 16,
  "spacing/5": 20,
  "spacing/6": 24,
  "spacing/8": 32,
  "spacing/10": 40,
  "spacing/12": 48,
  "spacing/16": 64,
  "radius/sm": 8,
  "radius/md": 12,
  "radius/lg": 20,
  "radius/xl": 28,
  "radius/full": 999,
};
for (const [name, val] of Object.entries(NUM)) {
  const x = figma.variables.createVariable(name, sp, "FLOAT");
  x.setValueForMode(sm, val);
  x.scopes = name.startsWith("radius") ? ["CORNER_RADIUS"] : ["GAP", "WIDTH_HEIGHT"];
  x.setVariableCodeSyntax("WEB", `var(--${name.replace("/", "-")})`);
}

const T = [
  ["Display/XL", "Fraunces", "SemiBold", 56, 60, -1.5],
  ["Display/L", "Fraunces", "SemiBold", 40, 46, -1],
  ["Heading/L", "Fraunces", "SemiBold", 30, 36, -0.5],
  ["Heading/M", "Fraunces", "SemiBold", 24, 30, 0],
  ["Heading/S", "Fraunces", "SemiBold", 20, 26, 0],
  ["Body/L", "Plus Jakarta Sans", "Regular", 18, 28, 0],
  ["Body/M", "Plus Jakarta Sans", "Regular", 16, 24, 0],
  ["Body/S", "Plus Jakarta Sans", "Regular", 14, 20, 0],
  ["Label/M", "Plus Jakarta Sans", "SemiBold", 16, 20, 0],
  ["Label/S", "Plus Jakarta Sans", "SemiBold", 13, 16, 0],
];
// Type specimen: one line per text style. (Also needed so the styles are saved: OpenPencil keeps only styles in use.)
const ds = figma.root.children[0];
await figma.setCurrentPageAsync(ds);
const spec = figma.createFrame();
spec.name = "Type specimen";
spec.layoutMode = "VERTICAL";
spec.primaryAxisSizingMode = "AUTO";
spec.counterAxisSizingMode = "AUTO";
spec.itemSpacing = 16;
spec.paddingLeft = spec.paddingRight = spec.paddingTop = spec.paddingBottom = 32;
spec.fills = [{ type: "SOLID", color: hex("#FFEDE4") }];
spec.cornerRadius = 20;
spec.x = 1700;
spec.y = 0;
for (const [name, family, s, size, lh, ls] of T) {
  await figma.loadFontAsync({ family, style: s });
  const x = figma.createTextStyle();
  x.name = name;
  x.fontName = { family, style: s };
  x.fontSize = size;
  x.lineHeight = { unit: "PIXELS", value: lh };
  x.letterSpacing = { unit: "PERCENT", value: ls };
  const t = figma.createText();
  t.fontName = { family, style: s };
  t.characters = `${name} · ${family} ${s} ${size}/${lh} · Real people. Real dates.`;
  await t.setTextStyleIdAsync(x.id);
  t.fills = [{ type: "SOLID", color: hex("#2E0A14") }];
  spec.appendChild(t);
}
return {
  pages: figma.root.children.map((p) => p.name),
  variables: (await figma.variables.getLocalVariablesAsync()).length,
  textStyles: T.length,
};
