// The same measurement on many websites that are not ours, each opened once.
//
//   node test/sites/run.mjs [from] [to]     adds to test/sites/.out/
//
// It depends on other people's websites, so it is not part of `npm test`;
// what it found is kept in docs/sites.json.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { chromium } from "playwright";
import { edgesOf, squeeze, widths } from "../../cli/capture.mjs";
import { inPlace } from "../../docs/measure.js";
import { best, unpack } from "../../src/core.ts";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const [from = 0, to = 1e9] = process.argv.slice(2).map(Number);
const urls = readFileSync(at("./list.txt"), "utf8").trim().split("\n").map((u, i) => [u, i]).slice(from, to);
mkdirSync(at("./.out"), { recursive: true });
const { outputFiles: [{ text }] } = await build({ entryPoints: [at("./inpage.ts")], bundle: true, write: false, format: "iife", minify: true });

/** What people have, and widths nobody would think of. */
const COMMON = [360, 390, 412, 768, 820, 1024, 1280, 1366, 1440, 1536, 1920];
const ANY = [337, 377, 455, 540, 633, 702, 871, 948, 1093, 1207, 1333, 1490, 1625, 1777, 1850];
/** Boneyard's own three. */
const THEIRS = [375, 768, 1280];

/** What boneyard draws at a width: the capture for the next smaller of its widths, as shares of the container. */
const boneyard = (captures, w) => {
  const c = captures[[...THEIRS].reverse().find((b) => w >= b) ?? THEIRS[0]];
  return c.bones.map(([x, y, bw, h]) => ({ x: (x * w) / 100 + c.left, y: y + c.top, w: (bw * w) / 100, h }));
};
const ours = (seed, w) => {
  const l = best(seed, { k: "@", u: seed[0].u, s: () => "0", e: "", w, x: "~" });
  return l ? unpack(l.b).filter((b) => b[0] === 0).map(([, x, y, bw, h]) => ({ x, y, w: bw, h })) : [];
};
/** The same without any edge being asked for: how much of the painted area is painted in both, 0 to 1. */
const overlap = (real, drawn, w) => {
  const fill = (list) => {
    const on = new Set();
    for (const r of list) for (let y = Math.floor(r.y / 8); y < Math.min(113, (r.y + r.h) / 8); y++) for (let x = Math.max(0, Math.floor(r.x / 8)); x < Math.min(w, r.x + r.w) / 8; x++) on.add(y * 1_000 + x);
    return on;
  };
  const [a, b] = [fill(real), fill(drawn)];
  let both = 0;
  for (const c of a) if (b.has(c)) both++;
  return [2 * both, a.size + b.size];
};

const server = process.env.HTTPS_PROXY;
const browser = await chromium.launch({ proxy: server ? { server } : undefined });
const limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("too slow")), ms))]);
const one = async ([url, i]) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, bypassCSP: true, colorScheme: i % 2 ? "dark" : "light" });
  const page = await context.newPage();
  try {
    const answer = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15_000 });
    if (!answer?.ok()) throw new Error(`answered ${answer?.status()}`);
    await page.waitForLoadState("load", { timeout: 6_000 }).catch(() => {});
    await page.waitForTimeout(1_000);
    await page.evaluate(text);
    const back = await limit(page.evaluate(() => __sites.back()), 25_000).catch((e) => ({ failed: e.message.slice(0, 200) }));
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}" });
    const cdp = await context.newCDPSession(page);
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { medias } = await limit(cdp.send("CSS.getMediaQueries"), 5_000);
    const edges = [...new Set(edgesOf(medias))];
    const look = async (width, theirs = false) => {
      await page.setViewportSize({ width, height: 900 });
      return limit(page.evaluate((t) => __sites.at(t), theirs), 8_000);
    };
    // The command's own search, in one window that changes its width instead of many visits.
    const captured = new Set();
    let line = Promise.resolve();
    const seed = await widths((w) => (line = line.then(async () => {
      captured.add(w);
      return { layouts: [(await look(w)).layout], edges };
    })));
    const captures = {};
    for (const w of THEIRS) captures[w] = (await look(w, true)).theirs;
    const first = {};
    for (const [kind, list] of Object.entries({ common: COMMON, any: ANY.filter((w) => !captured.has(w)) })) {
      const sum = (first[kind] = { all: 0, ours: 0, theirs: 0, area: { ours: [0, 0], theirs: [0, 0] } });
      for (const w of list) {
        const { real } = await look(w);
        sum.all += real.length;
        for (const [who, drawn] of [["ours", ours(seed, w)], ["theirs", boneyard(captures, w)]]) {
          sum[who] += inPlace(real, drawn).length;
          const [both, all] = overlap(real, drawn, w);
          sum.area[who][0] += both;
          sum.area[who][1] += all;
        }
      }
    }
    const zip = (x) => gzipSync(JSON.stringify(x)).length;
    const bytes = { ours: zip(squeeze(seed)), theirs: zip(THEIRS.map((w) => captures[w].bones.filter((b) => b[1] < 900).map((b) => b.slice(0, 5).map((n) => (typeof n === "number" ? Number(n.toFixed(4)) : n))))) };
    writeFileSync(at(`./.out/${i}.json`), JSON.stringify({ url, dark: i % 2 === 1, back, first, bytes, kept: seed.length, captured: captured.size }));
    console.log("ok", i, url);
  } catch (e) {
    writeFileSync(at(`./.out/${i}.json`), JSON.stringify({ url, failed: e.message.split("\n")[0].slice(0, 120) }));
    console.log("--", i, url, e.message.split("\n")[0].slice(0, 80));
  }
  await limit(context.close(), 5_000).catch(() => {});
};
await Promise.all(Array.from({ length: 5 }, async () => { for (let u = urls.shift(); u; u = urls.shift()) await limit(one(u), 120_000).catch((e) => console.log("--", u[0], e.message)); }));
await browser.close().catch(() => {});
process.exit();
