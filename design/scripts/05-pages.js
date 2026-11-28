// Website › every content page, desktop (1440) and phone (390), from src/content/site.json.
const page = await pageNamed("Website");
const P = SITE.pages;
const ORDER = ["how-it-works", "safety", "real-dates", "pricing", "faq", "privacy", "terms"];
const built = [];
let y = 4300; // below the Home frames
for (const slug of ORDER) {
  const data = P[slug];
  let x = 0;
  for (const desktop of [true, false]) {
    const name = `${data.navLabel} — ${desktop ? "Desktop 1440" : "Mobile 390"}`;
    const old = findByName(page, name);
    if (old) old.remove();
    const W = AL("VERTICAL", page, name);
    W.resize(desktop ? 1440 : 390, 100);
    W.counterAxisSizingMode = "FIXED";
    W.primaryAxisSizingMode = "AUTO";
    W.fills = [await paint("color/bg/surface")];
    W.x = x;
    W.y = y;
    await siteHeader(W, desktop, data.navLabel);

    // Page hero
    const hero = await band(W, "Page hero", "color/bg/app", desktop);
    hero.itemSpacing = desktop ? 16 : 12;
    if (data.draft) {
      const d = AL("HORIZONTAL", hero, "Draft banner");
      d.fills = [await paint("color/bg/highlight")];
      await radius(d, "radius/md");
      await pad(d, "spacing/4", "spacing/2");
      await text(d, data.draft, "Label/S", "color/text/on-accent");
    }
    await text(hero, data.title, desktop ? "Display/L" : "Heading/L", "color/text/primary", {
      name: "H1",
      fill: !desktop,
    });
    const intro = await text(
      hero,
      data.intro,
      desktop ? "Body/L" : "Body/M",
      "color/text/secondary",
      { fill: !desktop },
    );
    if (desktop) {
      intro.resize(720, intro.height);
      intro.textAutoResize = "HEIGHT";
    }

    if (slug === "how-it-works") {
      const b = await band(W, "Steps", "color/bg/surface", desktop);
      b.itemSpacing = 16;
      for (const [i, s] of SITE.steps.entries()) {
        const r = AL("HORIZONTAL", b, `Step ${i + 1}`, { fill: true });
        await gap(r, "spacing/4");
        r.fills = [await paint(i % 2 ? "color/bg/surface" : "color/bg/app")];
        await radius(r, "radius/lg");
        await pad(r, desktop ? "spacing/8" : "spacing/4", desktop ? "spacing/6" : "spacing/4");
        await numberDot(r, i + 1);
        const c = AL("VERTICAL", r, "Copy", { grow: true });
        c.itemSpacing = 6;
        await text(c, s.title, desktop ? "Heading/M" : "Heading/S", "color/text/primary", {
          fill: true,
        });
        await text(c, s.body, "Body/M", "color/text/secondary", { fill: true });
      }
      await ctaBand(W, desktop, data.closing.title, data.closing.body);
    }

    if (slug === "safety" || slug === "real-dates") {
      const TONES = [
        ["color/bg/app", "color/text/primary", "color/text/secondary"],
        ["color/bg/surface", "color/text/primary", "color/text/secondary"],
      ];
      for (const [si, sec] of data.sections.entries()) {
        const b = await band(W, sec.title, si % 2 ? "color/bg/app" : "color/bg/surface", desktop);
        await text(b, sec.title, desktop ? "Heading/L" : "Heading/M", "color/text/primary", {
          fill: true,
        });
        if (sec.items) {
          const g = await grid(b, sec.title, slug === "real-dates" ? 2 : 2, desktop);
          for (const [i, it] of sec.items.entries()) {
            const row = await g.cell(i);
            const [bg, tc, bc] =
              slug === "real-dates"
                ? [
                    ["color/bg/brand", "color/text/on-brand", "color/text/on-brand"],
                    ["color/bg/accent", "color/text/on-accent", "color/text/on-accent"],
                    ["color/bg/app", "color/text/primary", "color/text/secondary"],
                  ][i % 3]
                : TONES[si % 2 ? 1 : 0]; // card colour is the opposite of its section band
            const c = await card(
              row,
              it.title,
              bg,
              desktop ? "spacing/8" : "spacing/4",
              desktop ? "spacing/6" : "spacing/4",
              "spacing/2",
            );
            await text(c, it.title, "Heading/S", tc, { fill: true });
            await text(c, it.body, "Body/M", bc, { fill: true });
          }
          g.finish();
        }
        if (sec.rows) {
          const t = AL("VERTICAL", b, "Data table", { fill: true });
          t.fills = [await paint("color/bg/surface")];
          await radius(t, "radius/lg");
          t.strokes = [await paint("color/border/subtle")];
          t.strokeWeight = 1.5;
          for (const [i, r] of sec.rows.entries()) {
            const row = AL(desktop ? "HORIZONTAL" : "VERTICAL", t, r.label, { fill: true });
            await pad(row, desktop ? "spacing/8" : "spacing/4", "spacing/4");
            await gap(row, desktop ? "spacing/8" : "spacing/1");
            if (i) {
              row.strokes = [await paint("color/border/subtle")];
              row.strokeTopWeight = 1;
              row.strokeBottomWeight = row.strokeLeftWeight = row.strokeRightWeight = 0;
            }
            const l = await text(row, r.label, "Label/M", "color/text/primary");
            if (desktop) {
              l.resize(300, l.height);
              l.textAutoResize = "HEIGHT";
            } else {
              l.layoutSizingHorizontal = "FILL";
              l.textAutoResize = "HEIGHT";
            }
            const vv = await text(row, r.value, "Body/M", "color/text/secondary");
            vv.layoutGrow = desktop ? 1 : 0;
            vv.layoutSizingHorizontal = "FILL";
            vv.textAutoResize = "HEIGHT";
          }
        }
      }
      await ctaBand(W, desktop, data.closing.title, data.closing.body);
    }

    if (slug === "pricing") {
      const b = await band(W, "Plans", "color/bg/surface", desktop);
      const prow = AL(desktop ? "HORIZONTAL" : "VERTICAL", b, "Plans row", { fill: true });
      await gap(prow, "spacing/6");
      for (const [key, dark] of [
        ["free", false],
        ["plus", true],
      ]) {
        const pl = SITE.plans[key];
        const c = await card(
          prow,
          pl.title,
          dark ? "color/bg/brand" : "color/bg/app",
          desktop ? "spacing/8" : "spacing/6",
          desktop ? "spacing/8" : "spacing/6",
          "spacing/4",
        );
        if (desktop) c.layoutGrow = 1;
        else c.layoutSizingHorizontal = "FILL";
        await text(c, pl.title, "Heading/M", dark ? "color/text/on-brand" : "color/text/primary", {
          fill: true,
        });
        await text(
          c,
          pl.price,
          desktop ? "Display/L" : "Heading/L",
          dark ? "color/text/accent-on-brand" : "color/text/brand",
          { fill: true },
        );
        for (const it of pl.items)
          await text(c, `✓  ${it}`, "Body/M", dark ? "color/text/on-brand" : "color/text/primary", {
            fill: true,
          });
      }
      if (desktop) for (const c of prow.children) c.layoutSizingVertical = "FILL";
      const nb = await band(W, "Notes", "color/bg/app", desktop);
      const g = await grid(nb, "Notes", 3, desktop);
      for (const [i, n] of data.notes.entries()) {
        const row = await g.cell(i);
        const c = await card(
          row,
          n.title,
          "color/bg/surface",
          "spacing/6",
          "spacing/6",
          "spacing/2",
        );
        await text(c, n.title, "Heading/S", "color/text/primary", { fill: true });
        await text(c, n.body, "Body/M", "color/text/secondary", { fill: true });
      }
      g.finish();
      await ctaBand(W, desktop, SITE.home.finalCta);
    }

    if (slug === "faq") {
      const b = await band(W, "Questions", "color/bg/surface", desktop);
      b.itemSpacing = 12;
      const chev = (open) =>
        `<svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="${open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"}" stroke="#6B1D2F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
      for (const [i, it] of data.items.entries()) {
        const open = i === 0;
        const c = await card(
          b,
          it.q,
          open ? "color/bg/app" : "color/bg/surface",
          desktop ? "spacing/6" : "spacing/4",
          "spacing/4",
          "spacing/2",
        );
        c.layoutSizingHorizontal = "FILL";
        c.strokes = [await paint("color/border/subtle")];
        c.strokeWeight = 1.5;
        const qrow = AL("HORIZONTAL", c, "Question", { fill: true });
        qrow.counterAxisAlignItems = "CENTER";
        await gap(qrow, "spacing/3");
        const q = await text(qrow, it.q, "Heading/S", "color/text/primary");
        q.layoutGrow = 1;
        q.layoutSizingHorizontal = "FILL";
        q.textAutoResize = "HEIGHT";
        const ic = figma.createNodeFromSvg(chev(open));
        ic.fills = [];
        ic.name = open ? "icon/chevron-up" : "icon/chevron-down";
        qrow.appendChild(ic);
        if (open) await text(c, it.a, "Body/M", "color/text/secondary", { fill: true });
      }
      await ctaBand(W, desktop, SITE.home.finalCta);
    }

    if (slug === "privacy" || slug === "terms") {
      const b = await band(W, "Legal text", "color/bg/surface", desktop);
      b.itemSpacing = 28;
      for (const s of data.legal) {
        const c = AL("VERTICAL", b, s.title);
        c.itemSpacing = 8;
        if (desktop) {
          c.resize(760, 10);
          c.counterAxisSizingMode = "FIXED";
          c.primaryAxisSizingMode = "AUTO";
        } else c.layoutSizingHorizontal = "FILL";
        await text(c, s.title, "Heading/M", "color/text/primary", { fill: true });
        await text(c, s.body, "Body/M", "color/text/secondary", { fill: true });
      }
    }

    await siteFooter(W, desktop);
    built.push({ name, h: W.height });
    x += (desktop ? 1440 : 390) + 160;
  }
  y += Math.max(...built.slice(-2).map((b) => b.h)) + 200;
}
return built;
