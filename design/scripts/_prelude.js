// Shared helpers, prepended to every design script by build.sh.
// Runs inside OpenPencil's Figma Plugin API (`openpencil eval`).
const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
};
const pageNamed = async (name) => {
  const p = figma.root.children.find((x) => x.name === name);
  if (!p) throw new Error(`No page ${name}`);
  await figma.setCurrentPageAsync(p);
  return p;
};
const _vars = {};
const v = async (name) => {
  if (!_vars[name]) {
    const all = await figma.variables.getLocalVariablesAsync();
    for (const x of all) _vars[x.name] = x;
  }
  if (!_vars[name]) throw new Error(`No variable ${name}`);
  return _vars[name];
};
// Resolve a colour variable through its aliases to the actual colour value.
const resolveColor = async (variable) => {
  let cur = variable;
  for (let i = 0; i < 5; i++) {
    const val = Object.values(cur.valuesByMode)[0];
    if (val && val.type === "VARIABLE_ALIAS")
      cur = await figma.variables.getVariableByIdAsync(val.id);
    else return val;
  }
  return { r: 0, g: 0, b: 0 };
};
// A paint bound to a colour token. Its base colour is the token's real value, so it renders
// correctly even where a renderer ignores the binding (e.g. overrides inside swapped instances).
const paint = async (name) => {
  const x = await v(name);
  const c = await resolveColor(x);
  return figma.variables.setBoundVariableForPaint(
    { type: "SOLID", color: { r: c.r, g: c.g, b: c.b } },
    "color",
    x,
  );
};
const radius = async (n, name) => {
  const x = await v(name);
  for (const p of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"])
    n.setBoundVariable(p, x);
};
const pad = async (n, xName, yName) => {
  const x = await v(xName),
    y = await v(yName ?? xName);
  n.setBoundVariable("paddingLeft", x);
  n.setBoundVariable("paddingRight", x);
  n.setBoundVariable("paddingTop", y);
  n.setBoundVariable("paddingBottom", y);
};
const gap = async (n, name) => n.setBoundVariable("itemSpacing", await v(name));
const AL = (dir, parent, name, opts = {}) => {
  const f = figma.createFrame();
  f.name = name;
  f.layoutMode = dir;
  f.primaryAxisSizingMode = "AUTO";
  f.counterAxisSizingMode = "AUTO";
  f.fills = [];
  if (parent) parent.appendChild(f);
  if (opts.fill) f.layoutSizingHorizontal = "FILL";
  if (opts.grow) f.layoutGrow = 1;
  return f;
};
let _styles = null;
const style = async (name) => {
  if (!_styles)
    _styles = Object.fromEntries((await figma.getLocalTextStylesAsync()).map((s) => [s.name, s]));
  if (!_styles[name]) throw new Error(`No text style ${name}`);
  return _styles[name];
};
const FONTS = [
  ["Fraunces", "SemiBold"],
  ["Plus Jakarta Sans", "Regular"],
  ["Plus Jakarta Sans", "SemiBold"],
];
for (const [family, s] of FONTS) await figma.loadFontAsync({ family, style: s });
const text = async (parent, chars, styleName, colorName, opts = {}) => {
  const t = figma.createText();
  await t.setTextStyleIdAsync((await style(styleName)).id);
  t.characters = chars;
  t.fills = [await paint(colorName)];
  if (opts.name) t.name = opts.name;
  parent.appendChild(t);
  if (opts.fill) {
    t.layoutSizingHorizontal = "FILL";
    t.textAutoResize = "HEIGHT";
  }
  return t;
};
const findByName = (root, name, type) =>
  root.findOne((n) => n.name === name && (!type || n.type === type));
const labelKey = (inst) => Object.keys(inst.componentProperties).find((k) => k.startsWith("Label"));
