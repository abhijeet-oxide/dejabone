// What it costs, on a processor slowed four times. Runs by itself: anything beside it would be measured too.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { gzipSync } from "node:zlib";
import { open, own } from "./browser.mjs";

const here = await open();
after(() => here.close());
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const app = (rows) => `const all = Array.from({ length: ${rows} }, (_, i) => '<div class=c><b>Name ' + i + '</b> some words <span>more words here</span></div>').join("");
  m.innerHTML = "<div class=bone></div>".repeat(6); await wait(W()); window.__at = performance.now(); m.innerHTML = all;`;
/** Our own work: every task of ours, with the layouts it forces. */
const watch = () => {
  window.__work = [];
  for (const k of ["requestAnimationFrame", "requestIdleCallback", "setTimeout"]) {
    const f = window[k];
    window[k] = (run, x) => f.call(window, (...a) => {
      const t = performance.now();
      try { return run(...a); } finally { window.__work.push([k, performance.now() - t]); }
    }, x);
  }
};

async function visits(name, rows, lib, full) {
  const v = await own(here, `${name}-${lib}`, app(rows), { lib });
  await v.page.addInitScript(watch);
  const cdp = await v.ctx.newCDPSession(v.page);
  await cdp.send("Performance.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await v.go();
  await v.page.waitForTimeout(rows > 5_000 ? 3_000 : 1_600);
  if (full) await v.page.evaluate(() => {
    const [one] = JSON.parse(localStorage["dejabone.v2"]);
    const all = [one];
    for (let i = 0; JSON.stringify(all).length < 62_500; i++) all.push({ ...one, k: `x${i}` });
    localStorage["dejabone.v2"] = JSON.stringify(all);
  });
  const out = { total: [], heap: [], longest: [], learn: [] };
  for (let i = 0; i < 3; i++) {
    await v.go(300);
    await v.page.waitForTimeout(rows > 5_000 ? 3_000 : 1_700);
    const { metrics } = await cdp.send("Performance.getMetrics");
    out.total.push(metrics.find((m) => m.name === "TaskDuration").value * 1_000);
    await cdp.send("HeapProfiler.collectGarbage");
    out.heap.push((await cdp.send("Runtime.getHeapUsage")).usedSize / 1_024);
    const work = await v.page.evaluate(() => __work);
    out.longest.push(Math.max(0, ...work.filter(([k]) => k === "requestAnimationFrame").map(([, t]) => t)));
    out.learn.push(Math.max(0, ...work.filter(([k]) => k === "requestIdleCallback").map(([, t]) => t)));
  }
  await v.close();
  return Object.fromEntries(Object.entries(out).map(([k, a]) => [k, middle(a)]));
}

for (const [rows, learn, extra] of [[30, 25, 120], [1_000, 40, 250], [10_000, 120, 1_200]]) {
  test(`${rows} rows, with a full store`, { timeout: 60_000 }, async (t) => {
    const without = await visits(`rows${rows}`, rows, "none");
    const it = await visits(`rows${rows}`, rows, "module", true);
    t.diagnostic(`longest frame ${it.longest.toFixed(0)} ms, learning ${it.learn.toFixed(0)} ms, all in all ${without.total.toFixed(0)} ms without and ${it.total.toFixed(0)} ms with, ${(it.heap - without.heap).toFixed(0)} kB of memory`);
    assert.ok(it.learn < learn, `learning took ${it.learn} ms`);
    assert.ok(it.total - without.total < extra, `${it.total - without.total} ms more`);
    assert.ok(it.heap - without.heap < 700, `${it.heap - without.heap} kB`);
  });
}

test("a page that waits: one short look a second", async (t) => {
  const v = await own(here, "waits", app(1_000));
  await v.page.addInitScript(watch);
  await v.go();
  await v.learnt();
  await v.go(8_000);
  await v.page.waitForTimeout(1_200);
  assert.ok(await v.bars() > 5);
  const work = await v.page.evaluate(async () => { __work.length = 0; await wait(3_000); return __work.map(([, t]) => t); });
  t.diagnostic(`${work.length} looks in 3 seconds, the longest ${Math.max(...work).toFixed(2)} ms`);
  // One more than the looks: the timer that ends this measurement.
  assert.ok(work.length <= 5 && Math.max(...work) < 5, work.join());
  await v.close();
});

test("what moves while a page waits is not redrawn by the page's own thread", async (t) => {
  // With a real title in it the shapes breathe; without, a light crosses them. Neither may ask the page for a frame.
  for (const [name, title] of [["breathe", "<h1>A real title</h1>"], ["light", ""]]) {
    const v = await own(here, `moves-${name}`, `m.innerHTML = '${title}' + "<div class=bone></div>".repeat(3); await wait(W()); m.innerHTML = '${title}' + "<p>Some words that came</p>".repeat(9)`);
    await v.go();
    await v.learnt();
    await v.go(6_000);
    await v.page.waitForTimeout(1_500);
    assert.ok(await v.bars() >= 9);
    const cdp = await v.ctx.newCDPSession(v.page);
    await cdp.send("Performance.enable");
    const count = async () => (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "RecalcStyleCount").value;
    const before = await count();
    await v.page.waitForTimeout(2_000);
    const frames = (await count()) - before;
    t.diagnostic(`${name}: styles worked out ${frames} times in 2 seconds`);
    assert.ok(frames < 15, `${name}: ${frames} times`);
    await v.close();
  }
});

test("a page that is busy without waiting costs next to nothing", async (t) => {
  const v = await own(here, "idle", `m.innerHTML = "<p>row</p>".repeat(5000); window.churn = async () => { const t = performance.now(); for (let i = 0; i < 100; i++) { const e = document.createElement("p"); e.textContent = i; m.append(e); m.children[i].className = "a" + i; await new Promise(requestAnimationFrame) } return performance.now() - t }`);
  await v.page.addInitScript(watch);
  await v.go();
  await v.learnt();
  const cost = await v.page.evaluate(async () => { __work.length = 0; await churn(); return __work.filter(([k]) => k === "requestAnimationFrame").reduce((n, [, t]) => n + t, 0); });
  t.diagnostic(`${(cost / 100).toFixed(3)} ms a frame on a page of 5,000 elements that changes on every frame`);
  assert.ok(cost / 100 < 0.5);
  await v.close();
});

test("it is small", (t) => {
  const size = gzipSync(readFileSync(new URL("../dist/dejabone.js", import.meta.url))).length;
  t.diagnostic(`${size} bytes gzipped`);
  assert.ok(size < 15.5 * 1024, `${size} bytes gzipped`);
});
