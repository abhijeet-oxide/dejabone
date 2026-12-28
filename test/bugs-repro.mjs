// Production bugs from ArtiAuto: hard refresh falling back to generic
// placeholders, table bodies collapsing into solid slabs, and card overlap.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { after, describe, test } from "node:test";
import { drawn, open, own, picture } from "./browser.mjs";

const here = await open();
after(() => here.close());

const OUT = new URL("../artifacts/bugs/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const shot = async (page, name) => {
  const path = `${OUT}${name}.png`;
  for (let i = 0; i < 5; i++) {
    try {
      await page.screenshot({ path, fullPage: false });
      return path;
    } catch (e) {
      if (i === 4 || !/EAGAIN|EBUSY/.test(e?.code || e?.message || "")) throw e;
      await page.waitForTimeout(100 * (i + 1));
    }
  }
  return path;
};

const OVERVIEW = `
<style>
  .card{background:#fff;border:1px solid #ddd;border-radius:12px;padding:16px;margin:0 0 16px}
  .row{display:grid;grid-template-columns:28px 1.4fr 1fr 120px 100px 24px;gap:12px;align-items:center;padding:10px 4px;border-bottom:1px solid #eee}
  .pill{display:inline-block;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 10px;font-size:12px}
  .site{display:flex;gap:24px;align-items:center}
  .box{border:1px solid #ccc;border-radius:8px;padding:12px 16px;min-width:140px;background:#fff}
  .skel{display:block;height:12px;border-radius:6px;background:#e5e5e5;margin:8px 0}
  .table-body{background:#f5f5f5;border-radius:8px;padding:8px;min-height:260px}
</style>
<header style="height:48px;border-bottom:1px solid #ddd;margin:0 0 16px">SBC · Overview</header>
<div id=frame>
  <div class=card>
    <div class=site>
      <div class=box><span class=pill>Lab</span> Warrenville</div>
      <div class=box>16 releases</div>
      <div class=box>9 releases</div>
    </div>
  </div>
  <div class=card>
    <h3 style="margin:0 0 12px">Recent changes</h3>
    <div class="table-body">
      ${Array.from({ length: 10 }, (_, i) => `<div class=row>
        <span>●</span><span>Instance ${i % 2 ? "removed" : "added"} · Merged via gm</span>
        <span>Abhijeet Prasad</span><span>Pushed to Git</span><span>Oct ${10 + i}, 2026</span><span>▾</span>
      </div>`).join("")}
    </div>
  </div>
</div>`;

const GENERIC = `
<header style="height:48px;border-bottom:1px solid #ddd;margin:0 0 16px">SBC · Overview</header>
<div id=frame>
  <div class=card><div class="skel ui-skel"></div><div class="skel ui-skel" style="width:70%"></div></div>
  <div class=card>
    <h3 style="margin:0 0 12px">Recent changes</h3>
    ${Array.from({ length: 12 }, () => `<div class="skel ui-skel" style="height:14px"></div>`).join("")}
  </div>
</div>`;

const STAGE = `
<style>
  .stage{background:#f3f4f6;border-radius:12px;padding:16px;margin:0 0 12px;border:1px solid #e5e7eb}
  .cards{display:flex;gap:12px;flex-wrap:wrap}
  .tile{background:#fff;border:1px solid #ddd;border-radius:10px;padding:18px;min-width:120px;min-height:56px;box-sizing:border-box;box-shadow:0 1px 2px rgba(0,0,0,.06)}
  .n{display:inline-flex;width:22px;height:22px;border-radius:50%;background:#2563eb;color:#fff;align-items:center;justify-content:center;font-size:12px;margin-right:8px}
  .ui-skel{display:block;height:12px;border-radius:6px;background:#e5e5e5;margin:8px 0}
</style>
<header style="height:40px;margin:0 0 12px">Install plan · 6 stages</header>
${[1, 2, 3, 4].map((s, i) => `<div class=stage>
  <div><span class=n>${s}</span> stage-${s}</div>
  <div class=cards style="margin-top:10px">${Array.from({ length: i === 1 ? 4 : i === 3 ? 3 : 1 }, (_, j) =>
    `<div class=tile>Flux ${j + 1}<div style="font-size:12px;color:#666">${2 + j} resources</div></div>`).join("")}</div>
</div>`).join("")}`;

const STAGE_GENERIC = `
<header style="height:40px;margin:0 0 12px">Install plan</header>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px">
  ${Array.from({ length: 9 }, () => `<div>${"<div class=ui-skel></div>".repeat(5)}</div>`).join("")}
</div>`;

/** Sibling cards that overlap in area, ignoring parent/child containment. */
const siblingOverlaps = (boxes) => {
  const hits = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const contained =
        (a.x <= b.x + 1 && a.y <= b.y + 1 && a.x + a.w >= b.x + b.w - 1 && a.y + a.h >= b.y + b.h - 1) ||
        (b.x <= a.x + 1 && b.y <= a.y + 1 && b.x + b.w >= a.x + a.w - 1 && b.y + b.h >= a.y + a.h - 1);
      if (contained) continue;
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (w > 4 && h > 4) hits.push([i, j, w, h]);
    }
  }
  return hits;
};

/** Snapshot of the on-screen picture: bars and solid cards (same reading as browser.mjs). */
const snapshot = () => {
  const bars = [];
  const cards = [];
  for (const el of document.querySelectorAll("*")) {
    const css = getComputedStyle(el, "::after");
    const url = /^url\("data:image\/svg\+xml,(.*)"\)$/.exec(css.backgroundImage);
    if (!url) continue;
    const svg = new DOMParser().parseFromString(decodeURIComponent(url[1]), "image/svg+xml").documentElement;
    const box = el.getBoundingClientRect();
    const o = css.position === "fixed" ? { left: 0, top: 0 } : { left: box.left + el.clientLeft, top: box.top + el.clientTop };
    for (const r of svg.querySelectorAll("rect:not([fill-opacity='.035']):not([fill-opacity='.05'])")) {
      const fill = r.getAttribute("fill");
      if (!fill || fill === "none" || fill === "transparent") continue;
      const x = Number(r.getAttribute("x")), y = Number(r.getAttribute("y"));
      const w = Number(r.getAttribute("width")), h = Number(r.getAttribute("height"));
      if (w > 40 && h > 30) cards.push({ x: o.left + x, y: o.top + y, w, h, fill });
    }
    for (const sub of (svg.querySelector(".bars")?.getAttribute("d") ?? "").split(/z/i)) {
      const n = (sub.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
      if (n.length >= 11) bars.push(1);
    }
  }
  return { bars: bars.length, cards };
};

/** Navigate while watching and keep the first good snapshot: the skeleton only lasts until W() ends. */
const duringWait = async (page, minBars, navigate) => {
  let snap = { bars: 0, cards: [] };
  const seen = (async () => {
    for (let i = 0; i < 100; i++) {
      try {
        if (!page.isClosed()) snap = await page.evaluate(snapshot);
        if (snap.bars >= minBars) return snap;
      } catch {
        // Navigation tears down the context for a moment.
      }
      await page.waitForTimeout(50);
    }
    throw new Error(`skeleton never reached ${minBars} bars (last ${snap.bars})`);
  })();
  await Promise.all([seen, navigate()]);
  return snap;
};

describe("production bugs", { concurrency: 1 }, () => {
  test("hard refresh after a late install still shows the remembered page, not the generic bars", { timeout: 60_000 }, async () => {
    // Mimics ThemeProvider: dejabone arrives after first paint, with placeholders already on screen.
    const v = await own(here, "hard-refresh", `
      const generic = ${JSON.stringify(GENERIC)};
      const realPage = ${JSON.stringify(OVERVIEW)};
      const boot = async () => {
        m.innerHTML = generic;
        await wait(30);
        const { dejabone } = await import("/dejabone.js");
        window.dj = { stop: dejabone({ classes: ["ui-skel", "skel"], delay: 0 }).stop };
        await wait(W());
        m.innerHTML = realPage;
      };
      await boot();
    `, { lib: "none" });

    await v.go(200);
    await v.learnt();
    const stored = await v.page.evaluate(() => localStorage["dejabone.v2"]);
    assert.ok(stored && stored.length > 100, "something was remembered");

    await shot(v.page, "overview-settled");
    await v.go(900);
    await v.page.waitForTimeout(400);
    await shot(v.page, "hard-refresh-skeleton");
    const p = await v.page.evaluate(picture);
    const genericBars = await v.page.evaluate(() => [...document.querySelectorAll(".ui-skel")].filter((e) => {
      const v = getComputedStyle(e).visibility;
      return e.checkVisibility() && v !== "hidden";
    }).length);
    assert.ok(p.bars.length >= 8, `remembered bars, got ${p.bars.length}`);
    assert.equal(genericBars, 0, "generic ui-skel must be hidden behind the remembered drawing");
    await v.close();
  });

  test("a settled overview table is remembered as rows, not one solid slab", { timeout: 60_000 }, async () => {
    const v = await own(here, "table-slab", `
      m.innerHTML = ${JSON.stringify(GENERIC)};
      await wait(W());
      m.innerHTML = ${JSON.stringify(OVERVIEW)};
    `, { options: '{ classes: ["ui-skel", "skel"], delay: 0 }' });

    await v.go(200);
    await v.learnt();
    const snap = await duringWait(v.page, 20, () => v.go(2_500));
    await shot(v.page, "overview-no-slab");
    assert.ok(snap.bars >= 20, `row structure as bars, got ${snap.bars}`);
    // No filled card may cover the table body as one grey slab.
    const slabs = snap.cards.filter((b) => b.h > 180 && b.w > 400);
    assert.deepEqual(slabs, [], `no giant filled slabs: ${JSON.stringify(slabs)}`);
    await v.close();
  });

  test("stage cards sit side by side without overlapping siblings", { timeout: 60_000 }, async () => {
    const v = await own(here, "card-overlap", `
      m.innerHTML = ${JSON.stringify(STAGE_GENERIC)};
      await wait(W());
      m.innerHTML = ${JSON.stringify(STAGE)};
    `, { options: '{ classes: ["ui-skel"], delay: 0 }' });

    await v.go(200);
    await v.learnt();
    const snap = await duringWait(v.page, 4, () => v.go(2_500));
    await shot(v.page, "install-plan-skeleton");
    assert.ok(snap.cards.length >= 3, `stage tiles as cards, got ${snap.cards.length}: ${JSON.stringify(snap.cards)}`);
    assert.deepEqual(siblingOverlaps(snap.cards), [], `sibling cards must not overlap: ${JSON.stringify(snap.cards)}`);
    await v.close();
  });

  test("close and reopen the window: remembered skeleton is immediate", { timeout: 60_000 }, async () => {
    const script = `
      m.innerHTML = ${JSON.stringify(STAGE_GENERIC)};
      await wait(W());
      m.innerHTML = ${JSON.stringify(STAGE)};
    `;
    const a = await own(here, "reopen", script, { options: '{ classes: ["ui-skel"], delay: 0 }' });
    await a.go(200);
    await a.learnt();
    const memory = await a.page.evaluate(() => localStorage["dejabone.v2"]);
    assert.ok(memory && memory.length > 100);
    await a.close();

    // New context with storage already present before the module runs (closed window, reopen).
    const b = await own(here, "reopen", script, {
      options: '{ classes: ["ui-skel"], delay: 0 }',
      context: {
        storageState: {
          cookies: [],
          origins: [{ origin: here.base, localStorage: [{ name: "dejabone.v2", value: memory }] }],
        },
      },
    });
    const snap = await duringWait(b.page, 6, () => b.go(2_500));
    await shot(b.page, "reopen-skeleton");
    assert.ok(snap.bars >= 6, `reopened with remembered bars, got ${snap.bars}`);
    await b.close();
  });

  test("soft refresh shows the captured skeleton", { timeout: 60_000 }, async () => {
    const v = await own(here, "soft-refresh", `
      m.innerHTML = ${JSON.stringify(GENERIC)};
      await wait(W());
      m.innerHTML = ${JSON.stringify(OVERVIEW)};
    `, { options: '{ classes: ["ui-skel", "skel"], delay: 0 }' });
    await v.go(200);
    await v.learnt();
    await v.page.evaluate(() => { sessionStorage.w = 2_500; });
    const snap = await duringWait(v.page, 8, () => v.page.reload({ waitUntil: "domcontentloaded" }));
    await shot(v.page, "soft-refresh-skeleton");
    assert.ok(snap.bars >= 8, `soft refresh bars, got ${snap.bars}`);
    await v.close();
  });
});
