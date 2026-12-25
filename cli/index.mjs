#!/usr/bin/env node
// npx dejabone http://localhost:3000 /orders /orders/1
//
// Opens each page as a new visitor would, at the widths that matter, and
// writes what the page remembered into a file your app imports. So the very
// first visit of everybody is drawn like a second one.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import { SCREENS, squeeze, visit, widths } from "./capture.mjs";
import { evaluate, findChrome, launch } from "./chrome.mjs";

const HELP = `
  dejabone <address> [paths...]      learn these pages, for first visits

  npx dejabone http://localhost:3000 /orders /orders/1

  --out <file>      where to write (default: dejabone.seed.js)
                      .js     import it instead of "dejabone/auto"
                      .json   the shapes only, for dejabone({ seed })
  --script          one plain file, dejabone and shapes together, for <script src>
  --login           opens the browser first, so you can sign in
  --widths <list>   the window widths to begin with (default: ${SCREENS.join(",")})
  --chrome <path>   which Chrome, Edge or Chromium to use (or CHROME_PATH)
  --no-sandbox      start it without its sandbox, for systems that refuse one

  Your app must already import dejabone, and use test data: rough shapes of
  what is on the page go into the file, never words.
`;

const fail = (text) => {
  console.error(`dejabone: ${text}`);
  process.exit(1);
};

let args;
try {
  args = parseArgs({ allowPositionals: true, options: { out: { type: "string" }, script: { type: "boolean" }, login: { type: "boolean" }, widths: { type: "string" }, chrome: { type: "string" }, "no-sandbox": { type: "boolean" }, help: { type: "boolean", short: "h" } } });
} catch (e) {
  fail(e.message);
}
const { values, positionals: [address, ...paths] } = args;
if (values.help || !address) {
  console.log(HELP);
  process.exit(values.help ? 0 : 1);
}
if (typeof WebSocket === "undefined") fail("this command needs Node 22 or newer. The library itself does not.");
const urls = [...new Set([address, ...paths].map((p) => {
  try {
    return new URL(p, address).href;
  } catch {
    return fail(`"${p}" is not an address. Start with one, like http://localhost:3000`);
  }
}))];
const screens = values.widths?.split(",").map(Number) ?? SCREENS;
if (!screens.every((w) => Number.isInteger(w) && w >= 200 && w <= 8_000)) fail("--widths takes whole numbers from 200 to 8000, like 390,768,1440");
const path = findChrome(values.chrome);
if (!path) fail("found no Chrome, Edge or Chromium. Say where it is with --chrome <path>.");

const sandbox = !values["no-sandbox"];

const signIn = async () => {
  const chrome = await launch(path, { shown: true, sandbox });
  try {
    const { targetInfos } = await chrome.send("Target.getTargets");
    const { sessionId } = await chrome.send("Target.attachToTarget", { targetId: targetInfos.find((t) => t.type === "page").targetId, flatten: true });
    const say = (m, p) => chrome.send(m, p, sessionId);
    await say("Page.navigate", { url: urls[0] });
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    await ask.question("  Sign in in the window that opened, then press Enter here. ");
    ask.close();
    const { cookies } = await chrome.send("Storage.getCookies");
    const { origin, stored } = await evaluate(say, `({ origin: location.origin, stored: Object.entries(localStorage).filter(([k]) => !k.startsWith("dejabone")) })`);
    return { cookies, origin, stored };
  } finally {
    await chrome.close();
  }
};

const cannot = (e) => fail(e.code ? `${path} cannot be started (${e.code}). Say where your browser is with --chrome <path>.` : e.message);
const login = values.login ? await signIn().catch(cannot) : undefined;
const chrome = await launch(path, { sandbox }).catch(cannot);
const seed = [];
const empty = [];
try {
  for (const url of urls) {
    const began = Date.now();
    const all = await widths((w) => visit(chrome, url, w, { login }), { screens });
    if (!all.length) empty.push(url);
    for (const l of all) if (!seed.some((o) => JSON.stringify(o) === JSON.stringify(l))) seed.push(l);
    const zip = gzipSync(JSON.stringify(squeeze(all))).length / 1024;
    console.log(all.length ? `  ${new URL(url).pathname}  ${all.length} layouts, ${zip.toFixed(1)} kB compressed, ${((Date.now() - began) / 1000).toFixed(0)} s` : `  ${new URL(url).pathname}  nothing waited here`);
  }
} catch (e) {
  await chrome.close();
  fail(e.message);
}
await chrome.close();
if (!seed.length) fail("no page showed a placeholder that dejabone knows. Is dejabone imported, and is there something that loads?");

const out = values.out ?? (values.script ? "dejabone.js" : "dejabone.seed.js");
const shapes = JSON.stringify(squeeze(seed));
mkdirSync(dirname(out), { recursive: true });
if (values.script) {
  const lib = readFileSync(new URL("./dejabone.js", import.meta.url), "utf8");
  writeFileSync(out, `window.dejabone={...window.dejabone,seed:${shapes.replaceAll("<", "\\u003c")}};${lib}`);
} else if (out.endsWith(".json")) writeFileSync(out, `${shapes}\n`);
else writeFileSync(out, `// Written by "npx dejabone". Import this file instead of "dejabone/auto".\nimport { dejabone } from "dejabone";\ndejabone({ seed: ${shapes} });\n`);
console.log(`  wrote ${out}: ${(gzipSync(shapes).length / 1024).toFixed(1)} kB of shapes`);
if (empty.length) console.log(`  not learnt: ${empty.join(", ")}`);
