// The promise, in a browser: on a return visit every shape is where the page will be.
import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import { bare, drawn, open, picture, real, settled, visitor } from "./browser.mjs";

const here = await open();
after(() => here.close());
const near = (a, b) => ["x", "y", "w", "h"].every((k) => Math.abs(a[k] - b[k]) <= 1.01);
const again = async (v, more = {}) => {
  await v.set({ wait: 1_400, ...more });
  await v.page.reload();
  await v.page.waitForTimeout(900);
};
const cards = async (page) => (await page.evaluate(picture)).cards;

describe("accuracy", { concurrency: 3 }, () => {

for (const app of ["shop", "inbox", "today"]) {
  for (const [name, context, settings] of [["light", {}, {}], ["dark", {}, { theme: "dark" }], ["phone", { viewport: { width: 390, height: 800 } }, {}]]) {
    test(`${app}, ${name}: every shape is within a pixel of the real page, and nothing moves`, async (t) => {
      const v = await visitor(here, `#/${app}`, settings, context);
      await again(v);
      const shapes = await drawn(v.page);
      await settled(v.page);
      const boxes = await v.page.evaluate(real);
      const missed = shapes.filter((s) => !boxes.some((b) => near(b, s)));
      const cls = await v.page.evaluate(() => window.__cls);
      t.diagnostic(`${shapes.length - missed.length} of ${shapes.length} shapes, layout shift ${cls.toFixed(4)}`);
      assert.ok(shapes.length > 10);
      assert.deepEqual(missed, []);
      assert.ok(cls < 0.001, `layout shift ${cls}`);
      assert.ok(await v.page.evaluate(bare), "nothing of it stays on the page");
      assert.deepEqual(v.errors, []);
      await v.ctx.close();
    });
  }
}

test("cards are remembered in their own colours, and a change of theme does not keep the old ones", async () => {
  const v = await visitor(here, "#/shop");
  await again(v);
  assert.deepEqual([...new Set(await cards(v.page))], ["rgb(255, 255, 255)"]);
  await settled(v.page);
  await again(v, { theme: "dark" });
  assert.deepEqual(await cards(v.page), []);
  await v.ctx.close();
});

test("rows that are gone close, and the data is not held back for it", async () => {
  const v = await visitor(here, "#/inbox");
  await v.set({ wait: 1_200, fewer: true });
  await v.page.reload();
  const seen = await v.page.waitForFunction(() => document.getAnimations().some((a) => a.effect.pseudoElement === "::after" && a.effect.target === document.documentElement && a.effect.getKeyframes().length === 3) && document.querySelectorAll("li").length, null, { polling: "raf" });
  assert.equal(await seen.jsonValue(), 5, "the real rows are there while the shapes still move");
  await settled(v.page);
  assert.ok(await v.page.evaluate(bare));
  assert.deepEqual(v.errors, []);
  await v.ctx.close();
});

test("a notice that does not come back gives its place up, and is not expected again", async () => {
  const v = await visitor(here, "#/today");
  await again(v, { fewer: true });
  const place = () => v.page.evaluate(() => getComputedStyle(document.getElementById("page"), "::after").content !== "none");
  assert.ok(await place());
  await settled(v.page);
  assert.ok(await v.page.evaluate(bare));
  await again(v);
  assert.ok(!(await place()));
  await v.ctx.close();
});

test("a page that waits is left alone", async () => {
  const v = await visitor(here, "#/today");
  await again(v, { wait: 4_000 });
  const changes = await v.page.evaluate(() => new Promise((done) => {
    let n = 0;
    new MutationObserver((r) => { n += r.length; }).observe(document, { childList: true, subtree: true, attributes: true });
    setTimeout(() => done(n), 1_500);
  }));
  assert.equal(changes, 0);
  await v.ctx.close();
});

test("inside a frame, which may be painted before its animation frame is run, nothing moves either", async () => {
  here.serve("/frame.html", page('<iframe src="demo.html#/today" style="width:1000px;height:640px;border:0"></iframe>'.repeat(2)));
  const v = await visitor(here, "#/today");
  // Several at once: it happens in about one load of six, on a busy machine.
  const moved = await Promise.all(Array.from({ length: 6 }, async () => {
    const p = await v.ctx.newPage();
    await p.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await p.goto(`${here.base}/frame.html`);
    const out = [];
    for (let i = 0; i < 4; i++) {
      const frames = p.frames().slice(1);
      await Promise.all(frames.map((f) => f.evaluate(() => { window.name = '{"wait":700}'; location.reload(); })));
      await p.waitForTimeout(2_600);
      out.push(...(await Promise.all(p.frames().slice(1).map((f) => f.evaluate(() => window.__cls)))));
    }
    return out;
  }));
  assert.deepEqual(moved.flat().filter((x) => x > 0.001), []);
  await v.ctx.close();
});

test("no motion for who asked for none", async () => {
  const v = await visitor(here, "#/shop", {}, { reducedMotion: "reduce" });
  await again(v);
  assert.equal((await v.page.evaluate(picture)).on, 1);
  assert.equal(await v.page.evaluate(() => document.getAnimations().filter((a) => a.effect.pseudoElement && /dejabone-(light|breathe)/.test(a.animationName)).length), 0);
  await v.ctx.close();
});

test("the store holds no text and no address, and a damaged one is no error", async () => {
  const v = await visitor(here, "#/inbox");
  const store = await v.page.evaluate(() => localStorage["dejabone.v2"]);
  for (const word of ["Mira", "soup", "Inbox", "demo", "inbox"]) assert.ok(!store.includes(word), word);
  assert.ok(store.length < 4_000, `${store.length} characters for one page`);
  await v.page.evaluate(() => { localStorage["dejabone.v2"] = '[{"k":1},null,"x"'; });
  await v.page.reload();
  await settled(v.page);
  assert.deepEqual(v.errors, []);
  await v.ctx.close();
});

const page = (body, head = "") => `<!doctype html><meta charset="utf-8">${head}<body style="margin:20px">${body}`;
for (const name of ["bone", "react-loading-skeleton", "MuiSkeleton-root", "ant-skeleton", "my-own"]) {
  test(`placeholders of class ${name} are seen`, async () => {
    here.serve(`/${name}.html`, page(`<section id="s"></section><script type="module">
      import { dejabone, forget } from "/dejabone.js";
      window.forget = forget;
      window.dejabones = dejabone(${name === "my-own" ? '{ classes: ["my-own"] }' : ""});
      s.innerHTML = '<span class="${name}" style="display:block;height:20px"></span>';
      setTimeout(() => { s.innerHTML = "<p>Some text that came</p><p>And some more of it</p>"; }, +(sessionStorage.wait ?? 200));
    </script>`, `<meta http-equiv="Content-Security-Policy" content="style-src 'unsafe-inline' 'self'">`));
    const ctx = await here.browser.newContext();
    const p = await ctx.newPage();
    await p.goto(`${here.base}/${name}.html`);
    await p.waitForFunction(() => localStorage["dejabone.v2"]);
    await p.evaluate(() => { sessionStorage.wait = 5_000; });
    await p.reload();
    await p.waitForFunction(() => getComputedStyle(s, "::after").content !== "none");
    // Stopped, it is as if it had never been there.
    await p.evaluate(() => window.dejabones.stop());
    assert.ok(await p.evaluate(bare));
    assert.equal(await p.locator("#s").getAttribute("style"), null);
    await p.evaluate(() => window.forget());
    assert.equal(await p.evaluate(() => localStorage["dejabone.v2"]), undefined);
    await ctx.close();
  });
}

test("where storage is refused your own placeholders show", async () => {
  const v = await here.browser.newContext();
  const p = await v.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("denied"); } }));
  await p.goto(`${here.base}/demo.html#/shop`);
  await p.waitForSelector(".goods");
  assert.deepEqual(errors, []);
  await v.close();
});
});
