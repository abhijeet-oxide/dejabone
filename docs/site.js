import { arrived, inPlace, pieces, shapes } from "./measure.js";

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
