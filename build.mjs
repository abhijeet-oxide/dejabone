// dist/ is what npm gets: modules, and one plain script for a <script> tag.
// docs/ has the same files, for the website's demo.
import { execFileSync } from "node:child_process";
import { copyFileSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";
import { minify } from "terser";

rmSync("dist", { recursive: true, force: true });
/** Fields of our own that no browser and no caller knows: they get short names. What is stored or given (`Layout`, `Options`) keeps its own. */
const OWN = /^(layout|bones|tone|held|pushes|live|own|count|path|batch|room|free|space|was|trail|wide|coat|sheets|ground|light|plain|fixed|over|bone|box|rect|added|gone|follows)$/;
const all = { bundle: true, minify: true, target: "es2022", mangleProps: OWN };
await Promise.all([
  build({ ...all, entryPoints: ["src/index.ts", "src/auto.ts"], outdir: "dist", splitting: true, chunkNames: "engine", format: "esm" }),
  build({ ...all, entryPoints: ["src/auto.ts"], outfile: "dist/dejabone.js", format: "iife", globalName: "dejabone" }),
  build({ ...all, entryPoints: ["src/index.ts"], outfile: "docs/dejabone.js", format: "esm" }),
  // For the website, which shows how a width nobody captured is worked out.
  build({ bundle: true, minify: true, target: "es2022", stdin: { contents: 'export { best, unpack } from "./src/core.ts"', resolveDir: "." }, outfile: "docs/core.js", format: "esm" }),
]);
// A second look finds what the first leaves: 7 % less to download.
for (const file of [...readdirSync("dist").map((f) => `dist/${f}`), "docs/dejabone.js"]) {
  const { code } = await minify(readFileSync(file, "utf8"), { module: file !== "dist/dejabone.js", ecma: 2022, compress: { passes: 3, ecma: 2022, inline: 1, reduce_funcs: false, sequences: false } });
  // Its one stylesheet is written to be read: that goes too.
  writeFileSync(file, code.replace(/\\n@keyframes[^']*/, (css) => css.replaceAll("\\n", " ").trim().replace(/\s*([{};,])\s*/g, "$1").replaceAll(";}", "}").replaceAll(": ", ":")));
}
await build({ entryPoints: ["cli/index.mjs"], outfile: "dist/cli.js", bundle: true, platform: "node", format: "esm", target: "node22" });
execFileSync(process.execPath, ["node_modules/typescript/bin/tsc", "--emitDeclarationOnly"], { stdio: "inherit" });
copyFileSync("dist/dejabone.js", "docs/dejabone.head.js");
const size = gzipSync(readFileSync("dist/dejabone.js")).length;
console.log(`dejabone: ${(size / 1024).toFixed(1)} kB gzipped`);
