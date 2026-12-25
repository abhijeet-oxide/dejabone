// Puts what test/sites found into one file, and into the website and README's
// words: node scripts/sites.mjs, after npm run sites.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { inPlace } from "../docs/measure.js";

const from = new URL("../test/sites/.out/", import.meta.url);
const all = readdirSync(from).filter((f) => f.endsWith(".json")).sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10)).map((f) => JSON.parse(readFileSync(new URL(f, from), "utf8")));
const share = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : undefined);
const sites = [];
const left = { refused: 0, slow: 0, empty: 0 };
let [unwanted, errors, leftovers] = [0, 0, []];
for (const s of all) {
  if (s.failed) {
    left[/answered|net::|ERR_/.test(s.failed) ? "refused" : "slow"]++;
    continue;
  }
  const { common, any } = s.first;
  if (common.all < 11 * 3) {
    left.empty++;
    continue;
  }
  const back = s.back?.drawn?.length && s.back.real.length ? [inPlace(s.back.real, s.back.drawn).length, s.back.real.length] : undefined;
  if (s.back?.errors?.length) errors++;
  if (s.back?.left) leftovers.push(s.url);
  sites.push({
    url: s.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""),
    back: back && share(...back),
    common: [share(common.ours, common.all), share(common.theirs, common.all)],
    any: [share(any.ours, any.all), share(any.theirs, any.all)],
    bytes: [s.bytes.ours, s.bytes.theirs],
    pieces: [common.all, any.all],
    n: { back, common: [common.ours, common.theirs], any: [any.ours, any.theirs], area: [common.area, any.area] },
  });
}
const mean = (of) => Math.round(sites.map(of).filter((n) => n !== undefined).reduce((a, b, _, l) => a + b / l.length, 0));
const middle = (of) => sites.map(of).filter((n) => n !== undefined).sort((a, b) => a - b)[sites.length >> 1];
const pooled = (of, total) => Math.round((100 * sites.reduce((n, s) => n + of(s), 0)) / sites.reduce((n, s) => n + total(s), 0));
const area = (i, who) => Math.round((100 * sites.reduce((n, s) => n + s.n.area[i][who][0], 0)) / sites.reduce((n, s) => n + s.n.area[i][who][1], 0));
const out = {
  tried: all.length, measured: sites.length, left,
  returned: sites.filter((s) => s.back !== undefined).length,
  mean: { back: mean((s) => s.back), common: [0, 1].map((i) => mean((s) => s.common[i])), any: [0, 1].map((i) => mean((s) => s.any[i])) },
  pooled: { common: [0, 1].map((i) => pooled((s) => s.n.common[i], (s) => s.pieces[0])), any: [0, 1].map((i) => pooled((s) => s.n.any[i], (s) => s.pieces[1])) },
  area: { common: ["ours", "theirs"].map((w) => area(0, w)), any: ["ours", "theirs"].map((w) => area(1, w)) },
  bytes: [0, 1].map((i) => middle((s) => s.bytes[i])),
  better: { common: sites.filter((s) => s.common[0] > s.common[1]).length, any: sites.filter((s) => s.any[0] > s.any[1]).length },
  sites: sites.map(({ n, pieces, ...s }) => s),
};
console.log(JSON.stringify({ ...out, sites: undefined }), "errors", errors, "leftovers", leftovers);
writeFileSync(new URL("../docs/sites.json", import.meta.url), `${JSON.stringify(out, null, 1).replace(/\[\n\s+([\d.]+),\n\s+([\d.]+)\n\s+\]/g, "[$1, $2]")}\n`);
