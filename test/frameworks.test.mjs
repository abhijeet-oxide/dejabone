// Real frameworks and real component libraries, in their development builds, which complain the most.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, describe, test } from "node:test";
import { build } from "esbuild";
import { bare, drawn, open, picture, real } from "./browser.mjs";

const svelte = {
  name: "svelte",
  setup: (b) => b.onLoad({ filter: /\.svelte$/ }, async ({ path }) => {
    const [{ compile }, { readFile }] = await Promise.all([import("svelte/compiler"), import("node:fs/promises")]);
    return { contents: compile(await readFile(path, "utf8"), { generate: "client", filename: path }).js.code };
  }),
};
const options = { bundle: true, write: false, format: "esm", target: "es2022", conditions: ["browser", "svelte", "development"], plugins: [svelte], define: { "process.env.NODE_ENV": '"development"', __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "true" } };
const [here, ...files] = await Promise.all([
  open(),
  ...["react.jsx", "preact.jsx", "vue.js", "svelte.js", "element.js", "kits.jsx", "angular.js", "solid.js", "shadow.js"].map((f) => build({ ...options, entryPoints: [`test/apps/${f}`] }).then((r) => [f.replace(/\..*/, ""), r.outputFiles[0].text])),
]);
after(() => here.close());
for (const [name, text] of files) here.serve(`/${name}.js`, text);
// What a server would send.
const server = await build({ ...options, platform: "node", conditions: ["node", "development"], external: ["react", "react-dom"], format: "cjs", stdin: { contents: `import React from "react"; import { renderToString } from "react-dom/server"; import { Page, Whole } from "./react-page.jsx"; export const part = renderToString(<Page />); export const whole = renderToString(<Whole />);`, loader: "jsx", resolveDir: "test/apps" } });
const sent = {};
{
  const { createRequire } = await import("node:module");
  const exports = {};
  new Function("require", "module", "exports", server.outputFiles[0].text)(createRequire(import.meta.url), sent, exports);
}
here.serve("/start.js", 'window.__app = "whole";');
here.serve("/whole.html", `<!doctype html>${sent.exports.whole}`);
const shell = (js, app, inside = "", lib = '<script src="/dejabone.head.js"></script>') => `<!doctype html><meta charset="utf-8">${lib}<body style="margin:20px"><div id="root">${inside}</div><script>window.__app = "${app}"</script><script type="module" src="/${js}.js"></script>`;
here.serve("/part.html", shell("react", "part", sent.exports.part));
here.serve("/import.html", shell("react", "part", sent.exports.part, "").replace('<script type="module" src="/react.js"></script>', '<script type="module">import { dejabone } from "/dejabone.js"; dejabone(); await import("/react.js")</script>'));
for (const n of ["react", "preact", "vue", "svelte", "element", "angular", "solid", "shadow"]) here.serve(`/${n}.html`, shell(n, n));
for (const n of ["antd", "mui", "rls", "chakra", "mantine"]) here.serve(`/${n}.html`, shell("kits", n));
here.serve("/ngx.html", shell("angular", "ngx"));
here.serve("/bootstrap.html", shell("kits", "bootstrap").replace("<body", '<link rel="stylesheet" href="/bootstrap.css"><body'));
here.serve("/bootstrap.css", await readFile("node_modules/bootstrap/dist/css/bootstrap.min.css", "utf8"));
here.serve("/mantine.css", await readFile("node_modules/@mantine/core/styles.css", "utf8"));
here.serve("/mantine.html", shell("kits", "mantine").replace("<body", '<link rel="stylesheet" href="/mantine.css"><body'));

const near = (a, b) => ["x", "y", "w", "h"].every((k) => Math.abs(a[k] - b[k]) <= 1.01);
describe("frameworks", { concurrency: 4 }, () => {
  for (const [name, file, least, button = true] of [
    ["React", "react", 4], ["React, hydrating a part", "part", 4], ["React, hydrating a part, dejabone imported beside it", "import", 4], ["React, hydrating the whole document", "whole", 4],
    ["Preact", "preact", 4], ["Vue, with v-show", "vue", 4], ["Svelte", "svelte", 4], ["a custom element", "element", 4], ["Angular", "angular", 4], ["Solid", "solid", 4], ["web components with trees of their own", "shadow", 6],
    ["Ant Design", "antd", 9, false], ["MUI", "mui", 9, false], ["react-loading-skeleton", "rls", 3, false], ["ngx-skeleton-loader", "ngx", 4], ["Bootstrap", "bootstrap", 6, false], ["Chakra UI", "chakra", 6, false], ["Mantine", "mantine", 6, false],
  ]) {
    test(name, { timeout: 40_000 }, async (t) => {
      const ctx = await here.browser.newContext({ viewport: { width: 1000, height: 700 } });
      const p = await ctx.newPage();
      const said = [];
      p.on("pageerror", (e) => said.push(e.message));
      p.on("console", (m) => { if (/error|warning/.test(m.type())) said.push(m.text().slice(0, 300)); });
      await p.goto(`${here.base}/${file}.html`);
      await p.waitForTimeout(1_900);
      await p.evaluate(() => { sessionStorage.w = 1200; });
      for (let i = 0; i < 2; i++) {
        await p.reload();
        await p.waitForTimeout(800);
        const shapes = await drawn(p);
        assert.ok(shapes.length >= least, `${shapes.length} shapes`);
        // The app is alive under it.
        if (button) {
          await p.click("#b", { timeout: 1_000 });
          // Angular writes it in the next frame.
          await p.waitForFunction(() => document.querySelector("#b").textContent === "pressed 1", undefined, { timeout: 1_000 });
        }
        await p.waitForTimeout(1_400);
        assert.ok(await p.evaluate(bare), "nothing is left");
        const boxes = await p.evaluate(real);
        const missed = shapes.filter((s) => !boxes.some((b) => near(b, s)));
        t.diagnostic(`${shapes.length - missed.length} of ${shapes.length} shapes within a pixel`);
        assert.deepEqual(missed, []);
        assert.equal((await p.evaluate(picture)).on, 0);
        await p.waitForTimeout(900);
      }
      assert.deepEqual(said, [], "and the framework had nothing to say");
      await ctx.close();
    });
  }
});
