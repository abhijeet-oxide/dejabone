// dejabone: a skeleton that remembers the page.
//
// What a page will look like is not knowable before its data arrives: the
// server decides how many rows there are and which cards appear. What pages
// here have looked like is. So this file watches the page: when a region that
// was waiting settles, it stores the geometry of what arrived; the next time
// that region waits, it draws the layout most likely to come.
//
//   blank    the app has drawn nothing yet: show the window as it was.
//   wait     a placeholder appears: find the nearest container with a layout,
//            hold it at its height and show its shapes instead.
//   arrive   any data lands in it: the page shows at once, the shapes glide
//            to it and fade.
//   settle   nothing waits: measure what arrived when the browser is idle.
//
// Four rules hold it together. The page's own tree is never touched: all of
// this is one stylesheet that is not in the document. A skeleton can never be
// clicked, so it can never be in the way. Data is never held back for an
// animation. And only shapes and colours are stored: no text, and addresses
// only as hashes.
import { type Bone, best, blend, crosses, distance, squeeze, expand, extend, hash, journey, type Layout, near, pack, remember, type Shipped, sketch, tidy, trim, unpack, urlKey, valid } from "./core.js";
import { BASE, EASE, inkColor, LEAVE, LEAVING, leave, none, outline, rules, type Tone } from "./draw.js";
import { childAt, clear, coatOf, coats, gaps, holdsReal, isBar, isCard, type Leaf, nameOf, pathOf, px, resolve, same, scan, segment, selector, spoken, TABLE } from "./scan.js";

export const KEY = "dejabone.v3";
/** What placeholders are called: ours, and those of the common libraries. */
const KNOWN = [".bone", ".react-loading-skeleton", ".MuiSkeleton-root", ".ant-skeleton", ".chakra-skeleton", ".mantine-Skeleton-root", ".v-skeleton-loader", ".el-skeleton", ".p-skeleton", ".q-skeleton", ".n-skeleton", ".t-skeleton", ".arco-skeleton", ".semi-skeleton", ".rt-Skeleton", ".fui-Skeleton", ".cds--skeleton", ".k-skeleton", ".e-skeleton", ".skeleton-loader", "ion-skeleton-text", "sl-skeleton", "wa-skeleton", ".placeholder-glow .placeholder", ".placeholder-wave .placeholder", "[data-slot=skeleton]"];

const MAX_REGIONS = 48;
const LIGHT_MS = 450;
const QUIET_MS = 500;
/** An answer nothing visibly waited for still changes the page; this long after the last one that did, it counts. */
const AFTER_MS = 3_000;
const MOVE_MS = 280;
const FADE_MS = 140;
/** How often a page that waits is looked at for what no event tells. */
const BEAT_MS = 1_000;
/** Whatever happens, the page can be scrolled again after this. */
const LOCK_MS = 10_000;
/** An app that has drawn nothing by now will not: its blank page is shown as it is. */
const BLANK_MS = 15_000;
/** Shorter than any row or card. */
const ROW = 24;
/** The window itself, before the app has drawn anything in it. */
const WINDOW = "@";

interface Region {
  el: Element;
  layout: Layout;
  /** all of its shapes, less what is real already */
  bones: Bone[];
  tone: Tone;
  /** what is drawn of it now: the part near the window */
  top: number;
  height: number;
  /** its rules, for where it stands now: what comes before it in the page moves it */
  css: () => string;
  /** containers inside it, at the height they will have; its own, so that they go with it wherever the app has moved them */
  held: [Element, Layout][];
  /** what was real under it: it neither travels nor is travelled to */
  live: Bone[];
  /** how many bars it held: another number means data landed */
  count: number;
  /** the page has a ::before or ::after of its own here */
  own: boolean;
  /** what is not in its place yet, and the room above it for what is still to come */
  pushes: [Element, number][];
}
/** A card that only exists once data does: the place held for it. */
interface Card {
  layout: Layout;
  parent: Element;
  /** the parent's own position, before anything was said about it */
  free: boolean;
  bones: Bone[];
  tone: Tone;
  /** what makes the room, in what way, and how much of it */
  by: Element;
  as: "margin-bottom" | "padding-top" | "padding-bottom" | "min-height";
  room: number;
  /** the width it gives its parent, which can make a row wrap */
  wide?: number;
  /** what follows it on its line, and the margin that keeps it from standing where the card will */
  follows?: [Element, number];
  /** how much there is now of what `layout.m` says there will be */
  space: () => number;
  /** and before anything was held */
  was: number;
  /** the margin that went out through the bottom of the parent before the room was made there */
  trail?: number;
}
interface Before {
  /** its place when the wait began: what arrives later moves its siblings */
  path: string;
  /** what led to the wait, see `remember` */
  x: string;
  /** how many bars it held */
  count: number;
  height: number;
}
interface Gone {
  el: Element;
  rect: DOMRect | undefined;
  from: Bone[];
  tone: Tone;
  to?: () => Bone[] | undefined;
}

export interface Options {
  /** Classes (or CSS selectors) of your own placeholders, beside the ones known already. */
  classes?: string[];
  /** Whether to do without motion. By default the system's setting decides. */
  reducedMotion?: () => boolean;
  /** How long a wait may last before its skeleton shows, in ms. Below 150 a fast answer flashes one; 0 is for an app whose page change covers that. */
  delay?: number;
  /** What else changes every measurement, such as a compact view: each answer has layouts of its own. */
  variant?: () => string;
  /** Layouts learnt elsewhere, by the command `npx dejabone` or from `memory()`: a first visit is then drawn like a second one. */
  seed?: Shipped[];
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

const today = () => Math.floor(Date.now() / 86_400_000);

/** What is remembered, as far as it can be read. */
export function read(): Layout[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(all) ? all.filter((l) => valid(l) && near(today(), l.t, 30)) : [];
  } catch {
    return [];
  }
}

/** A card that is all there is in its parent, which is empty until then: the parent has no size to go by. */
const lonely = (l: Layout) => !l.a && !l.q;

const touch = (a: Bone, [l, t, r, b]: Leaf["box"]) => a[1] < r && l < a[1] + a[3] && a[2] < b && t < a[2] + a[4];

/** Starts watching. A second call returns the first watcher. */
export function install({ classes = [], reducedMotion: still = calmest, variant = () => "", delay: hold = 150, seed: given = [] }: Options = {}): Dejabone {
  if (current) return current;
  const seed = expand(given);
  const doc = document;
  const storage = localStorage;
  const win = doc.defaultView as Window & typeof globalThis;
  const root = doc.documentElement;
  const names = [...KNOWN, ...classes.map((c) => (/^[\w-]+$/.test(c) ? `.${CSS.escape(c)}` : c))].join();
  const isPlaceholder = (el: Element) => el.matches(names);
  // Not a <style>: a strict content security policy would refuse it.
  const base = new CSSStyleSheet();
  base.replaceSync(BASE);
  const sheet = new CSSStyleSheet({ media: "screen" });
  /** what leaves has its own: a change to one makes the browser look again only at what that one is about */
  const away = new CSSStyleSheet({ media: "screen" });
  const ours = [base, away, sheet];
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, ...ours];
  storage.removeItem("dejabone.v2");

  let store: Layout[] | undefined;
  /** every bar that waits, with the containers around it */
  const watched = new Map<Element, Element[]>();
  /** placeholders on the page that do not show */
  const dormant = new Set<Element>();
  const before = new Map<Element, Before>();
  const regions = new Map<Element, Region>();
  const cards = new Set<Card>();
  const targets = new Map<Element, Before & { batch: number }>();
  const late = new Map<Element, { parent: Element; batch: number }>();
  /** containers whose page turned out to be another one: not covered again in this wait */
  let spent = new WeakSet<Element>();
  /** parents whose card came or did not: its place is held once */
  let settled = new WeakSet<Element>();
  /** what landed in a region that still waits: covered again, all of it stays visible */
  const arrived = new Map<Element, Node[]>();
  /** what each container showed last */
  const shown = new Map<string, string>();
  const places = new Map<Element, DOMRect>();
  let clicked: { el: Element; at: number } | undefined;

  /** Nothing is drawn by the app yet; and it is a page that starts so, which is learnt too. */
  let blank = false;
  let starts = false;
  let window_: Region | undefined;
  let alone = false;
  let page = "";
  let key = "";
  let startedAt = 0;
  let batch = 0;
  let noting = 0;
  let timer = 0;
  let closing = 0;
  let beating = 0;
  let until = 0;
  let after = 0;
  let locked: Element | undefined;
  /** its scrollbar takes room, which is kept while it cannot be used */
  let gutter = false;
  /** pictures are refused by the page's security policy */
  let plain = false;

  const env = () => getComputedStyle(root).fontSize + variant();
  const layouts = () => [...(store ??= read()), ...seed];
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
  /** Bars that wait inside. */
  const barsIn = (el: Element) => [...watched.keys()].filter((b) => el.contains(b));
  const look = (el: Element, depth: number, how?: Parameters<typeof scan>[3]) => scan(el, depth, isPlaceholder, how);

  // -------------------------------------------------------- the stylesheet

  let applied = "";
  /** heights to be tried before anything is covered */
  let holding: [Element, Layout][] = [];
  let pushed: [Element, number][] = [];
  /**
   * Boxes whose own ::before or ::after gives way to the skeleton's, or comes back. For the browser
   * that is one box that moves, a layout shift, unless there is a frame without either.
   */
  const between = new Set<Element>();
  let next = 0;
  const pause = (el: Element) => {
    between.add(el);
    next ||= win.requestAnimationFrame(() => {
      next = win.requestAnimationFrame(() => {
        next = 0;
        between.clear();
        apply();
      });
    });
  };
  /** What a height leaves out: padding and borders, where they are not counted in it. Asked once in a wait. */
  let frames = new WeakMap<Element, number>();
  const frame = (el: Element): number => {
    let n = frames.get(el);
    if (n === undefined) {
      const c = getComputedStyle(el);
      n = c.boxSizing === "border-box" ? 0 : px(c.paddingTop) + px(c.paddingBottom) + px(c.borderTopWidth) + px(c.borderBottomWidth);
      frames.set(el, n);
    }
    return n;
  };
  /** Says everything that is drawn and held in one go. What did not change costs nothing. */
  const apply = () => {
    let css = window_ ? window_.css() : "";
    // A flex box squeezes what is empty, so the height is the least height too.
    const keep = (el: Element, { h, g }: Layout) => (h ? `${selector(el)}{${["height", "min-height"].map((p) => `${p}:${Math.max(0, h - frame(el))}px!important;`).join("")}max-height:none!important;${g ? `margin-block:${g}!important` : ""}}` : "");
    for (const [el, l] of holding) css += keep(el, l);
    for (const [el, room] of [...pushed, ...[...regions.values()].flatMap((r) => r.pushes)]) css += `${selector(el)}{margin-top:${room}px!important}`;
    for (const r of regions.values()) css += r.held.map(([el, l]) => (r.el.contains(el) ? keep(el, l) : "")).join("") + keep(r.el, r.layout) + r.css();
    const rooms = new Map<Element, Card[]>();
    for (const c of cards) {
      if (c.room > 0) css += `${selector(c.by)}{${c.as}:${c.room}px!important${c.wide ? `;min-width:${c.wide}px!important` : ""}${c.trail ? `;margin-bottom:${c.trail}px!important` : ""}}`;
      if (c.follows) css += `${selector(c.follows[0])}{margin-inline-start:${c.follows[1]}px!important}`;
      rooms.set(c.parent, [...(rooms.get(c.parent) ?? []), c]);
    }
    for (const [el, all] of rooms) {
      if ([...regions.keys()].some((r) => r.contains(el))) continue;
      const end = Math.min(win.innerHeight * 2, Math.max(...all.flatMap((c) => c.bones.map((b) => b[2] + b[4]))) + 8);
      css += stage(el, all[0]!.free) + rules(selector(el), { ...common(all[0]!.tone), sheets: all.map((c) => ({ bones: c.bones, coat: coatOf(c.layout.f, c.tone.ground) })), top: 0, width: Math.max(el.clientWidth, ...all.map((c) => c.layout.w)), height: end, live: true, over: false });
    }
    // The bar for scrolling keeps its width, or the page would be laid out for another one.
    if (locked) css += `${selector(locked)}{overflow:hidden!important}${gutter ? `${locked === doc.body ? "html" : selector(locked)}{scrollbar-gutter:stable!important}` : ""}`;
    for (const el of between) if (el.isConnected) css += none(selector(el));
    // It has come in. Were the page to lose it for a moment, it must not come in again.
    if (performance.now() - startedAt > hold + LIGHT_MS) css = css.replace(/dejabone-in [^,}]*,?/g, "");
    if (css !== applied) sheet.replaceSync((applied = css));
  };
  const stage = (el: Element, free: boolean, more = "") => `${selector(el)}{isolation:isolate!important;${free ? "position:relative!important;" : ""}${more}}`;
  const isFree = (el: Element) => getComputedStyle(el).position === "static";
  const common = (tone: Tone) => {
    const now = performance.now() - startedAt;
    return { tone, delay: hold - now, light: Math.round(LIGHT_MS - now), still: still(), fixed: false, plain };
  };

  /** What shows behind `el`. */
  const behind = (el: Element | null): string => {
    for (let e = el; e; e = e.parentElement) {
      const color = getComputedStyle(e).backgroundColor;
      if (!clear(color)) return color;
    }
    return "Canvas";
  };
  const toneOf = (el: Element): Tone => {
    const css = getComputedStyle(el);
    const chosen = (name: string) => css.getPropertyValue(name).trim();
    return { ground: behind(el), text: css.color, color: chosen("--dejabone-color"), light: chosen("--dejabone-light") };
  };
  const faded = (r: Region) => JSON.stringify(toneOf(r.el)) !== JSON.stringify(r.tone);

  /** The shapes of a layout for a container this wide. Each card remembers its coat. */
  const fit = (l: Layout, w: number): Bone[] => {
    const f = near(w, l.w) ? 1 : w / l.w;
    let n = 0;
    const all = unpack(l.b);
    const out: Bone[] = all.map(([k, x, y, bw, h, r]) => [k, Math.round(x * f), y, isBar([k, 0, 0, 0, 0, 0]) ? bw : Math.round(bw * f), h, r, isCard([k, 0, 0, 0, 0, 0]) ? n++ : 0]);
    return f < 1 ? squeeze(all, out, l.w, w) : out;
  };

  /** The part of a container that is in the window, from its own top. */
  const inView = (el: Element, rect = el.getBoundingClientRect()): [number, number] => {
    const top = -(rect.top + el.clientTop);
    return [Math.max(0, top), top + win.innerHeight];
  };

  // --------------------------------------------------------------- drawing

  /** Covers containers. All reads; the stylesheet is written once, after. */
  const cover = (hits: Map<Element, Layout>) => {
    const outer = (el: Element) => [...hits.keys()].find((o) => o !== el && o.contains(el));
    const chosen = [...hits].filter(([el]) => !outer(el)).slice(0, MAX_REGIONS - regions.size);
    const vh = win.innerHeight;
    // Where things are is asked with everything at the height it will have, or what is below
    // a container that is still too low would be taken for another page.
    if (!alone && (hits.size > chosen.length || arrived.size)) {
      holding = [...hits];
      apply();
    }
    for (const [el, kept] of chosen) {
      // Already on screen: holding another height would move it.
      const layout = alone ? { ...kept, h: 0 } : kept;
      const rect = el.getBoundingClientRect();
      const css = getComputedStyle(el);
      const [from, to] = inView(el, rect);
      let real = look(el, Math.max(to, 0));
      const lives = (all: typeof real) => all.filter((l) => isBar(l.bone) && barsIn(l.el).every((b) => b === l.el));
      let live = lives(real);
      // The page is longer than what is remembered: a list that loads more of itself. It has its own placeholders.
      if (layout.h && live.some((l) => l.box[3] > layout.h + ROW)) continue;
      const total = layout.h || el.clientHeight;
      const top = from > vh / 2 ? Math.floor(from - vh / 2) : 0;
      const bottom = Math.min(total, Math.ceil(to + vh / 2));
      let bones = fit(layout, rect.width);
      const stored = Math.max(0, ...bones.map((b) => b[2] + b[4]));
      // Only what the window cut goes on. A list that was seen to its end has ended.
      if (layout.l && bottom > stored + ROW) bones = extend(bones, bottom, top);
      bones = bones.filter((b) => b[2] < bottom && b[2] + b[4] > top);

      // Whatever is only a frame around bars is hidden with them; what holds something real stays.
      const hide: Element[] = [];
      const mine = barsIn(el);
      const walk = (at: Element) => {
        for (const c of at.children) {
          if (!mine.some((b) => c.contains(b))) continue;
          if (isPlaceholder(c) || !holdsReal(c, isPlaceholder)) hide.push(c);
          else walk(c);
        }
      };
      walk(el);
      if (hide.some((h) => h.contains(doc.activeElement))) continue;
      const stays = () => real.filter((l) => isCard(l.bone) && !hide.some((h) => h.contains(l.el)));

      type Live = (typeof live)[number];
      // What comes after something that waits is not where it will be yet: it says nothing about the page.
      const isEarly = (l: Live) => mine.some((b) => b.compareDocumentPosition(l.el) & 4);
      // Data that landed is never drawn over: where it is not quite what was
      // stored it takes the place of the shapes it touches; where most of it is
      // somewhere else, the stored page is wrong and is given up.
      const news = arrived.get(el);
      // What still slides in says nothing either.
      const sliding = el.getAnimations({ subtree: true }).filter(ends).map((a) => (a.effect as KeyframeEffect).target);
      const slides = (l: Live) => sliding.some((s) => s?.contains(l.el));
      if (!alone && news) {
        const landed = live.filter((l) => news.some((n) => n.contains(l.el)) && !isEarly(l) && !slides(l));
        if (landed.filter(({ bone: o }) => !bones.some((b) => isBar(b) && near(b[2] + b[4] / 2, o[2] + o[4] / 2, 2))).length > landed.length / 4) {
          spent.add(el);
          continue;
        }
      }
      // How surely this is what was remembered so far down: a title may have another number in it, or make way for an icon, so its start or its length will do.
      const fits = ({ bone: o }: Live, down = 0) => Math.max(0, ...bones.map((b) => (isBar(b) && near(b[2], o[2] + down, 2) && near(b[4], o[4]) ? +near(b[1], o[1]) + +near(b[3], o[3]) : 0)));
      const isOff = (l: Live) => l.el !== el && isEarly(l) && !slides(l) && !fits(l);
      const held: [Element, Layout][] = alone ? [] : [...hits].filter(([inner]) => inner !== el && el.contains(inner));
      const pushes: [Element, number][] = [];
      const boxes: Element[] = [];
      const was = holding;
      const again = () => {
        holding = [...was, ...held];
        pushed = pushes;
        apply();
        real = look(el, Math.max(to, 0));
        live = lives(real);
      };
      // Where it will be is known, though. From the top down: a card that stays, as a table with its head
      // does, is as tall as it was remembered, and room is made above what comes after for what is still to come there.
      for (let turn = 0; !alone && turn < 16; turn++) {
        const so = held.length;
        for (const { el: card, bone: o } of stays()) {
          const old = card !== el && mine.some((b) => card.contains(b)) && bones.filter((b) => isCard(b) && [1, 2, 3].every((i) => near(b[i]!, o[i]!))).sort((a, b) => b[4] - a[4])[0];
          if (!old) continue;
          o[0] = old[0];
          if (near(old[4], o[4]) || held.some(([h]) => h === card) || live.some((l) => (card.contains(l.el) ? l.box[3] > o[2] + old[4] : l.bone[2] >= o[2] + o[4] - 1 && (!isEarly(l) || fits(l))))) continue;
          held.push([card, { ...layout, h: old[4], g: undefined }]);
        }
        if (held.length > so) {
          again();
          continue;
        }
        const first = live.find((l) => isOff(l) && !boxes.some((b) => b.contains(l.el)));
        if (!first) break;
        let box = first.el;
        const above = [...live.map((l) => l.el), ...mine].filter((e) => e !== first.el && e.compareDocumentPosition(first.el) & 4);
        while (box.parentElement && box.parentElement !== el && !above.some((a) => box.parentElement!.contains(a))) box = box.parentElement;
        boxes.push(box);
        // As far down as puts most of what is in it on something that is remembered; the nearest, if several do.
        const all = live.filter((l) => box.contains(l.el)).slice(0, 8);
        let [by, most] = [0, 0];
        for (const down of new Set(bones.map((b) => b[2] - first.bone[2]))) {
          const votes = down > 2 && down <= vh && fits(first, down) ? all.reduce((n, l) => n + fits(l, down), 0) : 0;
          if (votes > most || (votes === most && down < by)) [by, most] = [down, votes];
        }
        if (most < 2 || most < all.length) continue;
        const from = first.el.getBoundingClientRect().top;
        const push: [Element, number] = [box, px(getComputedStyle(box).marginTop) + by];
        pushes.push(push);
        again();
        // Margins run into each other, so what came of it is read, and put right.
        push[1] += by - (first.el.getBoundingClientRect().top - from);
        again();
      }
      const solid = stays();
      holding = was;
      pushed = [];
      // A card that stays is not drawn again, and no other card crosses its edge.
      const drawn = bones.filter((b) => (isCard(b) ? !solid.some((l) => same(l.bone, b) || crosses(l.bone, b)) : !live.some((l) => touch(b, l.box))));
      if (!drawn.some(isBar)) continue;
      // A card whose own words are nowhere near where they were remembered is somewhere else now, and what would
      // be drawn in it belongs to another one. Better the page's own placeholders than one page across another.
      const crossed = (c: Live) => drawn.some((b) => isBar(b) && touch(b, c.box));
      if (solid.some((c) => {
        const words = live.filter((l) => c.el.contains(l.el));
        return words.length && words.every(isOff) && crossed(c);
      })) {
        spent.add(el);
        continue;
      }
      const over = solid.some(crossed);
      if (over) for (let i = drawn.length - 1; i >= 0; i--) if (isCard(drawn[i]!) && live.some((l) => touch(drawn[i]!, l.box))) drawn.splice(i, 1);

      // Only now: what is real already has been taken out one by one.
      const shapes = tidy(drawn);
      const tone = toneOf(el);
      const scrolls = /auto|scroll/.test(css.overflowY + css.overflowX);
      const clip = scrolls ? "" : !live.length ? "overflow:clip!important;" : layout.h && el.scrollHeight > layout.h ? "overflow-y:clip!important;" : "";
      const height = Math.max(1, bottom - top);
      // A card held in it may have placed it already.
      const free = css.position === "static" || [...cards].some((c) => c.parent === el && c.free);
      const parts = rules("&", { ...common(tone), sheets: [{ bones: shapes, coat: coatOf(layout.f, tone.ground) }], top, width: el.clientWidth || Math.round(rect.width), height, live: live.length > 0 || scrolls, over });
      const own = between.has(el) || ["::before", "::after"].some((p) => getComputedStyle(el, p).content !== "none");
      if (own) pause(el);
      // What is said to a screen reader while it waits is still said.
      const said = hide.flatMap((h) => [...h.querySelectorAll("[role=status],[aria-live]")].filter(spoken));
      const paint = () => {
        const at = selector(el);
        const inside = `${at} :is(${names})`;
        return `${stage(el, free, clip)}${[...hide.map(selector), inside].join()}{visibility:hidden!important}${said.length ? `${said.map(selector).join()}{visibility:visible!important}` : ""}`
          + `${[inside, `${inside}::before`, `${inside}::after`, `${inside} *`].join()}{animation:none!important}${parts.replace(/^&|(?<=})&/g, at)}`;
      };
      regions.set(el, { el, layout, bones: shapes, tone, top, height, css: paint, own, pushes, held, live: live.map((l) => l.bone), count: mine.length });
    }
    holding = [];
  };

  /** The window before the app: the last thing that was seen here, or at a page like it. */
  const coverWindow = () => {
    if (!doc.body || window_) return;
    const w = win.innerWidth;
    const l = best(layouts(), { k: WINDOW, u: key, s: () => "0", e: env(), w, v: w, x: "~" });
    if (!l) return;
    const tone = toneOf(doc.body);
    const bones = tidy(fit(l, w));
    const css = rules("html", { ...common(tone), sheets: [{ bones, coat: coatOf(l.f, tone.ground) }], top: 0, width: w, height: win.innerHeight, live: false, over: false, fixed: true });
    window_ = { el: root, layout: l, bones, tone, top: 0, height: win.innerHeight, css: () => css, held: [], live: [], count: 0, own: false, pushes: [] };
  };

  /** While most of what can be scrolled is a skeleton, there is nothing to scroll to. */
  const lock = () => {
    const was = locked;
    locked = undefined;
    if (!alone && regions.size && performance.now() - startedAt < LOCK_MS) {
      const area = new Map<Element, number>();
      for (const { el } of regions.values()) {
        let s: Element | null = el;
        while (s && s !== doc.body && s !== root && !/auto|scroll/.test(getComputedStyle(s).overflowY) && s !== was) s = s.parentElement;
        if (!s || s === doc.body) s = root;
        const r = el.getBoundingClientRect();
        const box = s === root ? { left: 0, top: 0, right: win.innerWidth, bottom: win.innerHeight } : s.getBoundingClientRect();
        const seen = Math.max(0, Math.min(r.right, box.right) - Math.max(r.left, box.left)) * Math.max(0, Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top));
        const share = (area.get(s) ?? 0) + seen / Math.max(1, (box.right - box.left) * (box.bottom - box.top));
        area.set(s, share);
        if (share >= 0.5 && s.scrollHeight > s.clientHeight + 1) locked = s;
      }
      // What <body> says about scrolling is the window's, for as long as <html> says nothing.
      if (locked === root && getComputedStyle(root).overflowY === "visible" && (was === doc.body || getComputedStyle(doc.body).overflowY !== "visible")) locked = doc.body;
    }
    if (locked === was) return;
    if (locked && !was) gutter = locked === root || locked === doc.body ? win.innerWidth > root.clientWidth : (locked as HTMLElement).offsetWidth > locked.clientWidth + px(getComputedStyle(locked).borderLeftWidth) + px(getComputedStyle(locked).borderRightWidth);
    apply();
  };

  /**
   * Where things were when last painted. Read just after a paint, when it costs
   * nothing: asking once data has landed would lay the page out one more time.
   */
  const note = () => {
    if (noting || !(regions.size || cards.size)) return;
    noting = win.requestAnimationFrame(() => {
      win.setTimeout(() => {
        noting = 0;
        places.clear();
        for (const el of [...regions.keys(), ...[...cards].map((c) => c.by)]) {
          for (const e of [el, ...following(el)]) if (!places.has(e)) places.set(e, e.getBoundingClientRect());
        }
        for (const c of cards) places.set(c.parent, c.parent.getBoundingClientRect());
      });
    });
  };

  /** The boxes after `el`, up the tree: what moves when it changes height. */
  const following = (el: Element): HTMLElement[] => {
    const out: HTMLElement[] = [];
    for (let e: Element | null = el; e && e !== doc.body && e !== root && out.length < 40; e = e.parentElement) {
      for (let s = e.nextElementSibling; s && out.length < 40; s = s.nextElementSibling) {
        if (!TABLE.test(s.tagName)) out.push(s as HTMLElement);
      }
      if (/auto|scroll/.test(getComputedStyle(e).overflowY)) break;
    }
    return out;
  };

  /** What follows a container that changed height glides from where it was. */
  const glide = (els: Element[]) => {
    if (still()) return;
    const rest = [...new Set(els.flatMap(following))].filter((e) => places.has(e));
    // Read together, then start: an animation begun between two reads lays the page out again.
    const moved = rest.map((e) => [e, places.get(e)!, e.getBoundingClientRect()] as const);
    for (const [e, from, now] of moved) {
      const [dx, dy] = [from.left - now.left, from.top - now.top];
      if (!(near(dx, 0) && near(dy, 0)) && from.top < win.innerHeight) {
        e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: MOVE_MS, easing: EASE });
      }
    }
  };

  /** Shapes leave over the page that came, all of them as one, and in the same light step. */
  const depart = (gone: Gone[]) => {
    if (still() || performance.now() - startedAt <= hold + FADE_MS) return;
    const vh = win.innerHeight;
    const [a, b]: [Bone[], Bone[]] = [[], []];
    let moved = false;
    for (const { el, rect, from, to } of gone) {
      if (!rect) continue;
      const shift = (bones: Bone[], r: { left: number; top: number }) => bones.filter(isBar).map(([k, x, y, w, h, c]): Bone => [k, x + r.left + (el === root ? 0 : el.clientLeft), y + r.top + (el === root ? 0 : el.clientTop), w, h, c]);
      const start = shift(from, rect).filter((x) => x[2] < vh && x[2] + x[4] > 0);
      if (!start.length) continue;
      const now = el === root ? rect : el.isConnected ? el.getBoundingClientRect() : rect;
      const goal = to?.();
      const end = goal && shift(goal, now).filter((x) => x[2] < vh * 1.5);
      if (!end || start.every((x) => end.some((y) => same(x, y)))) {
        a.push(...start);
        b.push(...start.map((x): Bone => [x[0], x[1] + now.left - rect.left, x[2] + now.top - rect.top, x[3], x[4], x[5]]));
        moved ||= !near(now.top, rect.top);
      } else {
        const [p, q] = journey(start, end);
        a.push(...p);
        b.push(...q);
        moved = true;
      }
    }
    if (!a.length) return;
    away.replaceSync(`${LEAVE}{${LEAVING}background:${inkColor(gone[0]!.tone)}}`);
    leave(root, outline(a), outline(b), moved, moved ? MOVE_MS : FADE_MS, () => away.replaceSync(""));
  };

  // --------------------------------------------------- cards only data brings

  /** Holds a place for them, by making room beside what is there already. */
  const expect = () => {
    const off = (l: Layout) => Math.abs(l.c - win.innerWidth);
    // What came with the app is a guess about this page. Once it was seen here, that is known better.
    // So is what this very address held, once it was seen: a tab kept in the query has notices of its own.
    const seen = (u: string) => store!.some((o) => o.u === u);
    const all = layouts().filter((l) => l.p !== undefined && distance(l.u, key) <= +!seen(key) && (l.t || !seen(l.u))).sort((a, b) => off(a) - off(b));
    const e = env();
    for (let layout of all) {
      // What came side by side was stored as one, so one gap holds one: two would be drawn over each other.
      if (layout.e !== e || cards.size >= 8 || [...cards].some((c) => c.layout.p === layout.p && (c.layout.a === layout.a || c.layout.q === layout.q || c.layout.k === layout.k))) continue;
      const parent = resolve(doc, layout.p!);
      if (!parent || settled.has(parent) || (lonely(layout) && parent.childElementCount) || childAt(parent, layout.k)) continue;
      if (layout.s === "1" ? off(layout) > 1 || parent.clientWidth > layout.w + 1 : !near(parent.clientWidth, layout.w) && layout.t) continue;
      if (layout.s !== "1") layout = blend(all, layout, parent.clientWidth, "~", win.innerWidth);
      const above = layout.a ? childAt(parent, layout.a) : undefined;
      const below = layout.q ? childAt(parent, layout.q) : undefined;
      if ((layout.a && !above) || (layout.q && !below)) continue;
      const beside = layout.s === "1";
      const by = beside ? parent : (above ?? parent);
      const as = beside ? "min-height" : above ? "margin-bottom" : "padding-top";
      const space = () => (beside ? parent.getBoundingClientRect().height : apart(parent, above, below));
      const was = space();
      const room = beside ? layout.m! : px(getComputedStyle(by).getPropertyValue(as)) + layout.m! - was;
      const follows: Card["follows"] = below && layout.n != null ? [below, 0] : undefined;
      const card: Card = { layout, parent, free: isFree(parent), by, as, room, wide: beside && !follows ? widthOf(parent, layout.w) : undefined, follows, space, was, bones: tidy(fit(layout, layout.w)), tone: toneOf(parent) };
      cards.add(card);
    }
    if (!cards.size) return;
    // Margins may have run into each other, and the page may have put a placeholder of its own
    // where a card is expected: so what came of it is read, and put right.
    apply();
    // Beside something, the room is made where the card goes. How much that is depends on how the row
    // is packed, so it is read, one card after the other: each moves what follows it.
    for (const { follows, parent, layout } of cards) {
      if (follows) {
        follows[1] += layout.n! - lead(parent, follows[0]);
        apply();
      }
    }
    const leaks: Card[] = [];
    for (const [card, now] of [...cards].map((c) => [c, c.space()] as const)) {
      const off = card.layout.m! - now;
      if (near(off, 0, 0.5)) continue;
      if (card.as === "margin-bottom" && card.room > 0 && near(now, card.was, 0.5)) {
        // The margin of a last child goes out through the bottom of its parent, and into the next one's.
        // So the room is made inside, and what went out before still does.
        leaks.push(card);
        continue;
      }
      card.room = Math.max(0, card.room + off);
      if (off < -ROW) card.bones = [];
    }
    for (const card of leaks) {
      const css = getComputedStyle(card.parent);
      const own = card.room - card.layout.m! + card.was;
      Object.assign(card, { by: card.parent, as: "padding-bottom", room: Math.max(0, px(css.paddingBottom) + card.layout.m! - card.was - own), trail: Math.max(own, px(css.marginBottom)) });
    }
    // Whatever was learnt, a shape never stands where something real does: the row is another one now.
    // Its place is given up for this wait, and what stood there goes back.
    for (const card of cards) {
      if (card.layout.s !== "1") continue;
      const real = look(card.parent, win.innerHeight);
      // A box is a pixel wider all round than what is in it, and things in a row may stand side by side.
      if (card.bones.length && !card.bones.some(([k, x, y, w, h, r]) => real.some((l) => isBar(l.bone) && touch([k, x + 2, y + 2, w - 4, h - 4, r], l.box)))) continue;
      cards.delete(card);
      settled.add(card.parent);
      apply();
    }
  };
  /** What to say for `el` to be this wide inside its borders. */
  const widthOf = (el: Element, inside: number) => {
    const css = getComputedStyle(el);
    return css.boxSizing === "border-box" ? inside + px(css.borderLeftWidth) + px(css.borderRightWidth) : inside - px(css.paddingLeft) - px(css.paddingRight);
  };
  /** How far into `parent` this child starts, on the side that lines start on. */
  const lead = (parent: Element, el: Element) => {
    const [box, r] = [inner(parent), el.getBoundingClientRect()];
    return getComputedStyle(parent).direction === "rtl" ? box.left + parent.clientWidth - r.right : r.left - box.left;
  };
  /** From the bottom of what is above to the top of what is below; the parent's own edges where there is nothing. */
  const apart = (parent: Element, above?: Element, below?: Element): number => {
    const box = parent.getBoundingClientRect();
    return (below ? below.getBoundingClientRect().top : box.bottom - px(getComputedStyle(parent).borderBottomWidth)) - (above ? above.getBoundingClientRect().bottom : box.top + parent.clientTop);
  };

  /** The card came, so it takes its place; or nothing waits any more, so the place closes. */
  const settle = (done: boolean): Gone[] => {
    const gone: Gone[] = [];
    for (const c of cards) {
      const came = c.parent.isConnected ? childAt(c.parent, c.layout.k) : undefined;
      if (!came && !done && c.parent.isConnected && c.by.isConnected) continue;
      cards.delete(c);
      settled.add(c.parent);
      if (!came && done) write((all) => all.filter((l) => !(l.p === c.layout.p && l.k === c.layout.k && l.u === c.layout.u)));
      gone.push({ el: c.parent, rect: places.get(c.parent), from: c.bones, tone: c.tone, to: came ? () => tidy(look(came, win.innerHeight, { self: true, soon: true, from: inner(c.parent) }).map((l) => l.bone)) : undefined });
    }
    return gone;
  };
  const inner = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { left: r.left + el.clientLeft, top: r.top + el.clientTop };
  };

  // -------------------------------------------------------------- measuring

  /** What this visit has stored so far, and what it put aside: a page measured again is not another visit. */
  let mine: { added: Set<string>; gone: Layout[] } | undefined;

  const done = () => {
    mine = undefined;
    win.clearTimeout(after);
    after = 0;
    targets.clear();
    late.clear();
    before.clear();
    starts = false;
  };

  const measure = () => {
    win.clearTimeout(timer);
    timer = 0;
    if (watched.size) return;
    const made: [Layout, string][] = [];
    const depth = win.innerHeight;
    const make = (leaves: Leaf[], ground: Element | null, more: Partial<Layout>): Layout | undefined => {
      if (!leaves.some((l) => isBar(l.bone))) return undefined;
      const bones = leaves.map((l) => l.bone);
      return { k: "", u: key, s: "0", e: env(), w: 0, h: 0, c: 0, t: today(), b: pack(bones), z: sketch(bones), f: coats(leaves, behind(ground)), ...more };
    };
    const cut = (el: Element) => el.scrollHeight > depth && { l: 1 };
    // The query may have been written while it loaded; another path is another page.
    if (page === place()[0]) {
      const seen = [...targets].filter(([el]) => el.isConnected).slice(0, MAX_REGIONS);
      for (const [el, { path, count, height, x }] of seen) {
        const r = el.getBoundingClientRect();
        // Scrolled inside itself, what is in it is not where it starts.
        if (!r.width || !r.height || el.scrollTop) continue;
        const h = Math.round(r.height * 100) / 100;
        // The same height empty and full: the page sets it, so it is not held.
        const l = make(look(el, depth), el, { k: hash(path), s: String(count), w: Math.round(r.width), h: Math.abs(h - height) < 1 ? 0 : h, c: el.scrollHeight, g: gaps(el), ...cut(el) });
        if (!l) continue;
        made.push([l, x]);
        shown.set(l.k, hash(l.z));
      }
      for (const l of notices(seen)) made.push([l, "~"]);
      if (starts && !win.scrollY && doc.body) {
        const l = make(look(doc.body, depth, { from: { left: 0, top: 0 } }), doc.body, { k: WINDOW, w: win.innerWidth, ...cut(root) });
        if (l) made.push([l, "~"]);
      }
    }
    // Kept for as long as the page may still change, and then measured again.
    win.clearTimeout(after);
    after = win.setTimeout(done, until - performance.now());
    const now = (store ??= read());
    const face = (l: Layout) => JSON.stringify({ ...l, x: 0 });
    // The page is what the store already says: write nothing.
    const news = made.filter(([l, x]) => {
      const causes = (o: Layout) => (o.x ?? "").split(" ");
      return !now.some((o) => face(o) === face(l) && causes(o).includes(x)) || now.some((o) => o.k === l.k && o.u === l.u && o.p === l.p && causes(o).includes(`${x}?`));
    });
    if (!news.length) {
      // It is stored, so it need not be held as well; where storing was refused this is all there is.
      if (storage[KEY]) store = undefined;
      return;
    }
    write((all) => {
      const text = (l: Layout) => JSON.stringify(l);
      const was = mine ? [...all.filter((l) => !mine!.added.has(text(l))), ...mine.gone] : all;
      const now = made.reduce((sum, [l, x]) => remember(sum, l, x), was);
      const [old, next] = [new Set(was.map(text)), new Set(now.map(text))];
      mine = { added: new Set([...next].filter((l) => !old.has(l))), gone: was.filter((l) => !next.has(text(l))) };
      return now;
    });
  };

  /** What came where nothing waited: a banner, a row of cards. Neighbours that came together are one. */
  const notices = (known: [Element, { batch: number }][]): Layout[] => {
    const out: Layout[] = [];
    const groups = new Map<Element, Element[]>();
    for (const [el, { parent, batch: at }] of late) {
      // More than a few at once is a page, not a notice.
      if (el.isConnected && el.parentElement === parent && !known.some(([o, k]) => (k.batch === at && o.contains(el)) || el.contains(o))) groups.set(parent, [...(groups.get(parent) ?? []), el]);
    }
    for (const [parent, els] of groups) {
      if (els.length > 6 || TABLE.test(parent.tagName) || [...late.keys()].some((o) => o.contains(parent))) continue;
      const fits = els.filter((el) => {
        const css = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        return !/absolute|fixed/.test(css.position) && css.display !== "inline" && box.height >= 16 && box.width * box.height >= 4_000;
      });
      const first = [...parent.children].find((c) => fits.includes(c));
      if (!first) continue;
      const row = [first];
      while (row.at(-1)!.nextElementSibling && fits.includes(row.at(-1)!.nextElementSibling!)) row.push(row.at(-1)!.nextElementSibling!);
      const seen = (el: Element | null, way: "previousElementSibling" | "nextElementSibling") => {
        while (el && !el.checkVisibility()) el = el[way];
        return el ?? undefined;
      };
      const [above, below] = [seen(first.previousElementSibling, "previousElementSibling"), seen(row.at(-1)!.nextElementSibling, "nextElementSibling")];
      // All there is in a container that waited: that is its page, and stored as such.
      if (!above && !below && known.some(([o]) => o === parent)) continue;
      const [top, bottom] = [first.getBoundingClientRect().top, Math.max(...row.map((r) => r.getBoundingClientRect().bottom))];
      // Beside something, or alone in a place kept for it, it pushes nothing down; but it can make what holds it taller.
      const level = below && below.getBoundingClientRect().top < bottom - 1;
      const beside = (!above && !below) || (above && above.getBoundingClientRect().bottom > top + 1) || level;
      const m = beside ? parent.getBoundingClientRect().height : apart(parent, above, below);
      const leaves = row.flatMap((el) => look(el, win.innerHeight, { self: true, from: inner(parent) }));
      if (!leaves.length) continue;
      const bones = leaves.map((l) => l.bone);
      out.push({ k: segment(first), u: key, s: beside ? "1" : "0", e: env(), w: parent.clientWidth, h: Math.round(bottom - top), c: win.innerWidth, t: today(), b: pack(bones), z: sketch(bones), f: coats(leaves, behind(parent)), p: before.get(parent)?.path || pathOf(parent), a: above && segment(above), q: below && segment(below), m: Math.round(m * 100) / 100, n: level ? Math.round(lead(parent, below) * 100) / 100 : undefined });
    }
    return out.slice(0, 8);
  };

  /** On its way to its place. What never ends (a pulse, a clock) is not. */
  const ends = (a: Animation) => a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime);
  const moving = () => doc.getAnimations().some(ends);

  // A font on its way will make every line another width.
  const later = (tries = 0) => {
    win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      if ((tries < 4 && moving()) || (tries < 9 && doc.fonts?.status === "loading")) later(tries + 1);
      else if (win.requestIdleCallback) win.requestIdleCallback(() => timer && measure(), { timeout: 2_000 });
      else measure();
    }, QUIET_MS);
  };

  // --------------------------------------------------------------- watching

  const alive = (bar: Element) => bar.isConnected && isPlaceholder(bar) && bar.checkVisibility();
  /** What belongs to one wait is cleared where the next begins. */
  const reset = () => {
    regions.clear();
    cards.clear();
    watched.clear();
    targets.clear();
    late.clear();
    window_ = undefined;
    locked = undefined;
    between.clear();
  };

  const begin = () => {
    frames = new WeakMap();
    if (after) done();
    [page] = place();
    key = urlKey(...place());
    // Straight on from the window's skeleton: nothing appears twice.
    if (!window_) startedAt = performance.now();
    before.clear();
    arrived.clear();
    spent = new WeakSet();
    settled = new WeakSet();
  };

  /** What was clicked just before a wait says a lot about what will come: the third tab brings the third page. */
  const cause = (): string => {
    if (!clicked || performance.now() - clicked.at > 1_500) return "";
    const { el } = clicked;
    return hash(el.isConnected ? pathOf(el) : nameOf(el));
  };

  /** Placeholders that these changes brought, or brought to light. */
  const found = (records: MutationRecord[]): Set<Element> => {
    const out = new Set<Element>();
    const add = (el: Element, deep: boolean) => {
      if (isPlaceholder(el)) out.add(el);
      if (deep && el.firstElementChild) for (const b of el.querySelectorAll(names)) out.add(b);
    };
    for (const m of records) {
      if (m.type === "attributes") add(m.target as Element, false);
      // Ten thousand rows at once: one question to what they are in, not one to each.
      else if (m.addedNodes.length > 20 && m.target instanceof Element) for (const b of m.target.querySelectorAll(names)) out.add(b);
      else for (const n of m.addedNodes) if (n.nodeType === 1 && n.isConnected) add(n as Element, true);
    }
    for (const el of dormant) out.add(el);
    return out;
  };

  const sweep = (records: MutationRecord[], again = false, bars = found(records)) => {
    batch++;
    // Boxes are found by their number among their siblings. Where that changed, the rules are put right
    // before anything is asked of the page, or what moves in them would start again.
    if (regions.size) apply();
    // A new page: what the last one was waiting for is no longer coming.
    if (watched.size && place()[0] !== page) {
      for (const bar of watched.keys()) bars.add(bar);
      reset();
    }
    // 1. Data landed in a covered region: open it now, whatever else it still waits for.
    // Nothing is asked of the page before the rules are off it: every answer
    // would cost a layout, and then another one without them.
    let landed = false;
    const lost: Element[][] = [];
    const lose = (gone: (bar: Element) => boolean) => {
      for (const [bar, chain] of watched) {
        if (!gone(bar)) continue;
        watched.delete(bar);
        lost.push(chain);
      }
    };
    const open = new Map<Region, Node[]>();
    const uncover = () => {
      const was = regions.size;
      for (const r of [...regions.values()]) if (open.has(r) || again || !r.el.isConnected || lost.some((c) => c.includes(r.el))) {
        open.set(r, open.get(r) ?? []);
        regions.delete(r.el);
        if (r.own) pause(r.el);
      }
      if (regions.size < was) apply();
    };
    lose((bar) => !bar.isConnected || !isPlaceholder(bar));
    if (regions.size) {
      for (const m of records) {
        if (m.type !== "childList") continue;
        for (const r of regions.values()) {
          if (!r.el.contains(m.target)) continue;
          const real = [...m.addedNodes].filter((n) => n.isConnected && (n.nodeType === 1 || (n as Text).data?.trim()));
          if (real.length) open.set(r, [...(open.get(r) ?? []), ...real]);
        }
      }
    }
    const gone = settle(false);
    if (gone.length) apply();
    uncover();
    const sure = lost.length;
    lose((bar) => !bar.checkVisibility() && Boolean(dormant.add(bar)));
    if (lost.length > sure) uncover();
    for (const [r, news] of open) {
      // What still waits inside itself is a page's frame, not data.
      const data = bars.size ? news.filter((n) => !(n instanceof Element && (n.matches(names) || n.querySelector(names)))) : news;
      if (data.length) arrived.set(r.el, [...(arrived.get(r.el) ?? []), ...data]);
    }
    // 2. What is where they waited?
    const asked = new Map<Element, boolean>();
    for (const chain of lost) {
      landed = true;
      const el = chain.find((e) => {
        if (!asked.has(e)) asked.set(e, e.isConnected && e.checkVisibility() && !TABLE.test(e.tagName) && getComputedStyle(e).display !== "inline");
        return asked.get(e);
      });
      const was = el && before.get(el);
      if (was) targets.set(el, { ...was, batch });
    }
    // 3. New bars start, or join, a wait.
    const fresh: Element[] = [];
    for (const bar of bars) {
      if (watched.has(bar)) continue;
      if (alive(bar)) {
        dormant.delete(bar);
        fresh.push(bar);
      } else if (bar.isConnected && isPlaceholder(bar)) dormant.add(bar);
      else dormant.delete(bar);
    }
    // The app has drawn something: the window is its own from here.
    let first = false;
    if (blank && doc.body && (fresh.length || look(doc.body, win.innerHeight, { max: 1 }).length)) {
      blank = false;
      first = true;
    }
    if (fresh.length) {
      if (!watched.size && !landed) begin();
      const click = cause();
      for (const bar of fresh) {
        const chain: Element[] = [];
        for (let e = bar.parentElement; e && e !== doc.body && e !== root; e = e.parentElement) {
          // A table is one thing: what is inside it is neither covered nor measured on its own.
          if (TABLE.test(e.tagName)) chain.length = 0;
          else chain.push(e);
        }
        watched.set(bar, chain);
        for (const e of chain) {
          const b = before.get(e);
          if (!b) before.set(e, { path: "", x: "", count: 1, height: 0 });
          else if (!b.path) b.count++;
        }
      }
      // Read together, before anything is covered: one layout, not one per region.
      for (const [el, b] of before) {
        if (b.path) continue;
        b.path = pathOf(el, before);
        b.x = `${click}~${shown.get(hash(b.path)) ?? ""}`;
        b.height = el.getBoundingClientRect().height;
      }
    }
    const last = first ? window_ : undefined;
    if (first) window_ = undefined;
    if (blank) coverWindow();
    // The page moved on to placeholders of its own making, as when its code has loaded: nothing that
    // was on screen before this started still waits, so there is nothing left to leave as it is.
    if (landed && ![...there].some((b) => watched.has(b))) {
      alone = false;
      there.clear();
    }
    if (watched.size && (fresh.length || landed || open.size)) {
      // First, because it moves everything below it to where it will be.
      if (!alone) expect();
      const e = env();
      const found = new Map<Element, Layout | undefined>();
      const all = layouts();
      // Where a page was given up, the parts of it that are known by themselves are still drawn.
      const chosen = new Map<Element, Layout>();
      do {
        chosen.clear();
        for (const chain of watched.values()) {
          if (chain.some((c) => regions.has(c))) continue;
          for (const c of chain) {
            if (spent.has(c)) break;
            if (!found.has(c)) {
              const w = c.getBoundingClientRect().width;
              const b = before.get(c);
              found.set(c, w && b ? best(all, { k: hash(b.path), u: key, s: () => String(b.count), e, w, v: win.innerWidth, x: b.x }) : undefined);
            }
            const l = found.get(c);
            if (l) {
              chosen.set(c, l);
              break;
            }
          }
        }
        cover(chosen);
      } while ([...chosen.keys()].some((c) => spent.has(c)));
    }
    apply();
    lock();
    // 4. What changed is on the page and in its place. Only now does anything move.
    const opened = [...open.keys()].filter((r) => !regions.has(r.el));
    for (const r of opened) {
      const wait = barsIn(r.el).length || !r.el.isConnected;
      gone.push({ el: r.el, rect: places.get(r.el), from: r.bones, tone: r.tone, to: wait ? undefined : () => {
        // No row or card came or went: what differs is a word or a line, and a fade says that best.
        // A container taller than its content cannot tell.
        const { h, c } = r.layout;
        if ((h || c > r.el.clientHeight + 1) && Math.abs(r.el.scrollHeight - c) < ROW) return undefined;
        return tidy(look(r.el, win.innerHeight, { soon: true }).map((l) => l.bone).filter((b) => !r.live.some((k) => same(k, b))));
      } });
    }
    if (last && !regions.size) gone.push({ el: root, rect: new DOMRect(), from: last.bones, tone: last.tone, to: () => tidy(look(doc.body, win.innerHeight, { from: { left: 0, top: 0 }, soon: true }).map((l) => l.bone)) });
    glide([...opened.filter((r) => r.layout.h && r.el.isConnected).map((r) => r.el), ...gone.filter((g) => !g.to && g.el !== root).map((g) => g.el)]);
    if (gone.length) depart(gone);

    // 5. What appears until the page is quiet came with the data, unless it is a
    // page's frame: that comes beside, or around, something that still waits.
    if (landed || first) until = performance.now() + AFTER_MS;
    if (watched.size || landed || timer || after) {
      const waits = new Set<Node>();
      for (const m of records) for (const n of m.addedNodes) if (n instanceof Element && barsIn(n).length) waits.add(m.target);
      for (const m of records) {
        if (m.type !== "childList" || m.target === doc.body || m.target === root || m.addedNodes.length > 6 || (fresh.length && !landed) || waits.has(m.target)) continue;
        for (const n of m.addedNodes) if (n instanceof Element && n.isConnected && late.size < 200) late.set(n, { parent: m.target as Element, batch });
      }
    }
    // A notice often lands just after the last region. Its place is kept for a moment, then closed.
    if (watched.size) {
      win.clearTimeout(closing);
      closing = 0;
      alone = alone && !landed;
    } else {
      alone = false;
      if (cards.size && !closing) {
        closing = win.setTimeout(() => {
          closing = 0;
          const left = settle(true);
          apply();
          glide(left.map((g) => g.el));
          depart(left);
        }, 2 * QUIET_MS);
      }
    }
    // Only data restarts the wait: a clock or a live feed never lets a page be quiet.
    if ((targets.size || late.size || starts) && !blank && (landed || first || !timer)) later();
    note();
    beat();
    listen();
  };

  /** Not everything is told: a stylesheet can hide a placeholder, a theme can change. So while it waits, it looks. */
  const beat = () => {
    if (beating || !(watched.size || window_)) return;
    beating = win.setTimeout(() => {
      beating = 0;
      const now = performance.now();
      if (blank && now - startedAt > BLANK_MS) {
        blank = false;
        window_ = undefined;
        apply();
      }
      if ([...watched.keys()].some((b) => !alive(b))) sweep([]);
      else if ([...regions.values()].some(faded)) sweep([], true);
      else if (locked && now - startedAt >= LOCK_MS) lock();
      beat();
    }, BEAT_MS);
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
    if (!records.length) return;
    const bars = found(records);
    if (watched.size || bars.size || timer || after || cards.size || blank) sweep(records, false, bars);
  };
  const collect = (records: MutationRecord[]) => {
    for (const r of records) queue.push(r);
    // Inside another page's frame a paint does not wait for this page's animation
    // frame, so the change would be seen first. A hidden page has no frames.
    if (win !== win.parent || doc.hidden) return run();
    due ||= win.requestAnimationFrame(run);
  };
  const observer = new win.MutationObserver(collect);
  let all = false;
  /** Classes always; what else can hide or show a placeholder only while there is one, because pages move things by style. */
  const listen = () => {
    const want = watched.size > 0 || dormant.size > 0;
    if (want === all) return;
    all = want;
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: want ? ["class", "style", "hidden", "data-slot"] : ["class", "data-slot"] });
  };

  const forget = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    store = undefined;
    if (e.newValue !== null) return;
    // Everything is to be forgotten, so what this page was about to store is too.
    win.clearTimeout(timer);
    timer = 0;
    done();
  };
  // Leaving before the page went quiet: this is the last chance to see it.
  const hide = () => {
    run();
    if (timer) measure();
  };
  const click = (e: Event) => {
    const el = e.target instanceof Element ? e.target : undefined;
    if (el) clicked = { el: el.closest("a,button,label,li,[role]") ?? el, at: performance.now() };
  };
  // The page moved under the shapes: where they are is asked again, and more is drawn where none are yet.
  const scroll = () => {
    note();
    for (const r of regions.values()) {
      const [from, to] = inView(r.el);
      const end = r.layout.h || r.el.clientHeight;
      if ((from < r.top && r.top > 0) || (to > r.top + r.height && r.top + r.height < end - 1)) return sweep([], true);
    }
  };
  const resize = () => {
    frames = new WeakMap();
    if (window_) {
      window_ = undefined;
      coverWindow();
      apply();
    }
    if (regions.size) sweep([], true);
  };
  const refused = (e: SecurityPolicyViolationEvent) => {
    if (plain || !/^data/.test(e.blockedURI) || !(regions.size || window_)) return;
    plain = true;
    resize();
  };
  /** A stylesheet arrived: the colours may be others now. */
  const loaded = (e: Event) => {
    if (e.target instanceof HTMLLinkElement && window_ && doc.body && JSON.stringify(toneOf(doc.body)) !== JSON.stringify(window_.tone)) resize();
  };
  const on: [EventTarget, string, EventListener, AddEventListenerOptions?][] = [
    [win, "storage", forget as EventListener],
    [win, "pagehide", hide],
    [win, "resize", resize],
    [doc, "scroll", scroll, { capture: true, passive: true }],
    [doc, "visibilitychange", run],
    [doc, "click", click, { capture: true, passive: true }],
    [doc, "load", loaded, { capture: true }],
    [doc, "securitypolicyviolation", refused as EventListener],
  ];
  for (const [t, name, f, o] of on) t.addEventListener(name, f, o);
  observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "data-slot"] });

  const there = new Set<Element>(doc.querySelectorAll(names));
  blank = !there.size && (!doc.body || !look(doc.body, win.innerHeight, { max: 1 }).length);
  starts = blank;
  // Started after the first paint, with placeholders on it: the page is on screen at
  // other heights, and holding the stored ones would make it jump. That wait shows
  // the stored shapes where the page stands, and moves nothing.
  alone = there.size > 0 && (performance.getEntriesByType("paint").length > 0 || [...there].some((b) => b.getAnimations({ subtree: true }).some((a) => a.startTime !== null)));
  if (blank) begin();
  if (blank || there.size) sweep([], false, there);

  current = {
    stop() {
      observer.disconnect();
      win.cancelAnimationFrame(due);
      win.cancelAnimationFrame(noting);
      win.cancelAnimationFrame(next);
      for (const id of [timer, closing, after, beating]) win.clearTimeout(id);
      for (const [t, name, f, o] of on) t.removeEventListener(name, f, o);
      reset();
      doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((x) => !ours.includes(x));
      current = undefined;
    },
  };
  return current;
}
