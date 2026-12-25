// Apps do things nobody thought of. So: thousands of random steps, and two
// promises that must hold after each of them, whatever they were.
// FUZZ=<n> takes other steps, ROUNDS=<n> more of them: CI takes 5,600 on every change.
import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import { open, own } from "./browser.mjs";

const rounds = Number(process.env.ROUNDS ?? 10);
const here = await open();
after(() => here.close());
const app = `
  let seed = 1;
  const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
  const real = (n) => ['<p class=real>Some words that came</p>'.repeat(n), '<div class="c real">card</div>'.repeat(n), '<table><tbody>' + '<tr><td class=real>cell</td><td class=real>another</td></tr>'.repeat(n) + '</tbody></table>', '<div style="display:flex;gap:10px">' + '<div class="c real" style="flex:1">x</div>'.repeat(n) + '</div>'][rnd(4)];
  const bones = () => ['<div class=bone></div>', '<div class=c><div class=bone></div><b class=real>Title</b></div>', '<div class=c><div class=bone></div></div>'.repeat(3), '<table><tbody><tr><td><span class=bone></span></td></tr></tbody></table>', '<p class=bone>waiting</p>'][rnd(5)];
  const boxes = () => [...m.querySelectorAll(".box")];
  const any = (a) => a[rnd(a.length)];
  const steps = [
    () => { any(boxes()).innerHTML = bones(); },
    () => { any(boxes()).innerHTML = bones() + bones(); },
    () => { any(boxes()).innerHTML = real(1 + rnd(12)); },
    () => { any(boxes()).innerHTML = real(1 + rnd(12)); },
    () => { any(boxes()).insertAdjacentHTML(any(["beforeend", "afterbegin"]), any([real(2), bones()])); },
    () => { any(boxes()).insertAdjacentHTML("beforebegin", '<section class="box real">banner of some height</section>'); },
    () => { const b = boxes(); if (b.length > 2) any(b).remove(); },
    () => { any(boxes()).before(any(boxes())); },
    () => { const b = any([...document.querySelectorAll(".bone")]); if (b) b.style.display = any(["none", ""]); },
    () => { const b = any([...document.querySelectorAll(".bone")]); if (b) b.className = ""; },
    () => { any(boxes()).hidden = !rnd(3); },
    () => { history.pushState(0, "", "/fuzz/" + rnd(5) + any(["", "?q=" + rnd(3)])); m.innerHTML = '<section class=box>' + bones() + '</section><section class=box>' + any([bones(), real(3)]) + '</section>'; },
    () => { document.documentElement.className = any(["", "dark"]); },
    () => { m.style.overflowY = any(["", "auto"]); m.style.height = any(["", "400px"]); },
    () => { any(boxes()).style.cssText = any(["", "position:relative", "display:grid;grid-template-columns:1fr 1fr", "transform:scale(1)", "padding:20px;border:3px solid red"]); },
    () => { scrollTo(0, rnd(2000)); },
    () => { m.click(); },
  ];
  const hidden = () => [...m.querySelectorAll(".real")].filter((e) => !e.closest(".bone,[hidden]") && !e.querySelector(".bone") && !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).length;
  window.fuzz = async (from, rounds) => {
    let skeletons = 0;
    for (let round = from; round < from + rounds; round++) {
      seed = round * 7919 + 1;
      m.style.cssText = "";
      const log = [];
      steps[11]();
      for (let i = 0; i < 25; i++) {
        const n = rnd(steps.length);
        log.push(n);
        for (let k = rnd(3); k >= 0; k--) steps[n]();
        await frame();
        if (rnd(4) === 0) await wait(170);
        if (document.adoptedStyleSheets.at(-1).cssRules.length) skeletons++;
        if (hidden()) return { bad: "data that arrived is hidden", round, log, html: m.innerHTML.slice(0, 1500), css: [...document.adoptedStyleSheets.at(-1).cssRules].map((r) => r.cssText.slice(0, 200)) };
      }
      for (const b of [...document.querySelectorAll(".bone")]) b.remove();
      await wait(1500);
      const left = document.adoptedStyleSheets.slice(-2).flatMap((s) => [...s.cssRules]).map((r) => r.cssText.slice(0, 200));
      if (left.length) return { bad: "something is left", round, log, left };
    }
    return { skeletons };
  };`;

describe("fuzz", { concurrency: 4 }, () => {
  for (let i = 0; i < 4; i++) {
    test(`random steps, ${i + 1}`, { timeout: 100_000 }, async (t) => {
      const v = await own(here, "fuzz", app, { path: "/fuzz/0", body: "<main id=m></main>", head: "<style>.dark{background:#111;color:#eee}</style>" });
      await v.go();
      await v.page.waitForFunction(() => window.fuzz);
      const got = await v.page.evaluate((from) => fuzz(...from), [1 + (i + Number(process.env.FUZZ ?? 0)) * 1_000, rounds]);
      assert.equal(got.bad, undefined, JSON.stringify(got, null, 1));
      t.diagnostic(`${rounds * 25} steps, ${got.skeletons} of them with a skeleton on screen`);
      assert.ok(got.skeletons > rounds * 2.5, "or it would prove nothing");
      assert.deepEqual(v.errors, []);
      await v.close();
    });
  }
});
