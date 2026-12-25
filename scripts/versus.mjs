// Measures dejabone beside other tools and keeps the numbers for the README and
// the website: npm run versus. Takes about three minutes; nothing else should
// run meanwhile. With "shots", only the pictures (needs ffmpeg).
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cost, fit, output, SCREENS, setup, TOOLS } from "../test/versus/run.mjs";

const kept = new URL("../docs/versus.json", import.meta.url);
const version = (p) => JSON.parse(readFileSync(new URL(`../node_modules/${p}/package.json`, import.meta.url), "utf8")).version;
const s = await setup();
let out;
if (process.argv[2] === "shots") out = JSON.parse(readFileSync(kept, "utf8"));
else {
  const seen = await output(s);
  const tools = {};
  for (const tool of ["none", ...TOOLS]) {
    tools[tool] = { ...(tool !== "none" && { size: s.sizes[tool], ...seen[tool] }), ...(await cost(s, tool, "today")) };
    console.log(tool, JSON.stringify(tools[tool]));
  }
  const packages = ["boneyard-js", "react-loading-skeleton", "@mui/material", "antd", "react"];
  out = { versions: { ...Object.fromEntries(packages.map((p) => [p, version(p)])), chromium: s.here.browser.version() }, bones: s.bones, capture: Math.round(s.capture), shapes: s.shapes, learn: Math.round(s.learn), tools };
}
// What each one shows while the dashboard loads for somebody else than the skeleton was made with.
mkdirSync(new URL("../docs/vs/", import.meta.url), { recursive: true });
out.shots = {};
const small = (name) => {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", `docs/vs/${name}.full.png`, "-vf", "scale=800:-1:flags=lanczos", `docs/vs/${name}.png`], { cwd: new URL("..", import.meta.url) });
  rmSync(new URL(`../docs/vs/${name}.full.png`, import.meta.url));
};
for (const tool of TOOLS) {
  const file = (name) => new URL(`../docs/vs/${name}.full.png`, import.meta.url).pathname;
  const { right, all } = await fit(s, tool, "today", SCREENS[0], { kind: "other", ...(tool === "dejabone" && { seen: "other" }), shot: file(tool), done: tool === "dejabone" ? file("page") : undefined });
  out.shots[tool] = [right, all];
  small(tool);
}
small("page");
writeFileSync(kept, `${JSON.stringify(out, null, 1)}\n`);
await s.close();
