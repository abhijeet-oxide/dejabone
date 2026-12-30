// How well a skeleton fits its page. It knows nothing of how any tool works:
// it compares the shapes that were on screen with what then stood there.
// The website and the comparison with other tools both use it.

/** Every line of text, picture, button and label in the window: what an eye sees as one thing. */
export function pieces(win, root = win.document.querySelector("main")) {
  const out = [];
  const doc = win.document;
  const cut = (r, el) => {
    let [x, y, right, bottom] = [r.left, r.top, r.right, r.bottom];
    // What is cut off ends where it is cut.
    for (let e = el; e && e !== doc.body; e = e.parentElement) {
      const css = win.getComputedStyle(e);
      if (css.overflowX === "visible" && css.overflowY === "visible") continue;
      const box = e.getBoundingClientRect();
      if (css.overflowX !== "visible") [x, right] = [Math.max(x, box.left), Math.min(right, box.right)];
      if (css.overflowY !== "visible") [y, bottom] = [Math.max(y, box.top), Math.min(bottom, box.bottom)];
    }
    if (right - x > 3 && bottom - y > 3 && y + 3 < win.innerHeight && bottom > 3 && right > 3 && x + 3 < win.innerWidth) return { x, y, w: right - x, h: bottom - y };
  };
  const put = (r, el) => {
    const piece = cut(r, el);
    if (piece) out.push(piece);
  };
  const range = doc.createRange();
  const walk = (el) => {
    for (const n of (el.shadowRoot ?? el).childNodes) {
      if (n.nodeType === 1) {
        const css = win.getComputedStyle(n);
        if (css.display === "none" || css.visibility === "hidden" || css.opacity === "0" || n.matches("script, style, template, noscript")) continue;
        const r = n.getBoundingClientRect();
        const seen = (color) => !/^transparent$|[,/] ?0\)$/.test(color);
        const filled = seen(css.backgroundColor) || css.boxShadow !== "none" || (["Top", "Left", "Bottom"].every((s) => parseFloat(css[`border${s}Width`]) > 0) && seen(css.borderTopColor));
        if (n.matches("img, svg, canvas, video")) put(r, n.parentElement);
        else if (n.matches("button, input, select, textarea") || (filled && r.height <= 48 && r.width <= 360)) {
          // A button is one thing. Whoever drew only its label has it right too.
          const piece = cut(r, n.parentElement);
          range.selectNodeContents(n);
          const label = piece && n.textContent.trim() && cut(range.getBoundingClientRect(), n);
          if (piece) out.push(label ? { ...piece, or: label } : piece);
        } else walk(n);
      } else if (n.nodeType === 3 && n.data.trim()) {
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) {
          const piece = cut(r, el);
          if (piece) out.push({ ...piece, text: true });
        }
      }
    }
  };
  walk(root);
  // A link or a bold word does not break a line of text: what goes straight on is one line.
  return out.reduce((all, p) => {
    const last = all.at(-1);
    // A line cut off with three dots is told twice: all of it, and what is left before the dots.
    if (last?.text && p.text && Math.abs(last.y - p.y) <= 1 && Math.abs(last.x - p.x) <= 1 && p.w <= last.w) return all;
    if (last?.text && p.text && Math.abs(last.x + last.w - p.x) <= 2 && Math.abs(last.y + last.h / 2 - p.y - p.h / 2) <= 3) last.w = p.x + p.w - last.x;
    else all.push(p);
    return all;
  }, []);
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
    if (!url?.[1].startsWith("%3Csvg")) continue;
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
  const at = (p) => drawn.some((s) => {
    if (Math.abs(p.x - s.x) > NEAR || Math.abs(p.x + p.w - s.x - s.w) > NEAR) return false;
    const middle = p.y + p.h / 2;
    // Tools differ in how tall they draw a line, and some draw several lines as one block. Both count.
    return Math.abs(middle - s.y - s.h / 2) <= NEAR || (p.h < 40 && s.h > 1.6 * p.h && middle > s.y && middle < s.y + s.h);
  });
  return real.filter((p) => at(p) || (p.or && at(p.or)));
}
