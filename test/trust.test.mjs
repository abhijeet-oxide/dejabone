// Any script on the same origin can write to the store. Whatever it writes, the page must come, whole,
// and nothing written there may run, fetch, cover or resize anything.
import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import { bare, open } from "./browser.mjs";

const here = await open();
after(() => here.close());
const each = (change) => `(() => { const all = JSON.parse(localStorage["dejabone.v2"]); all.forEach(${change}); localStorage["dejabone.v2"] = JSON.stringify(all); })()`;
const CASES = {
  "not JSON": 'localStorage["dejabone.v2"] = "{{{"',
  "not a list": `localStorage["dejabone.v2"] = '{"a":1}'`,
  "a list of anything": `localStorage["dejabone.v2"] = '[null,1,"x",[],{}]'`,
  "five megabytes": 'localStorage["dejabone.v2"] = "[" + "1,".repeat(2.4e6) + "1]"',
  "shapes that are none": each('(l) => { l.b = "zz;;,,q,@!"; }'),
  "shapes as big as numbers go": each('(l) => { l.b = "0,zzzzzzzzzzzz,zzzzzzzzzz,zzzzzzzzzzz,zzzzzzzzzz"; }'),
  "every text a number": each('(l) => { for (const k in l) if (typeof l[k] === "string") l[k] = 7; }'),
  "one text a number": each('(l, i) => { l["fxgpaq"[i % 6]] = 5; }'),
  "every number a text": each('(l) => { for (const k in l) if (typeof l[k] === "number") l[k] = "9"; }'),
  "every field an object": each("(l) => { for (const k in l) l[k] = { toString: 1 }; }"),
  "a page a billion pixels tall": each("(l) => { l.h = 1e9; l.m = 1e9; }"),
  "a page less than nothing tall": each("(l) => { l.h = -5e6; }"),
  "a width of nothing": each("(l) => { l.w = 0; }"),
  "learnt in the far future": each("(l) => { l.t = 9e5; }"),
  "CSS that hides the page": each('(l) => { l.g = "0;}body{display:none!important}x{"; }'),
  "CSS that calls home": each('(l) => { l.g = "0;background:url(/leaked)"; }'),
  "a colour that is a script": each(`(l) => { l.f = '|0.0.0.0.0.0.0|"/><script>window.PWNED=1</script><image href="/leaked"/>~1px solid "/><script>window.PWNED=1</script>~'; }`),
  "a colour that calls home": each('(l) => { l.f = "|0.0.0.0.0.0.0|url(/leaked)~1px solid url(/leaked)~"; }'),
};

describe("what is stored is not trusted", { concurrency: 5 }, () => {
  for (const [name, attack] of Object.entries(CASES)) {
    test(name, async () => {
      const context = await here.browser.newContext({ viewport: { width: 1100, height: 760 } });
      const page = await context.newPage();
      const said = [];
      const asked = [];
      page.on("pageerror", (e) => said.push(e.message));
      page.on("request", (r) => asked.push(r.url()));
      const wait = (ms) => page.evaluate((s) => { window.name = s; }, JSON.stringify({ with: true, wait: ms }));
      await page.goto(`${here.base}/demo.html`);
      await wait(200);
      await page.goto(`${here.base}/demo.html?a#/inbox`);
      await page.waitForTimeout(2_000);
      assert.ok(await page.evaluate(() => localStorage["dejabone.v2"].length > 500), "there is something to attack");
      await page.evaluate(attack);
      await wait(900);
      await page.reload();
      await page.waitForTimeout(600);
      const waiting = await page.evaluate(() => ({ shows: getComputedStyle(document.body).display, title: document.querySelector("h1, header").checkVisibility(), tall: document.documentElement.scrollHeight }));
      assert.equal(waiting.shows, "block");
      assert.ok(waiting.title);
      assert.ok(waiting.tall < 1e6, `${waiting.tall} px tall`);
      await page.waitForSelector(".mail li");
      await page.waitForTimeout(1_500);
      assert.equal(await page.locator(".mail li").count(), 7);
      await page.click(".open button", { timeout: 1_000 });
      assert.ok(await page.evaluate(bare), "nothing is left on the page");
      assert.equal(await page.evaluate(() => window.PWNED), undefined);
      assert.deepEqual(asked.filter((u) => u.includes("leaked")), []);
      assert.deepEqual(said, []);
      // And it has learnt the page again, or kept what was harmless.
      assert.ok(await page.evaluate(() => JSON.parse(localStorage["dejabone.v2"]).some((l) => l?.b?.length > 300)));
      await context.close();
    });
  }
});

test("a store another script has filled: the page works, and that script's data stays", async () => {
  const page = await here.browser.newPage();
  const said = [];
  page.on("pageerror", (e) => said.push(e.message));
  await page.goto(`${here.base}/index.html?none`);
  await page.evaluate(() => {
    localStorage.clear();
    let n = 1 << 20;
    for (let i = 0; n; i++) try { localStorage.setItem(`app${i}`, "x".repeat(n)); } catch { n >>= 1; }
    window.name = JSON.stringify({ with: true, wait: 300 });
  });
  const before = await page.evaluate(() => Object.keys(localStorage).length);
  await page.goto(`${here.base}/demo.html#/shop`);
  await page.waitForTimeout(2_200);
  assert.equal(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("app")).length), before);
  assert.ok(await page.locator(".goods > *").count() > 4);
  assert.deepEqual(said, []);
  await page.close();
});
