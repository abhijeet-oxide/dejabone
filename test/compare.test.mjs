// The README's "before and after": the same apps loading with their own skeleton, and with dejabone.
import assert from "node:assert/strict";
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
