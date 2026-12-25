// What could go wrong on a page nobody here has seen: stuck, in the way, wrong, or not there.
import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import { drawn, open, own } from "./browser.mjs";

const [here, bars] = await Promise.all([open(), open({ ignoreDefaultArgs: ["--hide-scrollbars"] })]);
after(() => Promise.all([here.close(), bars.close()]));
const B = "<div class=bone></div><div class=bone></div>";
const DATA = "<p>Real text number one</p><p>Real text number two</p><button id=b onclick='this.textContent=\"clicked\"'>Press</button>";
const it = (name, f) => test(name, { timeout: 40_000 }, f);

describe("robust", { concurrency: 4 }, () => {
  // The four ways an app says "loaded".
  for (const [name, markup, finish] of [
    ["taking the class away", `<div id=s><p class=bone>Real text number one</p><p class=bone>Real text number two</p><button id=b onclick="this.textContent='clicked'">Press</button></div>`, `for (const e of document.querySelectorAll(".bone")) e.className = ""`],
    ["hiding the placeholder (v-show, x-show)", `<div id=s>${B}</div><div id=d hidden>${DATA}</div>`, `s.style.display = "none"; d.hidden = false`],
    ["a class on something around it", `<style>.ready #s,main:not(.ready) #d{display:none}</style><div id=s>${B}</div><div id=d>${DATA}</div>`, `m.className = "ready"`],
    ["a rule in a stylesheet, which nothing reports", `<div id=s>${B}</div><div id=d style="display:none">${DATA}</div>`, `const c = new CSSStyleSheet(); c.replaceSync("#s{display:none}#d{display:block!important}"); document.adoptedStyleSheets.unshift(c)`],
  ]) {
    it(`loaded by ${name}: the skeleton goes, and the page can be clicked`, async () => {
      const v = await own(here, `end-${name.replace(/\W/g, "")}`, `
        if (!localStorage["dejabone.v2"]) { m.innerHTML = ${JSON.stringify(B)}; await wait(150); m.innerHTML = ${JSON.stringify(DATA)} }
        else { m.innerHTML = ${JSON.stringify(markup)}; await wait(700); ${finish} }`);
      await v.go();
      await v.learnt();
      await v.go();
      await v.page.waitForTimeout(450);
      assert.ok(!(await v.bare()), "there was a skeleton to get rid of");
      await v.page.waitForTimeout(1_900);
      assert.ok(await v.bare(), "nothing is left of it");
      await v.page.click("#b", { timeout: 1_000 });
      assert.equal(await v.page.textContent("#b"), "clicked");
      assert.deepEqual(v.errors, []);
      await v.close();
    });
  }

  it("while it waits, the page is exactly what the app wrote", async () => {
    const script = `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = ${JSON.stringify(DATA)}`;
    const html = [];
    for (const lib of ["module", "none"]) {
      const v = await own(here, `same-${lib}`, script, { lib });
      await v.go();
      await v.learnt();
      await v.go(2_000);
      await v.page.waitForTimeout(800);
      assert.equal(await v.bars(), lib === "none" ? 0 : 3);
      html.push(await v.page.evaluate(() => [document.documentElement.attributes.length, document.head.querySelectorAll("style").length, document.body.querySelector("main").outerHTML, document.body.attributes.length, document.documentElement.children.length].join()));
      await v.close();
    }
    assert.equal(html[0], html[1]);
  });

  it("what is real in a waiting container can be used", async () => {
    const v = await own(here, "live", `
      const head = '<button id=b onclick="this.textContent=\\'clicked\\'">Press</button><input id=i>';
      m.innerHTML = head + ${JSON.stringify(B)}; await wait(W()); m.innerHTML = head + ${JSON.stringify("<p>Real text number one</p><p>Real text number two</p><p>And three</p>")}`);
    await v.go();
    await v.learnt();
    await v.go(2_500);
    await v.page.waitForTimeout(700);
    assert.ok(await v.bars() >= 3);
    await v.page.click("#b", { timeout: 1_000 });
    await v.page.fill("#i", "typed", { timeout: 1_000 });
    assert.equal(await v.page.textContent("#b"), "clicked");
    await v.close();
  });

  it("one address, two structures: the same step brings the same skeleton", async () => {
    const v = await own(here, "steps", `
      const pages = { 1: '<h1>Step one title</h1>' + '<p>line of text here</p>'.repeat(3), 2: '<div class=c>card</div>'.repeat(5), 3: '<div style="display:flex;gap:40px">' + '<div class=c style="width:200px">x</div>'.repeat(3) + '</div>' };
      window.show = async (n) => { m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = pages[n] };
      show(1)`, { body: `<nav><button id=t1 onclick="show(1)">A</button><button id=t2 onclick="show(2)">B</button><button id=t3 onclick="show(3)">C</button></nav><main id=m></main>` });
    await v.go();
    await v.learnt();
    for (const n of [2, 3, 1]) {
      await v.page.click(`#t${n}`);
      await v.learnt();
    }
    await v.page.evaluate(() => { sessionStorage.w = 700; });
    const seen = [];
    for (const n of [3, 2, 1, 2, 3]) {
      await v.page.click(`#t${n}`);
      await v.page.waitForTimeout(400);
      const p = await v.picture();
      seen.push([n, p.bars.length, p.cards.length]);
      await v.page.waitForTimeout(1_500);
    }
    assert.deepEqual(seen, [[3, 3, 3], [2, 5, 5], [1, 4, 0], [2, 5, 5], [3, 3, 3]]);
    await v.close();
  });

  it("an error page is not taken for the page, unless it comes twice", async () => {
    const v = await own(here, "error", `m.innerHTML = ${JSON.stringify(B)}; await wait(W());
      m.innerHTML = sessionStorage.bad ? "<h1>Something went wrong</h1>" : '<div class=c>One card of many</div>'.repeat(6)`);
    await v.go();
    await v.learnt();
    const visit = async (bad) => {
      await v.page.evaluate((b) => { if (b) sessionStorage.bad = 1; else delete sessionStorage.bad; }, bad);
      await v.go(700);
      await v.page.waitForTimeout(500);
      const n = await v.bars();
      await v.page.waitForTimeout(1_700);
      return n;
    };
    assert.equal(await visit(true), 6);
    assert.equal(await visit(false), 6, "one error changed nothing");
    assert.equal(await visit(true), 6);
    assert.equal(await visit(true), 6);
    assert.equal(await visit(true), 1, "after two in a row, that is what this page is");
    assert.equal(await visit(false), 1);
    assert.equal(await visit(false), 6, "the full page needs no second visit");
    await v.close();
  });

  it("learnt although the app writes its query while it loads", async () => {
    const v = await own(here, "query", `m.innerHTML = ${JSON.stringify(B)}; await wait(40); history.replaceState(0, "", "?page=1"); await wait(W()); m.innerHTML = ${JSON.stringify(DATA)}`);
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(600);
    assert.equal(await v.bars(), 3);
    await v.close();
  });

  it("a dense table is drawn to the end of the window", async () => {
    const row = `<div style="display:grid;grid-template-columns:repeat(24,1fr);height:22px">${"<span>cel</span>".repeat(24)}</div>`;
    const v = await own(here, "dense", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = ${JSON.stringify(row)}.repeat(200)`);
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(600);
    const seen = await drawn(v.page);
    assert.ok(Math.max(...seen.map((b) => b.y + b.h)) > 680, "down to the edge");
    assert.equal(seen.filter((b) => b.y > 600 && b.y < 620).length, 24);
    await v.close();
  });

  it("put back to where one was reading, the rows go on there", async () => {
    const v = await own(here, "scrolled", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = '<div class=c><b>Name</b> some words here</div>'.repeat(400)`);
    await v.go();
    await v.learnt();
    await v.go(2_000);
    await v.page.waitForTimeout(500);
    // As a router that remembers where one was would do it.
    const y = await v.page.evaluate(() => { scrollTo(0, 9_000); return scrollY; });
    await v.page.waitForTimeout(300);
    const seen = await drawn(v.page);
    assert.ok(y > 8_000, `there is a page to scroll in: ${y}`);
    assert.ok(seen.length >= 18, `${seen.length} bars in the window`);
    const place = await v.page.evaluate(() => [scrollY, innerHeight]);
    await v.page.waitForFunction(() => document.querySelector(".c"));
    const real = await v.page.evaluate(() => [...document.querySelectorAll(".c b")].map((e) => e.getBoundingClientRect().left && e.getBoundingClientRect().top).filter((t) => t > 20 && t < 660));
    for (const t of real) assert.ok(seen.some((b) => b.y >= t && b.y < t + 12), `a row at ${t} (${place})`);
    await v.close();
  });

  for (const classic of [false, true]) {
    it(`nothing scrolls while the page is a skeleton, and it does right after${classic ? ", with a scrollbar that takes room" : ""}`, async () => {
      const script = `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = '<div class=c>card</div>'.repeat(60)`;
      const v = await own(classic ? bars : here, `scroll-${classic}`, script, { head: classic ? "<style>html::-webkit-scrollbar{width:16px}html::-webkit-scrollbar-thumb{background:#999}</style>" : "" });
      await v.go();
      await v.learnt();
      const wide = await v.page.evaluate(() => m.clientWidth);
      if (classic) assert.equal(wide, 944, "the scrollbar takes its 16 px");
      await v.go(1_500);
      await v.page.waitForTimeout(600);
      assert.ok(await v.bars() > 5);
      assert.equal(await v.page.evaluate(() => m.clientWidth), wide, "the page keeps its width");
      await v.page.mouse.move(400, 300);
      await v.page.mouse.wheel(0, 500);
      await v.page.waitForTimeout(250);
      assert.equal(await v.page.evaluate(() => scrollY), 0);
      await v.page.waitForSelector(".c");
      await v.page.waitForTimeout(400);
      await v.page.mouse.wheel(0, 500);
      await v.page.waitForTimeout(400);
      assert.ok(await v.page.evaluate(() => scrollY) > 0);
      assert.ok(await v.page.evaluate(() => __cls) < 0.001);
      await v.close();
    });
  }

  it("a server that never answers does not lock the page for ever", async () => {
    const v = await own(here, "silent", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = '<div class=c>card</div>'.repeat(60)`);
    await v.go();
    await v.learnt();
    await v.go(14_000);
    await v.page.mouse.move(400, 300);
    const wheel = async () => {
      await v.page.mouse.wheel(0, 300);
      await v.page.waitForTimeout(300);
      return v.page.evaluate(() => scrollY);
    };
    await v.page.waitForTimeout(600);
    assert.equal(await wheel(), 0);
    await v.page.waitForTimeout(10_300);
    assert.ok(await v.bars() > 5, "still waiting");
    assert.ok(await wheel() > 0);
    await v.close();
  });

  it("a small part that waits does not stop the page from scrolling", async () => {
    const v = await own(here, "small", `const rest = '<div style="height:3000px">Long read</div>'; m.innerHTML = '<div id=x>${B}</div>' + rest; await wait(W()); x.innerHTML = ${JSON.stringify(DATA)}`);
    await v.go();
    await v.learnt();
    await v.go(2_000);
    await v.page.waitForTimeout(600);
    assert.ok(await v.bars() >= 2);
    await v.page.mouse.move(400, 300);
    await v.page.mouse.wheel(0, 500);
    await v.page.waitForTimeout(300);
    assert.ok(await v.page.evaluate(() => scrollY) > 0);
    await v.close();
  });

  it("before the app has drawn anything, the window is there as it was", async () => {
    const page = `<header style="height:50px"><b>My app</b></header><div class=c>One card</div><div class=c>Another card</div>`;
    const v = await own(here, "blank", `await wait(W()); m.innerHTML = ${JSON.stringify(page)}`, { lib: "head" });
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(700);
    const p = await v.picture();
    assert.deepEqual([p.bars.length, p.cards.length], [3, 2]);
    assert.equal(await v.page.evaluate(() => m.innerHTML), "");
    await v.page.waitForSelector(".c");
    await v.page.waitForTimeout(500);
    assert.ok(await v.bare());
    assert.deepEqual(v.errors, []);
    await v.close();
  });

  it("it is fetched once, and a skeleton is never fetched at all", async () => {
    const v = await own(here, "fetched", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = ${JSON.stringify(DATA)}`, { lib: "head" });
    const all = [];
    v.page.on("request", (r) => { if (r.url().startsWith("http")) all.push(new URL(r.url()).pathname); });
    const before = here.asked.filter((p) => p === "/dejabone.head.js").length;
    await v.go();
    await v.learnt();
    await v.go(1_000);
    await v.page.waitForTimeout(700);
    assert.equal(await v.bars(), 3);
    assert.deepEqual([...new Set(all)].sort(), ["/dejabone.head.js", "/fetched.html"]);
    // Other tests share the server, but each has a browser cache of its own.
    assert.equal(await v.page.evaluate(() => performance.getEntriesByName(location.origin + "/dejabone.head.js")[0].transferSize), 0, "the second time it came from the cache");
    assert.ok(here.asked.filter((p) => p === "/dejabone.head.js").length > before);
    await v.close();
  });

  it("an app that never draws is not hidden behind a skeleton for ever", async () => {
    const v = await own(here, "dead", `if (!sessionStorage.dead) m.innerHTML = "<h1>Was here once</h1>"`, { lib: "head" });
    await v.go();
    // It is there at once, so there is nothing to learn: teach it.
    await v.page.evaluate(() => { document.body.innerHTML = "<main id=m></main>"; sessionStorage.dead = 1; });
    await v.go();
    await v.page.evaluate(() => { m.innerHTML = "<h1>Was here once</h1><p>And more</p>"; });
    await v.learnt();
    await v.page.clock.install();
    await v.go();
    await v.page.clock.runFor(1_000);
    assert.equal(await v.bars(), 2);
    await v.page.clock.runFor(16_000);
    assert.ok(await v.bare());
    await v.close();
  });

  it("the very first visit, with a seed: drawn like the second one", async () => {
    const script = `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = ${JSON.stringify(DATA)}`;
    const a = await own(here, "seed", script);
    await a.go();
    await a.learnt();
    const seed = await a.page.evaluate(() => dj.memory());
    assert.ok(seed.length);
    await a.close();
    const b = await own(here, "seed", `sessionStorage.w = 1500; ${script}`, { options: JSON.stringify({ seed }) });
    await b.go();
    await b.page.waitForTimeout(700);
    assert.equal(await b.bars(), 3);
    await b.close();
  });

  it("a page never seen borrows from its kind, and one bar from any page of the site", async () => {
    const v = await own(here, "kin", `m.innerHTML = "<div class=bone></div>"; await wait(W()); m.innerHTML = '<h1>Title</h1>' + '<div class=c>Words</div>'.repeat(4)`, { path: "/item/1" });
    here.alias("/item/2", "/item/1");
    here.alias("/other", "/item/1");
    await v.go();
    await v.learnt();
    for (const at of ["/item/2", "/other"]) {
      await v.go(700, at);
      await v.page.waitForTimeout(500);
      assert.equal(await v.bars(), 5, at);
    }
    await v.close();
  });

  it("where pictures are refused by policy, the shapes are there without them", async () => {
    const v = await own(here, "csp", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = ${JSON.stringify(DATA)}`, { head: `<meta http-equiv="Content-Security-Policy" content="img-src 'self'">` });
    await v.go();
    await v.learnt();
    await v.go(2_000);
    await v.page.waitForTimeout(900);
    const clip = await v.page.evaluate(() => getComputedStyle(m, "::after").clipPath);
    assert.equal(clip.split(/z/i).length - 1, 3);
    await v.page.waitForSelector("#b");
    await v.page.waitForTimeout(500);
    assert.ok(await v.bare());
    await v.close();
  });

  it("the theme, the size of the window and the page around it may change while it waits", async () => {
    const v = await own(here, "changes", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = '<div class=c>card</div>'.repeat(4) + ${JSON.stringify(DATA)}`, { head: "<style>.dark{background:#111;color:#eee}</style>" });
    await v.go();
    await v.learnt();
    await v.go(4_500);
    await v.page.waitForTimeout(500);
    const fill = () => v.page.evaluate(() => /fill="([^"]+)" fill-opacity="0.13"/.exec(decodeURIComponent(getComputedStyle(m, "::after").backgroundImage))[1]);
    const light = await fill();
    await v.page.evaluate(() => { document.documentElement.className = "dark"; });
    await v.page.waitForTimeout(1_300);
    assert.notEqual(await fill(), light);
    await v.page.evaluate(() => { document.body.prepend(Object.assign(document.createElement("section"), { textContent: "New above" })); });
    await v.page.waitForTimeout(150);
    assert.equal(await v.bars(), 7, "it stayed with its container");
    await v.page.setViewportSize({ width: 900, height: 600 });
    await v.page.waitForTimeout(200);
    assert.equal(await v.bars(), 7);
    await v.page.waitForSelector("#b");
    await v.page.waitForTimeout(500);
    assert.ok(await v.bare());
    assert.deepEqual(v.errors, []);
    await v.close();
  });

  it("a list that loads more of itself keeps its rows in sight", async () => {
    const v = await own(here, "more", `const row = '<div class=c>row</div>'; m.innerHTML = ${JSON.stringify(B)}; await wait(150); m.innerHTML = row.repeat(20);
      window.more = async () => { m.insertAdjacentHTML("beforeend", ${JSON.stringify(B)}); await wait(500); for (const b of [...m.querySelectorAll(".bone")]) b.remove(); m.insertAdjacentHTML("beforeend", row.repeat(20)) }`);
    await v.go();
    await v.learnt();
    for (let i = 1; i < 3; i++) {
      await v.page.evaluate(() => { scrollTo(0, 1e6); more(); });
      await v.page.waitForTimeout(300);
      assert.equal(await v.page.locator(".c").count(), 20 * i);
      assert.ok(await v.page.evaluate(() => [...document.querySelectorAll(".c")].at(-1).checkVisibility({ visibilityProperty: true }) && m.scrollHeight <= m.clientHeight + 1));
      await v.page.waitForTimeout(1_800);
      assert.ok(await v.bare());
    }
    assert.equal(await v.page.locator(".c").count(), 60);
    await v.close();
  });

  it("quick changes of page leave nothing behind", async () => {
    const v = await own(here, "routes", `let n = 0;
      window.to = async (p) => { const mine = ++n; history.pushState(0, "", "/r/" + p); m.innerHTML = ${JSON.stringify(B)}; await wait(W()); if (mine === n) m.innerHTML = '<div class=c>x</div>'.repeat(p) + '<button id=b>ok</button>' };
      to(3)`);
    await v.go();
    await v.learnt();
    await v.page.evaluate(async () => { for (let i = 0; i < 40; i++) { to(1 + (i % 6)); await wait(i % 5 * 60); } });
    await v.page.waitForTimeout(1_800);
    assert.ok(await v.bare());
    await v.page.click("#b", { timeout: 1_000 });
    assert.deepEqual(v.errors, []);
    await v.close();
  });

  it("stopped in the middle, it is as if it had never been there", async () => {
    const v = await own(here, "stop", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = ${JSON.stringify(DATA)}`);
    await v.go();
    await v.learnt();
    await v.go(5_000);
    await v.page.waitForTimeout(500);
    assert.equal(await v.bars(), 3);
    await v.page.evaluate(() => { dj.stop(); dj.forget(); });
    assert.deepEqual(await v.page.evaluate(() => [document.adoptedStyleSheets.length, localStorage.length]), [0, 0]);
    await v.close();
  });

  it("what is forgotten is forgotten at once, in the page that asks for it too", async () => {
    const v = await own(here, "forget", `window.load = async () => { m.innerHTML = ${JSON.stringify(B)}; await wait(700); m.innerHTML = ${JSON.stringify(DATA)} }; await load()`);
    const shapes = async () => {
      await v.page.evaluate(() => { load(); });
      await v.page.waitForTimeout(400);
      return v.bars();
    };
    await v.go();
    await v.page.waitForTimeout(2_200);
    assert.equal(await shapes(), 3);
    // Before what this page shows now is stored: nor may that be, afterwards.
    await v.page.waitForTimeout(500);
    await v.page.evaluate(() => dj.forget());
    await v.page.waitForTimeout(1_500);
    assert.equal(await v.page.evaluate(() => localStorage.length), 0);
    assert.equal(await shapes(), 0);
    assert.deepEqual(v.errors, []);
    await v.close();
  });

  it("a compact view has layouts of its own", async () => {
    const v = await own(here, "variant", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = ${JSON.stringify(DATA)}`, { options: "{ variant: () => sessionStorage.view ?? '' }" });
    const seen = async (view) => {
      await v.page.evaluate((x) => { sessionStorage.view = x; }, view);
      await v.go(1_200);
      await v.page.waitForTimeout(500);
      const n = await v.bars();
      await v.page.waitForTimeout(2_200);
      return n;
    };
    await v.go();
    await v.learnt();
    assert.deepEqual([await seen("compact"), await seen("compact"), await seen("")], [0, 3, 3]);
    await v.close();
  });
});
