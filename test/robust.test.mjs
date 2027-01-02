// What could go wrong on a page nobody here has seen: stuck, in the way, wrong, or not there.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, describe, test } from "node:test";
import { drawn, open, own, real } from "./browser.mjs";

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
        if (!localStorage["dejabone.v3"]) { m.innerHTML = ${JSON.stringify(B)}; await wait(150); m.innerHTML = ${JSON.stringify(DATA)} }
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

  it("a search field with round ends is a pill, not an ellipse", async () => {
    const v = await own(here, "pill", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = '<div style="width:600px;height:64px;border-radius:9999px;background:#dde;padding:20px 40px">Search</div>'`);
    await v.go();
    await v.learnt();
    await v.go(900);
    await v.page.waitForTimeout(500);
    const corners = await v.page.evaluate(() => [...decodeURIComponent([...document.querySelectorAll("*")].map((e) => getComputedStyle(e, "::after").backgroundImage).find((i) => i.startsWith("url("))).matchAll(/ height="(\d+)" rx="(\d+)"/g)].map((m) => m.slice(1).map(Number)));
    assert.ok(corners.length > 0 && corners.every(([h, r]) => r <= h / 2), JSON.stringify(corners));
    await v.close();
  });

  it("a font that comes late is waited for", async () => {
    const font = readFileSync(new URL("../docs/font/inter-700.woff2", import.meta.url));
    const v = await own(here, "fonts", `m.innerHTML = ${JSON.stringify(B)}; await wait(W());
      document.head.insertAdjacentHTML("beforeend", '<style>@font-face{font-family:Late;src:url(/late.woff2)}</style>');
      m.innerHTML = '<div style="height:200px"><span id=t style="font:40px Late,monospace">Illimitable little lilies</span></div>'`);
    await v.page.route("**/late.woff2", async (r) => { await new Promise((ok) => setTimeout(ok, 1_800)); await r.fulfill({ body: font, contentType: "font/woff2", headers: { "cache-control": "no-store" } }); });
    await v.go();
    await v.page.waitForTimeout(4_500);
    await v.go(1_000);
    await v.page.waitForTimeout(700);
    const bars = await drawn(v.page);
    await v.page.waitForTimeout(3_500);
    const wide = await v.page.evaluate(() => t.getBoundingClientRect().width);
    assert.equal(bars.length, 1);
    assert.ok(Math.abs(bars[0].w - wide) <= 2, `${bars[0].w} drawn, ${wide} came`);
    await v.close();
  });

  it("one line of text is one shape, whatever its words look like, and what cannot be seen has none", async () => {
    const v = await own(here, "one-line", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = '<p>Read <a href=# style="border-bottom:1px solid">the notes</a>, <b>the list</b> and <small>the rest</small> of it</p><div style="border:2px solid transparent;width:300px;height:40px">Plain</div><p style="border-bottom:1px solid transparent">End</p>'`);
    await v.go();
    await v.learnt();
    await v.go(900);
    await v.page.waitForTimeout(500);
    assert.equal((await drawn(v.page)).length, 3);
    await v.close();
  });

  it("what is pulled up out of its container is drawn where it will be", async () => {
    const v = await own(here, "pulled", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = '<section style="margin:-40px 0 24px"><h1>Under the header</h1><p>And some words</p></section><p>More of them</p>'`, { body: "<header style=height:90px>Header</header><main id=m></main><footer>End</footer>" });
    await v.go();
    await v.learnt();
    await v.go(900);
    await v.page.waitForTimeout(500);
    const shapes = await drawn(v.page);
    const end = await v.page.evaluate(() => document.querySelector("footer").offsetTop);
    await v.page.waitForSelector("section");
    await v.page.waitForTimeout(600);
    const boxes = await v.page.evaluate(real);
    assert.ok(shapes.length >= 3);
    assert.deepEqual(shapes.filter((s) => !boxes.some((b) => ["x", "y", "w", "h"].every((k) => Math.abs(b[k] - s[k]) <= 1.01))), []);
    assert.equal(end, await v.page.evaluate(() => document.querySelector("footer").offsetTop));
    await v.close();
  });

  for (const [name, head] of [
    ["with padding and a border outside its height", "<style>#m{padding:15px 0 20px;border-top:4px solid #ccc}</style>"],
    ["in a column that squeezes what is empty", "<style>html,body{height:100%;margin:0}body{display:flex;flex-direction:column}#m{flex:1 1 auto}</style>"],
    ["with a height it may not pass", "<style>#m{max-height:3000px;padding:10px;box-sizing:border-box}</style>"],
  ]) {
    it(`a container ${name} is held at the height it will have`, async () => {
      const v = await own(here, `held-${name.length}`, `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = '<div class=c><b>Name</b> some words here</div>'.repeat(30)`, { head });
      await v.go();
      await v.learnt();
      await v.go(900);
      await v.page.waitForTimeout(500);
      assert.ok((await drawn(v.page)).length > 5);
      const waiting = await v.page.evaluate(() => m.getBoundingClientRect().height);
      await v.page.waitForSelector(".c");
      await v.page.waitForTimeout(600);
      assert.ok(Math.abs(waiting - await v.page.evaluate(() => m.getBoundingClientRect().height)) < 1, `${waiting} px`);
      await v.close();
    });
  }

  it("put back to where one was reading, the rows go on there", async () => {
    const v = await own(here, "scrolled", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = '<div class=c><b style=margin-right:40px>Name</b> some words here</div>'.repeat(400)`);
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

  // Both found on the pages of a real platform (automation-platform, 2026-12).
  for (const [name, frame, finish] of [
    ["a banner that comes after a page-wide skeleton gave way to the page's own", `<h1>Title</h1><section id=t>${B}</section>`, `t.insertAdjacentHTML("beforebegin", "<div class=c>Two notices need you</div>")`],
    ["a search box that makes its toolbar wrap", `<header style="display:flex;flex-wrap:wrap"><div style="width:600px;height:40px">Filters</div><div id=h style="display:flex;height:40px"><button>Export</button></div></header><section id=t>${B}</section>`, `h.insertAdjacentHTML("beforeend", "<input style='width:390px;height:32px'>")`],
    ["a filter that comes into an empty place in a row", `<header style="display:flex;align-items:center"><b style="flex:1;font-size:14px">Row</b><div id=h></div></header><section id=t>${B}</section>`, `h.innerHTML = "<label style='display:block;width:340px;height:64px'>Group by name</label>"`],
    ["a button that makes its row taller", `<header id=h style="display:flex;align-items:center"><b style="flex:1;font-size:14px">Row</b></header><section id=t>${B}</section>`, `h.insertAdjacentHTML("beforeend", "<button style='width:140px;height:64px'>Onboard</button>")`],
  ]) {
    it(`${name} has its place held`, async () => {
      const v = await own(here, `held-${name.replace(/\W/g, "")}`, `m.innerHTML = "<section>${B}</section>"; await wait(200); m.innerHTML = ${JSON.stringify(frame)};
        await wait(W()); ${finish}; await wait(100); t.innerHTML = ${JSON.stringify(DATA)}`);
      await v.go();
      await v.learnt();
      await v.go(900);
      await v.page.waitForTimeout(800);
      const top = () => v.page.evaluate(() => t.getBoundingClientRect().top);
      const waits = await top();
      await v.page.waitForTimeout(1_800);
      assert.equal(await top(), waits);
      assert.ok((await v.page.evaluate(() => window.__cls)) < 0.001, "the page moved");
      assert.ok(await v.bare());
      assert.deepEqual(v.errors, []);
      await v.close();
    });
  }

  // Both found on the same platform, a second time (2026-12).
  for (const [name, dir, css, body] of [
    ["at the end of a bar", "ltr", "margin-left:auto", ""],
    ["at the end of a bar that is read from the right", "rtl", "margin-inline-start:auto", ""],
    ["at the start of a row as wide as the page", "ltr", "flex:1", ""],
    ["at the start of a row packed to its end", "ltr", "flex:1;justify-content:flex-end", ""],
    ["before a button that keeps a distance of its own", "ltr", "margin-left:auto", "margin-inline-start:12px"],
  ]) {
    it(`a pill that comes before the buttons ${name} is drawn in its own place, and they stand still`, async () => {
      const v = await own(here, `pill-${name.replace(/\W/g, "")}`, `document.dir = "${dir}"; m.innerHTML = "<section>${B}</section>"; await wait(200);
        m.innerHTML = \`<header style="display:flex"><b>Title</b><div id=h style="display:flex;gap:6px;align-items:center;${css}"><button style="width:32px;height:32px;${body}">A</button><button style="width:32px;height:32px">B</button></div></header><section id=t>${B}</section>\`;
        await wait(W()); h.insertAdjacentHTML("afterbegin", "<a id=pill style='flex:none;width:220px;height:28px;border-radius:14px;background:#def'>Downloads</a>"); await wait(100); t.innerHTML = ${JSON.stringify(DATA)}`);
      await v.go();
      await v.learnt();
      await v.go(900);
      await v.page.waitForTimeout(700);
      const places = () => v.page.evaluate(() => [...document.querySelectorAll("#h button")].map((b) => b.getBoundingClientRect().toJSON()));
      const waits = await places();
      const { bars } = await v.picture();
      await v.page.waitForTimeout(1_500);
      const ends = await places();
      const pill = await v.page.evaluate(() => document.querySelector("#pill").getBoundingClientRect().toJSON());
      assert.deepEqual(waits.map((b) => b.left), ends.map((b) => b.left), "the buttons moved");
      assert.ok(bars.some((b) => Math.abs(b.x - pill.x) <= 1 && Math.abs(b.w - pill.width) <= 1), `the pill has its place: ${JSON.stringify({ bars, pill })}`);
      for (const n of waits) assert.ok(!bars.some((b) => b.x < n.right && n.left < b.x + b.w && b.y < n.bottom && n.top < b.y + b.h), "a shape lies behind a button");
      assert.ok(await v.bare());
      assert.deepEqual(v.errors, []);
      await v.close();
    });
  }

  it("a pill that was learnt in a row that has changed since is not drawn behind what stands there now", async () => {
    const v = await own(here, "pill-other", `m.innerHTML = \`<header id=h style="display:flex;gap:6px">\${sessionStorage.other ? "<button style='width:300px;height:32px'>New</button>" : ""}<i style="width:32px;height:32px;background:#eee"></i></header><section id=t>${B}</section>\`;
      await wait(W()); if (!sessionStorage.other) h.insertAdjacentHTML("afterbegin", "<a style='flex:none;width:220px;height:28px;background:#def'>Downloads</a>"); t.innerHTML = ${JSON.stringify(DATA)}`);
    await v.go();
    await v.learnt();
    await v.page.evaluate(() => { sessionStorage.other = 1; });
    await v.go(900);
    await v.page.waitForTimeout(600);
    const { bars } = await v.picture();
    const n = await v.page.evaluate(() => document.querySelector("#h button").getBoundingClientRect().toJSON());
    assert.ok(bars.length, "the page is drawn");
    assert.ok(!bars.some((b) => b.x < n.right && n.left < b.x + b.w && b.y < n.bottom && n.top < b.y + b.h), "a shape lies behind a button");
    await v.close();
  });

  for (const [name, first, wide] of [["something new stands where it was", "<button style='width:300px;height:40px'>New</button>", [32, 32]], ["the row has no room for it on one line", "", [500, 300]]]) {
    it(`a pill's place is given up for all of the wait where ${name}`, async () => {
      const v = await own(here, `pill-gone-${name.length}`, `const other = sessionStorage.other;
        m.innerHTML = \`<header id=h style="display:flex;flex-wrap:wrap;gap:6px">\${other ? "${first}" : ""}<i style="width:\${other ? ${wide[0]} : 32}px;height:40px;background:#eee"></i><b style="width:\${other ? ${wide[1]} : 32}px;height:40px;background:#ddd"></b></header><section id=s>${B}</section><section id=t>${B}</section>\`;
        await wait(W() / 2); if (!other) h.insertAdjacentHTML("afterbegin", "<a style='flex:none;width:220px;height:48px;background:#def'>Downloads</a>"); s.innerHTML = ${JSON.stringify(DATA)};
        await wait(W() / 2); t.innerHTML = "<p>The rest</p>"`);
      await v.go();
      await v.learnt();
      await v.page.evaluate(() => { sessionStorage.other = 1; });
      await v.go(2_000);
      const at = () => v.page.evaluate(() => { const [b, r] = [document.querySelector("#h i"), document.querySelector("#h")].map((e) => e.getBoundingClientRect()); return [b.left, b.top, r.height]; });
      const seen = [];
      for (const ms of [500, 900, 1_600]) {
        await v.page.waitForTimeout(ms);
        seen.push(await at());
      }
      assert.deepEqual(seen[0], seen[2], "moved or held while the first part waits");
      assert.deepEqual(seen[1], seen[2], "moved or held again when a part of the page came");
      assert.ok(await v.bare());
      assert.deepEqual(v.errors, []);
      await v.close();
    });
  }

  it("started on a page that waits already, it draws that wait without moving it, and draws the next one", async () => {
    const v = await own(here, "late-start", `const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
      m.innerHTML = "<section><h1>Title</h1>${B}</section>"; await frame(); await frame(); await wait(50);
      const { dejabone } = await import("/dejabone.js"); dejabone(); await wait(400);
      m.innerHTML = "<section id=t>${B}${B}</section>"; await wait(W()); t.innerHTML = ${JSON.stringify(DATA)}`, { lib: "none" });
    await v.go();
    await v.learnt();
    await v.go(1_200);
    await v.page.waitForTimeout(350);
    assert.ok(await v.bars(), "what was on screen first is drawn too");
    assert.equal(await v.page.evaluate(() => window.__cls), 0, "and nothing on it moved");
    await v.page.waitForTimeout(800);
    assert.ok(await v.bars(), "the next wait is drawn");
    await v.page.waitForTimeout(1_500);
    assert.ok(await v.bare());
    assert.deepEqual(v.errors, []);
    await v.close();
  });

  it("what is still fading in is there already: no shape is drawn over it", async () => {
    const v = await own(here, "fading", `m.innerHTML = '<style>@keyframes f{from{opacity:0;transform:translateY(8px)}}</style><section id=s><div id=now style="animation:f .4s both"><button style="width:200px;height:60px">One</button><button style="width:200px;height:60px">Two</button></div>${B}</section>';
      await wait(W()); for (const b of document.querySelectorAll(".bone")) b.remove(); s.insertAdjacentHTML("beforeend", ${JSON.stringify(DATA)})`);
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(800);
    const { bars } = await v.picture();
    const now = await v.page.evaluate(() => [...document.querySelectorAll("#now button")].map((b) => b.getBoundingClientRect().toJSON()));
    assert.ok(bars.length, "the rest is drawn");
    for (const n of now) assert.ok(!bars.some((b) => b.x < n.right && n.left < b.x + b.w && b.y < n.bottom && n.top < b.y + b.h), "a shape lies over a button that can be used");
    await v.close();
  });

  it("a margin that stays inside its box is not held a second time", async () => {
    const v = await own(here, "margin", `m.innerHTML = '<section style="display:flex;flex-direction:column"><div id=t>${B}</div><p id=n>After it</p></section>';
      await wait(W()); t.innerHTML = '<div style="margin:24px 0">' + ${JSON.stringify(DATA)} + "</div>"`);
    await v.go();
    await v.learnt();
    await v.go(900);
    await v.page.waitForTimeout(600);
    const top = () => v.page.evaluate(() => n.getBoundingClientRect().top);
    const waits = await top();
    await v.page.waitForTimeout(1_200);
    assert.ok(Math.abs((await top()) - waits) < 0.1, `${waits} became ${await top()}`);
    await v.close();
  });

  it("a page that changes just after it came is remembered as it ended, from the first visit", async () => {
    const v = await own(here, "ended", `m.innerHTML = ${JSON.stringify(B)}; await wait(W()); m.innerHTML = ${JSON.stringify(DATA + DATA.replace("id=b", "").repeat(3))};
      await wait(900); m.insertAdjacentHTML("afterbegin", "<p>A line that came last of all</p>")`);
    await v.go();
    await v.page.waitForTimeout(4_500);
    const ends = await v.page.evaluate(() => m.querySelectorAll("p")[1].getBoundingClientRect().top);
    await v.go(1_500);
    await v.page.waitForTimeout(700);
    const waits = await drawn(v.page);
    assert.ok(waits.some((b) => b.y < ends - 5) && waits.some((b) => Math.abs(b.y - ends) < 12), JSON.stringify({ ends, waits }));
    await v.close();
  });

  it("an error page that changes while it is there has still come once", async () => {
    const v = await own(here, "wrong", `const rows = (n, x) => ("<p>" + x + "</p>").repeat(n); const wrong = sessionStorage.wrong;
      m.innerHTML = '<section id=t>${B}</section><aside></aside>'; await wait(W()); t.innerHTML = wrong ? rows(1, "Something went wrong") : '<div style="display:flex;gap:40px"><h2>Usual</h2><button>Open</button><p>Some words</p></div>' + rows(3, "Usual");
      if (wrong) { await wait(1_200); t.innerHTML = rows(1, "Something went wrong, and will be tried again"); }`);
    await v.go();
    await v.learnt();
    await v.page.evaluate(() => { sessionStorage.wrong = 1; });
    await v.go();
    await v.page.waitForTimeout(3_500);
    await v.page.evaluate(() => { sessionStorage.removeItem("wrong"); });
    await v.go(1_500);
    await v.page.waitForTimeout(700);
    assert.equal(await v.bars(), 6, "the usual page");
    await v.close();
  });

  it("a card held in the very box that waits does not misplace its shapes", async () => {
    const v = await own(here, "same-box", `m.innerHTML = "<h1>Title</h1>" + ${JSON.stringify(B)} + "<footer>End</footer>"; await wait(W());
      for (const b of document.querySelectorAll(".bone")) b.remove(); m.querySelector("h1").insertAdjacentHTML("afterend", ${JSON.stringify(DATA)});
      await wait(150); m.querySelector("h1").insertAdjacentHTML("beforebegin", "<div class=c>Two notices need you</div>")`);
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(800);
    const waits = await drawn(v.page);
    await v.page.waitForTimeout(1_800);
    const at = await v.page.evaluate(() => m.querySelector("p").getBoundingClientRect().top);
    assert.ok(waits.some((b) => Math.abs(b.y - at) < 12), JSON.stringify({ at, waits }));
    assert.ok(await v.bare());
    await v.close();
  });

  for (const [options, seen] of [["{}", false], ["{ delay: 0 }", true]]) {
    it(`a wait of 60 ms ${seen ? "shows its skeleton where the app asks for no delay" : "shows nothing by itself"}`, async () => {
      const v = await own(here, `delay-${seen}`, `m.innerHTML = ${JSON.stringify(B)}; await wait(W() - 20);
        const css = [...document.adoptedStyleSheets].flatMap((s) => [...s.cssRules]).map((r) => r.style?.animation ?? "").find((a) => a.includes("dejabone-in"));
        window.shown = css === undefined ? [...document.querySelectorAll("*")].some((e) => /svg/.test(getComputedStyle(e, "::after").backgroundImage)) : getComputedStyle(m, "::after").filter !== "opacity(0)";
        await wait(20); m.innerHTML = ${JSON.stringify(DATA)}`, { options });
      await v.go();
      await v.learnt();
      await v.go(60);
      await v.page.waitForTimeout(900);
      assert.equal(await v.page.evaluate(() => window.shown), seen);
      assert.ok(await v.bare());
      assert.deepEqual(v.errors, []);
      await v.close();
    });
  }

  it("without a delay the skeleton still comes in softly, and a wait of a moment has no farewell", async () => {
    const v = await own(here, "soft", `const look = () => +(/[\\d.]+/.exec(getComputedStyle(m, "::after").filter)?.[0] ?? 1);
      m.innerHTML = ${JSON.stringify(B)}; await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame);
      window.first = look(); window.farewell = 0;
      const real = Element.prototype.animate; Element.prototype.animate = function (f, o) { if (o?.pseudoElement === "::after") window.farewell++; return real.call(this, f, o); };
      await wait(W()); window.last = look(); m.innerHTML = ${JSON.stringify(DATA)}`, { options: "{ delay: 0 }" });
    await v.go();
    await v.learnt();
    await v.go(20);
    await v.page.waitForTimeout(700);
    const quick = await v.page.evaluate(() => ({ first, farewell }));
    assert.ok(quick.first < 0.9, JSON.stringify(quick));
    assert.equal(quick.farewell, 0);
    await v.go(600);
    await v.page.waitForTimeout(1_200);
    assert.deepEqual(await v.page.evaluate(() => ({ last, farewell })), { last: 1, farewell: 1 });
    await v.close();
  });

  it("the page's own ::after comes back without counting as a move", async () => {
    const v = await own(here, "own-after", `m.innerHTML = '<style>#t{position:relative;height:400px}#t::after{content:"";position:absolute;top:0;bottom:0;right:0;width:30px;pointer-events:none}</style><div id=t><h2>Title</h2></div>';
      await wait(300); t.insertAdjacentHTML("beforeend", ${JSON.stringify(B)});
      await wait(W()); for (const b of document.querySelectorAll(".bone")) b.remove(); t.insertAdjacentHTML("beforeend", ${JSON.stringify(DATA)})`, { options: "{ reducedMotion: () => true }" });
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(900);
    assert.ok(await v.bars());
    await v.page.waitForTimeout(2_000);
    assert.equal(await v.page.evaluate(() => getComputedStyle(t, "::after").width), "30px");
    assert.equal(await v.page.evaluate(() => window.__cls), 0);
    await v.close();
  });

  // The rest of the page is covered by one layout, whatever part of it lands first and however it comes in.
  for (const [name, css] of [["at once", ""], ["sliding in", "@keyframes up{from{opacity:0;transform:translateY(12px)}}#l>*{animation:up .3s both}"]]) {
    it(`what lands first, ${name}, does not take the skeleton off the rest`, async () => {
      const v = await own(here, `in-turn-${name.replace(" ", "")}`, `m.innerHTML = ${JSON.stringify(B)}; await wait(100);
        m.innerHTML = '<style>${css}</style><div id=n><div class=bone></div></div><div id=l><div class=bone></div></div><p>End</p>';
        await wait(W()); l.innerHTML = ${JSON.stringify(DATA)}; await wait(W()); n.outerHTML = "<h1>Title</h1><div style='height:160px'><p>Figures</p></div>"`);
      await v.go();
      await v.page.waitForTimeout(3_500);
      await v.go(1_000);
      await v.page.waitForTimeout(700);
      assert.ok(await v.bars(), "there is a skeleton");
      await v.page.waitForTimeout(700);
      assert.ok(await v.page.evaluate(() => l.textContent.includes("Real")));
      assert.ok(await v.bars(), "the rest is still covered");
      await v.page.waitForTimeout(1_500);
      assert.ok(await v.bare());
      await v.close();
    });
  }

  it("what comes after a list that is still growing stays covered, and does not move", async () => {
    const v = await own(here, "growing", `const li = (x) => '<p style="height:90px">' + x + '</p>';
      m.innerHTML = '<div id=n><div class=bone></div></div><div id=l><div class=bone></div></div><section id=s><h2>Below</h2><div class=bone></div></section>';
      await wait(W()); l.innerHTML = li("Real one") + li("Real two"); await wait(W());
      l.insertAdjacentHTML("beforeend", li("Real three")); n.innerHTML = "<p>Title</p>"; s.lastChild.outerHTML = "<p>The rest</p>"`);
    await v.go();
    await v.page.waitForTimeout(3_000);
    await v.go(1_000);
    const top = () => v.page.evaluate(() => Math.round(s.getBoundingClientRect().top));
    await v.page.waitForTimeout(700);
    const at = [await top()];
    await v.page.waitForTimeout(900);
    at.push(await top());
    assert.ok(await v.bars());
    assert.ok(await v.page.evaluate(() => l.firstElementChild.checkVisibility({ visibilityProperty: true })), "what landed shows");
    await v.page.waitForTimeout(1_800);
    at.push(await top());
    assert.deepEqual(at, [at[0], at[0], at[0]]);
    assert.ok(await v.bare());
    await v.close();
  });

  it("what comes below a list that is still growing is held at its place in a page that is covered as one", async () => {
    // The box of the title goes with its bar, so it is the page that is remembered.
    const v = await own(here, "early", `const li = (x) => '<p style="height:90px">' + x + '</p>';
      m.innerHTML = ${JSON.stringify(B)}; await wait(100);
      m.innerHTML = '<div><div id=n><div class=bone></div></div><div id=l><div class=bone></div></div><h2 id=b>Below</h2></div>';
      await wait(W()); l.innerHTML = li("Real one") + li("Real two"); await wait(W());
      l.innerHTML = li("Real one") + li("Real two") + li("Real three"); n.outerHTML = "<h1>Title</h1>"`);
    await v.go();
    await v.page.waitForTimeout(3_000);
    await v.go(1_000);
    await v.page.waitForTimeout(1_700);
    const seen = () => v.page.evaluate(() => [Math.round(b.getBoundingClientRect().top), b.checkVisibility({ visibilityProperty: true })]);
    assert.ok(await v.bars());
    const then = await seen();
    await v.page.waitForTimeout(1_800);
    assert.deepEqual(then, await seen());
    assert.ok(then[1]);
    assert.ok(await v.bare());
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

  it("a list that ended above the window's end is not carried on, and one the window cut is", async () => {
    // Its own height, a page's (the window's), and the whole page as one: each knows its end in another way.
    const row = (i) => `<p style="height:40px;margin:0 0 10px">Row ${i}, about like the others</p>`;
    for (const [name, style, wrap] of [["own", "padding-bottom:120px"], ["tall", "min-height:95vh"], ["page", "min-height:95vh", true]]) {
      for (const [rows, tall] of [[8, 700], [60, 700]]) {
        const list = Array.from({ length: rows }, (_, i) => row(i)).join("");
        const v = await own(here, `ends-${name}-${rows}`, `
          const show = (x) => { ${wrap ? `m.innerHTML = '<section style="${style}">' + x + '</section>'` : `m.style.cssText = "${style}"; m.innerHTML = x`} };
          show(${JSON.stringify(B)}); await wait(W()); show(${JSON.stringify(list)})`);
        await v.go();
        await v.learnt();
        await v.page.setViewportSize({ width: 1000, height: tall + 300 });
        await v.go(1_500);
        await v.page.waitForTimeout(700);
        const { bars } = await v.picture();
        assert.ok(rows === 8 ? bars.length === 8 : bars.length > 18, `${name}: ${bars.length} shapes for ${rows} rows`);
        await v.close();
      }
    }
  });

  // Boxes are found by their number among their siblings, and a card above changes the number.
  for (const [name, read] of [["", ""], [", also where the app reads the layout itself", "m.offsetHeight;"]]) {
    it(`what still waits does not blink when something lands above it${name}`, async () => {
      const v = await own(here, `blink${read.length}`, `
        const text = "<p>Real text number one</p><p>Real text number two</p>";
        m.innerHTML = '<section id=a>${B}</section><section id=z>${B}</section>';
        await wait(W() * .6); a.innerHTML = text;
        const card = document.createElement("div"); card.innerHTML = "<h1>A notice</h1>"; m.prepend(card); ${read}
        await wait(W() * .4); z.innerHTML = text; window.over = true`);
      await v.page.addInitScript(() => {
        window.seen = [];
        const look = () => {
          const z = document.querySelector("#z");
          const css = z && getComputedStyle(z, "::after");
          if (z && !window.over) window.seen.push(css.backgroundImage.startsWith("url") ? Number(css.opacity) * Number(/opacity\((.+)\)/.exec(css.filter)?.[1] ?? 1) : 0);
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      });
      await v.go();
      await v.learnt();
      await v.go(2_000);
      await v.page.waitForTimeout(2_600);
      const seen = await v.page.evaluate(() => window.seen);
      const from = seen.indexOf(1);
      assert.ok(from > 0 && seen.length - from > 40, `${from} of ${seen.length}`);
      // One look may fall between the app's change and our answer to it, in the same frame: that is never painted.
      const less = seen.slice(from).filter((o) => o < 1);
      assert.ok(less.length <= 1, `${less.length} frames without all of it`);
      await v.close();
    });
  }

  // A dashboard: cards that stay, with a title and a control, below a part that only data brings.
  for (const [name, options] of [["", ""], [", also where the title changes with the data", "count"]]) {
    it(`cards that stay below a part only data brings are where they will be, with nothing drawn across them${name}`, async () => {
      const v = await own(here, `dashboard${options}`, `
        const card = (id, title, body, tall) => '<section class=k id=' + id + '><header><b>' + title + '</b><i></i><button>By route</button><button>All</button></header><div style="padding:16px">' + body + '</div></section>';
        const bars = ${JSON.stringify(B)}, rows = (n) => Array.from({ length: n }, (_, i) => '<p>Row number ' + i + ' of this card</p>').join("");
        const tiles = (x) => '<div class=g>' + [1, 2, 3].map((i) => '<section class=k style="padding:16px"><small>Figure ' + i + '</small><div>' + x + '</div></section>').join("") + '</div>';
        const n = ${JSON.stringify(options)} ? " (12)" : "";
        m.innerHTML = tiles("<div class=bone style='width:60px'></div>") + '<section class=k id=w><div style="padding:16px">' + bars + '</div></section>' + card("e", "Server errors", bars) + '<div class=g>' + card("x", "Slow routes", bars) + card("y", "Active now", bars) + '</div>';
        await wait(W());
        m.innerHTML = tiles("<p>42</p>") + '<h2>Trends</h2><div class=g>' + [1, 2, 3].map((i) => '<figure><p>Chart ' + i + '</p><canvas style="width:100%;height:150px;background:#def"></canvas></figure>').join("") + '</div>' + card("e", "Server errors" + n, rows(4)) + '<div class=g>' + card("x", "Slow routes" + n, rows(2)) + card("y", "Active now" + n, rows(2)) + '</div>'`, {
        head: "<style>.k{border:1px solid #ccc;border-radius:8px;background:#fff;margin:0 0 16px}.g{display:flex;gap:16px}.g>*{flex:1;min-width:0}.g figure{margin:0 0 16px}header{display:flex;gap:8px;padding:12px 16px;border-bottom:1px solid #ccc}i{flex:1}</style>",
        context: { viewport: { width: 1000, height: 900 } },
      });
      await v.go();
      await v.learnt();
      await v.go(1_500);
      await v.page.waitForTimeout(800);
      const at = () => v.page.evaluate(() => ["#e", "#x", "#y"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; }));
      const shapes = await drawn(v.page);
      assert.ok(shapes.length > 12, `${shapes.length} shapes`);
      const waits = await at();
      if (process.env.SHOT) await v.page.screenshot({ path: `${process.env.SHOT}${options}.png` });
      const edges = await v.page.evaluate(() => [...document.querySelectorAll("#e,#x,#y")].flatMap((c) => [c.getBoundingClientRect(), c.firstElementChild.getBoundingClientRect()]).map((r) => ({ l: r.left, r: r.right, t: r.top, b: r.bottom })));
      await v.page.waitForTimeout(1_800);
      assert.deepEqual(waits, await at(), "the cards stand still when the data comes");
      for (const e of edges) for (const s of shapes) {
        const across = s.x < e.r && s.x + s.w > e.l && [e.t, e.b].some((y) => s.y < y - 1 && s.y + s.h > y + 1);
        assert.ok(!across, `a shape at ${JSON.stringify(s)} lies across the edge of a card at ${JSON.stringify(e)}`);
      }
      const words = await v.page.evaluate(real);
      for (const s of shapes) assert.ok(words.some((w) => Math.abs(w.x - s.x) <= 2 && Math.abs(w.y - s.y) <= 2), `nothing came where ${JSON.stringify(s)} was drawn`);
      assert.ok(await v.bare());
      assert.deepEqual(v.errors, []);
      await v.close();
    });
  }

  it("a label that only makes way for an icon is where it was: its page is drawn", async () => {
    const tile = (i, icon, x) => `<section class=k>${icon}<div><small>Figure number ${i}</small><div>${x}</div></div></section>`;
    const tiles = (icon, x) => `<div class=g>${[1, 2, 3].map((i) => tile(i, icon, x)).join("")}</div>`;
    const v = await own(here, "icons", `
      m.innerHTML = ${JSON.stringify(`${tiles("", "<div class=bone style='width:60px'></div>")}<section class=k><div>${B}</div></section>`)};
      await wait(W());
      m.innerHTML = ${JSON.stringify(`${tiles("<span class=i></span>", "<b>42</b>")}<section class=k><div>${[1, 2, 3].map((i) => `<p>Row number ${i}</p>`).join("")}</div></section>`)}`, {
      head: "<style>.k{border:1px solid #ccc;border-radius:8px;background:#fff;margin:0 0 16px;padding:16px;display:flex;gap:16px}.g{display:flex;gap:16px}.g>*{flex:1}.i{width:38px;height:38px;border-radius:8px;background:#def}</style>",
    });
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(800);
    const shapes = await drawn(v.page);
    await v.page.waitForTimeout(1_800);
    const figures = await v.page.evaluate(() => [...document.querySelectorAll(".k b")].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, w: r.width, t: r.top, b: r.bottom }; }));
    for (const f of figures) assert.ok(shapes.some((s) => Math.abs(s.x - f.l) <= 2 && Math.abs(s.w - f.w) <= 2 && s.y < f.b && s.y + s.h > f.t), `the figure at ${JSON.stringify(f)} is not drawn as it was: ${JSON.stringify(shapes)}`);
    assert.deepEqual(v.errors, []);
    await v.close();
  });

  it("where a page cannot be put in its place, no part of it is drawn in the card of another part", async () => {
    // Started late, the page is on screen already and is not moved: then its cards are not where they were remembered.
    const card = (id, body) => `<section class=k id=${id}><header><b>Title of ${id}</b><button>By route</button></header><div>${body}</div></section>`;
    const rows = (of) => Array.from({ length: 5 }, (_, i) => `<p>Row ${i} of ${of}</p>`).join("");
    const v = await own(here, "late-dashboard", `
      m.innerHTML = ${JSON.stringify(`<section class=k id=w>${B}</section>${card("e", B)}${card("x", B)}`)};
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); await wait(50);
      const { dejabone } = await import("/dejabone.js"); dejabone(); await wait(W());
      m.innerHTML = ${JSON.stringify(`<h1>Trends</h1><p>${"Words that fill the page. ".repeat(70)}</p>${card("e", rows("e"))}${card("x", rows("x"))}`)}`, {
      lib: "none", head: "<style>.k{border:1px solid #ccc;border-radius:8px;background:#fff;margin:0 0 16px;padding:16px}header{display:flex;gap:8px;justify-content:space-between}</style>",
    });
    await v.go();
    await v.learnt();
    await v.go(1_500);
    await v.page.waitForTimeout(900);
    const shapes = await drawn(v.page);
    const cards = await v.page.evaluate(() => [...document.querySelectorAll("#e,#x")].map((c) => [c, c.lastElementChild].map((x) => { const r = x.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; })));
    for (const s of shapes) for (const [c, body] of cards) {
      const inIt = s.x < c.r && s.x + s.w > c.l && s.y < c.b && s.y + s.h > c.t;
      assert.ok(!inIt || (s.y >= body.t - 1 && s.y + s.h <= body.b + 1), `${JSON.stringify(s)} is drawn over the card at ${JSON.stringify(c)}`);
    }
    assert.ok(await v.page.evaluate(() => [...document.querySelectorAll("#w .bone")].every((b) => getComputedStyle(b).visibility === "visible")), "the page's own placeholders show");
    await v.page.waitForTimeout(1_300);
    assert.ok(await v.bare());
    assert.deepEqual(v.errors, []);
    await v.close();
  });
});
