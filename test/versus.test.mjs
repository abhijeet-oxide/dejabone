// dejabone beside the other tools: that it fits best, and that docs/versus.json,
// which the README and the website show, says what is measured. Only what a
// machine cannot make faster or slower is compared here.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { output, setup, TOOLS } from "./versus/run.mjs";

const said = JSON.parse(readFileSync(new URL("../docs/versus.json", import.meta.url), "utf8"));
const s = await setup();
after(() => s.close());

test("three pages, three screens, five tools", { timeout: 280_000 }, async (t) => {
  const seen = await output(s);
  for (const tool of TOOLS) {
    const now = seen[tool];
    t.diagnostic(`${tool}: ${now.same.share}% in place, ${now.other.share}% with other data, ${now.changed.share}% where it changed; ${s.sizes[tool]} bytes`);
    for (const k of ["same", "other", "changed", "odd"]) {
      // Another machine has other fonts, so a word may be wider there.
      assert.ok(Math.abs(now[k].share - said.tools[tool][k].share) <= 8, `${tool}, ${k}: ${now[k].share}% is not the ${said.tools[tool][k].share}% we say`);
      if (tool !== "dejabone") assert.ok(now[k].share < seen.dejabone[k].share, `${tool} fits better: ${k}`);
    }
    assert.ok(Math.abs(s.sizes[tool] / said.tools[tool].size - 1) < 0.03, `${tool}: ${s.sizes[tool]} bytes, not ${said.tools[tool].size}`);
  }
  const { dejabone } = seen;
  t.diagnostic(`first visits: ${dejabone.fresh.share}% in place, ${dejabone.odd.share}% in windows never captured, ${dejabone.freshOther.share}% with other data; ${s.shapes} bytes of shapes`);
  for (const k of ["same", "other", "fresh"]) assert.ok(dejabone[k].share >= 99 && dejabone[k].off <= 1, `${k}: ${JSON.stringify(dejabone[k])}`);
  assert.ok(dejabone.odd.share >= 93, JSON.stringify(dejabone.odd));
  assert.ok(Math.abs(dejabone.freshOther.share - said.tools.dejabone.freshOther.share) <= 8);
  assert.ok(Math.abs(s.shapes / said.shapes - 1) < 0.25, `${s.shapes} bytes of shapes, not ${said.shapes}`);
});
