// The part without a page: what is remembered, which memory fits, and how one
// drawing turns into another. Nothing here touches the DOM.

/** The whole store, in characters. The least recently used layouts go first. */
export const MAX_CHARS = 64_000;
const MAX_DAYS = 30;
/** Pages that look alike share one drawing, so a few of them say all there is to say about the rest. */
const MAX_ALIKE = 6;
/** A stored width further from the real one than this is another layout. */
const MAX_WIDTH_DRIFT = 0.15;
/** Two widths a visitor happened to have, further apart than this, have too many turning points between them. What was shipped was checked in between. */
const MAX_REACH = 0.35;

export const [BARS, FLAT, RAISED, RULE, HEAD] = [0, 1, 2, 3, 4];
/** kind (bar, flat or raised surface, hairline, table head), place, size, radius; and, never stored, which coat of its layout it wears */
export type Bone = [kind: number, x: number, y: number, w: number, h: number, r: number, coat?: number];

export interface Layout {
  /** the container: a hash of its place in the document, or "@" for the window before the app has drawn anything */
  k: string;
  /** hash of each path segment, dot-separated, then "?" and a hash of the query */
  u: string;
  /** how many bars it waited with: two pages of one kind wait alike; for a card, 1 when it pushes nothing down */
  s: string;
  /** text size, which changes every measurement */
  e: string;
  w: number;
  /** how wide the window was, for what came with the app. A page turns at a width of the window, and a scrollbar takes some of that from the container */
  v?: number;
  /** 0 when the container's height did not come from its content */
  h: number;
  /** how tall the content was: the same again means nothing moved; for a card, how wide the window was */
  c: number;
  /** the day it was last used */
  t: number;
  b: string;
  /** its columns, see `sketch`: two layouts with the same ones are the same kind of page */
  z: string;
  /** 1 when the window's end cut the drawing: there is more below it than was seen */
  l?: number;
  /** what led to it, see `remember` */
  x?: string;
  /** what its cards are painted with, see `coats` */
  f?: string;
  /** its margins top and bottom, where its content's reach through it: held at a height, they would not */
  g?: string;
  /** a card that only exists once data does: its parent's path, what it follows and precedes, and how far apart it holds them (or, when it pushes nothing down, how tall its parent is) */
  p?: string;
  a?: string;
  q?: string;
  m?: number;
  /** how far into its parent the thing after it on the same line starts, from the side that lines start on */
  n?: number;
}

export const near = (a: number, b: number, by = 1): boolean => Math.abs(a - b) <= by;

export function hash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** Each number is the difference from the shape before, so a table of equal rows is mostly blanks. */
export function pack(bones: Bone[]): string {
  let last: Bone = [0, 0, 0, 0, 0, 0];
  return bones
    .map((b) => {
      const row = b.slice(0, 6).map((n, i) => (n === last[i] ? "" : (n! - last[i]!).toString(36))).join(",").replace(/,+$/, "");
      last = b;
      return row;
    })
    .join(";");
}

export function unpack(text: string): Bone[] {
  if (!text) return [];
  const last: Bone = [0, 0, 0, 0, 0, 0];
  return text.split(";").map((row) => {
    const d = row.split(",");
    for (let i = 0; i < 6; i++) last[i]! += Number.parseInt(d[i] || "0", 36) || 0;
    return [...last] as Bone;
  });
}

/** What the command writes: a layout, or what is new in it since the one before (`d`: how far each shape moved). */
export type Shipped = Partial<Layout> & { d?: string };

/** Reads what the command wrote. Shapes are worked out when they are asked for: an app may ship hundreds of pages, and shows one. */
export function expand(seed: Shipped[]): Layout[] {
  let base = {};
  let shapes = () => "";
  return seed.map(({ b = "", d, ...said }) => {
    base = said.k ? said : { ...base, ...said };
    const from = shapes;
    let known: string | undefined;
    const mine = () => (known ??= d === undefined ? b : moved(from(), d));
    shapes = mine;
    return { ...base, get b() { return mine(); } } as Layout;
  });
}
const moved = (from: string, by: string) => {
  const far = unpack(by);
  return pack(unpack(from).map((b, i) => b.map((n, j) => n! + (far[i]?.[j] ?? 0)) as Bone));
};

export function urlKey(pathname: string, search: string): string {
  const path = pathname.split("/").filter(Boolean).map(hash).join(".");
  return search.length > 1 ? `${path}?${hash(search)}` : path;
}

/**
 * How far apart two addresses are: 0 the same, 1 the same page with another
 * query, 2 or more the same shape of address with other names in it. Infinity
 * when nothing says they are the same kind of page.
 */
export function distance(a: string, b: string): number {
  if (a === b) return 0;
  const [pa, pb] = [a.split("?")[0]!, b.split("?")[0]!];
  if (pa === pb) return 1;
  const [xa, xb] = [pa.split("."), pb.split(".")];
  if (xa.length !== xb.length || xa[0] !== xb[0]) return Number.POSITIVE_INFINITY;
  return 1 + xa.filter((s, i) => s !== xb[i]).length;
}

// ------------------------------------------------------------ alike or not

/**
 * The columns a layout stands on: kind and left edge, in steps of 8 px. More
 * rows, or longer words, are the same sketch; another page is another one.
 * An edge seen once (a number set to the right) says nothing and is left out.
 */
export function sketch(bones: Bone[]): string {
  const seen = new Map<number, number>();
  for (const [kind, x] of bones) {
    const at = kind * 1_000 + Math.round(x / 8);
    seen.set(at, (seen.get(at) ?? 0) + 1);
  }
  let all = [...seen].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  if (bones.length > 12) all = all.filter(([, n]) => n > 1);
  return all.slice(0, 24).map(([at]) => at).sort((a, b) => a - b).map((n) => n.toString(36)).join(".");
}

export function alike(a: string, b: string): boolean {
  if (a === b) return true;
  const [x, y] = [a, b].map((s) => s.split(".").map((n) => Number.parseInt(n, 36)));
  const shared = x!.filter((n) => y!.some((m) => near(n, m))).length;
  return shared / (x!.length + y!.length - shared) >= 0.6;
}

/** How much of two drawings is the same, 0 to 1: twice the shared area over both areas. */
export function overlap(a: Bone[], b: Bone[]): number {
  let shared = 0;
  let total = 0;
  for (const s of [a, b]) for (const x of s) total += x[3] * x[4];
  for (const p of a) {
    for (const q of b) {
      if (p[0] !== q[0]) continue;
      const w = Math.min(p[1] + p[3], q[1] + q[3]) - Math.max(p[1], q[1]);
      const h = Math.min(p[2] + p[4], q[2] + q[4]) - Math.max(p[2], q[2]);
      if (w > 0 && h > 0) shared += w * h;
    }
  }
  return total ? Math.min(1, (2 * shared) / total) : 1;
}

const within = (a: Bone, b: Bone) => a[1] >= b[1] - 1 && a[2] >= b[2] - 1 && a[1] + a[3] <= b[1] + b[3] + 1 && a[2] + a[4] <= b[2] + b[4] + 1;
/** Two boxes that share some of their room, and neither holds the other. */
export const crosses = (a: Bone, b: Bone) => a[1] < b[1] + b[3] - 1 && b[1] < a[1] + a[3] - 1 && a[2] < b[2] + b[4] - 1 && b[2] < a[2] + a[4] - 1 && !within(a, b) && !within(b, a);

/** Bars moved closer in a narrower box end before the next one on their line, and before the box's edge. */
export function squeeze(was: Bone[], now: Bone[], from: number, to: number): Bone[] {
  now.forEach((b, i) => {
    if (b[0] !== BARS) return;
    const a = was[i]!;
    let end = a[1] + a[3] <= from ? Math.min(b[1] + b[3], to) : b[1] + b[3];
    was.forEach((c, j) => {
      if (c[0] === BARS && c[1] >= a[1] + a[3] && c[2] < a[2] + a[4] && a[2] < c[2] + c[4]) end = Math.min(end, now[j]![1] - 1);
    });
    b[3] = Math.max(1, end - b[1]);
  });
  return now;
}

/** Letters are drawn this low at most; what is taller is a control or a picture, and stays one of its own. */
const LETTERS = 15;
/** Two shapes nearer than this read as one with a dent in it. */
const NEAR = 2;

/**
 * Shapes as somebody would draw them, not as they were measured. Two texts in
 * other sizes side by side, or a line close under another, run into one shape
 * with steps in its edge. So a word goes on in the bar of the word before it,
 * at the height of the longer one; what is no word keeps a clear gap; and what
 * lies mostly on something else is left out. No bar ends where nothing did.
 */
export function tidy(bones: Bone[]): Bone[] {
  const bars = bones.filter((b) => b[0] === BARS).map((b) => b.slice() as Bone);
  // A bar that grew may now reach the next one. Never more turns than this, whatever a store says.
  for (let more = true, turn = 0; more && turn < 20; turn++) {
    more = false;
    bars.sort((p, q) => p[2] - q[2]);
    for (let i = 0; i < bars.length; i++) {
      for (let j = i + 1; j < bars.length && bars[j]![2] < bars[i]![2] + bars[i]![4] + NEAR; j++) {
        if (!bars[i]![3]) break;
        if (bars[j]![3] && part(bars[i]!, bars[j]!)) more = true;
      }
    }
  }
  return bones.filter((b) => b[0] !== BARS).concat(bars.filter((b) => b[3] >= 3 && b[4] >= 3));
}

/** Joins two bars or sets them apart, where they are too near to be told apart. Answers whether it did. */
function part(high: Bone, low: Bone): boolean {
  const flat = Math.min(high[4], low[4]);
  // On one line, or one under the other.
  const at = (Math.min(high[2] + high[4], low[2] + low[4]) - low[2]) * 2 >= flat ? 1 : 2;
  const [a, b] = at < 2 && low[1] < high[1] ? [low, high] : [high, low];
  const gap = b[at] - a[at] - a[at + 2]!;
  const words = at < 2 && a[4] <= LETTERS && b[4] <= LETTERS && a[5] === 4 && b[5] === 4;
  if (gap >= (words ? Math.max(4, flat * 0.4) + 0.5 : NEAR) || (at > 1 && (a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1]))) return false;
  const small = a[3] * a[4] < b[3] * b[4] ? a : b;
  const long = a[at + 2]! > b[at + 2]! ? a : b;
  if (words || (at < 2 && near(a[2], b[2]) && near(a[4], b[4]))) {
    // One bar, as high as the longer of the two.
    const end = Math.max(a[1] + a[3], b[1] + b[3]);
    for (const k of [2, 4, 5]) a[k] = long[k]!;
    a[3] = end - a[1];
    b[3] = 0;
  } else if (-gap * 2 > small[at + 2]!) small[3] = 0;
  else {
    // The longer one gives way.
    const cut = 5 - at - gap;
    long[at + 2] = Math.max(0, long[at + 2]! - cut);
    if (long === b) b[at] += cut;
  }
  return true;
}

/**
 * The best guess for a page never seen, from the ones like it: the one that
 * agrees most with all the others. No other of them has a smaller expected
 * error. An odd one out (the product without a picture) never wins.
 */
export function typical(all: Layout[]): Layout | undefined {
  const some = all.slice(0, MAX_ALIKE);
  if (some.length < 3) return some[0];
  const drawn = some.map((l) => unpack(l.b).slice(0, 120));
  let [found, most] = [some[0], -1];
  some.forEach((l, i) => {
    const n = drawn.reduce((sum, d, j) => (i === j ? sum : sum + overlap(drawn[i]!, d)), 0);
    if (n > most) [found, most] = [l, n];
  });
  return found;
}

// ---------------------------------------------------------- which one to draw

export interface Wait {
  k: string;
  u: string;
  /** how many bars it waits with; asked for only when the address does not decide */
  s: () => string;
  e: string;
  w: number;
  /** the window's width */
  v?: number;
  /** what led here: what was clicked, "~", and what was shown before */
  x: string;
}

const drift = (l: Layout, w: number) => Math.abs(l.w - w);
/** Shapes this near to each other say too little about how fast they move. */
const APART = 8;
/** Shapes that came with the app belong to no day. What this browser has seen itself is worth more, unless it was seen at another width. */
const SHIPPED = 3;
/** How badly what led to a layout fits what led here, 0 to 3; a half more where it was seen only once so. */
function misfit(l: Layout, x: string): number {
  const [click, shown] = x.split("~");
  return Math.min(3, ...(l.x ?? "").split(" ").map((c) => {
    const [a, b = ""] = c.split("~");
    return (a === click ? 0 : 2) + (b.replace("?", "") === shown ? 0 : 1) + (b.endsWith("?") ? 0.5 : 0);
  }));
}

/**
 * The stored layout to draw. The same address wins, and there the one that
 * the same step led to; then the same address with another query; then the
 * most typical of the similar pages; and where the app only says "wait" with a
 * bar or two, the most typical page this container has held.
 */
export function best(all: Layout[], wait: Wait): Layout | undefined {
  const { k, u, e, w, v, x } = wait;
  let sig: string | undefined;
  let score = Number.POSITIVE_INFINITY;
  let found: Layout[] = [];
  for (const l of all) {
    if (l.k !== k || l.e !== e || l.p !== undefined) continue;
    const d = l.v && v ? Math.abs(l.v - v) : drift(l, w);
    if (l.t && d > MAX_WIDTH_DRIFT * w) continue;
    let far = distance(l.u, u);
    if (far > 0) sig ??= wait.s();
    if (far > 1) {
      if (l.s !== sig) continue;
      if (far === Number.POSITIVE_INFINITY) {
        if (Number(sig) > 2) continue;
        far = 99;
      }
    }
    // Closest address, then what led here, then the same number of bars, then the closest width.
    const n = far * 10_000 + (far > 1 ? 0 : misfit(l, x) * 1_000 + (l.s === (sig ??= wait.s()) ? 0 : 250)) + (d > 1 ? 1 : 0) + d / 10 + (l.t ? 0 : SHIPPED);
    if (n < score) [score, found] = [n, []];
    if (n === score) found.push(l);
  }
  const l = score > 20_000 - 1 ? typical(found) : found[0];
  const fits = l && blend(all, l, w, x, v);
  return fits && drift(fits, w) <= MAX_WIDTH_DRIFT * w ? fits : undefined;
}

/**
 * A layout for a width nobody has seen. Between two turning points of a page
 * everything on it moves in a straight line: a sidebar keeps its width, a
 * column takes what is left. So two layouts, one on each side, say where each
 * shape is in between. Where a line of text wrapped or a card came on the way,
 * what is on both sides still moves so; the rest stays as the nearer one has it.
 */
export function blend(all: Layout[], l: Layout, w: number, x: string, v?: number): Layout {
  if (drift(l, w) <= 1) return l;
  const shipped = l.v && v;
  const here = shipped ? v : w;
  const wide = (c: Layout) => (shipped ? c.v! : c.w);
  const others = all.filter((c) => c !== l && c.k === l.k && c.u === l.u && c.e === l.e && c.p === l.p && c.a === l.a && c.q === l.q && !c.t === !l.t && misfit(c, x) === misfit(l, x))
    .sort((a, b) => Math.abs(wide(a) - here) - Math.abs(wide(b) - here));
  let o = others.find((c) => (wide(c) - here) * (here - wide(l)) > 0);
  // Something turned between those two, or only a scrollbar is between this window and the one that was captured: what is on the same side says how the shapes give way.
  if (shipped && !(o && even(l, o))) o = others.find((c) => drift(l, c.w) >= APART && even(l, c)) ?? o;
  // Nothing on a page moves faster than the edge of its window.
  const far = o ? drift(o, l.w) : 0;
  if (!o || (l.t && far > MAX_REACH * w)) return l;
  const t = (w - l.w) / (o.w - l.w);
  const mix = (a: number, b: number) => a + (b - a) * t;
  const [from, to] = [unpack(l.b), unpack(o.b)];
  const steady = even(l, o);
  const pairs = steady ? from.map((a, i) => [a, to[i]] as const) : align(from, to, like(far));
  const bones: Bone[] = [];
  for (const [a, b] of pairs) if (a) bones.push(b ? (a.map((n, i) => (i === 1 || i === 3 || (steady && i < 5) ? Math.round(mix(n!, b[i]!)) : n)) as Bone) : a);
  const m = l.m !== undefined && steady ? mix(l.m, o.m!) : l.m;
  return { ...l, w, b: pack(bones), h: steady && l.h && o.h ? mix(l.h, o.h) : l.h, m };
}

/** How alike two shapes are, in windows this far apart; 0 for not the same thing. */
const like = (far: number) => (a: Bone, b: Bone) => {
  const [dx, dw] = [Math.abs(a[1] - b[1]), Math.abs(a[3] - b[3])];
  return a[0] === b[0] && near(a[4], b[4], a[0] === BARS ? 1 : far) && dx <= far + 1 && dw <= far + 1 ? 1 + 1 / (1 + dx + dw) : 0;
};
/** Whether nothing turned between them: the same shapes, each moved a little. */
function even(l: Layout, o: Layout): boolean {
  const [a, b] = [unpack(l.b), unpack(o.b)];
  return a.length === b.length && a.every((x, i) => like(drift(o, l.w))(x, b[i]!));
}

/** Two layouts of one container on one page, at one width. */
const twins = (a: Layout, b: Layout) => a.k === b.k && a.u === b.u && a.e === b.e && a.p === b.p && drift(a, b.w) <= 1;

/**
 * Puts a layout that was just seen into the store.
 *
 * One address can have several structures: tabs, the steps of a form. Each is
 * kept with what led to it, so the same click is answered with the same page.
 * Where the same step led somewhere else than last time, it may be an error
 * page or an empty list: one such visit is noted ("?") and the next one
 * decides. A page richer than the one remembered needs no second visit.
 */
export function remember(all: Layout[], seen: Layout, x: string): Layout[] {
  const own = all.filter((l) => twins(l, seen));
  const old = own.find((l) => alike(l.z, seen.z));
  const cause = (l: Layout) => (l.x ?? "").split(" ").filter(Boolean);
  const rival = own.find((l) => l !== old && cause(l).includes(x));
  const seenOnce = old && cause(old).includes(`${x}?`);
  const richer = rival && seen.b.length > rival.b.length * 1.5;
  const sure = !rival || seenOnce || richer;
  const mine: Layout = { ...seen, x: [...new Set([`${x}${sure ? "" : "?"}`, ...(old ? cause(old).filter((c) => c !== x && c !== `${x}?`) : [])])].slice(0, 4).join(" ") };
  let widths = 0;
  return [
    mine,
    ...all.flatMap((l) => {
      if (l === old) return [];
      if (own.includes(l)) {
        if (!sure) return [l];
        const rest = cause(l).filter((c) => c !== x && c !== `${x}?`);
        return rest.length ? [{ ...l, x: rest.join(" ") }] : [];
      }
      // Two more window widths are kept beside this one.
      if (l.k === seen.k && l.u === seen.u && l.e === seen.e && l.p === seen.p && alike(l.z, seen.z) && widths++ >= 2) return [];
      return [l];
    }),
  ];
}

/** Two pages of one kind: a product and the next product. */
function kin(a: Layout, b: Layout): boolean {
  if (a.k !== b.k || a.p !== b.p) return false;
  const [xa, xb] = [a, b].map((l) => l.u.split("?")[0]!.split("."));
  return xa!.length === xb!.length && (xa!.length === 1 || xa![0] === xb![0]) && alike(a.z, b.z);
}

/**
 * What is kept. Of pages that look alike a few are enough, so ten thousand
 * products do not push the dashboard out. Then expired and least recently used
 * ones go, until the rest fits. Newest first.
 */
export function trim(all: Layout[], today: number, max = MAX_CHARS): Layout[] {
  const out: Layout[] = [];
  let size = 2;
  for (const l of [...all].sort((a, b) => b.t - a.t)) {
    if (today - l.t > MAX_DAYS) break;
    let same = 0;
    for (const o of out) if (kin(o, l)) same++;
    if (same >= MAX_ALIKE) continue;
    size += JSON.stringify(l).length + 1;
    if (size > max) break;
    out.push(l);
  }
  return out;
}

/**
 * Whether it can have been written by this library. Any script on the same
 * origin can write to the store, so nothing in it is trusted: `g` is the one
 * text that reaches a stylesheet, colours are escaped into a picture, every
 * other text is only ever compared, and no number can blow up the page.
 */
export function valid(l: unknown): l is Layout {
  const x = l as Layout;
  const text = (v: unknown) => typeof v === "string";
  const size = (v: unknown) => typeof v === "number" && v >= 0 && v < 1e6;
  return Boolean(x) && [x.k, x.u, x.s, x.e, x.b, x.z].every(text) && [x.x, x.f, x.p, x.a, x.q].every((v) => v === undefined || text(v))
    && [x.w, x.h, x.c, x.t, Math.abs(x.m ?? 0), Math.abs(x.n ?? 0)].every(size) && x.w > 0 && (x.g === undefined || /^-?[\d.]+px -?[\d.]+px$/.test(x.g));
}

// ----------------------------------------------------- one drawing to another

/**
 * Pairs two lists in order, keeping the most alike pairs. `like` answers 0 for
 * "not the same thing". What has no partner disappeared or is new.
 */
export function align<T>(a: T[], b: T[], like: (x: T, y: T) => number): [T | undefined, T | undefined][] {
  const n = a.length;
  const m = b.length;
  const best = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const l = like(a[i]!, b[j]!);
      best[i]![j] = Math.max(best[i + 1]![j]!, best[i]![j + 1]!, l ? best[i + 1]![j + 1]! + l : 0);
    }
  }
  const out: [T | undefined, T | undefined][] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    const l = like(a[i]!, b[j]!);
    if (l && best[i]![j] === Math.fround(best[i + 1]![j + 1]! + l)) out.push([a[i++], b[j++]]);
    else if (best[i]![j] === best[i + 1]![j]) out.push([a[i++], undefined]);
    else out.push([undefined, b[j++]]);
  }
  while (i < n) out.push([a[i++], undefined]);
  while (j < m) out.push([undefined, b[j++]]);
  return out;
}

/** Bars that sit on one line of the page: the unit that moves together. */
export function lines(bones: Bone[]): Bone[][] {
  const out: Bone[][] = [];
  let mid = Number.NEGATIVE_INFINITY;
  for (const b of [...bones].sort((p, q) => p[2] + p[4] / 2 - (q[2] + q[4] / 2))) {
    const c = b[2] + b[4] / 2;
    if (c - mid > 4) {
      out.push([]);
      mid = c;
    }
    out[out.length - 1]!.push(b);
  }
  for (const line of out) line.sort((p, q) => p[1] - q[1]);
  return out;
}

/**
 * Where each drawn bar goes when the page is not what was drawn. A line that
 * is still there glides to its place, one that is gone closes on the line
 * next to it. What is new is not drawn: it is already on the page. Both lists
 * have the same length, so one shape can be turned into the other.
 */
export function journey(from: Bone[], to: Bone[]): [Bone[], Bone[]] {
  const a: Bone[] = [];
  const b: Bone[] = [];
  // The more of a line is the same, the more it is worth, so what closes is what
  // is gone; where all are alike, the first ones stay and the last ones close.
  const pairs = align(lines(from), lines(to), (x, y) => {
    if (Math.abs(x[0]![1] - y[0]![1]) > 8) return 0;
    const kept = x.filter((m) => y.some((n) => near(m[1], n[1], 2) && near(m[3], n[3], 2))).length;
    return 1 + kept / Math.max(x.length, y.length) / 2;
  });
  // What closes above the first line that stays, closes on its top.
  let y = pairs.find(([p, q]) => p && q)?.[1]?.[0]?.[2] ?? 0;
  for (const [p, q] of pairs) {
    if (p && !q) for (const x of p) b.push([x[0], x[1], y, x[3], 0, 0]);
    if (p && q) {
      for (const [x, z] of align(p, q, (m, n) => (Math.abs(m[1] - n[1]) > 12 ? 0 : 1))) {
        if (x) b.push(z ?? [x[0], x[1], x[2] + q[0]![2] - p[0]![2], x[3], x[4], x[5]]);
      }
    }
    if (p) a.push(...p);
    if (q) y = q[0]![2] + q[0]![4];
  }
  return [a, b];
}


/**
 * A drawing carried on down to `until`: only the first window of a long list
 * is stored, and its rows repeat. Looks for the fewest lines that come again
 * with the same left edge at the same distance, down to the last whole one.
 * The words in them are taken from up to four rows, so they differ as they
 * do in life. Rows above `from` are out of sight and left out. Where nothing repeats it is returned as it is.
 */
export function extend(bones: Bone[], until: number, from = 0): Bone[] {
  const all = lines(bones);
  const top = (i: number) => all[i]![0]![2];
  const matches = (i: number, j: number) => {
    const [a, b] = [all[i]!, all[j]!];
    return a[0]![0] === b[0]![0] && near(a[0]![1], b[0]![1], 2) && near(a.length, b.length);
  };
  // The last row may have been cut in half by the end of the window.
  for (let cut = 0; cut <= 8; cut++) {
    const n = all.length - cut;
    for (let step = 1; step <= Math.min(12, n / 3); step++) {
      const gap = top(n - 1) - top(n - 1 - step);
      let i = n - 1 - step;
      while (i >= 0 && gap > 8 && matches(i, i + step) && near(top(i + step) - top(i), gap)) i--;
      const times = Math.floor((n - 1 - i) / step);
      if (times < 3) continue;
      const count = Math.min(times - 1, 4);
      const shift = top(n - 1) - top(n - 1 - step * count);
      const unit = all.slice(n - step * count, n).flat();
      const out = all.slice(0, n).flat();
      const end = Math.max(...unit.map((b) => b[2] + b[4]));
      for (let y = shift * Math.max(1, Math.ceil((from - end) / shift)); out.length < 2_000; y += shift) {
        const row = unit.filter((b) => b[2] + y < until).map((b): Bone => [b[0], b[1], b[2] + y, b[3], b[4], b[5], b[6]]);
        if (!row.length) break;
        out.push(...row);
      }
      return out;
    }
  }
  return bones;
}
