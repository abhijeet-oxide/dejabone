// Fits the shapes that ship with an app at every window width, for the website:
// node scripts/widths.mjs (about a minute). Both tools' own commands made the
// shapes; docs/widths.json keeps them, and how many were in place at each width.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { expand } from "../src/core.ts";
import { PAGES, setup } from "../test/versus/run.mjs";

const s = await setup();
const seed = JSON.parse(s.seed);
const full = expand(seed);
const out = { step: 8, from: 320, to: 1920, pages: {} };
const bones = new URL("../test/versus/.out/bones/", import.meta.url);
const files = readdirSync(bones).filter((f) => f.endsWith(".json"));
for (const name of PAGES) {
  const mine = full.filter((l) => l.u === s.learnt[name] && l.k !== "@");
  const theirs = JSON.parse(readFileSync(new URL(files.find((f) => f.startsWith(name)), bones), "utf8")).breakpoints;
  out.pages[name] = {
    ours: mine.map(({ k, u, s, e, w, v, h, b }) => ({ k, u, s, e, w, v, h, t: 0, b })),
    theirs: Object.fromEntries(Object.entries(theirs).map(([w, { bones }]) => [w, bones.map((b) => (Array.isArray(b) ? b : [b.x, b.y, b.w, b.h, b.r, b.c])).filter((b) => !b[5]).map((b) => b.slice(0, 4))])),
  };
}
await Promise.all(PAGES.map(async (name) => {
  const page = await s.here.browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.addInitScript(() => { window.name = JSON.stringify({ with: false, wait: 0 }); });
  await page.goto(`${s.here.base}/demo.html?${name}#/${name}`);
  await page.waitForFunction(() => document.querySelector("main") && !document.querySelector(".sk"));
  const curve = { dejabone: [], boneyard: [] };
  for (let w = out.from; w <= out.to; w += out.step) {
    await page.setViewportSize({ width: w, height: 900 });
    const [a, b] = await page.evaluate(async (p) => {
      const { fits } = await import("/widths.js");
      return ["dejabone", "boneyard"].map((t) => fits(p, t, window)).map(([right, all]) => Math.round((100 * right) / all));
    }, out.pages[name]);
    curve.dejabone.push(a);
    curve.boneyard.push(b);
  }
  out.pages[name].curve = curve;
}));
const mean = (tool) => Math.round(PAGES.flatMap((p) => out.pages[p].curve[tool]).reduce((a, b, _, all) => a + b / all.length, 0));
out.mean = { dejabone: mean("dejabone"), boneyard: mean("boneyard") };
console.log(`${s.shapes} bytes, ${Math.round(s.learn)} ms;`, JSON.stringify(out.mean), PAGES.map((p) => `${p}: ${Math.min(...out.pages[p].curve.dejabone)}% at worst`).join(", "));
writeFileSync(new URL("../docs/widths.json", import.meta.url), `${JSON.stringify(out)}\n`);
await s.close();
