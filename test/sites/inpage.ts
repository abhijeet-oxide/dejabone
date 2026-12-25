// What the test asks of a page that is not ours.
import { snapshotBones } from "../../node_modules/boneyard-js/dist/extract.js";
import { pieces, shapes } from "../../docs/measure.js";
import { hash, type Layout, pack, unpack } from "../../src/core.js";
import { dejabone } from "../../src/index.js";
import { coats, pathOf, scan } from "../../src/scan.js";

const frames = (n: number) => new Promise<void>((r) => { const f = () => (n-- ? requestAnimationFrame(f) : r()); f(); });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const body = document.body;

Object.assign(window, { __sites: {
  bars: (l: Layout) => unpack(l.b).filter((b) => b[0] === 0).map(([, x, y, w, h]) => ({ x, y, w, h })),
  /** The page at this width: as somebody sees it, as dejabone would store it, as boneyard does. */
  async at(theirs: boolean) {
    await frames(2);
    const leaves = scan(body, innerHeight, () => false, { from: { left: 0, top: 0 } });
    const layout: Layout = { k: "@", u: hash("page"), s: "0", e: "", w: innerWidth, h: 0, c: 0, t: 0, z: "", b: pack(leaves.map((l) => l.bone)), f: coats(leaves, "") };
    const box = body.getBoundingClientRect();
    const snap = theirs ? snapshotBones(body, "page") as any : undefined;
    return { real: pieces(window, body), layout, theirs: snap && { left: box.left, top: box.top, bones: snap.bones.map((b: any) => (Array.isArray(b) ? b : [b.x, b.y, b.w, b.h, b.r, b.c])).filter((b: any) => !b[5]) } };
  },
  /**
   * A return visit with the whole library: the main part of the page is taken
   * out and a placeholder waits in its place, twice. The first time it learns.
   */
  async back() {
    const root = [...document.querySelectorAll("main,[role=main],#content,#main,#root > *,#app > *,body > div,body > section,table")].find((e) => !/^(TABLE|TBODY|TR|TD)$/.test(e.tagName) && pieces(window, e).length >= 5 && e.getBoundingClientRect().height > 60 && !/absolute|fixed/.test(getComputedStyle(e).position)) as HTMLElement | undefined;
    if (!root) return undefined;
    (window as any).__root = `${root.tagName}#${root.id}.${root.className}`.slice(0, 80);
    const errors: string[] = [];
    addEventListener("error", (e) => errors.push(e.message));
    const had = document.adoptedStyleSheets.length;
    const { stop } = dejabone();
    const wait = async (ms: number) => {
      const kids = [...root.childNodes];
      const bone = document.createElement("div");
      bone.className = "bone";
      root.replaceChildren(bone);
      await sleep(ms);
      const drawn = shapes(window);
      const tall = root.getBoundingClientRect().height;
      root.replaceChildren(...kids);
      return { drawn, tall };
    };
    scrollTo(0, 0);
    await wait(150);
    // Heavy pages take their time to be quiet; nothing is learnt before.
    const key = hash(pathOf(root));
    for (let i = 0; i < 60 && !localStorage["dejabone.v2"]?.includes(`"k":"${key}"`); i++) await sleep(150);
    await sleep(300);
    const { drawn, tall } = await wait(1_000);
    await frames(3);
    await sleep(500);
    const real = pieces(window, root);
    const now = root.getBoundingClientRect().height;
    await sleep(700);
    const stored = localStorage["dejabone.v2"]?.length ?? 0;
    const left = [...document.adoptedStyleSheets].slice(had + 1).reduce((n, s) => n + s.cssRules.length, 0);
    stop();
    return { real, drawn, grew: Math.round(now - tall), stored, left, sheets: document.adoptedStyleSheets.length - had, errors: errors.filter((e) => /dejabone|bone/i.test(e)) };
  },
} });
