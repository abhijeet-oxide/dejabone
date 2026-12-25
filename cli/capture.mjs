// Finds the few window widths that say how a page is laid out at every width.
//
// Between two turning points of a page (a menu that folds, a column that
// drops, a word that wraps) everything moves in a straight line, so two
// captures say all there is in between. The widths most screens have are
// captured as they are. Then the gaps that are predicted worst are split, again
// and again, with the same code that draws for a visitor as the judge: on both
// sides of a turning point the page's own stylesheets declare, or else in half.
import { BARS, best, pack, unpack } from "../src/core.ts";
import { evaluate } from "./chrome.mjs";

export const KEY = "dejabone.v2";
/** Phones, tablets, laptops and monitors, as most people have them. */
export const SCREENS = [320, 360, 390, 430, 768, 820, 1024, 1280, 1366, 1440, 1536, 1920, 2560];
export const MOST = 32;
const NEAR = 8;

/** Where the stylesheets of a page say that it changes. */
export const edgesOf = (medias) => medias.flatMap((m) => m.mediaList ?? []).flatMap((q) => q.expressions).flatMap((e) => {
  const at = Math.round(e.computedLength ?? 0);
  if (!/width/.test(e.feature) || !at) return [];
  // "At least 900" changes between 899 and 900, "at most 900" between 900 and 901.
  return /max/.test(e.feature) ? [at + 1] : [at];
});

/** One visit in a window this wide, by somebody who was never here: what the page itself then remembers. */
export async function visit(chrome, url, width, { login, patience = 10_000 } = {}) {
  const tab = await chrome.tab();
  try {
    const { say } = tab;
    await Promise.all(["Page.enable", "Network.enable", "DOM.enable", "CSS.enable"].map((m) => say(m)));
    await say("Emulation.setDeviceMetricsOverride", { width, height: width < 600 ? 850 : 1_000, deviceScaleFactor: 1, mobile: width < 600 });
    // A server on the same machine answers before anything could wait for it.
    await say("Network.emulateNetworkConditions", { offline: false, latency: 80, downloadThroughput: -1, uploadThroughput: -1 });
    if (login) {
      await chrome.send("Storage.setCookies", { cookies: login.cookies, browserContextId: tab.browserContextId });
      await say("Page.addScriptToEvaluateOnNewDocument", { source: `if (location.origin === ${JSON.stringify(login.origin)}) for (const [k, v] of ${JSON.stringify(login.stored)}) if (localStorage.getItem(k) === null) localStorage.setItem(k, v)` });
    }
    const { errorText } = await say("Page.navigate", { url });
    if (errorText) throw new Error(`${url} cannot be opened: ${errorText}`);
    const began = Date.now();
    let [last, since] = [undefined, began];
    // The page is measured once it is quiet, and again for what comes late.
    while (Date.now() - began < patience) {
      await new Promise((r) => setTimeout(r, 200));
      const now = await evaluate(say, `localStorage.getItem("${KEY}")`).catch(() => undefined);
      if (now !== last) [last, since] = [now, Date.now()];
      if (last && Date.now() - since > 1_000) break;
    }
    const { medias } = await say("CSS.getMediaQueries");
    return { layouts: JSON.parse(last ?? "[]").map((l) => ({ ...l, t: 0, v: width })), edges: edgesOf(medias) };
  } finally {
    await tab.close().catch(() => {});
  }
}

const bars = (l) => unpack(l.b).filter((b) => b[0] === BARS);
const thing = (l) => [l.k, l.u, l.e, l.p, l.a, l.q].join();

/** How much of what stood on the page `all` would have drawn there, 0 to 1. */
export function foretold(all, real, near = NEAR) {
  let [right, total] = [0, 0];
  for (const l of real) {
    const said = l.p === undefined
      ? best(all, { k: l.k, u: l.u, s: () => l.s, e: l.e, w: l.w, v: l.v, x: "~" })
      : all.find((o) => thing(o) === thing(l) && Math.abs(o.w - l.w) <= 1);
    const drawn = said ? bars(said) : [];
    for (const [, x, y, w, h] of bars(l)) {
      total++;
      if (drawn.some((d) => Math.abs(d[1] - x) <= near && Math.abs(d[1] + d[3] - x - w) <= near && Math.abs(d[2] + d[4] / 2 - y - h / 2) <= near)) right++;
    }
  }
  return total ? right / total : 1;
}

/** All of one page's widths. `go` is a visit; `at_once` says how many run together. */
export async function widths(go, { screens = SCREENS, most = MOST, together = 8 } = {}) {
  const seen = new Map();
  const edges = new Set();
  const look = async (list) => {
    const todo = [...list];
    await Promise.all(Array.from({ length: together }, async () => {
      for (let w = todo.shift(); w; w = todo.shift()) {
        const page = await go(w);
        seen.set(w, page.layouts);
        for (const e of page.edges) edges.add(e);
      }
    }));
  };
  const known = (but) => [...seen].filter(([w]) => w !== but).flatMap(([, l]) => l);
  await look(screens);
  if (!known().length) return [];
  while (seen.size < most) {
    const at = [...seen.keys()].sort((a, b) => a - b);
    // How wrong a gap is, times how many people's windows fall into it: the end of one that is known tells.
    const gaps = at.slice(1).map((hi, i) => {
      const lo = at[i];
      const without = Math.min(foretold(known(hi), seen.get(hi)), foretold(known(lo), seen.get(lo)));
      const middle = (lo + hi) / 2;
      const [edge] = [...edges].filter((e) => e > lo && e <= hi && !(e - 1 === lo && e === hi)).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
      const cuts = (edge ? [edge - 1, edge] : hi - lo > 24 ? [Math.round(middle)] : []).filter((w) => w > lo && w < hi);
      return { cuts, cost: (1 - without) * (hi - lo) };
    }).filter((g) => g.cuts.length && g.cost > 4).sort((a, b) => b.cost - a.cost);
    const next = gaps.flatMap((g) => g.cuts).slice(0, Math.min(together, most - seen.size));
    if (!next.length) break;
    await look(next);
  }
  return thin(known());
}

/** Leaves out what the others say already, to the pixel. */
export function thin(all) {
  let out = [];
  for (const l of [...all].sort((a, b) => a.w - b.w)) if (!out.some((o) => thing(o) === thing(l) && o.b === l.b && o.h === l.h && Math.abs(o.w - l.w) <= 1 && (l.p === undefined || (o.m === l.m && o.n === l.n)))) out.push(l);
  const told = (rest, l) => {
    const said = best(rest, { k: l.k, u: l.u, s: () => l.s, e: l.e, w: l.w, v: l.v, x: "~" });
    return said?.u === l.u && said.w === l.w && Math.abs(said.h - l.h) <= 1 && bars(said).length === bars(l).length && foretold(rest, [l], 1) === 1;
  };
  const left = [];
  for (const l of [...out]) {
    if (l.p !== undefined) continue;
    const rest = out.filter((o) => o !== l);
    // What was left out before leant on this one, perhaps.
    if (![l, ...left.filter((o) => o.k === l.k && o.u === l.u)].every((o) => told(rest, o))) continue;
    out = rest;
    left.push(l);
  }
  return out;
}

/**
 * As few bytes as they fit in: the same thing at the next width says only what
 * is new, and shapes only how far each moved. `expand` in the library reads it.
 */
export function squeeze(all) {
  const things = Map.groupBy(all, thing);
  return [...things.values()].flatMap((list) => {
    let last = {};
    return list.sort((a, b) => a.w - b.w).map((full) => {
      const { z, t, ...l } = full;
      const out = Object.fromEntries(Object.entries(l).filter(([k, v]) => v != null && last[k] !== v));
      for (const k in last) if (last[k] != null && l[k] == null) out[k] = null;
      const [from, to] = [last.b ? unpack(last.b) : [], unpack(l.b)];
      if (last.b && from.length === to.length) {
        delete out.b;
        out.d = pack(to.map((b, i) => b.map((n, j) => n - from[i][j])));
      }
      last = l;
      return out;
    });
  });
}
