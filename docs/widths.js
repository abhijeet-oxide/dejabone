// The window you can drag: what each tool's own capture draws at any width,
// laid over the page as it really is at that width.
import { best, unpack } from "./core.js";
import { inPlace, pieces } from "./measure.js";

/** The shapes a tool would show in this window, for a page of the demo app. */
export function shipped({ ours, theirs }, tool, win) {
  const main = win.document.querySelector("main");
  if (tool === "dejabone") {
    const box = main.getBoundingClientRect();
    const [{ k, u, s, e }] = ours;
    const l = best(ours, { k, u, s: () => s, e, w: box.width, v: win.innerWidth, x: "~" });
    return l ? unpack(l.b).filter((b) => b[0] === 0).map(([, x, y, w, h]) => ({ x: box.left + x, y: box.top + y, w, h })) : [];
  }
  // boneyard takes the next smaller of its widths, and gives each shape its share of the room there is.
  const box = root(win).getBoundingClientRect();
  const widths = Object.keys(theirs).map(Number).sort((a, b) => b - a);
  const shapes = theirs[widths.find((w) => w <= win.innerWidth) ?? widths.at(-1)];
  return shapes.map(([x, y, w, h]) => ({ x: box.left + (x * box.width) / 100, y: box.top + y, w: (w * box.width) / 100, h }));
}
const root = (win) => win.document.querySelector("#page, #goods, .mail");

/** Of all there is to see in this window, how much had its shape in place: [right, all, the shapes]. */
export function fits(page, tool, win) {
  const real = pieces(win, root(win));
  const drawn = shipped(page, tool, win);
  return [inPlace(real, drawn).length, real.length, drawn];
}
