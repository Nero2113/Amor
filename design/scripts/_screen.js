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
// Shared copy (from docs/PRODUCT_SPEC.md)
const COPY = {
  h1: "Real people.\nReal dates.",
  lede: "Everyone on Amor is NIN-verified, so the person you match with is who they say they are.",
  cta: "Join Amor free",
  nav: ["How it works", "Safety", "Real dates", "Pricing", "FAQ"],
  steps: [
    ["Verify", "NIN and a live selfie. Takes about two minutes."],
    ["Build your profile", "Photos, three prompts and an optional voice intro."],
    ["Discover", "Top Picks, compatibility % and a deck that's easy to swipe."],
    ["Match and chat", "Say hello within 72 hours, or the match fades."],
    ["Meet", "Suggested spots, Friday date night and monthly mixers."],
  ],
  safety: [
    [
      "We never store your NIN",
      "Only a scrambled fingerprint, so one NIN means one account and bans stick.",
    ],
    ["Your selfie is deleted", "Right after it's checked. We keep the result, not the face."],
    ["Money-request warnings", "We flag messages asking for money, bank details or gift cards."],
    ["Report or block in one tap", "Blocked people disappear from both sides."],
    ["No live location, ever", "You show an area like Yaba or Lekki, never your exact spot."],
    ["Real people review reports", "Urgent reports get a response within an hour."],
  ],
  dates: [
    [
      "Friday date night",
      "Every Friday, 7 to 11pm: extra Top Picks, a live counter and themed games.",
      "color/bg/brand",
      "color/text/on-brand",
    ],
    [
      "Monthly mixers",
      "Meet verified members in person. Tickets are ₦10,000.",
      "color/bg/accent",
      "color/text/on-accent",
    ],
    [
      "Share my date",
      "Send your plans to a friend on WhatsApp before you go.",
      "color/bg/surface",
      "color/text/primary",
    ],
  ],
  free: [
    "Discover and like",
    "Chat with your matches",
    "NIN verification",
    "Every safety tool",
    "1 Super Like a day",
  ],
  plus: ["See everyone who liked you", "5 Super Likes a week", "1 Boost a week", "Cancel anytime"],
  footer: ["How it works", "Safety", "Real dates", "Pricing", "FAQ", "Privacy", "Terms"],
};
