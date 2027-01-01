// Reading the page: its shapes, the paint of its cards, and where a container is.
import { BARS, type Bone, FLAT, HEAD, hash, RAISED, RULE } from "./core.js";

export const isCard = (b: Bone) => b[0] !== BARS && b[0] !== RULE;
export const isBar = (b: Bone) => b[0] === BARS;
/** The same shape in the same place, give or take the pixel that rounding costs. */
export const same = (a: Bone, b: Bone) => a[0] === b[0] && [1, 2, 3, 4].every((i) => Math.abs(a[i]! - b[i]!) <= 1);

export interface Leaf {
  bone: Bone;
  /** all of it, where a bar is only as tall as the letters: left, top, right, bottom */
  box: [number, number, number, number];
  el: Element;
}

const SOLID = /^(IMG|SVG|CANVAS|VIDEO|IFRAME|BUTTON|INPUT|SELECT|TEXTAREA|PROGRESS|HR)$/;
export const SKIP = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/;
export const TABLE = /^(TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|COLGROUP|COL)$/;
export const px = (v: string) => Number.parseFloat(v) || 0;
export const clear = (color: string) => color === "transparent" || /[,/]\s*0\)$/.test(color);

/** What a look at the page may cost, whatever the page: this many elements, and this many in a row that are out of reach. */
const MAX_LOOKS = 3_000;
const MAX_MISSES = 40;
/** The most shapes a layout is stored with. */
const MAX_BONES = 400;

/**
 * What is shown inside an element: for a web component its own tree, with what was put into it where that shows.
 * What a closed <details> keeps to itself is measured as if it showed, over what follows it.
 */
const inside = (el: Element): Iterable<Node> => {
  if (el.matches("details:not([open])")) return [...el.children].filter((c) => c.matches("summary"));
  // Only a <slot> has this.
  const given = (el as HTMLSlotElement).assignedNodes?.() ?? [];
  return given.length ? given : (el.shadowRoot ?? el).childNodes;
};

interface Look {
  /** measured from here; by default from inside the border of `root`, where shapes are placed */
  from?: { left: number; top: number };
  /** the box of `root` too, not only what is in it */
  self?: boolean;
  /** what is not shown yet as well: content fades in, and a table measures its columns before it shows its head */
  soon?: boolean;
  /** stop at this many shapes */
  max?: number;
}

/** Every shape inside `root` down to `depth` pixels. Reads layout and changes nothing. */
export function scan(root: Element, depth: number, isPlaceholder: (el: Element) => boolean, { from, self = false, soon = false, max = MAX_BONES }: Look = {}): Leaf[] {
  const doc = root.ownerDocument;
  const box = root.getBoundingClientRect();
  const o = from ?? { left: box.left + root.clientLeft, top: box.top + root.clientTop };
  let looks = 0;
  /** as many as there were when the last text was added: none came since, then */
  let words = 0;
  const range = doc.createRange();
  const out: Leaf[] = [];
  const add = (kind: number, l: number, t: number, r: number, b: number, radius: number, el: Element, over = 0) => {
    if (r - l < 3 || b - t < (kind === RULE ? 1 : 3)) return;
    const [x, y] = [l - o.left, t - o.top];
    // A link or a bold word does not break a line, and frameworks write one sentence as several texts: where one goes straight on from the last, it is one bar. Small print in a line is, too.
    const last = over && words === out.length ? out[words - 1] : undefined;
    if (last && Math.abs(last.bone[2] + last.bone[4] / 2 - (y + (b - t) / 2)) <= 2.5 && Math.abs(last.bone[4] - (b - t)) <= 3 && Math.abs(last.bone[1] + last.bone[3] - x) <= 2) {
      last.bone[3] = Math.round(r - o.left) - last.bone[1];
      last.box[2] = Math.ceil(r - o.left + 1);
      return;
    }
    if (over) words = out.length + 1;
    out.push({ bone: [kind, x, y, r - l, b - t, radius].map(Math.round) as Bone, box: [Math.floor(x - 1), Math.floor(y - over - 1), Math.ceil(r - o.left + 1), Math.ceil(b - o.top + over + 1)], el });
  };
  /** Answers whether `el` is below what is looked at. */
  const walk = (el: Element, cl: number, ct: number, cr: number, cb: number, round = 0): boolean | void => {
    if (out.length >= max || ++looks > MAX_LOOKS || SKIP.test(el.tagName) || isPlaceholder(el)) return;
    const css = getComputedStyle(el);
    if (css.display === "none" || (!soon && (css.visibility === "hidden" || (css.opacity === "0" && !el.getAnimations().some((a) => a.playState === "running"))))) return;
    if (css.display !== "contents" && (self || el !== root)) {
      const r = el.getBoundingClientRect();
      if (r.top - o.top > depth) return true;
      if (!r.width && !r.height && !el.childNodes.length && !el.shadowRoot) return;
      const [l, t, rr, b] = [Math.max(r.left, cl), Math.max(r.top, ct), Math.min(r.right, cr), Math.min(r.bottom, cb)];
      const radius = Math.min(px(css.borderTopLeftRadius) * (css.borderTopLeftRadius.endsWith("%") ? r.width / 100 : 1), 999);
      const tag = el.tagName.toUpperCase();
      // A shadow without blur or spread is a hairline on one side, not a card.
      const shadow = css.boxShadow;
      const [sy = 0, blur = 0, spread = 0] = shadow === "none" ? [] : (/(-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px (-?[\d.]+)px/.exec(shadow) ?? []).slice(2).map(Number);
      const line = shadow !== "none" && !blur && !spread;
      const raised = Boolean(blur);
      const boxed = raised || Boolean(spread) || !clear(css.backgroundColor) || (px(css.borderTopWidth) > 0 && px(css.borderBottomWidth) > 0 && px(css.borderLeftWidth) > 0 && !clear(css.borderTopColor));
      // A row or a card that can be pressed is often a button. Drawn as one, a list of them is a grey slab.
      const holder = tag === "BUTTON" && (boxed ? el.childElementCount > 1 && (r.height > 48 || r.width > 360) : css.backgroundImage === "none" && Boolean(el.textContent?.trim()));
      if (tag === "SVG" && Math.max(r.width, r.height) > 48) {
        // Lines that join one box to the next fill nothing.
        if (Math.min(r.width, r.height) <= 48) {
          if (strokes(el)) return;
        } else {
          const marks = diagram(el, r);
          if (marks) {
            for (const [kind, m, ink] of marks) {
              const top = m.top + (m.height - ink) / 2;
              add(kind, Math.max(m.left, l), Math.max(top, t), Math.min(m.right, rr), Math.min(top + ink, b), kind === RULE ? 0 : 4, el);
            }
            return;
          }
        }
      }
      // What an editor keeps out of sight, or lays over its text, is no picture.
      if (!boxed && (tag === "TEXTAREA" || tag === "INPUT" || tag === "CANVAS") && (el.getAttribute("aria-hidden") === "true" || (tag === "CANVAS" && el.parentElement?.getAttribute("role") === "presentation"))) return;
      // A picture that fills a card with round corners is cut by them.
      if (SOLID.test(tag) && !holder) return void add(BARS, l, t, rr, b, Math.max(radius || 4, l <= cl && rr >= cr ? round : 0), el);
      if (!TABLE.test(tag)) {
        // What cannot be seen is no line, and under a word it is only how a link looks.
        const edge = (width: string, color: string) => css.display !== "inline" && px(width) > 0 && !clear(color);
        const small = boxed && r.height <= 48 && r.width <= 360;
        // A tinted strip across its row or column is a row or a cell, not a pill.
        const strip = small && !radius && !raised && !spread && !px(css.borderLeftWidth) && Boolean(el.textContent?.trim()) && flush(el, r);
        if (small && !strip) return void add(BARS, l, t, rr, b, radius || 4, el);
        if (boxed && (r.height > 48 || holder)) add(raised ? RAISED : FLAT, l, t, rr, b, radius, el);
        if ((!boxed || strip) && (edge(css.borderBottomWidth, css.borderBottomColor) || (line && sy > 0))) add(RULE, l, b - 1, rr, b, 0, el);
        if ((!boxed || strip) && (edge(css.borderTopWidth, css.borderTopColor) || (line && sy < 0))) add(RULE, l, t, rr, t + 1, 0, el);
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
    // Skipped by the browser, and measured all the same.
    if (css.contentVisibility === "hidden") return;
    let missed = 0;
    for (const n of inside(el)) {
      if (out.length >= max || looks > MAX_LOOKS) return;
      // A list comes in order, more or less: many in a row out of reach, and so is the rest of ten thousand.
      if (n.nodeType === 1) {
        missed = walk(n as Element, cl, ct, cr, cb, round) ? missed + 1 : 0;
        if (missed > MAX_MISSES) return;
      }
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

const MARKS = "path,line,rect,circle,ellipse,polygon,polyline,text,use,image";
const strokes = (svg: Element) => {
  const all = [...svg.querySelectorAll(MARKS)];
  return all.length > 0 && all.every((s) => s.tagName === "line" || getComputedStyle(s).fill === "none");
};

/** A chart or a diagram with words in it is drawn as its marks. A picture that fills its box is one. */
function diagram(svg: Element, box: DOMRect): [number, DOMRect, number][] | undefined {
  if (!svg.querySelector("text")) return;
  const all = svg.querySelectorAll(MARKS);
  if (all.length > 300) return;
  const out: [number, DOMRect, number][] = [];
  for (const m of all) {
    if (m.closest("defs,clipPath,mask,pattern,symbol")) continue;
    const c = getComputedStyle(m);
    if (c.display === "none" || c.visibility === "hidden" || c.opacity === "0") continue;
    const r = m.getBoundingClientRect();
    if (m.tagName === "text") {
      const range = m.ownerDocument.createRange();
      for (const n of m.querySelectorAll("tspan").length ? [...m.querySelectorAll("tspan")] : [m]) {
        const t = n.firstChild;
        if (t?.nodeType !== 3 || !t.textContent?.trim()) continue;
        range.selectNodeContents(t);
        const ink = px(getComputedStyle(n).fontSize) * 0.72;
        for (const line of range.getClientRects()) out.push([BARS, line, ink]);
      }
      continue;
    }
    const filled = m.tagName === "image" || m.tagName === "use" || (m.tagName !== "line" && c.fill !== "none" && !clear(c.fill) && c.fillOpacity !== "0");
    if (filled) {
      if (r.width * r.height > (box.width * box.height) / 2) return;
      out.push([BARS, r, r.height]);
    } else if (c.stroke !== "none" && !clear(c.stroke) && r.height <= 2) out.push([RULE, r, 1]);
  }
  return out.some((m) => m[0] === BARS) ? out : undefined;
}

const flush = (el: Element, r: DOMRect) => {
  const p = el.parentElement?.getBoundingClientRect();
  return Boolean(p && (Math.abs(p.width - r.width) <= 2 || Math.abs(p.height - r.height) <= 2));
};

/** Said to a screen reader only: a box of a pixel, cut away. */
export const spoken = (el: Element) => {
  const r = el.getBoundingClientRect();
  if (r.width > 1 || r.height > 1 || !r.width) return false;
  const c = getComputedStyle(el);
  return c.clipPath !== "none" || c.clip !== "auto" || c.overflow !== "visible";
};

/** Whether anything but placeholders is in it, on screen or not. What cannot be told quickly is taken for real. */
export function holdsReal(el: Element, isPlaceholder: (el: Element) => boolean): boolean {
  let looks = 0;
  // Words for a screen reader, or kept unseen to hold a line's height, are nothing to look at.
  const seen = (at: Element) => {
    if (!at.checkVisibility({ visibilityProperty: true }) && getComputedStyle(at).display !== "contents") return false;
    for (let e: Element | null = at; e; e = e.parentElement) {
      if (spoken(e)) return false;
      if (e === el) break;
    }
    return true;
  };
  const walk = (at: Element): boolean => {
    if (++looks > MAX_LOOKS) return true;
    if (SOLID.test(at.tagName.toUpperCase())) return seen(at);
    for (const n of inside(at)) {
      if (n.nodeType === 3 ? (n as Text).data.trim() && seen(at) : n.nodeType === 1 && !SKIP.test((n as Element).tagName) && !isPlaceholder(n as Element) && walk(n as Element)) return true;
    }
    return false;
  };
  return walk(el);
}

/**
 * The margins an element shows, top and bottom. A block's first and last
 * child push theirs out through it, unless a border, a padding or a height of
 * its own is in the way. Undefined where only its own count.
 */
export function gaps(el: Element): string | undefined {
  const own = getComputedStyle(el);
  const reach = (at: Element, side: "Top" | "Bottom"): number => {
    const c = getComputedStyle(at);
    const m = px(c[`margin${side}`]);
    if (c.display !== "block" || px(c[`padding${side}`]) || px(c[`border${side}Width`]) || !/visible|clip/.test(c.overflowY)) return m;
    let next = side === "Top" ? at.firstElementChild : at.lastElementChild;
    while (next && (SKIP.test(next.tagName) || getComputedStyle(next).display === "none" || /absolute|fixed/.test(getComputedStyle(next).position))) next = side === "Top" ? next.nextElementSibling : next.previousElementSibling;
    if (!next || !/^(block|flex|grid|table|list-item|flow-root)$/.test(getComputedStyle(next).display) || getComputedStyle(next).cssFloat !== "none") return m;
    // In a flex box, a grid or a box of its own kind nothing is pushed out: then the child stands apart from the edge.
    const edge = side === "Top" ? "top" : "bottom";
    if (Math.abs(next.getBoundingClientRect()[edge] - at.getBoundingClientRect()[edge]) >= 1) return m;
    // Margins that run into each other: the largest, less the most negative.
    const inner = reach(next, side);
    return Math.max(m, inner, 0) + Math.min(m, inner, 0);
  };
  // The children of a flex box or a grid keep their margins to themselves.
  const [t, b] = [reach(el, "Top"), reach(el, "Bottom")];
  return t === px(own.marginTop) && b === px(own.marginBottom) ? undefined : `${t}px ${b}px`;
}

/** The first class a person wrote: generated and state classes change from one visit to the next. */
export function nameOf(el: Element): string {
  for (const c of el.classList) if (!/^(css-|is-|has-)|_r_|^:/.test(c)) return `${el.tagName}.${c}`;
  return el.tagName;
}

export function segment(el: Element): string {
  const name = nameOf(el);
  let n = 0;
  for (let s = el.previousElementSibling; s; s = s.previousElementSibling) if (nameOf(s) === name) n++;
  return `${hash(name).slice(-4)}${n ? `:${n}` : ""}`;
}

export function pathOf(el: Element, known?: Map<Element, { path: string }>): string {
  const up = el.parentElement;
  if (!up || el.tagName === "BODY") return "";
  const above = known?.get(up)?.path || pathOf(up, known);
  return above ? `${above}/${segment(el)}` : segment(el);
}

export function childAt(parent: Element, seg: string): Element | undefined {
  for (const c of parent.children) if (segment(c) === seg) return c;
  return undefined;
}

export function resolve(doc: Document, path: string): Element | undefined {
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
export function coats(leaves: Leaf[], ground: string): string | undefined {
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
export function coatOf(f: string | undefined, ground: string): (n: number) => string[] | undefined {
  const [was, order = "", ...kinds] = (f ?? "").split("|");
  const at = order.split(".");
  return (n) => (was === ground ? kinds[Number(at[n])]?.split("~") : undefined);
}

/** A selector for exactly this element, as the page stands now. The page itself is not marked in any way. */
export function selector(el: Element): string {
  let out = "";
  for (let e: Element | null = el; e; e = e.parentElement) {
    if (e === e.ownerDocument.documentElement) return `html${out}`;
    if (e === e.ownerDocument.body) out = `>body${out}`;
    else {
      let n = 1;
      for (let s = e.previousElementSibling; s; s = s.previousElementSibling) n++;
      // With its name: a rule about "any nth child" makes the browser look at every element again.
      out = `>${CSS.escape(e.localName)}:nth-child(${n})${out}`;
    }
  }
  return "html:not(*)";
}
