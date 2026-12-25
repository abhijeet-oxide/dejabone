import { arrived, inPlace, pieces, shapes } from "./measure.js";
import { fits } from "./widths.js";

const $ = (id) => document.getElementById(id);
const panes = [0, 1].map((i) => ({ frame: $(`f${i}`), fit: $(`fit${i}`), grew: $(`grew${i}`), meter: $(`meter${i}`), laid: $(`laid${i}`) }));
const WAIT = 1500;
let app = "today";
let round = 0;

const size = () => {
  for (const { frame } of panes) frame.style.transform = `scale(${frame.parentElement.clientWidth / 1100})`;
};
new ResizeObserver(size).observe(panes[0].frame.parentElement);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const say = (pane, share, fit, grew) => {
  pane.fit.textContent = fit;
  pane.grew.textContent = grew;
  pane.meter.style.setProperty("--share", share);
};

/** Looks at one pane while it waits, and again when its page is there: what stood where it belongs, and how much the page grew. */
async function score(pane, wait, mine) {
  const win = pane.frame.contentWindow;
  const tall = () => Math.round(win.document.querySelector("main").offsetHeight);
  await sleep(wait * 0.6);
  if (mine !== round) return;
  const [drawn, early, before] = [shapes(win), pieces(win), tall()];
  await sleep(wait * 0.65 + 900);
  if (mine !== round) return;
  const came = arrived(pieces(win), early, drawn);
  const right = inPlace(came, drawn).length;
  const grew = tall() - before;
  say(pane, right / came.length, `${right} of ${came.length} in place`, grew ? `Page ${grew > 0 ? "grew" : "shrank"} by ${Math.abs(grew)} px` : "Page did not grow");
  pane.laid.innerHTML = `<svg viewBox="0 0 1100 760" aria-hidden="true">${drawn.map((s) => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="4"/>`).join("")}</svg>`;
}

// The app in a pane reads how to behave from its window's name, which outlives a reload.
const load = (wait, note = "Loading") => {
  const mine = ++round;
  panes.forEach((pane, i) => {
    say(pane, 0, i ? note : "Loading", "");
    pane.laid.textContent = "";
    const win = pane.frame.contentWindow;
    win.name = JSON.stringify({ with: i === 1, wait, fewer: $("fewer").checked, theme: $("dark").checked ? "dark" : "light" });
    const url = `demo.html?${app}#/${app}`;
    // A change of hash alone does not load the page again.
    if (win.location.href.endsWith(url)) win.location.reload();
    else win.location.replace(url);
    pane.frame.onload = () => {
      if (mine === round && wait === WAIT) score(pane, wait, mine);
    };
  });
  return mine;
};
/** The first visit teaches it, quickly; the second one shows it. */
const show = async () => {
  const mine = load(250, "First visit: learning");
  await sleep(2200);
  if (mine === round) load(WAIT);
};
for (const b of document.querySelectorAll("[data-app]")) {
  b.onclick = () => {
    app = b.dataset.app;
    for (const o of document.querySelectorAll("[data-app]")) o.setAttribute("aria-pressed", o === b);
    show();
  };
}
$("reload").onclick = () => load(WAIT);
$("fewer").onchange = () => load(WAIT);
$("dark").onchange = show;
$("lay").onchange = () => document.body.classList.toggle("laid", $("lay").checked);
show();

// ------------------------------------------------ the window you can drag

const TOOLS = ["dejabone", "boneyard"];
const press = (name, value) => {
  for (const b of document.querySelectorAll(`[data-${name}]`)) b.setAttribute("aria-pressed", b.dataset[name] === value);
};
async function drag() {
  const data = await (await fetch("widths.json")).json();
  const [frame, pane, stage, width, over, curve] = ["wide", "pane", "stage", "width", "wide-shapes", "curve"].map($);
  const win = frame.contentWindow;
  let [page, tool, ready] = ["today", "dejabone", false];
  for (const t of TOOLS) $(`mean-${t}`).textContent = `${data.mean[t]}%`;
  const x = (w) => ((w - data.from) / (data.to - data.from)) * 1000;
  const line = (all) => all.map((v, i) => `${i ? "L" : "M"}${x(data.from + i * data.step).toFixed(1)} ${(160 - v * 1.5).toFixed(1)}`).join("");
  const show = () => {
    const w = Number(width.value);
    const room = stage.clientWidth;
    // On a phone, a window of 1920 would leave nothing to see: there it is always as wide as the stage.
    const scale = room / (room < 700 ? w : Math.max(w, data.to));
    stage.style.height = `${Math.round(Math.min(900, room < 700 ? 520 / scale : 900) * scale)}px`;
    pane.style.cssText = `width:${w}px;transform:scale(${scale}) translateX(-50%)`;
    $("width-says").textContent = `${w} px`;
    curve.querySelector(".at").setAttribute("d", `M${x(w)} 0V170`);
    if (!ready) return;
    for (const t of TOOLS) {
      const [right, all, drawn] = fits(data.pages[page], t, win);
      $(`now-${t}`).textContent = `${Math.round((100 * right) / all)}%`;
      if (t === tool) over.innerHTML = drawn.map((s) => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="4"/>`).join("");
    }
  };
  const open = async () => {
    ready = false;
    const { curve: c } = data.pages[page];
    curve.innerHTML = `<path class="g" d="M0 10H1000M0 85H1000M0 160H1000"/><path class="c2" d="${line(c.boneyard)}"/><path class="c1" d="${line(c.dejabone)}"/><path class="at"/>`;
    show();
    win.name = JSON.stringify({ with: false, wait: 0 });
    win.location.replace(`demo.html?wide-${page}#/${page}`);
    for (let i = 0; i < 200; i++) {
      await sleep(50);
      if (win.location.search === `?wide-${page}` && win.document.querySelector("#page, #goods, .mail") && !win.document.querySelector(".sk")) break;
    }
    ready = true;
    show();
  };
  width.oninput = show;
  new ResizeObserver(show).observe(stage);
  for (const b of document.querySelectorAll("[data-page]")) b.onclick = () => { press("page", page = b.dataset.page); open(); };
  for (const b of document.querySelectorAll("[data-tool]")) b.onclick = () => { press("tool", tool = b.dataset.tool); show(); };
  await open();
}
// Not before somebody comes near it: the live demo above has the first word.
new IntersectionObserver((seen, watch) => {
  if (!seen.some((e) => e.isIntersecting)) return;
  watch.disconnect();
  drag();
}, { rootMargin: "600px" }).observe($("stage"));

// ------------------------------------------------------- the real websites

async function websites() {
  const { sites } = await (await fetch("sites.json")).json();
  const [box, says, find] = ["dots", "says", "find"].map($);
  $("names").innerHTML = sites.map((s) => `<option value="${s.url}">`).join("");
  let visit = "common";
  let spots = [];
  // Coming back, boneyard shows what it showed the first time.
  const of = (s, i) => (visit === "back" ? (i ? s.common[1] : s.back) : s[visit][i]);
  const draw = () => {
    const wide = box.clientWidth;
    const bin = wide / 20;
    const step = wide < 700 ? 5 : 8;
    const across = Math.max(1, Math.floor((bin - 4) / step));
    spots = [];
    let y = 0;
    let out = "";
    for (const i of [0, 1]) {
      const n = Array(20).fill(0);
      const mine = sites.map((s, at) => ({ at, v: of(s, i) })).filter((s) => s.v !== undefined).sort((a, b) => a.v - b.v).map(({ at, v }) => {
        const b = Math.min(19, Math.floor(v / 5));
        const k = n[b]++;
        return { at, i, v, x: b * bin + 2 + (k % across) * step + step / 2, up: Math.floor(k / across) * step + step / 2 + 2 };
      });
      y += Math.max(...mine.map((s) => s.up)) + 44;
      const mean = mine.reduce((sum, s) => sum + s.v, 0) / mine.length;
      out += `<text class="who" x="2" y="${y - Math.max(...mine.map((s) => s.up)) - 14}">${TOOLS[i]}<tspan dx="10" style="font-weight:400">${mean.toFixed(0)}% on average</tspan></text><path d="M0 ${y}H${wide}"/><g class="d${i}">${mine.map((s) => `<circle data-at="${s.at}" cx="${s.x.toFixed(1)}" cy="${(y - s.up).toFixed(1)}" r="${step * 0.4}"/>`).join("")}</g>`;
      for (const s of mine) spots.push({ ...s, y: y - s.up });
    }
    out += [0, 25, 50, 75, 100].map((p) => `<text x="${(p / 100) * wide}" y="${y + 22}" text-anchor="${p === 100 ? "end" : p ? "middle" : "start"}">${p}%</text>`).join("");
    box.innerHTML = `<svg viewBox="0 0 ${wide} ${y + 28}" height="${y + 28}" role="img" aria-label="Every website as a dot, by how much of it had its shape in place, for both tools. The table below sums it up; the field above finds one."><g>${out}</g></svg>`;
  };
  const show = (at) => {
    const s = sites[at];
    for (const c of box.querySelectorAll(".hit")) c.classList.remove("hit");
    box.querySelector("svg > g").classList.toggle("one", Boolean(s));
    says.textContent = s ? `${s.url}: dejabone ${of(s, 0) ?? "not measured"}${of(s, 0) === undefined ? "" : "%"}, boneyard ${of(s, 1)}%` : "\u00a0";
    if (s) for (const c of box.querySelectorAll(`[data-at="${at}"]`)) c.classList.add("hit");
  };
  const named = () => {
    const text = find.value.trim().toLowerCase();
    show(text ? sites.findIndex((s) => s.url === text) >= 0 ? sites.findIndex((s) => s.url === text) : sites.findIndex((s) => s.url.includes(text)) : -1);
    if (text && !sites.some((s) => s.url.includes(text))) says.textContent = "We did not try that one.";
  };
  box.onpointermove = (e) => {
    const r = box.getBoundingClientRect();
    const near = spots.map((s) => [Math.hypot(s.x - e.clientX + r.left, s.y - e.clientY + r.top), s.at]).reduce((a, b) => (b[0] < a[0] ? b : a));
    if (near[0] < 24) show(near[1]);
    else named();
  };
  box.onpointerleave = named;
  find.oninput = named;
  for (const b of document.querySelectorAll("[data-visit]")) b.onclick = () => { press("visit", visit = b.dataset.visit); draw(); named(); };
  let was = 0;
  new ResizeObserver(() => { if (box.clientWidth !== was) { was = box.clientWidth; draw(); named(); } }).observe(box);
}
websites();

for (const pre of document.querySelectorAll("pre")) {
  const text = pre.textContent;
  const b = Object.assign(document.createElement("button"), { className: "copy", textContent: "Copy" });
  b.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      b.textContent = "Copied";
    } catch {
      b.textContent = "Not allowed";
    }
    setTimeout(() => { b.textContent = "Copy"; }, 1500);
  };
  pre.append(b);
}
