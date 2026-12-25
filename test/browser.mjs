// The demo pages, served as a website serves them, in a real browser.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium } from "playwright";

const TYPES = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml", gif: "image/gif", json: "application/json", woff2: "font/woff2" };
const pages = new Map();

export async function open(launch = {}) {
  const asked = [];
  const server = createServer(async (req, res) => {
    const { pathname: path, search } = new URL(req.url, "http://x");
    asked.push(path);
    try {
      const body = pages.get(path + search) ?? pages.get(path) ?? (await readFile(new URL(`../docs${path}`, import.meta.url)));
      res.writeHead(200, { "content-type": TYPES[path.split(".").pop()] ?? "text/html", ...(path === "/dejabone.head.js" && { "cache-control": "public, max-age=31536000, immutable" }) }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const browser = await chromium.launch(launch);
  return {
    browser,
    /** every path the server was asked for */
    asked,
    base: `http://127.0.0.1:${server.address().port}`,
    serve: (path, html) => pages.set(path, html),
    alias: (path, of) => pages.set(path, pages.get(of)),
    close: async () => {
      await browser.close();
      server.close();
    },
  };
}

/**
 * One page of our own, and a browser that has not been there. `script` is the
 * app: it can use wait(ms), W() (how long its server takes) and `m`, its element.
 */
export async function own(here, name, script, { body = "<main id=m></main>", head = "", lib = "module", options = "", context = {}, path = `/${name}.html` } = {}) {
  const start = { module: `const { dejabone, forget, memory } = await import("/dejabone.js"); window.dj = { forget, memory, stop: dejabone(${options}).stop };`, head: "", none: "" }[lib];
  here.serve(path, `<!doctype html><meta charset="utf-8">${lib === "head" ? `<script>window.dejabone = ${options || "undefined"}</script><script src="/dejabone.head.js"></script>` : ""}<style>body{margin:20px;font:16px/1.4 sans-serif}p,h1{margin:0 0 12px}.c{border:1px solid #ccc;padding:16px;margin:0 0 8px;border-radius:8px;height:60px;box-sizing:border-box}</style>${head}<body>${body}<script type="module">${start}
    window.wait = (ms) => new Promise((r) => setTimeout(r, ms)); const W = () => +(sessionStorage.w ?? 150);
    ${script}</script>`);
  const ctx = await here.browser.newContext({ viewport: { width: 1000, height: 700 }, ...context });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (/error|warning/.test(m.type())) errors.push(m.text().slice(0, 300)); });
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  });
  const go = async (ms, at = path) => {
    if (ms !== undefined && page.url().startsWith("http")) await page.evaluate((w) => { sessionStorage.w = w; }, ms);
    await page.goto(here.base + at);
  };
  /** Long enough for a visit to be learnt. */
  const learnt = () => page.waitForTimeout(1_500);
  return { ctx, page, errors, go, learnt, bare: () => page.evaluate(bare), bars: async () => (await page.evaluate(picture)).bars.length, picture: () => page.evaluate(picture), close: () => ctx.close() };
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

/** Nothing is drawn: the stylesheets that skeletons are made of are empty. */
export const bare = () => document.adoptedStyleSheets.slice(-2).every((s) => !s.cssRules.length || s.cssRules.length > 5 && s.cssRules[0].name === "dejabone-in");

/** Nothing waits, nothing moves, and what came has been measured. */
export async function settled(page) {
  await page.waitForFunction(() => document.body.innerText.length > 40 && ![...document.querySelectorAll(".sk, .bone")].some((e) => e.checkVisibility()) && !document.adoptedStyleSheets.slice(-2).some((s) => s.cssRules.length && s.cssRules[0].name !== "dejabone-in"), null, { timeout: 10_000 });
  await page.waitForTimeout(1_100);
}

/** What is drawn, read back from the picture that is on screen: its bars, and its cards with their colours. */
export const picture = () => {
  const out = { bars: [], cards: [], on: [] };
  for (const el of document.querySelectorAll("*")) {
    const css = getComputedStyle(el, "::after");
    const url = /^url\("data:image\/svg\+xml,(.*)"\)$/.exec(css.backgroundImage);
    if (!url) continue;
    if (css.position !== "fixed" && getComputedStyle(el).position === "static") throw new Error("a picture is placed by another box than its own");
    out.on.push(el);
    const svg = new DOMParser().parseFromString(decodeURIComponent(url[1]), "image/svg+xml").documentElement;
    const box = el.getBoundingClientRect();
    const o = css.position === "fixed" ? { left: 0, top: 0 } : { left: box.left + el.clientLeft, top: box.top + el.clientTop };
    for (const r of svg.querySelectorAll("rect:not([fill-opacity])")) out.cards.push(r.getAttribute("fill"));
    for (const sub of (svg.querySelector(".bars")?.getAttribute("d") ?? "").split(/z/i)) {
      const n = (sub.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
      if (n.length < 11) continue;
      const [x, y, h, r] = n;
      out.bars.push({ x: o.left + x - r, y: o.top + y, w: h + 2 * r, h: n[10] + 2 * r });
    }
  }
  return { ...out, on: out.on.length };
};
/** The bars in the window. What its edge leaves 3 px of is not compared, on either side. */
export const drawn = async (page) => {
  const { bars } = await page.evaluate(picture);
  const vh = await page.evaluate(() => innerHeight);
  return bars.filter((b) => vh - b.y > 3 && b.y + b.h > 3).map((b) => ({ ...b, h: Math.min(b.h, vh - b.y) }));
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
  // The trees of web components too.
  const nodes = [];
  const gather = (at) => { for (const n of at.childNodes) { nodes.push(n); if (n.shadowRoot) gather(n.shadowRoot); gather(n); } };
  gather(document.body);
  for (const n of nodes) {
    if (n.nodeType !== 1 && (n.nodeType !== 3 || !n.parentElement)) continue;
    if (n.nodeType === 1) {
      const box = n.getBoundingClientRect();
      put(n.parentElement, box.left, box.top, box.width, box.height);
    } else if (n.data.trim()) {
      const ink = Number.parseFloat(getComputedStyle(n.parentElement).fontSize) * 0.72;
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()];
      for (const r of rects) put(n.parentElement, r.left, r.top + (r.height - ink) / 2, r.width, ink);
      // One sentence in several texts, as frameworks write it.
      range.selectNodeContents(n.parentElement);
      const [all, one] = [range.getBoundingClientRect(), rects[0]];
      if (n.parentElement.childNodes.length > 1 && one && Math.abs(all.height - one.height) < 1) put(n.parentElement, all.left, one.top + (one.height - ink) / 2, all.width, ink);
    }
  }
  return out;
};
