// Putting shapes on the screen without putting anything in the page.
//
// A skeleton is one picture, set as the background of the waiting container's
// ::after by a stylesheet that is not in the document either. So a framework
// that compares the page with its own idea of it finds nothing new, and a click
// or a screen reader finds nothing at all.
import { BARS, type Bone, RAISED, RULE } from "./core.js";

/** Later and stronger than what an app says about its own ::after, without !important, which would stop animations. */
const STRONG = ":not(#\\#):not(#\\#):not(#\\#)";
const EASE = "cubic-bezier(.22,.8,.3,1)";

/**
 * What never changes. Fading in is a filter, because breathing is an opacity: with both on the
 * same property a browser draws every frame on the page's own thread.
 * Everything here can be themed with two variables, on :root or anywhere below:
 *   --dejabone-color   the shapes (default: the text colour, thinned)
 *   --dejabone-light   the light that crosses them (default: the page's ground)
 */
export const BASE = `
@keyframes dejabone-in { from { filter: opacity(0) } }
@keyframes dejabone-breathe { to { opacity: .55 } }
@keyframes dejabone-light { 0% { transform: translateX(-100%) } 60%, 100% { transform: translateX(100%) } }
:where(.bone) {
  position: relative; display: block; overflow: hidden; width: 100%; max-width: 100%; height: .9em; border-radius: 6px;
  background: var(--dejabone-color, color-mix(in srgb, currentColor 13%, transparent));
  animation: dejabone-in .2s ease-out .15s backwards;
}
:where(.bone)::after {
  content: ""; position: absolute; inset: 0; transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--dejabone-light, Canvas) 60%, transparent), transparent);
  animation: dejabone-light 2.2s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) { :where(.bone)::after { animation: none } }
`;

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

/** The colours a container's skeleton is drawn with, resolved: inside a picture, the page's are not known. */
export interface Tone {
  /** behind it */
  ground: string;
  text: string;
  /** what the app chose, if anything */
  color: string;
  light: string;
}

const attr = (v: string) => v.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);
const ink = (t: Tone, alpha = 0.13) => (t.color ? `fill="${attr(t.color)}" fill-opacity="${Math.min(1, alpha / 0.13)}"` : `fill="${attr(t.text)}" fill-opacity="${alpha}"`);
export const inkColor = (t: Tone) => t.color || `color-mix(in srgb, ${t.text} 13%, transparent)`;

export interface Sheet {
  bones: Bone[];
  /** how a card is painted: ground, border, shadow */
  coat: (n: number) => string[] | undefined;
}

/** The picture: cards first, then hairlines, then every bar as one path. */
export function picture(sheets: Sheet[], tone: Tone, top: number, width: number, height: number): string {
  let cards = "";
  for (const { bones, coat } of sheets) {
    for (const b of bones) {
      const [kind, x, y, w, h, r0, n = 0] = b;
      if (kind === BARS || kind === RULE) continue;
      // CSS makes a pill of a corner larger than its box, SVG an ellipse.
      const r = Math.min(r0, w / 2, h / 2);
      const [color, border] = coat(n) ?? [];
      const at = (dy = 0, grow = 0) => `<rect x="${x - grow}" y="${y + dy - grow}" width="${w + 2 * grow}" height="${h + 2 * grow}" rx="${r + grow}"`;
      const open = color === "transparent";
      // A frame around rows: keep its shadow and border, never a solid fill that hides them.
      if (kind === RAISED && !open) cards += `${at(1.5, 1)} fill="#000" fill-opacity=".035"/>${at(0.5, 0.5)} fill="#000" fill-opacity=".05"/>`;
      const line = /^([\d.]+)px solid (.+)$/.exec(border ?? "");
      if (line) {
        const lw = Number(line[1]);
        cards += `<rect x="${x + lw / 2}" y="${y + lw / 2}" width="${Math.max(0, w - lw)}" height="${Math.max(0, h - lw)}" rx="${Math.max(0, r - lw / 2)}" fill="${attr(open || !color ? "none" : color)}" stroke="${attr(line[2]!)}" stroke-width="${lw}"/>`;
      } else if (!open) cards += `${at()} ${color ? `fill="${attr(color)}"` : ink(tone, 0.03)}/>`;
    }
  }
  const path = (kind: number, alpha: number) => {
    const d = outline(sheets.flatMap((s) => s.bones.filter((b) => b[0] === kind)));
    return d && `<path class="${kind === BARS ? "bars" : "rules"}" ${ink(tone, alpha)} d="${d}"/>`;
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 ${top} ${width} ${height}">${cards}${path(RULE, 0.1)}${path(BARS, 0.13)}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export interface Look {
  sheets: Sheet[];
  tone: Tone;
  /** the part of the container that is drawn */
  top: number;
  width: number;
  height: number;
  /** ms until it may appear; below 0 it has begun to, and 240 later it is there */
  delay: number;
  /** ms until the light is lit: every region has the same clock, so one light crosses the page */
  light: number;
  still: boolean;
  /** Something real is in the container: it is not to be washed over by a light, so the shapes breathe. */
  live: boolean;
  /** Something real is painted right behind the shapes: they go over it. */
  over: boolean;
  /** The window itself, before the app has drawn. */
  fixed: boolean;
  /** Pictures are refused here (a strict content security policy): shapes only, cut out of a plain colour. */
  plain: boolean;
}

/** Neither of the two, not even the page's. Stronger than `rules`. */
export const none = (at: string) => `${at}${STRONG}:not(#\\#)::before,${at}${STRONG}:not(#\\#)::after{content:none}`;

/** The two pseudo-elements of one container: the picture, and the light. */
export function rules(at: string, l: Look): string {
  const box = `all:initial;content:"";position:${l.fixed ? "fixed" : "absolute"};left:0;z-index:${l.over ? 1 : -1};pointer-events:none;`;
  const bars = l.sheets.flatMap((s) => s.bones.filter((b) => b[0] === BARS || b[0] === RULE));
  const shapes = l.plain
    ? `background:${inkColor(l.tone)};clip-path:path("${outline(bars.map(([k, x, y, w, h, r]) => [k, x, y - l.top, w, h, r]))}")`
    : `background:${picture(l.sheets, l.tone, l.top, l.width, l.height)} 0 0/${l.width}px ${l.height}px no-repeat`;
  const moves = [`dejabone-in .24s ease-out ${l.delay}ms backwards`];
  const breathe = l.live || l.plain;
  if (!l.still && breathe) moves.push(`dejabone-breathe 1.1s ease-in-out ${l.light}ms infinite alternate`);
  let out = `${at}${STRONG}::after{${box}top:${l.top}px;width:${l.width}px;height:${l.height}px;${shapes};animation:${moves.join() || "none"}}`;
  if (!l.still && !breathe) {
    const light = l.tone.light || l.tone.ground;
    // Only this moves, and only by a transform: the page is not painted again for it.
    out += `${at}${STRONG}::before{${box}top:${l.top}px;width:100%;height:${l.height}px;z-index:0;transform:translateX(-100%);`
      + `background:linear-gradient(100deg,transparent 30%,color-mix(in srgb,${light} 60%,transparent) 50%,transparent 70%);animation:dejabone-light 2.2s ease-in-out ${l.light}ms infinite}`;
  } else out += `${at}${STRONG}::before{content:none}`;
  return out;
}

let leaving: Animation | undefined;
export const LEAVE = `html${STRONG}::after`;
/** Shapes on their way to the page that came, over it and in one piece. The page under them is already there. */
export function leave(root: Element, from: string, to: string, moved: boolean, duration: number, done: () => void): void {
  leaving?.cancel();
  const cut = (d: string) => `path("${d}")`;
  const frames: Keyframe[] = moved
    ? [{ opacity: 1, clipPath: cut(from) }, { opacity: 0.75, offset: 0.55 }, { opacity: 0, clipPath: cut(to) }]
    : [{ opacity: 1, clipPath: cut(from) }, { opacity: 0, clipPath: cut(from) }];
  const run = root.animate(frames, { pseudoElement: "::after", duration, easing: moved ? EASE : "ease-out", fill: "forwards" });
  leaving = run;
  const end = () => {
    if (leaving !== run) return;
    leaving = undefined;
    run.cancel();
    done();
  };
  run.onfinish = end;
  run.oncancel = end;
}
export const LEAVING = `all:initial;content:"";position:fixed;inset:0;z-index:2147483646;pointer-events:none;`;
