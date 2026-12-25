// The demo pages, served as a website serves them, in a real browser.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright";

const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", gif: "image/gif" };
const pages = new Map();

export async function open() {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    try {
      const body = pages.get(path) ?? (await readFile(new URL(`../docs${path}`, import.meta.url)));
      res.writeHead(200, { "content-type": TYPES[path.split(".").pop()] ?? "text/html" }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch();
  return {
    browser,
    base: `http://127.0.0.1:${server.address().port}`,
    serve: (path, html) => pages.set(path, html),
    close: async () => {
      await browser.close();
      server.close();
    },
  };
}

/** A browser with nothing remembered, on one demo app. `set` changes what the next load does. */
export async function visitor({ browser, base }, hash, settings = {}, context = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 }, ...context });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  const now = { wait: 300, ...settings };
  const set = (more) => page.evaluate((s) => { window.name = s; }, JSON.stringify(Object.assign(now, more)));
  await page.goto(`${base}/demo.html`);
  await set({});
  await page.goto(`${base}/demo.html${hash}`);
  await page.reload();
  await settled(page);
  return { ctx, page, set, errors };
}

/** Nothing waits, nothing moves, and what came has been measured. */
export async function settled(page) {
  await page.waitForFunction(() => document.body.innerText.length > 60 && !document.querySelector(".sk, .bone, .dejabone"), null, { timeout: 10_000 });
  await page.waitForTimeout(1_100);
}

/** The shapes on screen: each subpath is one rounded box. What the window's edge leaves 3 px of is not compared, on either side. */
export const drawn = () => {
  const out = [];
  for (const bars of document.querySelectorAll(".dejabone:not(.is-leaving) > .dejabone-bars")) {
    const o = bars.getBoundingClientRect();
    for (const sub of bars.firstElementChild.getAttribute("d").split(/z/i)) {
      const n = (sub.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
      if (n.length < 11) continue;
      const [x, y, h, r] = n;
      const top = o.top + y;
      if (innerHeight - top > 3) out.push({ x: o.left + x - r, y: top, w: h + 2 * r, h: Math.min(n[10] + 2 * r, innerHeight - top) });
    }
  }
  return out;
};

/** Every text line, picture and control really on the page. Shares nothing with the library. */
export const real = () => {
  const out = [];
  const put = (el, x, y, w, h) => {
    let [l, t, r, b] = [x, y, x + w, Math.min(y + h, innerHeight)];
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const css = getComputedStyle(e);
      const box = e.getBoundingClientRect();
      if (css.overflowX !== "visible") [l, r] = [Math.max(l, box.left), Math.min(r, box.right)];
      if (css.overflowY !== "visible") [t, b] = [Math.max(t, box.top), Math.min(b, box.bottom)];
    }
    if (r - l >= 3 && b - t >= 3) out.push({ x: l, y: t, w: r - l, h: b - t });
  };
  const range = document.createRange();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 1) {
      const box = n.getBoundingClientRect();
      put(n.parentElement, box.left, box.top, box.width, box.height);
    } else if (n.data.trim()) {
      const ink = Number.parseFloat(getComputedStyle(n.parentElement).fontSize) * 0.72;
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) put(n.parentElement, r.left, r.top + (r.height - ink) / 2, r.width, ink);
    }
  }
  return out;
};
