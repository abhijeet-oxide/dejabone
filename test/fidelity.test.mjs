// Found on the pages of a real platform (automation-platform, 2026-12): rows and cards that are
// buttons drawn as grey slabs, a fallback's cards left under the remembered ones, and a hard
// refresh that showed the app's own placeholders again.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { chromium } from "playwright";
import { drawn, open, own, picture, real } from "./browser.mjs";

const here = await open();
after(() => here.close());

/** SHOTS=1 keeps pictures of each state in artifacts/. */
const shot = async (page, name) => {
  if (!process.env.SHOTS) return;
  mkdirSync("artifacts", { recursive: true });
  await page.screenshot({ path: `artifacts/${name}.png` });
};

const CSS = `<style>
body{background:#f4f6f8;color:#102332}
.card{background:#fff;border:1px solid #e4e9ed;border-radius:12px;margin:0 0 16px;overflow:hidden}
.head{display:flex;justify-content:space-between;padding:12px 16px;border-bottom:1px solid #e4e9ed}
.site{display:grid;grid-template-columns:220px 1fr;gap:16px;padding:12px 16px}
.name{display:flex;gap:8px;width:220px;border:0;background:none;padding:0;font:inherit;font-weight:600}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{display:inline-flex;gap:6px;align-items:center;height:30px;padding:0 10px;border:1px solid #e4e9ed;border-radius:6px;background:#fff;font:inherit;font-size:13px}
.entry{border-top:1px solid #e4e9ed}
.entry:first-child{border-top:0}
.row{display:grid;grid-template-columns:24px 140px 1fr 200px 90px;gap:12px;align-items:center;width:100%;min-height:40px;padding:0 16px;border:0;background:none;font:inherit;font-size:13px;text-align:left}
.dot{width:24px;height:24px;border-radius:50%;background:#e8f1fb}
.lane{background:#f7f9fa;border:1px solid #e4e9ed;border-radius:8px;padding:12px;margin:12px 16px}
.tiles{display:flex;gap:8px;margin-top:8px}
.tile{display:grid;grid-template-columns:24px 1fr;gap:8px;width:169px;height:55px;padding:8px 10px;border:1px solid #e4e9ed;border-radius:8px;background:#fff;font:inherit;font-size:13px;text-align:left}
.wide{display:grid;grid-template-columns:24px 1fr;gap:8px;width:512px;height:44px;padding:4px 10px;border:1px solid #e4e9ed;border-radius:8px;background:none;font:inherit;font-size:13px;text-align:left;margin-top:8px}
.ui-skel{display:block;height:12px;border-radius:4px;background:#e4e9ed;margin:10px 0}
.sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.ghost{visibility:hidden}
</style>`;

const icon = '<svg width="16" height="16"><rect width="16" height="16"/></svg>';
const PAGE = `<div class=card><div class=head><b>Sites</b><span>In the order they install</span></div>
<div class=site><button class=name>${icon}<span>wnv7a0</span></button>
<div class=chips>${["cert-manager", "external-secrets", "kube-system", "sbc1"].map((n) => `<button class=chip>${icon}<span>${n}</span></button>`).join("")}</div></div></div>
<div class=card><div class=head><b>Recent changes</b><span>All history</span></div><div>
${Array.from({ length: 6 }, (_, i) => `<div class=entry><button class=row><span class=dot></span><span>New instance</span><span>Merged change ${i}</span><span>Pushed to Git</span><span>Oct ${10 + i}</span></button></div>`).join("")}
</div></div>
<div class=card><div class=head><b>Install plan</b></div>
<div class=lane><span>flux-system</span><div class=tiles>${["Flux", "Sources", "Configuration"].map((n) => `<button class=tile>${icon}<span>${n}</span></button>`).join("")}</div>
<div style="display:flex"><button class=wide>${icon}<span>cert-manager 1.17.1</span></button><svg width="28" height="120"><path d="M0 10H14V110H28" fill="none" stroke="#ccc"/></svg></div></div></div>`;

const bars = (n) => '<span class="ui-skel"></span>'.repeat(n);
const FALLBACK = `<div role=group aria-busy=true><span class=sr role=status aria-live=polite>Loading overview</span>
<div class=card style="padding:16px"><span class=sr role=status>Loading sites</span>${bars(3)}</div>
<div class=card style="padding:16px"><span class=ghost>0</span>${bars(14)}</div></div>`;

const OPTIONS = '{ classes: ["ui-skel"], delay: 0 }';
const APP = `m.innerHTML = ${JSON.stringify(FALLBACK)}; await wait(W()); m.innerHTML = ${JSON.stringify(PAGE)}`;

/** Every card drawn, and every card of the page that still shows. */
const cards = () => {
  const out = [];
  for (const el of document.querySelectorAll("*")) {
    const css = getComputedStyle(el, "::after");
    const url = /^url\("data:image\/svg\+xml,(.*)"\)$/.exec(css.backgroundImage);
    if (!url) continue;
    const svg = new DOMParser().parseFromString(decodeURIComponent(url[1]), "image/svg+xml").documentElement;
    const box = el.getBoundingClientRect();
    const o = css.position === "fixed" ? { left: 0, top: 0 } : { left: box.left + el.clientLeft, top: box.top + el.clientTop };
    for (const r of svg.querySelectorAll("rect:not([fill='#000'])")) {
      const n = (k) => Number(r.getAttribute(k));
      out.push({ x: o.left + n("x"), y: o.top + n("y"), w: n("width"), h: n("height") });
    }
  }
  for (const el of document.querySelectorAll(".card")) {
    if (!el.checkVisibility({ visibilityProperty: true })) continue;
    const r = el.getBoundingClientRect();
    out.push({ x: r.left, y: r.top, w: r.width, h: r.height, real: true });
  }
  return out;
};
const holds = (a, b) => b.x >= a.x - 1 && b.y >= a.y - 1 && b.x + b.w <= a.x + a.w + 1 && b.y + b.h <= a.y + a.h + 1;
const meet = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;
const crossings = (all, nested = true) => all.flatMap((a, i) => all.slice(i + 1).filter((b) => meet(a, b) && !(nested && (holds(a, b) || holds(b, a)))).map((b) => [a, b]));

/** Counts the frames in which one of the app's own placeholders can be seen. */
const watchFrames = () => {
  window.__own = 0;
  window.__kept = 0;
  // A ResizeObserver runs after every animation callback of a frame, on what is painted.
  let n = 0;
  const probe = document.createElement("i");
  probe.style.cssText = "position:fixed;left:0;top:0;height:1px;pointer-events:none";
  const look = new ResizeObserver(() => {
    const all = [...document.querySelectorAll(".ui-skel")];
    if (all.some((e) => e.checkVisibility({ visibilityProperty: true }))) window.__own++;
    else if (all.length) window.__kept++;
  });
  const tick = () => {
    if (!probe.isConnected && document.documentElement) {
      document.documentElement.append(probe);
      look.observe(probe);
    }
    probe.style.width = `${(n++ % 2) + 1}px`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const remembered = async (page, what) => {
  await page.waitForFunction(() => window.__kept > 3, null, { timeout: 5_000 });
  const { bars: shapes } = await page.evaluate(picture);
  assert.ok(shapes.length > 30, `${what}: ${shapes.length} remembered shapes`);
  assert.equal(await page.evaluate(() => window.__own), 0, `${what}: the app's own placeholders showed`);
  return shapes;
};

describe("fidelity", { concurrency: 3 }, () => {
  test("a page is remembered after its first visit, through a soft refresh, a hard refresh and a new window", async () => {
    const path = "/fidelity/return.html?detail=deployment%3Aedge1.sbc1";
    here.serve(path, `<!doctype html><meta charset="utf-8"><style>body{margin:20px;font:16px/1.4 sans-serif}</style>${CSS}
      <script>window.dejabone = ${OPTIONS}</script><script src="/dejabone.head.js"></script>
      <body><main id=m></main><script type="module">const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const W = () => +(localStorage.w ?? 200); ${APP}</script>`);
    const dir = mkdtempSync(join(tmpdir(), "dejabone-"));
    const launch = async () => {
      const ctx = await chromium.launchPersistentContext(dir, { viewport: { width: 1100, height: 1000 } });
      await ctx.addInitScript(watchFrames);
      return ctx;
    };
    let ctx = await launch();
    try {
      let page = ctx.pages()[0] ?? (await ctx.newPage());
      await page.goto(here.base + path);
      await page.waitForSelector(".row");
      assert.ok(await page.evaluate(() => window.__own > 0), "the first visit shows the app's own placeholders");
      await page.waitForFunction(() => localStorage["dejabone.v3"]);
      await page.waitForTimeout(800);
      await shot(page, "final");
      await page.evaluate(() => { localStorage.w = 1_500; });

      await page.reload();
      const soft = await remembered(page, "soft refresh");
      await shot(page, "soft-refresh");
      await page.waitForSelector(".row");

      const cdp = await ctx.newCDPSession(page);
      const before = here.asked.filter((p) => p === "/dejabone.head.js").length;
      await Promise.all([page.waitForEvent("load"), cdp.send("Page.reload", { ignoreCache: true })]);
      assert.equal(here.asked.filter((p) => p === "/dejabone.head.js").length, before + 1, "the hard refresh fetched the script again");
      const hard = await remembered(page, "hard refresh");
      await shot(page, "hard-refresh");
      assert.deepEqual(hard, soft);
      await page.waitForSelector(".row");

      await ctx.close();
      ctx = await launch();
      page = ctx.pages()[0] ?? (await ctx.newPage());
      await page.goto(here.base + path);
      const again = await remembered(page, "a new window");
      await shot(page, "reopen");
      assert.deepEqual(again, soft);
    } finally {
      await ctx.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("an engine that arrives after the page was painted still draws what it remembers", async () => {
    const v = await own(here, "fidelity-late", `m.innerHTML = ${JSON.stringify(FALLBACK)};
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await wait(50);
      const { dejabone } = await import("/dejabone.js"); dejabone(${OPTIONS}); await wait(W()); m.innerHTML = ${JSON.stringify(PAGE)}`, { lib: "none", head: CSS, context: { viewport: { width: 1100, height: 1000 } } });
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(600);
    assert.ok((await v.bars()) > 30, "the remembered page is drawn");
    assert.equal(await v.page.evaluate(() => window.__cls), 0, "and nothing moved for it");
    assert.deepEqual(v.errors, []);
    await v.close();
  });

  test("rows and cards that are buttons are drawn as what is in them, and nothing overlaps", async () => {
    const v = await own(here, "fidelity-rows", APP, { options: OPTIONS, head: CSS, context: { viewport: { width: 1100, height: 1000 } } });
    await v.go();
    await v.learnt();
    const boxes = await v.page.evaluate(real);
    await v.go(2_000);
    await v.page.waitForTimeout(500);
    await shot(v.page, "rows");
    const shapes = await drawn(v.page);
    const slabs = shapes.filter((s) => s.w > 400 || s.h > 40);
    assert.deepEqual(slabs, [], "no shape is a slab");
    assert.ok(shapes.length >= 45, `${shapes.length} shapes`);
    const missed = shapes.filter((s) => !boxes.some((b) => ["x", "y", "w", "h"].every((k) => Math.abs(b[k] - s[k]) <= 1.01)));
    assert.deepEqual(missed, [], "every shape is where the page is");
    assert.deepEqual(crossings(shapes, false), [], "no two shapes overlap");
    const all = await v.page.evaluate(cards);
    assert.equal(all.filter((c) => c.real).length, 0, "the fallback's own cards are hidden");
    assert.ok(all.length >= 8, `${all.length} cards`);
    assert.deepEqual(crossings(all), [], "no two cards cross");
    assert.ok(await v.page.evaluate(() => document.querySelector("[role=status]").checkVisibility({ visibilityProperty: true })), "a screen reader is still told");
    assert.deepEqual(v.errors, []);
    await v.close();
  });

  // automation-platform, 2026-12: "3 unique (3 fixable) | 3 total", each part in its own size, was a row of dented stubs.
  test("texts of other sizes next to each other are drawn as clean shapes, apart from what is no text", async () => {
    const css = `<style>.r{display:flex;align-items:center;margin:0 0 14px}.r b{font-size:14px}.r small{font-size:11px;margin:0 3px}.tag{border:1px solid #ccc;border-radius:6px;padding:3px 8px;font-size:12px}.tight{line-height:12px;font-size:16px;margin:0 0 14px}.tight small{display:block;font-size:12px;line-height:9px}</style>`;
    const line = "<div class=r><b>3</b><small>unique</small><b>(3</b><small>fixable</small><b>)</b></div><div class=r><span>Status of it</span><span class=tag>Ready</span></div><div class=tight>A title<small>with small print under it</small></div>";
    const v = await own(here, "fidelity-near", `m.innerHTML = "<div class=bone></div>".repeat(3); await wait(W()); m.innerHTML = ${JSON.stringify(line.repeat(3))}`, { head: css });
    await v.go();
    await v.learnt();
    await v.go(2_000);
    await v.page.waitForTimeout(700);
    await shot(v.page, "near");
    const shapes = await drawn(v.page);
    const near = shapes.flatMap((a, i) => shapes.slice(i + 1).filter((b) => {
      const [x, y] = [["x", "w"], ["y", "h"]].map(([k, l]) => Math.max(a[k], b[k]) - Math.min(a[k] + a[l], b[k] + b[l]));
      return x < 2 && y < 2;
    }).map((b) => [a, b]));
    assert.deepEqual(near, [], "two shapes run into one with a dent in it");
    assert.equal(shapes.length, 15, "one bar for the figures, two for the text and its tag, two for the title and its print");
    await v.close();
  });

  for (const [name, hidden] of [
    ["a closed <details>", (log) => `<details><summary>Show the log</summary>A loose line of it${log}</details>`],
    ["content-visibility: hidden", (log) => `<div style="content-visibility:hidden">A loose line of it${log}</div>`],
    ["hidden=until-found", (log) => `<div hidden=until-found>A loose line of it${log}</div>`],
  ]) {
    test(`what ${name} keeps out of sight is not drawn over what follows it`, async () => {
      const log = `<div class=card style="padding:8px">${"<p>a line of the log here</p>".repeat(8)}</div>`;
      const page = `<div class=card style="padding:16px 16px 16px 48px;background:#fffbe6"><p>Replication stopped</p>${hidden(log)}</div><div class=card style="padding:16px"><p>What follows the notice</p></div>`;
      const v = await own(here, `unseen-${name.replace(/\W/g, "")}`, `m.innerHTML = ${JSON.stringify(bars(2))}; await wait(W()); m.innerHTML = ${JSON.stringify(page)}`, { head: CSS, options: OPTIONS });
      await v.go();
      await v.learnt();
      const seen = name.includes("details") ? 3 : 2;
      await v.go(2_500);
      await v.page.waitForTimeout(700);
      const { bars: all, cards } = await v.page.evaluate(picture);
      assert.equal(all.length, seen, JSON.stringify(all));
      assert.equal(cards.length, 2, "the notice and the card after it");
      await v.close();
    });
  }

  test("a notice of one tab is not drawn on another, and one gap never holds two", async () => {
    const v = await own(here, "gap", `
      const tab = new URLSearchParams(location.search).get("t");
      m.innerHTML = '<h1>Head</h1><section id=l>${bars(2)}</section>'; await wait(W());
      l.innerHTML = "<p>row one of it</p><p>row two of it</p><p>row three of it</p>";
      const of = { a: ["blue", "<p>A blue notice</p>"], b: ["yellow", "<p>A yellow notice</p>".repeat(4)] }[tab];
      if (of) l.insertAdjacentHTML("beforebegin", '<div class="card ' + of[0] + '" style="padding:16px">' + of[1] + "</div>")`, { head: CSS, options: OPTIONS });
    const at = (tab) => `/gap.html?t=${tab}`;
    const seen = [];
    for (const tab of ["a", "b"]) {
      await v.go(150, at(tab));
      await v.learnt();
      seen.push(...await v.page.evaluate((key) => { const all = JSON.parse(localStorage[key]); localStorage.removeItem(key); return all; }, "dejabone.v3"));
    }
    await v.page.evaluate(([key, all]) => { localStorage[key] = JSON.stringify(all); }, ["dejabone.v3", seen]);
    for (const [tab, notice] of [["a", 1], ["b", 4], ["c"]]) {
      await v.go(2_500, at(tab));
      await v.page.waitForTimeout(700);
      const { bars: all, cards } = await v.page.evaluate(picture);
      assert.ok(cards.length <= 1, `${tab}: ${cards.length} notices in one gap`);
      if (notice) assert.equal(all.length, 3 + notice, `${tab}: its own notice`);
    }
    await v.close();
  });

  test("a card that stays is not crossed by a remembered one", async () => {
    const v = await own(here, "fidelity-cross", `m.innerHTML = '<div class=card style="padding:16px;height:120px"><b>Title</b>${'<span class="ui-skel"></span>'}</div><div class=card style="padding:16px">${'<span class="ui-skel"></span>'}</div>';
      await wait(W()); m.innerHTML = '<div class=card style="padding:16px"><b>Title</b><p>One</p></div><div class=card style="padding:16px"><p>Two</p><p>Three</p></div>'`, { options: OPTIONS, head: CSS });
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(500);
    const all = await v.page.evaluate(cards);
    assert.ok(all.some((c) => c.real), "the card with a title stays");
    assert.deepEqual(crossings(all), []);
    await v.close();
  });

  test("a chart, a tinted row and what an editor hides are no slabs", async () => {
    const chart = `<svg width="800" height="200"><line x1="20" x2="780" y1="100" y2="100" stroke="#888"/><circle cx="100" cy="100" r="13" fill="transparent"/><circle cx="100" cy="100" r="6" fill="#555"/><text x="80" y="130" font-size="12">Monday</text></svg>`;
    const row = `<div style="width:300px"><div style="display:flex;gap:8px;height:24px;background:#eef">${icon}<span>kustomization.yaml</span></div></div>`;
    const editor = `<div role=presentation style="position:relative;height:200px"><canvas width="120" height="200" style="position:absolute;right:0"></canvas><textarea aria-hidden=true style="position:absolute;border:0;background:none"></textarea><p>resources:</p></div>`;
    const v = await own(here, "fidelity-chart", `m.innerHTML = '<span class="ui-skel"></span>'; await wait(W()); m.innerHTML = ${JSON.stringify(chart + row + editor)}`, { options: OPTIONS, head: CSS });
    await v.go();
    await v.learnt();
    const boxes = await v.page.evaluate(real);
    await v.go(1_500);
    await v.page.waitForTimeout(500);
    const shapes = await drawn(v.page);
    assert.equal(shapes.length, 5, JSON.stringify(shapes));
    assert.deepEqual(shapes.filter((s) => s.w > 200 || s.h > 20), []);
    assert.deepEqual(shapes.filter((s) => !boxes.some((b) => ["x", "y", "w", "h"].every((k) => Math.abs(b[k] - s[k]) <= 1.01))), []);
    await v.close();
  });

  test("a table that shows its head while it waits is as tall as it will be", async () => {
    const table = (cell, n) => `<div class=card id=t><table style="width:100%"><thead><tr><th>Who</th><th>When</th></tr></thead><tbody>${`<tr><td>${cell}</td><td>${cell}</td></tr>`.repeat(n)}</tbody></table></div>`;
    const v = await own(here, "fidelity-table", `m.innerHTML = ${JSON.stringify(table('<span class="ui-skel"></span>', 10))}; await wait(W()); m.innerHTML = ${JSON.stringify(table("Ada", 2))}`, { options: OPTIONS, head: CSS });
    await v.go();
    await v.learnt();
    const tall = () => v.page.evaluate(() => document.getElementById("t").getBoundingClientRect().height);
    const was = await tall();
    await v.go(1_500);
    await v.page.waitForTimeout(500);
    assert.ok((await v.bars()) >= 4);
    assert.ok(Math.abs((await tall()) - was) <= 1, `${await tall()} is not ${was}`);
    await v.close();
  });

  test("in a narrower window the shapes stay apart", async () => {
    const v = await own(here, "fidelity-narrow", APP, { options: OPTIONS, head: CSS, context: { viewport: { width: 1100, height: 1000 } } });
    await v.go();
    await v.learnt();
    await v.page.setViewportSize({ width: 980, height: 1000 });
    await v.go(1_500);
    await v.page.waitForTimeout(500);
    const shapes = await drawn(v.page);
    assert.ok(shapes.length > 30);
    assert.deepEqual(crossings(shapes, false), []);
    await v.close();
  });
});
