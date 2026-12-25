// dist/ is what npm gets: modules, and one plain script for a <script> tag.
// docs/ has the same files, for the website's demo.
import { execFileSync } from "node:child_process";
import { copyFileSync, readFileSync, rmSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

rmSync("dist", { recursive: true, force: true });
const all = { bundle: true, minify: true, target: "es2022" };
await Promise.all([
  build({ ...all, entryPoints: ["src/index.ts", "src/auto.ts"], outdir: "dist", splitting: true, chunkNames: "engine", format: "esm" }),
  build({ ...all, entryPoints: ["src/auto.ts"], outfile: "dist/dejabone.js", format: "iife", globalName: "dejabone" }),
  build({ ...all, entryPoints: ["src/index.ts"], outfile: "docs/dejabone.js", format: "esm" }),
]);
execFileSync(process.execPath, ["node_modules/typescript/bin/tsc", "--emitDeclarationOnly"], { stdio: "inherit" });
copyFileSync("dist/dejabone.js", "docs/dejabone.head.js");
const size = gzipSync(readFileSync("dist/dejabone.js")).length;
console.log(`dejabone: ${(size / 1024).toFixed(1)} kB gzipped`);
