// The README's "before and after": the same apps loading with their own skeleton, and with dejabone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, describe, test } from "node:test";
import { open, settled, visitor } from "./browser.mjs";

const here = await open();
after(() => here.close());

describe("compare", { concurrency: 3 }, () => {
  for (const app of ["today", "shop", "inbox"]) {
    for (const [name, context] of [["laptop", {}], ["phone", { viewport: { width: 390, height: 800 } }]]) {
      test(`${app}, ${name}`, async (t) => {
        const moved = [];
        for (const on of [false, true]) {
          const v = await visitor(here, `#/${app}`, { with: on }, context);
          await v.set({ wait: 900 });
          await v.page.reload();
          await settled(v.page);
          moved.push(await v.page.evaluate(() => window.__cls));
          await v.ctx.close();
        }
        t.diagnostic(`layout shift: ${moved[0].toFixed(3)} with its own skeleton, ${moved[1].toFixed(3)} with dejabone`);
        assert.ok(moved[1] < 0.001 && moved[1] <= moved[0], moved.join());
      });
    }
  }
});

test("the website's live comparison tells the two apart, for every app", { timeout: 60_000 }, async (t) => {
  const page = await here.browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Fonts come from elsewhere, and say nothing about the page.
  await page.route(/^https:/, (r) => r.abort());
  await page.goto(`${here.base}/index.html`);
  for (const app of ["today", "shop", "inbox"]) {
    await page.click(`[data-app=${app}]`);
    await page.waitForTimeout(2_400);
    await page.waitForFunction(() => [0, 1].every((i) => /in place/.test(document.getElementById(`fit${i}`).textContent)), null, { timeout: 9_000 });
    const [usual, ours] = await page.evaluate(() => [0, 1].map((i) => [...document.getElementById(`fit${i}`).textContent.matchAll(/\d+/g)].map(Number).concat(document.getElementById(`grew${i}`).textContent)));
    t.diagnostic(`${app}: ${usual.join(", ")} | ${ours.join(", ")}`);
    assert.ok(usual[0] < usual[1] / 4 && /grew by \d{3} px/.test(usual[2]), usual.join());
    assert.ok(ours[0] === ours[1] && ours[1] > 30 && ours[2] === "Page did not grow", ours.join());
  }
  assert.deepEqual(errors, []);
  await page.close();
});

test("the window you can drag says what was measured, and the real websites can be found", { timeout: 60_000 }, async (t) => {
  const data = JSON.parse(readFileSync(new URL("../docs/widths.json", import.meta.url), "utf8"));
  const page = await here.browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/^https:/, (r) => r.abort());
  await page.goto(`${here.base}/index.html`);
  await page.locator("#stage").scrollIntoViewIfNeeded();
  for (const [name, { curve }] of Object.entries(data.pages)) {
    await page.click(`[data-page=${name}]`);
    await page.waitForTimeout(700);
    const apart = [];
    for (const w of [320, 376, 640, 760, 768, 1024, 1096, 1280, 1920]) {
      await page.locator("#width").fill(String(w));
      const now = await page.evaluate(() => ["dejabone", "boneyard"].map((k) => Number.parseInt(document.getElementById(`now-${k}`).textContent, 10)));
      const said = ["dejabone", "boneyard"].map((k) => curve[k][(w - data.from) / data.step]);
      apart.push(Math.abs(now[0] - said[0]) + Math.abs(now[1] - said[1]));
    }
    t.diagnostic(`${name}: ${apart.join(", ")} points from the line`);
    // The demo brings its own font. Systems still round letters differently, which takes a shape or two over the 8 px here and there.
    apart.sort((a, b) => a - b);
    assert.ok(apart[4] <= 4 && apart[8] <= 10, apart.join());
  }
  await page.click("[data-tool=boneyard]");
  assert.ok(await page.locator("#wide-shapes rect").count() > 20);
  await page.fill("#find", "react.dev");
  assert.match(await page.locator("#says").textContent(), /^react\.dev.*: dejabone [\d.]+%, boneyard [\d.]+%$/);
  await page.click("[data-visit=any]");
  assert.equal(await page.locator("#dots .hit").count(), 2);
  await page.fill("#find", "no such website");
  assert.match(await page.locator("#says").textContent(), /did not try/);
  assert.deepEqual(errors, []);
  await page.close();
});
