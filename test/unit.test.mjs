// What is stored, what is chosen, what is thrown away. No browser.
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";

const { outputFiles } = await build({ entryPoints: ["src/engine.ts"], bundle: true, write: false, format: "esm" });
const { align, best, distance, journey, MAX_CHARS, outline, pack, trim, unpack, urlKey } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
const { dejabone, forget } = await import("../dist/index.js");

const table = (rows, y0 = 0) => Array.from({ length: rows }, (_, i) => [
  [0, 16, y0 + i * 48, 40, 40, 20],
  [0, 72, y0 + i * 48 + 8, 120 + (i % 3) * 20, 9, 4],
  [0, 400, y0 + i * 48 + 8, 64, 24, 12],
]).flat();
const layout = (over = {}) => ({ k: "k", u: urlKey("/a/b", ""), s: "3", e: "16px", w: 1000, h: 300, c: 300, t: 100, b: pack(table(2)), ...over });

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
  const pick = (all, path, sig = "3", w = 1000) => best(all, "k", at(path), () => sig, "16px", w);
  assert.equal(pick([other, own], "/shop/products/mug"), own);
  assert.equal(pick([other], "/shop/products/mug"), other, "a page never seen borrows from one like it");
  assert.equal(pick([other], "/shop/products/mug", "9"), undefined, "but only when both wait the same way");
});

test("a layout for another width, text size or container is not used", () => {
  const all = [layout()];
  const u = urlKey("/a/b", "");
  const pick = (k, e, w) => best(all, k, u, () => "3", e, w);
  assert.ok(pick("k", "16px", 1100), "a little narrower still helps");
  assert.equal(pick("k", "16px", 600), undefined);
  assert.equal(pick("k", "18px", 1000), undefined);
  assert.equal(pick("x", "16px", 1000), undefined);
  assert.equal(best([layout({ p: "parent" })], "k", u, () => "3", "16px", 1000), undefined, "a card's place is not a region");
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
