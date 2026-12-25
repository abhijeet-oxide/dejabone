// dist/ is what npm gets. docs/dejabone.js is the same file, for the website's demo.
import { execFileSync } from "node:child_process";
import { copyFileSync, readFileSync, rmSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

rmSync("dist", { recursive: true, force: true });
await build({ entryPoints: ["src/index.ts", "src/auto.ts"], outdir: "dist", bundle: true, splitting: true, chunkNames: "engine", minify: true, format: "esm", target: "es2022" });
execFileSync(process.execPath, ["node_modules/typescript/bin/tsc", "--emitDeclarationOnly"], { stdio: "inherit" });
rmSync("dist/engine.d.ts.map", { force: true });
await build({ entryPoints: ["src/index.ts"], outfile: "docs/dejabone.js", bundle: true, minify: true, format: "esm", target: "es2022" });
const size = gzipSync(readFileSync("docs/dejabone.js")).length;
console.log(`dejabone: ${(size / 1024).toFixed(1)} kB gzipped`);
