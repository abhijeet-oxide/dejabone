// What is stored, what is chosen, what is thrown away. No browser.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";

const { outputFiles } = await build({ stdin: { contents: 'export * from "./core.ts"; export { outline } from "./draw.ts";', resolveDir: "src" }, bundle: true, write: false, format: "esm" });
const { align, alike, best, crosses, squeeze, distance, extend, hash, journey, MAX_CHARS, outline, overlap, pack, remember, sketch, tidy, trim, typical, unpack, urlKey } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
const { dejabone, forget } = await import("../dist/index.js");

const table = (rows, y0 = 0) => Array.from({ length: rows }, (_, i) => [
  [0, 16, y0 + i * 48, 40, 40, 20],
  [0, 72, y0 + i * 48 + 8, 120 + (i % 3) * 20, 9, 4],
  [0, 400, y0 + i * 48 + 8, 64, 24, 12],
]).flat();
const layout = (over = {}) => ({ k: "k", u: urlKey("/a/b", ""), s: "3", e: "16px", w: 1000, h: 300, c: 300, t: 100, b: pack(table(2)), z: sketch(table(2)), x: "~", ...over });
const cards = (n) => Array.from({ length: n }, (_, i) => [[1, 16, i * 90, 900, 80, 8], [0, 32, i * 90 + 20, 200, 10, 4]]).flat();
const drawn = (bones, over) => layout({ b: pack(bones), z: sketch(bones), ...over });
const wait = (over = {}) => ({ k: "k", u: urlKey("/a/b", ""), s: () => "3", e: "16px", w: 1000, x: "~", ...over });

test("a layout survives storage exactly, and a table costs a few characters a row", () => {
  const bones = table(50);
  assert.deepEqual(unpack(pack(bones)), bones);
  assert.deepEqual(unpack(""), []);
  assert.ok(pack(bones).length / 50 < 60, `${pack(bones).length / 50} characters a row`);
});

test("the same address wins, then another query, then a similar page", () => {
  const at = (p, q = "") => urlKey(p, q);
  assert.equal(distance(at("/shop/products/mug"), at("/shop/products/mug")), 0);
  assert.equal(distance(at("/shop/products/mug", "?tab=a"), at("/shop/products/mug")), 1);
  assert.equal(distance(at("/shop/products/mug"), at("/shop/products/lamp")), 2);
  assert.equal(distance(at("/shop/products"), at("/shop/products/lamp")), Infinity, "a list is not a detail page");
  assert.equal(distance(at("/shop/products"), at("/blog/products")), Infinity, "another section is another page");

  const own = layout({ u: at("/shop/products/mug") });
  const other = layout({ u: at("/shop/products/lamp") });
  const pick = (all, path, sig = "3", w = 1000) => best(all, wait({ u: at(path), s: () => sig, w }));
  assert.equal(pick([other, own], "/shop/products/mug"), own);
  assert.equal(pick([other], "/shop/products/mug"), other, "a page never seen borrows from one like it");
  assert.equal(pick([other], "/shop/products/mug", "9"), undefined, "but only when both wait the same way");
});

test("a layout for another width, text size or container is not used", () => {
  const all = [layout()];
  const u = urlKey("/a/b", "");
  const pick = (k, e, w) => best(all, wait({ k, u, e, w }));
  assert.ok(pick("k", "16px", 1100), "a little narrower still helps");
  assert.equal(pick("k", "16px", 600), undefined);
  assert.equal(pick("k", "18px", 1000), undefined);
  assert.equal(pick("x", "16px", 1000), undefined);
  assert.equal(best([layout({ p: "parent" })], wait()), undefined, "a card's place is not a region");
});

test("the store empties itself: old layouts go, and the least recently used go first", () => {
  assert.deepEqual(trim([layout({ t: 60 }), layout({ t: 99 })], 100).map((l) => l.t), [99]);
  const many = Array.from({ length: 2000 }, (_, i) => layout({ k: `k${i}`, t: 80 + (i % 20) }));
  const kept = trim(many, 100);
  assert.ok(JSON.stringify(kept).length <= MAX_CHARS);
  assert.ok(kept.length > 100, "and it keeps what fits");
  const gone = many.filter((l) => !kept.includes(l));
  assert.ok(Math.max(...gone.map((l) => l.t)) <= Math.min(...kept.map((l) => l.t)), "the oldest went first");
});

test("a row that is gone closes, the rows after it glide, and the shape can be interpolated", () => {
  const from = table(4);
  const [a, b] = journey(from, table(2));
  assert.equal(a.length, b.length);
  assert.equal(a.length, from.length);
  const commands = (bones) => outline(bones).replace(/-?[\d.]+(e-?\d+)?/g, "");
  assert.equal(commands(a), commands(b), "the same commands on both sides, or the browser jumps");
  assert.equal(b.filter((x) => x[4] === 0).length, 6, "two rows of three bars closed");
  const [, down] = journey(from, table(4, 30));
  assert.deepEqual(down.map((x) => x[2]), a.map((_, i) => journey(from, table(4, 30))[0][i][2] + 30), "every bar moved by the same 30 px");
});

test("the row that closes is the one that is gone, not the last one", () => {
  const rows = table(3);
  const without = [...rows.slice(0, 3), ...table(3).slice(6).map((b) => [b[0], b[1], b[2] - 48, b[3], b[4], b[5]])];
  const [a, b] = journey(rows, without);
  const closed = a.filter((_, i) => b[i][4] === 0).map((x) => Math.floor(x[2] / 48));
  assert.deepEqual([...new Set(closed)], [1]);
});

test("what closes above the first row that stays never leaves the list", () => {
  const rows = table(3, 100);
  const last = rows.slice(6).map((b) => [b[0], b[1], b[2] - 96, b[3], b[4], b[5]]);
  const [, b] = journey(rows, last);
  assert.ok(Math.min(...b.map((x) => x[2])) >= 100, "a closing row must not fly over what is above the list");
});

test("two lists are paired in order", () => {
  const like = (x, y) => (x === y ? 1 : 0);
  assert.deepEqual(align([..."abcd"], [..."acde"], like), [["a", "a"], ["b", undefined], ["c", "c"], ["d", "d"], [undefined, "e"]]);
});

test("on a server it does nothing, and does not throw", () => {
  assert.doesNotThrow(() => {
    dejabone().stop();
    forget();
  });
});

test("a page never seen gets the most typical one of its kind, not the odd one out", () => {
  const at = (n) => ({ u: urlKey(`/item/${n}`, "") });
  const usual = [cards(6), cards(5), cards(6)].map((b, i) => drawn(b, at(i)));
  const odd = drawn(cards(1), at("odd"));
  assert.equal(overlap(cards(3), cards(3)), 1);
  assert.equal(overlap(cards(1), table(1, 500)), 0);
  const all = [odd, ...usual];
  // What "typical" promises: no other of them agrees more with the rest.
  const agrees = (l) => all.filter((o) => o !== l).reduce((n, o) => n + overlap(unpack(l.b), unpack(o.b)), 0);
  const found = best(all, wait(at("new")));
  assert.equal(agrees(found), Math.max(...all.map(agrees)));
  assert.notEqual(found, odd, "though it was the last one seen");
  assert.equal(typical([odd]), odd, "one is better than none");
});

test("a site section never seen is only guessed at for a bar or two", () => {
  const all = [layout({ s: "1", u: urlKey("/orders", "") })];
  const at = (s) => best(all, wait({ u: urlKey("/people", ""), s: () => s }));
  assert.equal(at("1"), all[0]);
  assert.equal(best([layout({ s: "9", u: urlKey("/orders", "") })], wait({ u: urlKey("/people", ""), s: () => "9" })), undefined, "a placeholder somebody drew says more");
});

test("two structures at one address are told apart by what led to them", () => {
  const [one, two] = [drawn(table(3)), drawn(cards(4))];
  const v = (l) => hash(l.z);
  let all = remember([], one, "~");
  all = remember(all, two, `next~${v(one)}`);
  all = remember(all, one, `back~${v(two)}`);
  assert.equal(all.length, 2);
  const pick = (x) => best(all, wait({ x })).b;
  assert.equal(pick("~"), one.b);
  assert.equal(pick(`next~${v(one)}`), two.b);
  assert.equal(pick(`back~${v(two)}`), one.b);
  assert.equal(pick("next~"), two.b, "the click says more than what was there");
});

test("a poorer page must come twice, a richer one once, and more of the same at once", () => {
  const [good, error] = [drawn(cards(6)), drawn([[0, 0, 0, 300, 20, 4]])];
  const pick = (all) => best(all, wait()).b;
  const once = remember(remember([], good, "~"), error, "~");
  assert.equal(pick(once), good.b);
  assert.equal(remember(once, good, "~").length, 1, "and is forgotten when the page is back");
  const twice = remember(once, error, "~");
  assert.equal(pick(twice), error.b);
  assert.equal(pick(remember(twice, good, "~")), good.b);
  const longer = drawn(cards(9));
  assert.equal(pick(remember(once, longer, "~")), longer.b);
});

test("ten thousand products neither fill the store nor push the other pages out", () => {
  const pages = ["/", "/inbox", "/people"].map((p, i) => drawn([table(4), cards(3), [...cards(1), ...table(3, 200)]][i], { k: "main", u: urlKey(p, "") }));
  let all = pages.reduce((sum, l) => remember(sum, l, "~"), []);
  for (let i = 0; i < 10_000; i++) all = trim(remember(all, drawn(cards(4 + (i % 3)), { k: "main", u: urlKey(`/product/a-thing-${i}`, "") }), "~"), 100);
  for (const p of pages) assert.ok(all.some((l) => l.u === p.u && l.b === p.b));
  assert.ok(all.length < 12, `${all.length} layouts`);
  assert.ok(JSON.stringify(all).length < 4_000, `${JSON.stringify(all).length} characters`);
  assert.ok(best(all, wait({ k: "main", u: urlKey("/product/never-seen", "") })), "and the next one has a skeleton");
});

test("rows go on past what was stored, in step, and cheaply however far", () => {
  const stored = table(12).slice(0, -2); // the window's end cut the last row
  const more = extend(stored, 4_000);
  const text = (b) => b.slice(0, 6).join();
  assert.deepEqual(more.slice(0, 33).map(text).sort(), table(11).map(text).sort());
  const rows = [...new Set(more.filter((b) => b[1] === 16).map((b) => b[2]))].sort((a, b) => a - b);
  assert.ok(rows.at(-1) > 3_900);
  assert.ok(rows.every((y, i) => !i || y - rows[i - 1] === 48));
  const far = extend(stored, 481_000, 480_000);
  assert.ok(far.length < 200 && far.some((b) => b[2] > 480_900));
  const none = [[0, 0, 0, 300, 20, 4], [0, 0, 40, 100, 10, 4]];
  assert.equal(extend(none, 4_000), none, "nothing repeats, so nothing is made up");
});

test("alike is about columns, not about rows or words", () => {
  assert.ok(alike(sketch(table(3)), sketch(table(30, 7))));
  assert.ok(!alike(sketch(table(3)), sketch(cards(3))));
});

test("two cards cross when they share room and neither holds the other", () => {
  const card = [1, 0, 0, 400, 200, 8];
  assert.equal(crosses(card, [1, 0, 150, 400, 200, 8]), true, "one card over the edge of another");
  assert.equal(crosses(card, [1, 20, 20, 100, 60, 8]), false, "a card inside another");
  assert.equal(crosses([1, 20, 20, 100, 60, 8], card), false);
  assert.equal(crosses(card, [1, 0, 200, 400, 100, 8]), false, "one under the other");
  assert.equal(crosses(card, [1, 400, 0, 100, 200, 8]), false, "side by side");
});

test("bars moved closer in a narrower box do not run into each other", () => {
  const was = [[0, 0, 10, 290, 10, 4], [0, 300, 10, 290, 10, 4], [0, 700, 40, 300, 10, 4], [1, 0, 0, 1000, 100, 8]];
  const now = was.map(([k, x, y, w, h, r]) => [k, Math.round(x * 0.9), y, k ? w * 0.9 : w, h, r]);
  const out = squeeze(was, now, 1000, 900);
  assert.ok(out[0][1] + out[0][3] < out[1][1], "the first bar ends before the second");
  assert.equal(out[1][3], 290, "a bar with room keeps its width");
  assert.ok(out[2][1] + out[2][3] <= 900, "a bar ends inside the box");
  assert.equal(out[3][3], 900, "cards are left as they are");
});

test("texts next to each other are one clean shape, and what is no text keeps its distance", () => {
  // "3 unique (3 fixable)": a bold figure, small print, a bold bracket, each at its own height.
  assert.deepEqual(tidy([[0, 100, 20, 8, 10, 4], [0, 112, 22, 40, 8, 4], [0, 155, 20, 12, 10, 4]]), [[0, 100, 22, 67, 8, 4]], "one line of words is one bar, as high as most of it");
  // A label and its tag.
  const apart = tidy([[0, 0, 26, 80, 9, 4], [0, 81, 20, 50, 22, 6]]);
  assert.deepEqual(apart.sort((a, b) => a[1] - b[1]), [[0, 0, 26, 77, 9, 4], [0, 81, 20, 50, 22, 6]], "a tag keeps its own shape, and the words end before it");
  // A title with small print right under it.
  const [title, print] = tidy([[0, 0, 0, 120, 17, 4], [0, 0, 18, 200, 9, 4]]);
  assert.ok(print[2] - title[2] - title[4] >= 2, "a line under another one is one of its own");
  // The count on the corner of a bell.
  assert.deepEqual(tidy([[0, 0, 4, 24, 24, 4], [0, 14, 0, 14, 14, 7]]), [[0, 0, 4, 24, 24, 4]]);
  assert.deepEqual(tidy([]), []);
});

test("tidying leaves alone what stands apart, and cards, and gives the same again", () => {
  const page = [...table(3), [1, 0, 0, 900, 200, 8], [3, 0, 199, 900, 1, 0], [0, 0, 300, 22, 22, 4], [0, 26, 300, 22, 22, 4]];
  const sort = (b) => [...b].sort((p, q) => p[0] - q[0] || p[2] - q[2] || p[1] - q[1]);
  assert.deepEqual(sort(tidy(page)), sort(page));
  let seed = 7;
  const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let i = 0; i < 2_000; i++) {
    const some = Array.from({ length: 25 }, () => [0, rnd(300), rnd(120), 1 + rnd(90), 1 + rnd(26), [4, 4, 7][rnd(3)]]);
    const before = JSON.stringify(some);
    const out = tidy(some);
    assert.equal(JSON.stringify(some), before, "what is remembered is not changed");
    for (const [j, a] of out.entries()) for (const b of out.slice(j + 1)) {
      const [w, h] = [1, 2].map((k) => Math.min(a[k] + a[k + 2], b[k] + b[k + 2]) - Math.max(a[k], b[k]));
      assert.ok(w <= 0 || h <= 0, `round ${i}: ${a} and ${b} run into each other`);
    }
  }
});

test("a page seen once is drawn on every return to it, whatever led there", () => {
  const seen = remember([], layout({ x: undefined }), "abc~");
  assert.equal(best(seen, wait({ x: "~" }))?.b, seen[0].b);
  assert.equal(best(seen, wait({ x: "def~123", s: () => "9" }))?.b, seen[0].b);
  assert.equal(best([], wait()), undefined, "a page never seen has nothing to draw");
});
