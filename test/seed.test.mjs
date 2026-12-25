// First visits: shapes that come with the app, at window widths nobody captured.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, test } from "node:test";
import { promisify } from "node:util";
import { build } from "esbuild";
import { chromium } from "playwright";
import { bare, drawn, open, real } from "./browser.mjs";

const { outputFiles } = await build({ stdin: { contents: 'export * from "./src/core.ts"; export { foretold, squeeze, thin, widths } from "./cli/capture.mjs";', resolveDir: "." }, bundle: true, write: false, format: "esm", platform: "node" });
const { best, blend, expand, foretold, pack, squeeze, thin, unpack, valid, widths } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);

// A page with a menu of 200, a column that takes the rest, and, from 900 on, a third one of 240.
const page = (w, rows = 6) => [
  [0, 16, 20, 120, 10, 4],
  ...Array.from({ length: rows }, (_, i) => [[1, 216, 20 + i * 90, (w >= 900 ? w - 256 : w) - 232, 80, 8], [0, 232, 40 + i * 90, 140 + (i % 3) * 20, 10, 4], [0, (w >= 900 ? w - 256 : w) - 96, 40 + i * 90, 64, 24, 6]]).flat(),
  ...(w >= 900 ? [[0, w - 240, 20, 224, 160, 8]] : []),
];
const layout = (w, over = {}) => ({ k: "k", u: "a.b", s: "1", e: "16px", w, h: 600, c: 600, t: 0, z: "", b: pack(page(w)), f: "|0|#fff~~", x: "~", ...over });
const ask = (w, over = {}) => ({ k: "k", u: "a.b", s: () => "1", e: "16px", w, x: "~", ...over });

test("between two widths every shape stands where the page will have it", () => {
  const all = [400, 640, 899, 900, 1200].map((w) => layout(w));
  for (let w = 401; w < 1200; w += 7) {
    const said = best(all, ask(w));
    assert.ok(Math.abs(said.w - w) <= 1);
    for (const [i, b] of unpack(said.b).entries()) for (let k = 0; k < 6; k++) assert.ok(Math.abs(b[k] - page(w)[i][k]) <= 1, `at ${w}, shape ${i}`);
  }
});

test("across a turning point what is on both sides still moves, the rest stays", () => {
  const at = unpack(blend([layout(880), layout(920)], layout(880), 890, "~").b);
  assert.equal(at.length, page(880).length);
  assert.deepEqual(at[0], page(880)[0]);
  // Another page, other data, or another step is no partner; nor is a width far away.
  for (const other of [{ u: "a.c" }, { e: "20px" }, { x: "tab~" }, { t: 9 }]) assert.equal(blend([layout(880), layout(920, other)], layout(880), 890, "~").w, 880);
  assert.equal(blend([layout(400, { t: 5 }), layout(1600, { t: 5 })], layout(400, { t: 5 }), 420, "~").w, 400);
  assert.equal(best([layout(400)], ask(1_200)), undefined, "a phone says nothing about a monitor");
});

test("a scrollbar never puts a window on the wrong side of a turning point", () => {
  // The page turns at a window of 900. A scrollbar takes 15 of the container, on either machine.
  const seen = (v, bar) => {
    const w = v - bar;
    // What the page looks like is decided by the window, how wide it is by the container.
    const three = v >= 900;
    const col = three ? w - 256 : w;
    return layout(w, { v, b: pack([[0, 16, 20, 120, 10, 4], ...Array.from({ length: 6 }, (_, i) => [[0, 232, 40 + i * 90, 140, 10, 4], [0, col - 96, 40 + i * 90, 64, 24, 6]]).flat(), ...(three ? [[0, w - 240, 20, 224, 160, 8]] : [])]) });
  };
  for (const [shipped, visitor] of [[15, 0], [0, 15], [15, 15], [0, 0]]) {
    const all = [400, 640, 899, 900, 1200, 1280].map((v) => seen(v, shipped));
    for (const v of [640, 885, 890, 899, 900, 905, 914, 1000, 1200, 1280]) {
      const said = best(all, ask(v - visitor, { v }));
      const real = seen(v, visitor);
      assert.equal(unpack(said.b).length, unpack(real.b).length, `${v}, shipped with ${shipped}, seen with ${visitor}`);
      for (const [i, b] of unpack(said.b).entries()) for (let k = 0; k < 6; k++) assert.ok(Math.abs(b[k] - unpack(real.b)[i][k]) <= 1, `${v}, shape ${i}: ${b} is not ${unpack(real.b)[i]}`);
    }
  }
});

test("what this browser has seen itself comes before what was shipped", () => {
  const own = layout(1000, { t: 20_000 });
  assert.equal(best([own, layout(1000)], ask(1000)).t, 20_000);
  assert.equal(best([own, layout(1010)], ask(1010)).t, 20_000, "a few pixels make no difference");
  assert.equal(best([own, layout(1120)], ask(1120)).t, 0, "a hundred do");
});

test("what is written is read back exactly, only when it is asked for", () => {
  const all = [layout(400), layout(640), layout(899, { m: 12.5 }), layout(900, { x: undefined, l: 1 }), layout(500, { u: "a.c", g: "4px 8px" })];
  const text = JSON.stringify(squeeze(all));
  const back = expand(JSON.parse(text));
  const plain = (l) => Object.fromEntries(Object.entries(l).filter(([k, v]) => v != null && k !== "z" && k !== "t").sort());
  assert.deepEqual(back.map(plain).sort((a, b) => a.w - b.w), all.map(plain).sort((a, b) => a.w - b.w));
  assert.ok(text.length < JSON.stringify(all).length * 0.75, `${text.length} of ${JSON.stringify(all).length}`);
  // What `memory()` answers is a seed as well.
  assert.deepEqual(expand(all.slice(0, 2)).map((l) => l.b), all.slice(0, 2).map((l) => l.b));
  const began = performance.now();
  const many = expand(Array.from({ length: 300 }, () => JSON.parse(text)).flat());
  assert.ok(performance.now() - began < 25, "a thousand and more cost nothing until one is needed");
  assert.equal(unpack(many.at(-1).b).length > 5, true);
});

test("turning points are found, and nothing is kept that the rest can say", async () => {
  const looked = [];
  const seed = await widths(async (w) => { looked.push(w); return { layouts: [layout(w)], edges: [900, 5_000] }; });
  assert.ok(looked.includes(899) && looked.includes(900), "both sides of what the stylesheet declares");
  assert.ok(looked.length <= 32);
  assert.ok(seed.length < 14, `${seed.length} kept`);
  for (let w = 320; w <= 2560; w += 13) assert.equal(foretold(seed, [layout(w)], 1), 1, `at ${w}`);
  assert.deepEqual(thin([layout(400), layout(400)]).length, 1);
  assert.deepEqual(await widths(async () => ({ layouts: [], edges: [] })), []);
});

test("only what this library can have written is believed", () => {
  const good = layout(400, { t: 5, g: "0px -4.5px" });
  assert.ok(valid(good));
  for (const bad of [{ g: "0;}" }, { g: "1px 2px;x" }, { h: 1e9 }, { h: -1 }, { w: 0 }, { w: "9" }, { h: Number.NaN }, { m: 1e8 }, { x: 5 }, { f: {} }, { p: [] }, { b: null }]) assert.ok(!valid({ ...good, ...bad }), JSON.stringify(bad));
});

// ------------------------------------------------------------ the command itself

const here = await open();
const temp = mkdtempSync(join(tmpdir(), "dejabone-test-"));
const css = `*{box-sizing:border-box}body{margin:0;font:16px/1.5 sans-serif}header{padding:16px 24px;border-bottom:1px solid #ccc}main{display:grid;grid-template-columns:200px 1fr;gap:24px;padding:24px}
  .c{border:1px solid #ccc;border-radius:8px;padding:16px;margin:0 0 12px;display:flex;justify-content:space-between}.c b{flex:none}aside,nav{background:#eee;padding:16px;border-radius:8px}aside{display:none}
  @media (min-width:950px){main{grid-template-columns:200px 1fr 260px}aside{display:block}}@media (max-width:640px){main{grid-template-columns:1fr}nav{display:none}}`;
const html = (lib, rows = 6) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">${lib}<style>${css}</style><header>Shop</header><div id="app"></div><script type="module">
  if (location.pathname.includes("private") && !document.cookie.includes("in=1")) throw document.body.append("Please sign in");
  app.innerHTML = '<div id="page"><div class="bone"></div></div>';
  setTimeout(() => { page.innerHTML = '<main><nav>Menu</nav><section>' + Array.from({ length: ${rows} }, (_, i) => '<div class="c"><span>Order number ' + (i + 1) + '</span><b>Open</b></div>').join("") + '</section><aside>Totals</aside></main>'; }, Number(sessionStorage.w ?? 60));</script>`;
const plain = '<script src="/dejabone.head.js"></script>';
for (const p of ["/orders.html", "/private.html"]) here.serve(p, html(plain));
here.serve("/bare.html", html(""));
here.serve("/still.html", `<!doctype html>${plain}<p>Nothing loads here</p>`);
const run = promisify(execFile);
// Playwright's own browser has no sandbox on newer Ubuntus, and Playwright starts it without one too.
const command = (...args) => run(process.execPath, [join(process.cwd(), "dist/cli.js"), "--no-sandbox", ...args], { cwd: temp, env: { ...process.env, CHROME_PATH: chromium.executablePath(), HTTPS_PROXY: "", HTTP_PROXY: "" } });
after(async () => {
  await here.close();
  rmSync(temp, { recursive: true, force: true });
});

describe("the command", { concurrency: 3 }, () => {
  test("one command, and the very first visit is drawn at any width", { timeout: 90_000 }, async (t) => {
    const { stdout } = await command(`${here.base}/orders.html`, "--out", "public/dejabone.js", "--script");
    t.diagnostic(stdout.trim().replace(/\s+/g, " "));
    here.serve("/shipped.js", readFileSync(join(temp, "public/dejabone.js"), "utf8"));
    here.serve("/orders.html", html('<script src="/shipped.js"></script>'));
    await Promise.all([337, 390, 611, 640, 641, 777, 949, 950, 1111, 1280, 1433, 1850].map(async (width) => {
      const context = await here.browser.newContext({ viewport: { width, height: 800 } });
      const p = await context.newPage();
      const said = [];
      p.on("pageerror", (e) => said.push(e.message));
      await p.addInitScript(() => { sessionStorage.w = 3_000; });
      await p.goto(`${here.base}/orders.html`);
      await p.waitForSelector("#page .bone", { state: "attached" });
      await p.waitForTimeout(1_200);
      const shapes = await drawn(p);
      assert.ok(shapes.length >= 12, `${shapes.length} shapes at ${width}`);
      await p.waitForSelector("#page main");
      await p.waitForTimeout(1_000);
      const boxes = await p.evaluate(real);
      const missed = shapes.filter((s) => !boxes.some((b) => ["x", "y", "w", "h"].every((k) => Math.abs(b[k] - s[k]) <= 2.01)));
      assert.deepEqual(missed, [], `at ${width}`);
      assert.ok(await p.evaluate(bare));
      assert.deepEqual(said, []);
      await context.close();
    }));
  });

  test("a module to import, shapes only, and clear words when it cannot work", { timeout: 60_000 }, async () => {
    // Nothing waits here, but the window before the page has drawn is worth knowing too.
    await command(`${here.base}/still.html`, "--widths", "390", "--out", "shapes.json");
    assert.deepEqual(expand(JSON.parse(readFileSync(join(temp, "shapes.json"), "utf8"))).map((l) => l.k), ["@"]);
    await command(`${here.base}/orders.html`, "--widths", "390");
    assert.match(readFileSync(join(temp, "dejabone.seed.js"), "utf8"), /import { dejabone } from "dejabone";\ndejabone\({ seed: \[{/);
    await command(`${here.base}/bare.html`, "--widths", "390").then(() => assert.fail(), (e) => assert.match(e.stderr, /Is dejabone imported/));
    await command("http://127.0.0.1:9/").then(() => assert.fail(), (e) => assert.match(e.stderr, /cannot be opened/));
    await command("nonsense").then(() => assert.fail(), (e) => assert.match(e.stderr, /not an address/));
    await command(`${here.base}/`, "--widths", "abc").then(() => assert.fail(), (e) => assert.match(e.stderr, /--widths/));
    await command(`${here.base}/`, "--chrome", "/nowhere").then(() => assert.fail(), (e) => assert.match(e.stderr, /dejabone: /));
    // A browser that dies tells why in its first lines; the last is the end of a stack.
    for (const [says, clear] of [["[1:1:FATAL:zygote.cc(1)] No usable sandbox! If you are running", /--no-sandbox/], ["[1:1:FATAL:x.cc(2)] Out of memory", /at once: Out of memory/]]) {
      const dying = join(temp, "dying.sh");
      writeFileSync(dying, `#!/bin/sh\necho "${says}" >&2\necho "#0 0x5581" >&2\necho "[end of stack trace]" >&2\nexit 1\n`, { mode: 0o755 });
      await command(`${here.base}/`, "--chrome", dying).then(() => assert.fail(), (e) => assert.match(e.stderr, clear));
    }
    assert.match((await command("--help")).stdout, /--login/);
  });
});

test("pages behind a sign-in are learnt as the one who signed in", { timeout: 60_000 }, async () => {
  const { outputFiles: [{ contents }] } = await build({ stdin: { contents: 'export { visit } from "./cli/capture.mjs"; export { launch } from "./cli/chrome.mjs";', resolveDir: "." }, bundle: true, write: false, format: "esm", platform: "node" });
  const { visit, launch } = await import(`data:text/javascript;base64,${Buffer.from(contents).toString("base64")}`);
  const chrome = await launch(chromium.executablePath(), { sandbox: false });
  try {
    const url = `${here.base}/private.html`;
    assert.deepEqual((await visit(chrome, url, 1280, { patience: 2_500 })).layouts.filter((l) => l.k !== "@"), []);
    const login = { cookies: [{ name: "in", value: "1", domain: "127.0.0.1", path: "/" }], origin: here.base, stored: [["token", "x"]] };
    assert.ok((await visit(chrome, url, 1280, { login })).layouts.some((l) => l.k !== "@" && l.b.length > 60));
  } finally {
    await chrome.close();
  }
});
