// How well a skeleton fits its page. It knows nothing of how any tool works:
// it compares the shapes that were on screen with what then stood there.
// The website and the comparison with other tools both use it.

/** Every line of text, picture, button and label in the window: what an eye sees as one thing. */
export function pieces(win) {
  const out = [];
  const doc = win.document;
  const put = (r, el) => {
    let [x, y, right, bottom] = [r.left, r.top, r.right, r.bottom];
    // A line that is cut off ends where it is cut.
    for (let e = el; e && e !== doc.body; e = e.parentElement) {
      if (win.getComputedStyle(e).overflowX === "visible") continue;
      const box = e.getBoundingClientRect();
      [x, right] = [Math.max(x, box.left), Math.min(right, box.right)];
    }
    if (right - x > 3 && bottom - y > 3 && y + 3 < win.innerHeight) out.push({ x, y, w: right - x, h: bottom - y });
  };
  const walk = (el) => {
    for (const n of el.childNodes) {
      if (n.nodeType === 1) {
        const css = win.getComputedStyle(n);
        if (css.display === "none" || css.visibility === "hidden") continue;
        const filled = css.backgroundColor !== "rgba(0, 0, 0, 0)" && !n.querySelector("*");
        if (filled || n.matches("svg, img, button")) put(n.getBoundingClientRect(), n.parentElement);
        else walk(n);
      } else if (n.nodeType === 3 && n.data.trim()) {
        const range = doc.createRange();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) put(r, el);
      }
    }
  };
  walk(doc.querySelector("main"));
  return out;
}

const DRAWN = ".sk, [data-boneyard-bone], .react-loading-skeleton, .MuiSkeleton-root, .ant-skeleton-avatar, .ant-skeleton-title, .ant-skeleton-paragraph > li, .ant-skeleton-node, .ant-skeleton-button";
/** Every shape a skeleton has on screen: elements of the tools that add some, and the picture dejabone draws. */
export function shapes(win) {
  const out = [];
  const doc = win.document;
  const put = (x, y, w, h) => {
    if (w > 0 && h > 0 && y + 3 < win.innerHeight) out.push({ x, y, w, h });
  };
  for (const el of doc.querySelectorAll("*")) {
    const css = win.getComputedStyle(el, "::after");
    const url = /^url\("data:image\/svg\+xml,(.*)"\)$/.exec(css.backgroundImage);
    if (!url) continue;
    const svg = new DOMParser().parseFromString(decodeURIComponent(url[1]), "image/svg+xml").documentElement;
    const box = css.position === "fixed" ? { left: 0, top: 0 } : el.getBoundingClientRect();
    for (const sub of (svg.querySelector(".bars")?.getAttribute("d") ?? "").split(/z/i)) {
      const n = (sub.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
      if (n.length < 11) continue;
      const [x, y, h, r] = n;
      put(box.left + x - r, box.top + y, h + 2 * r, n[10] + 2 * r);
    }
  }
  if (!out.length) {
    for (const el of doc.querySelectorAll(DRAWN)) {
      const r = el.getBoundingClientRect();
      if (el.checkVisibility()) put(r.left, r.top, r.width, r.height);
    }
  }
  return out;
}

/** What was not there while the page waited: a heading that shows at once needs no skeleton. */
export const arrived = (real, early, drawn) => {
  const same = (list, p) => list.some((e) => ["x", "y", "w"].every((k) => Math.abs(e[k] - p[k]) < 1));
  return real.filter((p) => !same(early, p) || same(drawn, p));
};

const NEAR = 8;
/** The pieces that had a shape of their own width, where they came to stand: every edge within 8 pixels. */
export function inPlace(real, drawn) {
  return real.filter((p) => drawn.some((s) => {
    if (Math.abs(p.x - s.x) > NEAR || Math.abs(p.x + p.w - s.x - s.w) > NEAR) return false;
    const middle = p.y + p.h / 2;
    // Tools differ in how tall they draw a line, and some draw several lines as one block. Both count.
    return Math.abs(middle - s.y - s.h / 2) <= NEAR || (p.h < 40 && s.h > 1.6 * p.h && middle > s.y && middle < s.y + s.h);
  }));
}
