// dejabone: a skeleton that remembers the page.
//
// What a page will look like is not knowable before its data arrives: the
// server decides how many rows there are and which cards appear. What it
// looked like last time is. So this file watches the page: when a region that
// was waiting settles, it stores the geometry of what arrived; the next time
// that region waits, it draws exactly that instead of the hand-written guess.
//
// It is installed once and reads the DOM. No component passes it anything: the
// one signal is the class every loading placeholder already carries.
//
//   wait     a placeholder appears: find the nearest container with a stored
//            layout, hold it at its stored height and cover it with the stored
//            shapes. Anything already real and already in its final place shows
//            through a hole in the cover.
//   arrive   any data lands in it: show the page at once and fade the shapes;
//            where a row or a card came or went, glide them to it first.
//   settle   nothing waits: measure what arrived when the browser is idle.
//
// Three rules hold it together. Data is never held back for an animation.
// Everything happens before the change is painted, so a swap is never seen.
// Only shapes and colours are stored: no text, and addresses only as hashes.
import { css } from "./style.js";

export const KEY = "dejabone.v1";
/** What placeholders are called: ours, react-loading-skeleton's, MUI's. */
const CLASSES = ["bone", "react-loading-skeleton", "MuiSkeleton-root"];
/** Set once, when the watcher starts. */
let names: readonly string[] = CLASSES;
const isPlaceholder = (el: Element) => names.some((n) => el.classList.contains(n));
/** How many placeholders are inside. */
const waiting = (el: Element) => names.reduce((n, c) => n + el.getElementsByClassName(c).length, 0);

/** The whole store, in characters. The least recently used layouts go first. */
export const MAX_CHARS = 64_000;
const MAX_BONES = 260;
const MAX_DAYS = 30;
const MAX_REGIONS = 48;
/** A stored width further from the real one than this is another layout. */
const MAX_WIDTH_DRIFT = 0.15;
const HOLD_MS = 150;
const LIGHT_MS = 500;
const QUIET_MS = 500;
/** An answer nothing visibly waited for still changes the page; this long after the last one that did, it counts. */
const AFTER_MS = 3_000;
const MOVE_MS = 260;
/** Shorter than any row or card. */
const ROW = 24;
const EASE = "cubic-bezier(.22,.8,.3,1)";

const SVG = "http://www.w3.org/2000/svg";
const [BARS, FLAT, RAISED, RULE, HEAD] = [0, 1, 2, 3, 4];
/** kind (bar, flat or raised surface, hairline, table head), x, y, width, height, radius */
export type Bone = [number, number, number, number, number, number];

export interface Layout {
  /** the container: a hash of its place in the document */
  k: string;
  /** hash of each path segment, dot-separated, then "?" and a hash of the query */
  u: string;
  /** how many bars it waited with: two pages of one kind wait alike */
  s: string;
  /** text size, which changes every measurement */
  e: string;
  w: number;
  /** 0 when the container's height did not come from its content */
  h: number;
  /** how tall the content was: the same again means nothing moved */
  c: number;
  /** the day it was last used */
  t: number;
  b: string;
  /** what its cards are painted with, see `coats` */
  f?: string;
  /** its margins top and bottom, where its content's reach through it: held at a height, they would not */
  g?: string;
  /** a card that only exists once data does: its parent's path, what it follows, its margins */
  p?: string;
  a?: string;
  m?: string;
}

// ---------------------------------------------------------------- pure parts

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
      const row = b.map((n, i) => (n === last[i] ? "" : (n - last[i]!).toString(36))).join(",").replace(/,+$/, "");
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

export function urlKey(pathname: string, search: string): string {
  const path = pathname.split("/").filter(Boolean).map(hash).join(".");
  return search.length > 1 ? `${path}?${hash(search)}` : path;
}

/**
 * How far apart two addresses are: 0 the same, 1 the same page with another
 * query, 2 or more the same shape of address with other names in it. Infinity
 * when they cannot be the same kind of page.
 */
export function distance(a: string, b: string): number {
  if (a === b) return 0;
  const [pa, pb] = [a.split("?")[0]!, b.split("?")[0]!];
  if (pa === pb) return 1;
  const [xa, xb] = [pa.split("."), pb.split(".")];
  if (xa.length !== xb.length || xa[0] !== xb[0]) return Number.POSITIVE_INFINITY;
  return 1 + xa.filter((s, i) => s !== xb[i]).length;
}

/**
 * The stored layout to draw. The same address wins; then the same address with
 * another query; then a similar page, which must also have waited with the
 * same frame. Among equals the closest width wins.
 */
export function best(all: Layout[], k: string, u: string, s: () => string, e: string, w: number): Layout | undefined {
  let found: Layout | undefined;
  let score = Number.POSITIVE_INFINITY;
  let sig: string | undefined;
  for (const l of all) {
    if (l.k !== k || l.e !== e || l.p !== undefined) continue;
    const drift = Math.abs(l.w - w);
    if (drift > 1 && drift / w > MAX_WIDTH_DRIFT) continue;
    const d = distance(l.u, u);
    if (d === Number.POSITIVE_INFINITY) continue;
    if (d > 1) {
      sig ??= s();
      if (l.s !== sig) continue;
    }
    const n = d * 10_000 + drift;
    if (n < score) {
      score = n;
      found = l;
    }
  }
  return found;
}

/** Expired and least recently used layouts go, until the rest fits. Newest first. */
export function trim(all: Layout[], today: number, max = MAX_CHARS): Layout[] {
  const out: Layout[] = [];
  let size = 2;
  for (const l of [...all].sort((a, b) => b.t - a.t)) {
    if (today - l.t > MAX_DAYS) break;
    size += JSON.stringify(l).length + 1;
    if (size > max) break;
    out.push(l);
  }
  return out;
}

function valid(l: unknown): l is Layout {
  const x = l as Layout;
  return Boolean(x) && [x.k, x.u, x.s, x.e, x.b].every((v) => typeof v === "string") && [x.w, x.h, x.c, x.t].every(Number.isFinite);
}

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
function lines(bones: Bone[]): Bone[][] {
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
    const kept = x.filter((m) => y.some((n) => Math.abs(m[1] - n[1]) <= 2 && Math.abs(m[3] - n[3]) <= 2)).length;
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

/** All bars as one shape, so a page of them is one element. The same commands each time, so two can be interpolated. */
export function outline(bones: Bone[]): string {
  return bones
    .map(([, x, y, w, h, r0]) => {
      const r = Math.min(r0, w / 2, h / 2);
      const c = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
      return `M${x + r} ${y}h${w - 2 * r}${c(r, r)}v${h - 2 * r}${c(-r, r)}h${2 * r - w}${c(-r, -r)}v${2 * r - h}${c(r, -r)}z`;
    })
    .join("");
}

// ------------------------------------------------------------------- the DOM

const isCard = (b: Bone) => b[0] !== BARS && b[0] !== RULE;
const isBar = (b: Bone) => b[0] === BARS;
/** The same shape in the same place, give or take the pixel that rounding costs. */
const same = (a: Bone, b: Bone) => a[0] === b[0] && [1, 2, 3, 4].every((i) => Math.abs(a[i]! - b[i]!) <= 1);

interface Leaf {
  bone: Bone;
  /** all of it, where a bar is only as tall as the letters: left, top, right, bottom */
  box: [number, number, number, number];
  el: Element;
}

const SOLID = /^(IMG|SVG|CANVAS|VIDEO|IFRAME|BUTTON|INPUT|SELECT|TEXTAREA|PROGRESS|HR)$/;
const SKIP = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/;
const TABLE = /^(TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|COLGROUP|COL)$/;
const px = (v: string) => Number.parseFloat(v) || 0;
const clear = (color: string) => color === "transparent" || /[,/]\s*0\)$/.test(color);
const ours = (n: Node) => n instanceof Element && n.classList.contains("dejabone");

/**
 * Every shape inside `root` down to `depth` pixels, relative to it, and its own box
 * with `self`. `soon` also takes what is not shown yet: content fades in, and a table measures its columns before it
 * shows its head. Reads layout and changes nothing.
 */
function scan(root: Element, depth: number, self = false, soon = false): Leaf[] {
  const doc = root.ownerDocument;
  const box = root.getBoundingClientRect();
  // Shapes are placed inside the border, so they are measured from there.
  const o = self ? box : { left: box.left + root.clientLeft, top: box.top + root.clientTop };
  const range = doc.createRange();
  const out: Leaf[] = [];
  const add = (kind: number, l: number, t: number, r: number, b: number, radius: number, el: Element, over = 0) => {
    if (r - l < 3 || b - t < (kind === RULE ? 1 : 3)) return;
    const [x, y] = [l - o.left, t - o.top];
    out.push({ bone: [kind, x, y, r - l, b - t, radius].map(Math.round) as Bone, box: [Math.floor(x - 1), Math.floor(y - over - 1), Math.ceil(r - o.left + 1), Math.ceil(b - o.top + over + 1)], el });
  };
  const walk = (el: Element, cl: number, ct: number, cr: number, cb: number, round = 0) => {
    if (out.length >= MAX_BONES || SKIP.test(el.tagName) || ours(el) || isPlaceholder(el)) return;
    const css = getComputedStyle(el);
    if (css.display === "none" || (!soon && (css.visibility === "hidden" || css.opacity === "0"))) return;
    if (css.display !== "contents" && (self || el !== root)) {
      const r = el.getBoundingClientRect();
      if (r.top - o.top > depth || (!r.width && !r.height && !el.childNodes.length)) return;
      const [l, t, rr, b] = [Math.max(r.left, cl), Math.max(r.top, ct), Math.min(r.right, cr), Math.min(r.bottom, cb)];
      const radius = Math.min(px(css.borderTopLeftRadius) * (css.borderTopLeftRadius.endsWith("%") ? r.width / 100 : 1), 999);
      const tag = el.tagName.toUpperCase();
      // A picture that fills a card with round corners is cut by them.
      if (SOLID.test(tag)) return add(BARS, l, t, rr, b, Math.max(radius || 4, l <= cl && rr >= cr ? round : 0), el);
      if (!TABLE.test(tag)) {
        // A shadow without blur or spread is a hairline on one side, not a card.
        const shadow = css.boxShadow;
        const [sy = 0, blur = 0, spread = 0] = shadow === "none" ? [] : (/(-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px (-?[\d.]+)px/.exec(shadow) ?? []).slice(2).map(Number);
        const line = shadow !== "none" && !blur && !spread;
        const raised = Boolean(blur);
        const boxed = raised || Boolean(spread) || !clear(css.backgroundColor) || (px(css.borderTopWidth) > 0 && px(css.borderBottomWidth) > 0 && px(css.borderLeftWidth) > 0);
        if (boxed && r.height <= 48 && r.width <= 360) return add(BARS, l, t, rr, b, radius || 4, el);
        if (boxed && r.height > 48) add(raised ? RAISED : FLAT, l, t, rr, b, radius, el);
        if (!boxed && (px(css.borderBottomWidth) > 0 || (line && sy > 0))) add(RULE, l, b - 1, rr, b, 0, el);
        if (!boxed && (px(css.borderTopWidth) > 0 || (line && sy < 0))) add(RULE, l, t, rr, t + 1, 0, el);
      }
      if (tag === "TR") {
        if (el.parentElement?.tagName === "THEAD") add(HEAD, l, t, rr, b, 0, el);
        const cell = getComputedStyle(el.firstElementChild ?? el);
        if (px(cell.borderBottomWidth) > 0 || px(css.borderBottomWidth) > 0) add(RULE, l, b - 1, rr, b, 0, el);
        if (px(cell.borderTopWidth) > 0 || px(css.borderTopWidth) > 0) add(RULE, l, t, rr, t + 1, 0, el);
      }
      if (css.overflowX !== "visible") [cl, cr, round] = [l, rr, radius];
      if (css.overflowY !== "visible") [ct, cb] = [t, b];
    }
    for (const n of el.childNodes) {
      // The rows of a long table come in order: past the first one out of reach, all are.
      if (el.tagName === "TBODY" && n.previousSibling instanceof Element && n.previousSibling.getBoundingClientRect().top - o.top > depth) break;
      if (n.nodeType === 1) walk(n as Element, cl, ct, cr, cb, round);
      else if (n.nodeType === 3 && (n as Text).data.trim()) {
        const ink = px(css.fontSize) * 0.72;
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) {
          const top = r.top + (r.height - ink) / 2;
          if (top < cb && top - o.top < depth) add(BARS, Math.max(r.left, cl), Math.max(top, ct), Math.min(r.right, cr), Math.min(top + ink, cb), 4, el, (r.height - ink) / 2);
        }
      }
    }
  };
  const all = Number.POSITIVE_INFINITY;
  walk(root, -all, -all, all, all);
  return out;
}

/**
 * The margins an element shows, top and bottom. A block's first and last
 * child push theirs out through it, unless a border, a padding or a height of
 * its own is in the way. Undefined where only its own count.
 */
function gaps(el: Element): string | undefined {
  const own = getComputedStyle(el);
  const reach = (at: Element, side: "Top" | "Bottom"): number => {
    const c = getComputedStyle(at);
    const m = px(c[`margin${side}`]);
    if (c.display !== "block" || px(c[`padding${side}`]) || px(c[`border${side}Width`]) || !/visible|clip/.test(c.overflowY)) return m;
    let next = side === "Top" ? at.firstElementChild : at.lastElementChild;
    while (next && (ours(next) || SKIP.test(next.tagName) || /absolute|fixed/.test(getComputedStyle(next).position))) next = side === "Top" ? next.nextElementSibling : next.previousElementSibling;
    if (!next || !/^(block|flex|grid|table|list-item|flow-root)$/.test(getComputedStyle(next).display) || getComputedStyle(next).cssFloat !== "none") return m;
    return Math.max(m, reach(next, side));
  };
  // The children of a flex box or a grid keep their margins to themselves.
  const [t, b] = [reach(el, "Top"), reach(el, "Bottom")];
  return t === px(own.marginTop) && b === px(own.marginBottom) ? undefined : `${t}px ${b}px`;
}

/** The first class a person wrote: generated and state classes change from one visit to the next. */
function nameOf(el: Element): string {
  for (const c of el.classList) if (!/^(css-|is-|has-)|_r_|^:/.test(c)) return `${el.tagName}.${c}`;
  return el.tagName;
}

function segment(el: Element): string {
  const name = nameOf(el);
  let n = 0;
  for (let s = el.previousElementSibling; s; s = s.previousElementSibling) if (!ours(s) && nameOf(s) === name) n++;
  return `${hash(name).slice(-4)}${n ? `:${n}` : ""}`;
}

function pathOf(el: Element, known?: Map<Element, { path: string }>): string {
  const up = el.parentElement;
  if (!up || el.tagName === "BODY") return "";
  const above = known?.get(up)?.path || pathOf(up, known);
  return above ? `${above}/${segment(el)}` : segment(el);
}

function childAt(parent: Element, seg: string): Element | undefined {
  for (const c of parent.children) if (!ours(c) && segment(c) === seg) return c;
  return undefined;
}

function resolve(doc: Document, path: string): Element | undefined {
  let at: Element | undefined = doc.body;
  for (const seg of path ? path.split("/") : []) {
    at = at && childAt(at, seg);
    if (!at) return undefined;
  }
  return at;
}

/**
 * How the cards are painted, in the order they are drawn. A page has few kinds
 * of card, so each coat is written once and pointed at. It starts with what is
 * behind them: on another ground (dark mode) the colours are not the page's.
 */
function coats(leaves: Leaf[], ground: string): string | undefined {
  const cards = leaves.filter((l) => isCard(l.bone));
  if (!cards.length) return undefined;
  const kinds: string[] = [];
  const order = cards.map(({ el }) => {
    const c = getComputedStyle(el);
    const coat = [c.backgroundColor, px(c.borderTopWidth) && px(c.borderLeftWidth) ? `${c.borderTopWidth} solid ${c.borderTopColor}` : "", c.boxShadow === "none" ? "" : c.boxShadow].join("~");
    const at = kinds.indexOf(coat);
    return at < 0 ? kinds.push(coat) - 1 : at;
  });
  return [ground, order.join("."), ...kinds].join("|");
}

/** The coat of the nth card, or nothing where the page is now on another ground. */
function coatOf(f: string | undefined, ground: string): (n: number) => string[] | undefined {
  const [was, order = "", ...kinds] = (f ?? "").split("|");
  const at = order.split(".");
  return (n) => (was === ground ? kinds[Number(at[n])]?.split("~") : undefined);
}

interface Region {
  /** containers inside it, at the height they will have: the page under the cover is laid out as it will be */
  held: HTMLElement[];
  el: Element;
  layout: Layout;
  echo: HTMLElement;
  bones: Bone[];
  /** its border, which the shapes are placed inside */
  inset: [number, number];
  /** what was real under it: it neither travels nor is travelled to, even if it is drawn anew */
  live: Bone[];
  /** how many bars it held: another number means data landed */
  count: number;
}
interface Phantom {
  layout: Layout;
  el: HTMLElement;
  parent: Element;
  seg: string;
}
interface Before {
  /** its place when the wait began: what arrives later moves its siblings */
  path: string;
  /** how many bars it held */
  count: number;
  height: number;
}

export interface Options {
  /** Classes of your own placeholders, beside the ones known already. */
  classes?: string[];
  /** Whether to do without motion. By default the system's setting decides. */
  reducedMotion?: () => boolean;
}

export interface Dejabone {
  /** Stops watching and takes everything off the page. What was learnt stays. */
  stop(): void;
}

let current: Dejabone | undefined;

const calmest = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where the page is. A router that keeps its address in the hash is read there. */
const place = (): [path: string, query: string] => {
  const { pathname, search, hash: h } = location;
  if (!/^#!?\//.test(h)) return [pathname, search];
  const [path = "", query = ""] = h.replace(/^#!?/, "").split("?");
  return [pathname + path, query && `?${query}`];
};

/** Starts watching. A second call returns the first watcher. */
export function install({ classes = [], reducedMotion: still = calmest }: Options = {}): Dejabone {
  if (current) return current;
  const doc = document;
  const storage = localStorage;
  const win = doc.defaultView as Window & typeof globalThis;
  names = [...new Set([...CLASSES, ...classes])];
  // Live collections: reading their length costs nothing while the page is unchanged.
  const lists = names.map((n) => doc.getElementsByClassName(n));
  const any = () => lists.some((l) => l.length > 0);
  const root = doc.documentElement;
  // Not a <style>: a strict content security policy would refuse it.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css(names));
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];

  let store: Layout[] | undefined;
  const watched = new Map<Element, Element[]>();
  const before = new Map<Element, Before>();
  const regions = new Map<Element, Region>();
  const phantoms = new Set<Phantom>();
  const targets = new Map<Element, Before & { batch: number }>();
  const late = new Map<Element, { parent: Element; batch: number }>();
  /** containers whose page turned out to be another one: not covered again in this wait */
  let spent = new WeakSet<Element>();
  /** parents whose card came or did not: its place is held once */
  let settled = new WeakSet<Element>();
  /** what landed in a region that still waits: covered again, all of it stays visible */
  const arrived = new Map<Element, Node[]>();
  // Started after the first paint (the file was not in the browser's cache): the page
  // is on screen at other heights, and holding the stored ones would make it jump.
  // That wait is left as it is, and learnt from.
  // A bar's fade has a start time once a frame has shown it; the paint itself is
  // reported a while after it happened.
  let tooLate = any()
    && (performance.getEntriesByName("first-contentful-paint").length > 0 || lists.flatMap((l) => [...l]).some((b) => b.getAnimations().some((a) => a.startTime !== null)));
  let alone = false;
  let page = "";
  let key = "";
  let startedAt = 0;
  let batch = 0;
  const places = new Map<Element, DOMRect>();
  let noting = 0;
  let timer = 0;
  let closing = 0;
  let until = 0;
  let after = 0;

  const today = () => Math.floor(Date.now() / 86_400_000);
  const env = () => getComputedStyle(root).fontSize;

  const read = (): Layout[] => {
    try {
      const all = JSON.parse(storage.getItem(KEY) ?? "[]");
      return Array.isArray(all) ? trim(all.filter(valid), today()) : [];
    } catch {
      return [];
    }
  };
  const layouts = () => (store ??= read());
  const write = (change: (all: Layout[]) => Layout[]) => {
    // Read again: another tab, or another tool on this origin, may have written.
    store = trim(change(read()), today());
    try {
      storage.setItem(KEY, JSON.stringify(store));
    } catch {
      // Full or refused. Whatever else the origin stores matters more than this.
      try {
        storage.removeItem(KEY);
      } catch {}
    }
  };

  // ------------------------------------------------------------- drawing

  /** What shows behind `el`: the cover is painted with it. */
  const behind = (el: Element | null): string => {
    for (let e = el; e; e = e.parentElement) {
      const color = getComputedStyle(e).backgroundColor;
      if (!clear(color)) return color;
    }
    return "Canvas";
  };

  /**
   * The light is the one part that costs something on every frame, so it is made
   * only once a wait is long enough to need it. One clock for every region, so
   * one light crosses the page.
   */
  const lights = new Map<HTMLElement, [path: string, end: string]>();
  let lamp = 0;
  const shine = () => {
    lamp = 0;
    collect(observer.takeRecords());
    for (const [echo, [d, end]] of lights) {
      if (!echo.isConnected || echo.classList.contains("is-leaving")) continue;
      const light = doc.createElement("div");
      light.className = "dejabone-light";
      light.style.height = end;
      light.style.clipPath = `path("${d}")`;
      light.style.setProperty("--dejabone-at", `${Math.round(startedAt + LIGHT_MS - performance.now())}ms`);
      echo.append(light);
    }
    lights.clear();
    // Our own change is not news: taken for data, it would open the cover and draw it again, for ever.
    observer.takeRecords();
  };

  const draw = (bones: Bone[], f: string | undefined, ground: string): HTMLElement => {
    const echo = doc.createElement("div");
    // Past the hold a skeleton is already on screen, so its successor takes over without a gap.
    echo.className = `dejabone${performance.now() - startedAt > HOLD_MS ? " is-now" : ""}`;
    echo.setAttribute("aria-hidden", "true");
    // The page behind the shapes, the shapes, and later the light. Only the light moves.
    const veil = doc.createElement("div");
    veil.className = "dejabone-veil";
    echo.append(veil);
    const coat = coatOf(f, ground);
    let n = 0;
    for (const [kind, x, y, w, h, r] of bones) {
      if (kind === BARS || kind === RULE) continue;
      const s = doc.createElement("div");
      s.className = `dejabone-surface${kind === RAISED ? " is-raised" : kind === HEAD ? " is-head" : ""}`;
      s.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${r}px`;
      const [color, border, shadow] = coat(n++) ?? [];
      // Through the parser one by one: a store somebody edited can paint, and nothing else.
      if (color) s.style.backgroundColor = color;
      if (border) s.style.border = border;
      if (shadow) s.style.boxShadow = shadow;
      veil.append(s);
    }
    // Shapes end where the window does; a list may go on for many windows more.
    const end = `${Math.max(0, ...bones.map((b) => b[2] + b[4]))}px`;
    // Painted, not cut out: the browser would cut again on every frame of a fade.
    const paint = (parent: HTMLElement, kind: number, name: string) => {
      const d = outline(bones.filter((x) => x[0] === kind));
      const svg = doc.createElementNS(SVG, "svg");
      svg.setAttribute("class", name);
      svg.style.height = end;
      svg.append(doc.createElementNS(SVG, "path"));
      svg.firstElementChild!.setAttribute("d", d);
      parent.append(svg);
      return d;
    };
    paint(veil, RULE, "dejabone-rules");
    const d = paint(echo, BARS, "dejabone-bars");
    if (d && !still()) lights.set(echo, [d, end]);
    if (d && !still() && !lamp) lamp = win.setTimeout(shine, Math.max(0, startedAt + LIGHT_MS - performance.now()));
    return echo;
  };

  const fit = (l: Layout, w: number): Bone[] => {
    const f = w / l.w;
    return unpack(l.b).map((b) => (Math.abs(w - l.w) <= 1 ? b : [b[0], Math.round(b[1] * f), b[2], isBar(b) ? b[3] : Math.round(b[3] * f), b[4], b[5]]));
  };

  /**
   * Where things were when last painted. Read just after a paint, when it costs
   * nothing: asking once data has landed would lay the page out one more time.
   */
  const note = () => {
    if (noting || !(regions.size || phantoms.size)) return;
    noting = win.requestAnimationFrame(() => {
      win.setTimeout(() => {
        noting = 0;
        places.clear();
        for (const el of [...regions.keys(), ...[...phantoms].map((p) => p.el)]) {
          for (const e of [el, ...following(el)]) if (!places.has(e)) places.set(e, e.getBoundingClientRect());
        }
      });
    });
  };

  const hold = (el: HTMLElement, how: string, { h, g }: Layout) => {
    el.dataset.dejabone = `${how} ${h ? (g ? "gap" : "") : "free"}`;
    if (h) el.style.setProperty("--dejabone-h", `${h}px`);
    if (h && g) el.style.setProperty("--dejabone-g", g);
  };
  const release = (el: HTMLElement) => {
    delete el.dataset.dejabone;
    el.style.removeProperty("--dejabone-h");
    el.style.removeProperty("--dejabone-g");
    // Leave the element as the app wrote it.
    if (!el.getAttribute("style")) el.removeAttribute("style");
  };

  /** Covers regions. Every read comes before the first write, so many cost one layout. */
  const cover = (hits: Map<Element, Layout>) => {
    const inside = (el: Element) => [...hits.keys()].find((o) => o !== el && o.contains(el));
    const chosen = [...hits].filter(([el]) => !inside(el)).slice(0, MAX_REGIONS - regions.size);
    const held = new Map<Element, HTMLElement[]>();
    for (const [el, layout] of hits) {
      const outer = chosen.find(([o]) => o !== el && o.contains(el))?.[0];
      if (!outer || !layout.h) continue;
      hold(el as HTMLElement, "", layout);
      held.set(outer, [...(held.get(outer) ?? []), el as HTMLElement]);
    }
    const depth = win.innerHeight;
    const plans = chosen
      .map(([el, layout]) => {
        const bones = fit(layout, el.getBoundingClientRect().width);
        const real = scan(el, depth).filter((l) => isBar(l.bone));
        // What is real already and already where it will be stays real.
        const live: Leaf[] = [];
        let drawn = bones.filter((b) => {
          const hit = isBar(b) && real.find((l) => same(l.bone, b));
          if (hit) live.push(hit);
          return !hit;
        });
        // Data that landed is never covered again. Where it is not quite what was
        // stored it takes the place of the shapes it touches; where the page has
        // moved under it, the stored page is wrong and is given up.
        const news = arrived.get(el);
        const odd = news ? real.filter((l) => !live.includes(l) && news.some((n) => n.contains(l.el))) : [];
        const strays = odd.filter(({ bone: o }) => !bones.some((b) => isBar(b) && Math.abs(b[2] + b[4] / 2 - o[2] - o[4] / 2) <= 2));
        if (strays.length > live.length / 4) {
          spent.add(el);
          drawn = [];
        } else if (odd.length) {
          live.push(...odd);
          drawn = drawn.filter((b) => !isBar(b) || !odd.some(({ bone: o }) => o[1] < b[1] + b[3] && b[1] < o[1] + o[3] && o[2] < b[2] + b[4] && b[2] < o[2] + o[4]));
        }
        return { el, layout, live, drawn, inFlow: getComputedStyle(el).position === "static", color: behind(el) };
      })
      .filter((p) => {
        const use = p.drawn.length > 0 && !p.el.contains(doc.activeElement);
        if (!use) for (const el of held.get(p.el) ?? []) release(el);
        return use;
      });
    for (const { el, layout, live, drawn, inFlow, color } of plans) {
      hold(el as HTMLElement, inFlow ? "in" : "", layout);
      const echo = draw(drawn, layout.f, color);
      // A cover with a hole over everything already real. Nothing under it changes,
      // so the browser has nothing to restyle when it comes and when it goes.
      const veil = echo.firstElementChild as HTMLElement;
      veil.style.backgroundColor = color;
      if (live.length) {
        // Drawn the other way round from the cover: a click ignores "evenodd" and would hit the hole.
        const holes = live.map(({ box: [l, t, r, b] }) => `M${l} ${t}V${b}H${r}V${t}z`).join("");
        veil.style.clipPath = `path(evenodd,"M-9 -9H99999V99999H-9z${holes}")`;
      }
      el.append(echo);
      regions.set(el, { el, held: held.get(el) ?? [], layout, echo, bones: drawn, live: live.map((l) => l.bone), inset: [el.clientLeft, el.clientTop], count: waiting(el) });
    }
  };

  /** The boxes after `el`, up the tree: what moves when it changes height. */
  const following = (el: Element): HTMLElement[] => {
    const out: HTMLElement[] = [];
    for (let e: Element | null = el; e && e !== doc.body && out.length < 40; e = e.parentElement) {
      for (let s = e.nextElementSibling; s && out.length < 40; s = s.nextElementSibling) {
        if (!TABLE.test(s.tagName) && !ours(s)) out.push(s as HTMLElement);
      }
      if (/auto|scroll/.test(getComputedStyle(e).overflowY)) break;
    }
    return out;
  };

  /** Make a change of height, then let what follows glide from where it was. */
  const glide = (els: Element[], change: () => void) => {
    const rest = still() ? [] : [...new Set(els.flatMap(following))].filter((e) => places.has(e));
    change();
    // Read together, then start: an animation begun between two reads lays the page out again.
    const moved = rest.map((e) => [e, places.get(e)!, e.getBoundingClientRect()] as const);
    for (const [e, from, now] of moved) {
      if (!e.isConnected) continue;
      const [dx, dy] = [from.left - now.left, from.top - now.top];
      if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && from.top < win.innerHeight) {
        e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: MOVE_MS, easing: EASE });
      }
    }
  };

  /** Shapes leave over the content, outside the page's own tree, so nothing in it is restyled. */
  const depart = (echo: HTMLElement, rect: DOMRect | undefined, from: Bone[], to?: Bone[], now?: DOMRect, [il, it] = [0, 0]) => {
    const seen = performance.now() - startedAt > HOLD_MS;
    echo.remove();
    if (!rect || !seen || still() || rect.bottom < 0 || rect.top > win.innerHeight) return;
    echo.classList.add("is-now", "is-leaving");
    // Only the shapes travel, not the cover's colour, its holes or the light.
    const [veil, shape] = echo.children as unknown as HTMLElement[];
    veil!.removeAttribute("style");
    echo.children[2]?.remove();
    echo.style.cssText = `left:${rect.left + il}px;top:${rect.top + it}px;width:${rect.width - 2 * il}px;height:${Math.min(rect.height - 2 * it, win.innerHeight - rect.top)}px`;
    doc.body.append(echo);
    const calm = !to || (from.filter(isCard).length === to.filter(isCard).length && from.every((b) => to.some((x) => same(x, b))));
    const duration = calm ? 120 : MOVE_MS;
    if (to && !calm) {
      const [a, b] = journey(from.filter(isBar), to.filter(isBar));
      // Only now is it cut out: a shape on its way is a new one every frame.
      shape!.classList.add("is-moving");
      shape!.style.height = "";
      if (a.length) shape!.animate([a, b].map((x) => ({ clipPath: `path("${outline(x)}")` })), { duration, easing: EASE, fill: "forwards" });
      else shape!.remove();
      const cards = align(from.filter(isCard), to.filter(isCard), (x, y) =>
        Math.abs(x[1] - y[1]) > 8 || Math.abs(x[3] - y[3]) > 8 ? 0 : Math.abs(x[4] - y[4]) <= 4 ? 3 : 1);
      const surfaces = veil!.children;
      let i = 0;
      for (const [p, q] of cards) {
        if (!p) continue;
        const s = surfaces[i++]!;
        if (q) s.animate([p, q].map((c) => ({ left: `${c[1]}px`, top: `${c[2]}px`, width: `${c[3]}px`, height: `${c[4]}px` })), { duration, easing: EASE, fill: "forwards" });
        else s.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.98)" }], { duration: duration / 2, easing: EASE, fill: "forwards" });
      }
    }
    if (now && (now.top !== rect.top || now.left !== rect.left)) {
      echo.animate([{ transform: "none" }, { transform: `translate(${now.left - rect.left}px,${now.top - rect.top}px)` }], { duration, easing: EASE, fill: "forwards" });
    }
    const fade = echo.animate([{ opacity: 1 }, { opacity: calm ? 0 : 0.7, offset: 0.5 }, { opacity: 0 }], { duration, easing: "linear", fill: "forwards" });
    fade.onfinish = () => echo.remove();
    fade.oncancel = () => echo.remove();
  };

  /** Shows what arrived, at once, and sends the shapes to it. One layout, however many regions. */
  const uncover = (open: Region[], news = new Map<Region, Node[]>()): (() => void) => {
    if (!open.length) return () => {};
    // Waiting for more: it is covered again below, so nothing of it moves or leaves.
    const waits = new Set(open.filter((r) => waiting(r.el)));
    glide(open.filter((r) => r.layout.h && r.el.isConnected && !waits.has(r)).map((r) => r.el), () => {
      for (const r of open) {
        regions.delete(r.el);
        // What still waits inside itself is a page's frame, not data.
        const data = (news.get(r) ?? []).filter((n) => !(n instanceof Element && waiting(n)));
        arrived.set(r.el, [...(arrived.get(r.el) ?? []), ...data]);
        for (const el of [r.el as HTMLElement, ...r.held]) release(el);
        r.echo.remove();
      }
    });
    const calm = still();
    const plans = open.map((r) => {
      // Gone, or waiting for more: there is nothing final to travel to.
      if (calm || !r.el.isConnected || waits.has(r)) return { r };
      // No row or card came or went: what differs is a word or a line, and a fade says that best.
      // A container taller than its content cannot tell.
      const { h, c } = r.layout;
      if ((h || c > r.el.clientHeight + 1) && Math.abs(r.el.scrollHeight - c) < ROW) return { r, now: r.el.getBoundingClientRect() };
      return { r, now: r.el.getBoundingClientRect(), to: scan(r.el, win.innerHeight, false, true).map((l) => l.bone).filter((b) => !r.live.some((k) => same(k, b))) };
    });
    return () => {
      // Covered again in the same breath: the shapes never left.
      for (const { r, to, now } of plans) if (!regions.has(r.el)) depart(r.echo, places.get(r.el), r.bones, to, now, r.inset);
    };
  };

  // ------------------------------------------------- cards only data brings

  const expect = () => {
    // Every read first, then every write.
    const held: (() => void)[] = [];
    const cards = layouts().filter((l) => l.p !== undefined && distance(l.u, key) <= 1);
    const e = cards.length ? env() : "";
    for (const layout of cards) {
      if (layout.p === undefined || layout.e !== e || phantoms.size >= 8) continue;
      if ([...phantoms].some((p) => p.layout === layout)) continue;
      const parent = resolve(doc, layout.p);
      if (!parent || settled.has(parent) || childAt(parent, layout.k)) continue;
      if (Math.abs(win.innerWidth - Number(layout.s)) / win.innerWidth > MAX_WIDTH_DRIFT) continue;
      // A row of such cards: each follows the place held for the one before.
      const after = layout.a ? (childAt(parent, layout.a) ?? [...phantoms].find((p) => p.parent === parent && p.seg === layout.a)?.el) : undefined;
      if (layout.a && !after) continue;
      const css = getComputedStyle(parent);
      const row = css.display.endsWith("flex") && css.flexDirection.startsWith("row");
      const [margin, column] = (layout.m ?? "").split("|");
      const el = doc.createElement("div");
      el.className = "dejabone dejabone-card";
      el.style.cssText = `height:${layout.h}px;margin:${margin};${column ? `grid-column:${column};` : ""}${row ? "" : "min-"}width:${layout.w}px`;
      el.append(draw(unpack(layout.b), layout.f, behind(parent)));
      held.push(() => parent.insertBefore(el, after ? after.nextSibling : parent.firstChild));
      phantoms.add({ layout, el, parent, seg: layout.k });
    }
    for (const hold of held) hold();
  };

  /** The card came, so it takes the place held for it; or nothing waits any more, so the place closes. */
  const settlePhantoms = (done: boolean) => {
    for (const p of phantoms) {
      const came = p.parent.isConnected && childAt(p.parent, p.seg);
      if (!came && !done && p.el.isConnected) continue;
      phantoms.delete(p);
      settled.add(p.parent);
      if (!p.el.isConnected) continue;
      const rect = places.get(p.el);
      const echo = p.el.firstElementChild as HTMLElement;
      const bones = unpack(p.layout.b);
      if (came) p.el.remove();
      else {
        glide([p.el], () => p.el.remove());
        write((all) => all.filter((l) => !(l.p === p.layout.p && l.k === p.layout.k && l.u === p.layout.u)));
      }
      depart(echo, rect, bones, came ? scan(came, win.innerHeight, true, true).map((l) => l.bone) : undefined);
    }
  };

  // ------------------------------------------------------------ measuring

  const done = () => {
    win.clearTimeout(after);
    after = 0;
    targets.clear();
    late.clear();
    before.clear();
  };

  const measure = () => {
    win.clearTimeout(timer);
    timer = 0;
    if (watched.size) return;
    const made: Layout[] = [];
    const [e, t] = [env(), today()];
    const depth = win.innerHeight;
    const take = (el: Element, extra: Partial<Layout>): Layout | undefined => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return undefined;
      const leaves = scan(el, depth, extra.p !== undefined);
      if (!leaves.length) return undefined;
      return { k: "", u: key, s: "", e, w: Math.round(r.width), h: Math.round(r.height * 100) / 100, c: el.scrollHeight, t, b: pack(leaves.map((l) => l.bone)), f: coats(leaves, behind(extra.p === undefined ? el : el.parentElement)), g: gaps(el), ...extra };
    };
    if (key === urlKey(...place())) {
      for (const [el, { path, count, height }] of [...targets].slice(0, MAX_REGIONS)) {
        if (!el.isConnected || waiting(el)) continue;
        const l = take(el, { k: hash(path), s: String(count) });
        // The same height empty and full: the page sets it, so it is not held.
        if (l) made.push(Math.abs(l.h - height) < 1 ? { ...l, h: 0 } : l);
      }
      for (const [el, { parent, batch: at }] of late) {
        if (made.length >= MAX_REGIONS || !el.isConnected || el.parentElement !== parent || TABLE.test(el.tagName)) continue;
        const css = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        if (/absolute|fixed/.test(css.position) || css.display === "inline" || box.height < 16 || box.width * box.height < 4_000) continue;
        if ([...late.keys()].some((o) => o !== el && o.contains(el))) continue;
        if ([...targets].some(([o, x]) => x.batch === at && o.contains(el))) continue;
        let prev = el.previousElementSibling;
        while (prev && ours(prev)) prev = prev.previousElementSibling;
        const column = css.gridColumnStart === "auto" ? "" : `${css.gridColumnStart}/${css.gridColumnEnd}`;
        const l = take(el, { k: segment(el), p: before.get(parent)?.path || pathOf(parent), a: prev ? segment(prev) : "", m: `${css.margin}|${column}`, s: String(win.innerWidth) });
        if (l) made.push(l);
      }
    }
    // Kept for as long as the page may still change, and then measured again.
    win.clearTimeout(after);
    after = win.setTimeout(done, Math.max(0, until - performance.now()));
    const id = (l: Layout) => `${l.k} ${l.u} ${l.e} ${l.p ?? ""}`;
    const face = (l: Layout) => `${id(l)} ${l.w} ${l.h} ${l.c} ${l.s} ${l.b} ${l.f} ${l.g} ${l.t}`;
    const known = new Set(layouts().map(face));
    // The page is what the store already says: write nothing.
    if (made.every((l) => known.has(face(l)))) return;
    const mine = new Map(made.map((l) => [id(l), l]));
    write((all) => {
      const widths = new Map<string, number>();
      return [
        ...made,
        ...all.filter((l) => {
          const m = mine.get(id(l));
          if (!m) return true;
          // One more window width is kept beside the new one.
          const n = widths.get(id(l)) ?? 0;
          widths.set(id(l), n + 1);
          return Math.abs(l.w - m.w) > 1 && n < 1;
        }),
      ];
    });
  };

  /** Something is still on its way to its place. What never ends (a pulse, a clock) is not. */
  const moving = () => doc.getAnimations().some((a) => a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime));

  const later = (tries = 0) => {
    if (timer) win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      if (tries < 4 && moving()) later(tries + 1);
      else if (win.requestIdleCallback) win.requestIdleCallback(measure, { timeout: 2_000 });
      else measure();
    }, QUIET_MS);
  };

  // ------------------------------------------------------------- watching

  const reset = () => {
    uncover([...regions.values()])();
    settlePhantoms(true);
    watched.clear();
    before.clear();
    targets.clear();
    late.clear();
    spent = new WeakSet();
    settled = new WeakSet();
    arrived.clear();
  };

  const sweep = (records: MutationRecord[]) => {
    batch++;
    // A new page: what the last one was waiting for is no longer coming.
    if (watched.size && place()[0] !== page) reset();
    // 1. Which bars are gone, and what is in their place?
    let landed = false;
    for (const [bar, chain] of watched) {
      if (bar.isConnected && isPlaceholder(bar)) continue;
      watched.delete(bar);
      landed = true;
      const el = chain.find((e) => e.isConnected && !TABLE.test(e.tagName) && getComputedStyle(e).display !== "inline");
      const was = el && before.get(el);
      if (was) targets.set(el, { ...was, batch });
    }
    // Before anything is measured: a card and the place held for it are both on the page now.
    settlePhantoms(false);
    // 2. Data landed in a covered region: open it now, whatever else it still waits for.
    const news = new Map<Region, Node[]>();
    if (regions.size) {
      const into = (n: Node) => {
        for (const r of regions.values()) if (r.el.contains(n)) return r;
        return undefined;
      };
      for (const m of records) {
        const r = into(m.target);
        if (!r) continue;
        for (const n of m.addedNodes) if (!ours(n) && n.isConnected && (n.nodeType === 1 || (n as Text).data?.trim())) news.set(r, [...(news.get(r) ?? []), n]);
        for (const n of m.removedNodes) if (!news.has(r) && n instanceof Element && isPlaceholder(n)) news.set(r, []);
      }
      for (const r of regions.values()) {
        if (!news.has(r) && (!r.el.isConnected || !r.echo.isConnected || waiting(r.el) !== r.count)) news.set(r, []);
      }
    }
    const send = uncover([...news.keys()], news);
    // 3. New bars start, or join, a wait.
    const fresh: Element[] = [];
    for (const list of lists) for (const bar of list) if (!watched.has(bar) && bar.checkVisibility()) fresh.push(bar);
    if (fresh.length) {
      if (!watched.size && !landed) {
        if (after) done();
        page = place()[0];
        key = urlKey(...place());
        startedAt = performance.now();
        alone = tooLate;
        tooLate = false;
        before.clear();
        arrived.clear();
        spent = new WeakSet();
        settled = new WeakSet();
      }
      for (const bar of fresh) {
        const chain: Element[] = [];
        for (let e = bar.parentElement; e && e !== doc.body; e = e.parentElement) {
          // A table is one thing: what is inside it is neither covered nor measured on its own.
          if (TABLE.test(e.tagName)) chain.length = 0;
          else chain.push(e);
        }
        watched.set(bar, chain);
        for (const e of chain) {
          const b = before.get(e);
          if (!b) before.set(e, { path: "", count: 1, height: 0 });
          else if (!b.path) b.count++;
        }
      }
      // Read together, before anything is covered: one layout, not one per region.
      for (const [el, b] of before) {
        if (b.path) continue;
        b.path = pathOf(el, before);
        b.height = el.getBoundingClientRect().height;
      }
    }
    if (watched.size) {
      if (!alone && (fresh.length || landed || news.size)) {
        // First, because it moves everything below it to where it will be.
        expect();
        const e = env();
        const chosen = new Map<Element, Layout>();
        const asked = new Map<Element, Layout | undefined>();
        for (const chain of watched.values()) {
          if (chain.some((c) => regions.has(c))) continue;
          for (const c of chain) {
            if (spent.has(c)) break;
            if (!asked.has(c)) {
              const w = c.getBoundingClientRect().width;
              asked.set(c, w && !TABLE.test(c.tagName) ? best(layouts(), hash(before.get(c)?.path ?? pathOf(c)), key, () => String(before.get(c)?.count), e, w) : undefined);
            }
            const l = asked.get(c);
            if (l) {
              chosen.set(c, l);
              break;
            }
          }
        }
        cover(chosen);
      }
    }
    send();
    // What appears until the page is quiet came with the data, unless it is a
    // page's frame: that comes beside, or around, something that still waits.
    if (landed) until = performance.now() + AFTER_MS;
    if (watched.size || landed || timer || after) {
      const waits = new Set<Node>();
      for (const m of records) for (const n of m.addedNodes) if (n instanceof Element && waiting(n)) waits.add(m.target);
      for (const m of records) {
        if (!(m.target instanceof Element) || m.target === doc.body || (fresh.length && !landed) || waits.has(m.target)) continue;
        for (const n of m.addedNodes) if (n instanceof Element && !ours(n) && n.isConnected) late.set(n, { parent: m.target, batch });
      }
    }
    // A notice often lands just after the last region. Its place is kept for a moment, then closed.
    if (watched.size) {
      win.clearTimeout(closing);
      closing = 0;
    } else if (phantoms.size && !closing) {
      closing = win.setTimeout(() => {
        closing = 0;
        settlePhantoms(true);
      }, 2 * QUIET_MS);
    }
    // Only data restarts the wait: a clock or a live feed never lets a page be quiet.
    if ((targets.size || late.size) && (landed || !timer)) later();
    note();
    // Our own changes are not news.
    observer.takeRecords();
  };

  // Once a frame, just before it is painted: however often the page changed since
  // the last one, it is laid out once, for this and for the paint.
  let queue: MutationRecord[] = [];
  let due = 0;
  const run = () => {
    win.cancelAnimationFrame(due);
    due = 0;
    const records = queue;
    queue = [];
    if (records.length) sweep(records);
  };
  const collect = (all: MutationRecord[]) => {
    // Shapes that have faded leave the page by themselves.
    const records = all.filter((m) => m.target !== doc.body || ![...m.addedNodes, ...m.removedNodes].every(ours));
    if (!records.length || !(any() || watched.size || timer || after || phantoms.size)) return;
    queue.push(...records);
    // Inside another page's frame a paint does not wait for this page's animation
    // frame, so the change would be seen first.
    if (win !== win.parent) return run();
    due ||= win.requestAnimationFrame(run);
  };
  const observer = new win.MutationObserver(collect);
  const forget = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) store = undefined;
  };
  // Leaving before the page went quiet: this is the last chance to see it.
  const hide = () => {
    run();
    if (timer) measure();
  };
  win.addEventListener("storage", forget);
  win.addEventListener("pagehide", hide);
  // The page moved under the shapes, so where they are is asked again.
  doc.addEventListener("scroll", note, { capture: true, passive: true });
  // A hidden page has no frames.
  doc.addEventListener("visibilitychange", run);
  observer.observe(doc.body, { childList: true, subtree: true });
  if (any()) sweep([]);

  current = {
    stop() {
      observer.disconnect();
      win.cancelAnimationFrame(due);
      doc.removeEventListener("visibilitychange", run);
      win.clearTimeout(timer);
      win.clearTimeout(closing);
      win.clearTimeout(lamp);
      win.clearTimeout(after);
      win.removeEventListener("storage", forget);
      win.removeEventListener("pagehide", hide);
      doc.removeEventListener("scroll", note, { capture: true });
      reset();
      doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((x) => x !== sheet);
      current = undefined;
    },
  };
  return current;
}
