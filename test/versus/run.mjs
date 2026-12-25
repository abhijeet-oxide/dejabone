// Loads the three demo pages with each tool, the way its documentation says,
// and measures what is on screen. Nothing is taken from anybody's website.
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { urlKey } from "../../src/core.ts";
import { open } from "../browser.mjs";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const OUT = at("./.out");
export const PAGES = ["today", "shop", "inbox"];
export const TOOLS = ["dejabone", "boneyard", "react-loading-skeleton", "mui", "antd"];
export const SCREENS = [["laptop", 1280, 800], ["wide", 1440, 900], ["phone", 390, 800]];
/** Windows that no tool here captured anything at. */
export const ODD = [377, 455, 540, 702, 948, 1093, 1333, 1625].map((w) => [`${w}`, w, 850]);
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function bundle(tool) {
  const { outputFiles } = await build({
    entryPoints: [at("./app.jsx")], outdir: OUT, bundle: true, write: false, minify: true, format: "esm", jsx: "automatic", logLevel: "error",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { tool: at(`./${tool}.jsx`), bones: `${OUT}/bones/registry.js` },
  });
  const [js, css] = [".js", ".css"].map((end) => outputFiles.find((f) => f.path.endsWith(end))?.contents ?? new Uint8Array());
  return { js, css, size: gzipSync(js).length + (css.length ? gzipSync(css).length : 0) };
}

/** The demo pages, as the demo app drew them: once in full, and once as somebody with less data sees them. */
async function servers(here) {
  const page = await here.browser.newPage({ viewport: { width: 1280, height: 900 } });
  const out = {};
  await page.goto(`${here.base}/demo.html`);
  for (const name of PAGES) {
    out[name] = {};
    for (const fewer of [false, true]) {
      await page.evaluate((s) => { window.name = s; }, JSON.stringify({ with: false, wait: 0, fewer }));
      await page.goto(`${here.base}/demo.html?${name}${fewer}#/${name}`);
      await page.waitForFunction(() => document.querySelector("main") && !document.querySelector(".sk"));
      out[name][fewer ? "other" : "same"] = await page.evaluate(() => ({ header: document.querySelector("header").innerHTML, title: document.querySelector("main > h1")?.textContent, html: document.querySelector("#page, #goods, .mail").outerHTML }));
    }
  }
  await page.close();
  return out;
}

export async function setup() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(`${OUT}/bones`, { recursive: true });
  writeFileSync(`${OUT}/bones/registry.js`, "");
  // Our own package.json says that hardly any file here has side effects. The list of shapes has.
  writeFileSync(`${OUT}/package.json`, '{ "sideEffects": true }');
  const here = await open();
  const data = await servers(here);
  let n = 0;
  const url = (tool, name, kind = "same", wait = 900) => {
    const path = `/v/${tool}/${name}.html?${n++}`;
    // The address of a page does not say which data it will hold: that is the point.
    here.serve(path, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/demo.css"><link rel="stylesheet" href="/v/${tool}.css"><div id="app"></div><script>window.PAGE = ${JSON.stringify({ page: name, wait, ...data[name][kind] }).replaceAll("<", "\\u003c")}</script><script type="module" src="/v/${tool}.js"></script>`);
    return here.base + path;
  };
  const sizes = {};
  const put = async (tool) => {
    const { js, css, size } = await bundle(tool);
    sizes[tool] = size;
    here.serve(`/v/${tool}.js`, js);
    here.serve(`/v/${tool}.css`, css);
  };
  // Boneyard's own command visits the finished pages and writes the shapes down, at its own three widths.
  await put("boneyard");
  const bare = sizes.boneyard;
  const began = performance.now();
  await promisify(execFile)(process.execPath, [at("../../node_modules/boneyard-js/bin/cli.js"), "build", ...PAGES.map((p) => url("boneyard", p, "same", 0)), "--out", "bones", "--force"], { cwd: OUT });
  const capture = performance.now() - began;
  await Promise.all(["none", ...TOOLS].map(put));
  // Ours does the same, at the widths it finds out for itself.
  const learnt = PAGES.map((p) => [p, url("dejabone", p, "same", 400)]);
  const start = performance.now();
  await promisify(execFile)(process.execPath, [at("../../dist/cli.js"), ...learnt.map((p) => p[1]), "--out", "seed.json"], { cwd: OUT });
  const seed = readFileSync(`${OUT}/seed.json`, "utf8");
  const learn = performance.now() - start;
  const shapes = gzipSync(seed.trim()).length;
  for (const t of TOOLS) sizes[t] -= sizes.none;
  const bones = sizes.boneyard - (bare - sizes.none);
  if (!readdirSync(`${OUT}/bones`).some((f) => f.endsWith(".json"))) throw new Error("boneyard wrote no shapes");
  return { here, url, sizes, bones, capture, seed, learnt: Object.fromEntries(learnt.map(([p, u]) => [p, urlKey(new URL(u).pathname, new URL(u).search)])), shapes, learn, close: async () => { await here.close(); rmSync(OUT, { recursive: true, force: true }); } };
}

/** One tool on one page: the skeleton that is on screen, then the page that comes, compared. */
export async function fit({ here, url }, tool, name, [, width, height], { kind = "same", seen, seed, shot, done } = {}) {
  const ctx = await here.browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  });
  if (seed) await page.addInitScript((s) => { window.dejabone = { seed: JSON.parse(s) }; }, seed);
  const to = url(tool, name, seen ?? kind);
  if (seen) {
    await page.goto(to);
    await sleep(2_600);
    here.alias(to.slice(here.base.length), url(tool, name, kind).slice(here.base.length));
  }
  await page.goto(to, { waitUntil: "commit" });
  await sleep(650);
  const see = (what) => page.evaluate(async (w) => {
    const m = await import("/measure.js");
    return { it: m[w](window), tall: document.querySelector("main").offsetHeight, count: document.querySelectorAll("main *").length - document.querySelectorAll("main > h1").length };
  }, what);
  const drawn = await see("shapes");
  const early = (await see("pieces")).it;
  if (shot) await page.screenshot({ path: shot });
  await sleep(1_500);
  const real = await see("pieces");
  if (done) await page.screenshot({ path: done });
  const { arrived, inPlace } = await import("../../docs/measure.js");
  const cls = await page.evaluate(() => window.__cls);
  const memory = await page.evaluate(() => localStorage["dejabone.v2"]);
  await ctx.close();
  if (errors.length) throw new Error(`${tool}, ${name}: ${errors[0]}`);
  const came = arrived(real.it, early, drawn.it);
  return { all: came.length, right: inPlace(came, drawn.it).length, drawn: drawn.it.length, grew: real.tall - drawn.tall, cls, added: drawn.count, memory };
}

/** Processor time in ms: of the whole browser, and of the one thread that also runs the app and answers clicks. */
function spent(root) {
  const kids = new Map();
  let page = 0;
  for (const d of readdirSync("/proc")) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const f = readFileSync(`/proc/${d}/stat`, "utf8").replace(/^.*\) /, "").split(" ");
      kids.set(d, { up: f[1], ms: (Number(f[11]) + Number(f[12])) * 10 });
    } catch {}
  }
  let sum = 0;
  for (const [d, { ms }] of kids) {
    for (let p = d; p && p !== "0"; p = kids.get(p)?.up) {
      if (p !== String(root)) continue;
      sum += ms;
      if (readFileSync(`/proc/${d}/cmdline`, "utf8").includes("--type=renderer")) page += Number(readFileSync(`/proc/${d}/task/${d}/schedstat`, "utf8").split(" ")[0]) / 1e6;
      break;
    }
  }
  return [sum, page];
}

/** What it costs: ms until the skeleton shows on a processor slowed four times, and processor ms to keep it moving for three seconds, in all and on the page's own thread. */
export async function cost({ here, url }, tool, name) {
  const { chromium } = await import("playwright");
  const server = await chromium.launchServer();
  const browser = await chromium.connect(server.wsEndpoint());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const cdp = await page.context().newCDPSession(page);
  const to = url(tool, name, "same", 300);
  await page.goto(to);
  await sleep(1_800);
  // The same address, now with a slow server.
  here.alias(to.slice(here.base.length), url(tool, name, "same", 5_000).slice(here.base.length));
  const first = [];
  const wait = [];
  const busy = [];
  for (let i = 0; i < 3; i++) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.reload();
    await sleep(1_000);
    first.push(await page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime));
    // The slowing is itself done by a busy thread, so this part is measured without it.
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await sleep(300);
    const before = spent(server.process().pid);
    await sleep(3_000);
    const now = spent(server.process().pid);
    wait.push(now[0] - before[0]);
    busy.push(now[1] - before[1]);
  }
  await browser.close();
  await server.close();
  return { first: middle(first), wait: middle(wait), busy: Math.round(middle(busy)) };
}

/** The three pages on the three screens, in each case a person can be in. Shares are over all of them together. */
export async function output(s, tools = TOOLS) {
  const jobs = [];
  const out = {};
  const run = (tool, title, opts, screens = SCREENS) => {
    const all = [];
    ((out[tool] ??= {})[title] = all);
    for (const name of PAGES) for (const screen of screens) jobs.push(async () => all.push(await fit(s, tool, name, screen, opts)));
  };
  for (const tool of tools) {
    const mine = tool === "dejabone";
    run(tool, "same", { kind: "same", ...(mine && { seen: "same" }) });
    run(tool, "other", { kind: "other", ...(mine && { seen: "other" }) });
    run(tool, "changed", { kind: "other", ...(mine && { seen: "same" }) });
    // Nobody was here before: what came with the app is all there is. The other tools have nothing but that, ever.
    const seed = mine ? s.seed : undefined;
    run(tool, "odd", { kind: "same", seed }, ODD);
    if (mine) {
      run(tool, "fresh", { kind: "same", seed });
      run(tool, "freshOther", { kind: "other", seed });
      run(tool, "unseen", { kind: "same" });
    }
  }
  const work = async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); };
  await Promise.all(Array.from({ length: 6 }, work));
  const sum = (a, k) => a.reduce((n, x) => n + x[k], 0);
  return Object.fromEntries(Object.entries(out).map(([tool, cases]) => [tool, Object.fromEntries(Object.entries(cases).map(([k, a]) => [k, {
    share: Math.round((100 * sum(a, "right")) / sum(a, "all")),
    off: Math.round(a.reduce((n, x) => n + Math.abs(x.grew), 0) / a.length),
    shift: Number((sum(a, "cls") / a.length).toFixed(3)),
    added: Math.round(sum(a, "added") / a.length),
  }]))]));
}
