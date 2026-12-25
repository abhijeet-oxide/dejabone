// Films the demo apps for the README: node scripts/gifs.mjs (needs ffmpeg).
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { open } from "../test/browser.mjs";

const here = await open();
const W = 1100;
const FILMS = [
  { out: "compare", app: "today", panes: [["A usual skeleton", { with: false }], ["With dejabone", { with: true }]] },
  { out: "shop", app: "shop", panes: [["A usual skeleton", { with: false, theme: "dark" }], ["With dejabone", { with: true, theme: "dark" }]] },
  { out: "changed", app: "inbox", panes: [["Two letters are gone since the last visit", { with: true }, { fewer: true }]] },
];
for (const { out, app, panes } of FILMS) {
  const scale = panes.length > 1 ? 0.52 : 0.72;
  const [w, h] = [Math.round(W * scale), Math.round(700 * scale)];
  here.serve(`/film-${out}.html`, `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#0b4a5e;display:flex;gap:16px;font:600 17px system-ui,sans-serif;color:#eaf3f1}div{width:${w}px;height:${h}px;overflow:hidden;border-radius:10px;margin-top:10px;background:#f4f5f7}iframe{width:${W}px;height:700px;border:0;transform:scale(${scale});transform-origin:0 0}</style>${panes.map(([name]) => `<section>${name}<div><iframe src="demo.html?${app}#/${app}"></iframe></div></section>`).join("")}`);
  const size = { width: panes.length * (w + 16) + 16, height: h + 66 };
  const ctx = await here.browser.newContext({ viewport: size, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${here.base}/film-${out}.html`);
  const load = (wait, second) => Promise.all(page.frames().slice(1).map((f, i) => f.evaluate((s) => { window.name = s; location.reload(); }, JSON.stringify({ wait, ...panes[i][1], ...(second ? panes[i][2] : {}) }))));
  await load(300);
  await page.waitForTimeout(2_500);
  const cdp = await ctx.newCDPSession(page);
  const dir = mkdtempSync(join(tmpdir(), "bones-"));
  const shots = [];
  cdp.on("Page.screencastFrame", (e) => {
    const file = join(dir, `${shots.length}.png`);
    writeFileSync(file, Buffer.from(e.data, "base64"));
    shots.push([file, e.metadata.timestamp]);
    cdp.send("Page.screencastFrameAck", { sessionId: e.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "png" });
  await load(1_700, true);
  await page.waitForTimeout(4_600);
  await cdp.send("Page.stopScreencast");
  const list = shots.map(([f, t], i) => `file '${f}'\nduration ${(i + 1 < shots.length ? shots[i + 1][1] - t : 1.4).toFixed(3)}`).join("\n");
  writeFileSync(join(dir, "list.txt"), `${list}\nfile '${shots.at(-1)[0]}'`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"), "-vf", "fps=20,split[a][b];[a]palettegen=max_colors=160:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", `docs/${out}.gif`]);
  await ctx.close();
}
await here.close();
