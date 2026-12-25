// Draws the README's pictures, light and dark, and writes the tables of the README
// and the website, all from docs/versus.json and docs/sites.json: node scripts/figures.mjs.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const docs = new URL("../docs/", import.meta.url);
const { tools, shots, shapes, bones, learn, capture } = JSON.parse(readFileSync(new URL("versus.json", docs), "utf8"));
const web = JSON.parse(readFileSync(new URL("sites.json", docs), "utf8"));
const NAMES = { dejabone: "dejabone", boneyard: "boneyard", "react-loading-skeleton": "react-loading-skeleton", mui: "MUI", antd: "Ant Design" };
const THEMES = {
  light: { ink: "#262422", dim: "#6b655c", line: "#d9d4ca", card: "#ffffff", ground: "#f3f1ed", bone: "#d6d0c4", rest: "#b3ab9e", on: "#f3f1ed", warm: "#b4623e" },
  dark: { ink: "#efebe3", dim: "#a8a196", line: "#48443f", card: "#2b2826", ground: "#211f1d", bone: "#57524b", rest: "#6f695f", on: "#211f1d", warm: "#d08a6b" },
};
const FONT = `font-family="ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"`;
const MARK = "M-17 -5.5H17A8 8 0 1 1 29 -1.2A8 8 0 0 1 29 1.2A8 8 0 1 1 17 5.5H-17A8 8 0 1 1 -29 1.2A8 8 0 0 1 -29 -1.2A8 8 0 1 1 -17 -5.5Z";
const svg = (w, h, title, body, css = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" ${FONT}><title>${title}</title>${css && `<style>${css}</style>`}${body}</svg>\n`;
const text = (x, y, s, size, fill, more = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${more}>${s}</text>`;
const bar = (x, y, w, h, fill, r = h / 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;

/** A small page: picture, two lines, two cards. As it is, or as shapes. */
const page = (t, x, y, w, real) => {
  const [a, b] = real ? [t.ink, t.dim] : [t.bone, t.bone];
  const half = (w - 44) / 2;
  const card = (cx) => `<rect x="${cx}" y="${y + 74}" width="${half}" height="58" rx="8" fill="none" stroke="${t.line}"/>${bar(cx + 12, y + 88, half * 0.4, 7, b)}${bar(cx + 12, y + 106, half * 0.62, 11, a)}`;
  return `<circle cx="${x + 36}" cy="${y + 38}" r="18" fill="${real ? t.rest : t.bone}"/>${bar(x + 66, y + 24, w * 0.46, 11, a)}${bar(x + 66, y + 44, w * 0.3, 7, b)}${card(x + 16)}${card(x + 28 + half)}`;
};

const draw = {
  hero: (t) => {
    const [x, y, w] = [520, 42, 312];
    const glass = `<rect x="${x}" y="${y}" width="${w}" height="196" rx="14" fill="${t.card}" stroke="${t.line}"/><path d="M${x} ${y + 34}h${w}" stroke="${t.line}"/>${[0, 1, 2].map((i) => `<circle cx="${x + 20 + i * 15}" cy="${y + 17}" r="4" fill="${t.line}"/>`).join("")}`;
    return svg(880, 280, "dejabone: loading skeletons that remember your page. The shapes stand where the page then appears.",
      `<rect width="880" height="280" rx="20" fill="${t.ground}"/>
<g transform="translate(74 82) rotate(-45) scale(.72)"><path d="${MARK}" transform="translate(0 -11)" fill="${t.rest}"/><path d="${MARK}" transform="translate(0 9)" fill="${t.ink}" stroke="${t.ground}" stroke-width="5" paint-order="stroke"/></g>
${text(112, 98, "dejabone", 46, t.ink, 'font-weight="700" letter-spacing="-1.2"')}
${text(50, 158, "Loading skeletons that", 27, t.ink, 'font-weight="500" letter-spacing="-.3"')}${text(50, 192, "remember your page.", 27, t.ink, 'font-weight="500" letter-spacing="-.3"')}
${text(50, 232, "One line. No dependencies. Any framework, or none.", 16, t.dim)}
${glass}<g class="s">${page(t, x, y + 40, w, false)}</g><g class="r">${page(t, x, y + 40, w, true)}</g>`,
      ".s{animation:s 6s infinite}.r{animation:r 6s infinite}@keyframes s{0%,38%{opacity:1}46%,92%{opacity:0}100%{opacity:1}}@keyframes r{0%,38%{opacity:0}46%,92%{opacity:1}100%{opacity:0}}@media(prefers-reduced-motion:reduce){.s{animation:none;opacity:0}.r{animation:none}}");
  },
  how: (t) => {
    const w = 256;
    const xs = [0, 312, 624];
    const box = (x) => `<rect x="${x + 0.5}" y=".5" width="${w - 1}" height="152" rx="14" fill="${t.card}" stroke="${t.line}"/>`;
    const arrow = (x) => `<path d="M${x + 14} 76h26m-8-8 8 8-8 8" fill="none" stroke="${t.dim}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    const code = ["circle  18  20  36", "line    66  24 118", "line    66  44  77", "card    16  74 106"].map((s, i) => text(xs[1] + 28, 44 + i * 27, s, 14, i === 3 ? t.dim : t.ink, `font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" xml:space="preserve"`)).join("");
    const label = (x, head, a, b) => text(x + 2, 186, head, 18, t.ink, 'font-weight="600"') + text(x + 2, 210, a, 15, t.dim) + text(x + 2, 230, b, 15, t.dim);
    return svg(880, 240, "The page loads and is measured; only shapes are kept; next time they are drawn first.",
      `${xs.map(box).join("")}${page(t, xs[0], 6, w, true)}${code}${page(t, xs[2], 6, w, false)}${arrow(256)}${arrow(568)}${label(xs[0], "1. Look", "Your page has loaded.", "Measure what is on it.")}${label(xs[1], "2. Remember", "Keep places and sizes.", "Never the words.")}${label(xs[2], "3. Draw", "Next visit, while it loads,", "show those shapes.")}`);
  },
  choose: (t) => {
    const rows = [["This same address?", "Its own shapes from last time"], ["Several, like tabs or steps?", "The one this same click led to"], ["Only pages like it?", "The most typical of them"], ["Never here before?", "What you shipped, or your own placeholder"]];
    const body = rows.map(([q, a], i) => {
      const y = 28 + i * 58;
      return `${i < 3 ? `<path d="M22 ${y + 18}v22" stroke="${t.line}" stroke-width="2"/>` : ""}<circle cx="22" cy="${y}" r="16" fill="${t.ink}"/>${text(22, y + 5, i + 1, 15, t.on, 'text-anchor="middle" font-weight="600"')}${text(58, y + 6, q, 18, t.ink, 'font-weight="600"')}<path d="M362 ${y}h40m-8-8 8 8-8 8" fill="none" stroke="${t.dim}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="424.5" y="${y - 21.5}" width="455" height="43" rx="10" fill="${t.card}" stroke="${t.line}"/>${text(446, y + 6, a, 17, t.ink)}`;
    }).join("");
    return svg(880, 232, "Which skeleton is drawn: first the same address, then the same click, then the most typical page, then your own placeholder.", body);
  },
  chart: (t) => {
    const all = Object.keys(NAMES);
    const panel = (x, title, sub, key) => {
      const [left, room] = [x + 176, 170];
      return text(x, 20, title, 17, t.ink, 'font-weight="600"') + text(x, 42, sub, 14, t.dim) + `<path d="M${left - 0.5} 60v${all.length * 32}" stroke="${t.line}"/>` + all.map((k, i) => {
        const v = tools[k][key].share;
        const [y, w] = [68 + i * 32, Math.max(5, (room * v) / 100)];
        const mine = k === "dejabone";
        return `${text(left - 10, y + 13, NAMES[k], 14, mine ? t.ink : t.dim, `text-anchor="end"${mine ? ' font-weight="600"' : ""}`)}<path d="M${left} ${y}h${w - 4}q4 0 4 4v8q0 4-4 4h${4 - w}z" fill="${mine ? t.ink : t.rest}"/>${text(left + w + 8, y + 13, `${v}%`, 14, t.ink, mine ? 'font-weight="600"' : "")}`;
      }).join("");
    };
    return svg(880, 228, "Share of the page's lines, pictures and buttons whose shape was in the right place.",
      panel(0, "The very first visit", "Windows as wide as nobody captured", "odd") + panel(456, "Every later visit", "A person whose page holds less", "other"));
  },
  turns: (t) => {
    const [a, b] = [330, 610];
    const lines = [[60, 176, a - 6, 108], [a + 6, 190, b - 6, 84], [b + 6, 150, 850, 62]];
    return svg(880, 262, "The place of a shape against the width of the window: straight lines, broken at two turning points. One capture on each side of a turning point says everything between.",
      `<path d="M40 22V214H862" fill="none" stroke="${t.dim}" stroke-width="1.5"/>${[[a, "a menu folds"], [b, "a column drops"]].map(([x, s]) => `<path d="M${x} 34V214" stroke="${t.dim}" stroke-width="1.5" stroke-dasharray="3 6"/>${text(x + 12, 46, s, 15, t.dim)}`).join("")}${lines.map(([x, y, p, q]) => `<path d="M${x} ${y}L${p} ${q}" stroke="${t.ink}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="6.5" fill="${t.ink}"/><circle cx="${p}" cy="${q}" r="6.5" fill="${t.ink}"/>`).join("")}${text(52, 34, "where a shape stands", 15, t.dim)}${text(862, 240, "window width", 15, t.dim, 'text-anchor="end"')}<circle cx="48" cy="236" r="5" fill="${t.ink}"/>${text(62, 241, "captured. Everything on the lines follows by itself.", 15, t.ink)}`);
  },
  sites: (t) => {
    const row = (y, i, name) => {
      const n = Array(20).fill(0);
      for (const s of web.sites) n[Math.min(19, Math.floor(s.common[i] / 5))]++;
      const dots = n.flatMap((many, at) => Array.from({ length: many }, (_, k) => `<circle cx="${120 + at * 38 + (k % 5) * 7 + 3}" cy="${y - 5 - Math.floor(k / 5) * 7}" r="2.8"/>`)).join("");
      return `${text(0, y - 20, name, 16, t.ink, 'font-weight="600"')}${text(0, y, `${web.mean.common[i]}% on average`, 13, t.dim)}<path d="M116 ${y + 1.5}H880" stroke="${t.line}"/><g fill="${i ? t.warm : t.ink}">${dots}</g>`;
    };
    const tall = (i) => Math.ceil(Math.max(...Array.from({ length: 20 }, (_, at) => web.sites.filter((s) => Math.min(19, Math.floor(s.common[i] / 5)) === at).length)) / 5) * 7;
    const [one, two] = [tall(0) + 14, tall(0) + tall(1) + 62];
    return svg(880, two + 30, `Every dot is a real website, placed by how much of it had its shape in place on a first visit. dejabone ${web.mean.common[0]}% on average, boneyard ${web.mean.common[1]}%.`,
      `${row(one, 0, "dejabone")}${row(two, 1, "boneyard")}${[0, 25, 50, 75, 100].map((p) => text(118 + p * 7.6, two + 22, `${p}%`, 13, t.dim, p === 100 ? 'text-anchor="end"' : p ? 'text-anchor="middle"' : "")).join("")}`);
  },
};
mkdirSync(new URL("fig/", docs), { recursive: true });
for (const [name, f] of Object.entries(draw)) for (const [theme, t] of Object.entries(THEMES)) writeFileSync(new URL(`fig/${name}-${theme}.svg`, docs), f(t));

// ---------------------------------------------------------------- the tables

const all = Object.keys(NAMES);
const kb = (n) => `${(n / 1_000).toFixed(1)} kB`;
/** what, a word about it, a value for each tool, and which way is better. Times within 15% of the best are as good as it: runs differ that much. */
Object.assign(tools.dejabone, { ships: shapes, took: Math.round(learn / 1_000) });
Object.assign(tools.boneyard, { ships: bones, took: Math.round(capture / 1_000) });
const ROWS = [
  ["Shapes in the right place", "first visit, on a laptop, a monitor and a phone", (t) => (t.fresh ?? t.same).share, "%", "high"],
  ["Shapes in the right place", "first visit, in windows nobody captured", (t) => t.odd.share, "%", "high"],
  ["Shapes in the right place", "first visit, a person with a shorter list", (t) => (t.freshOther ?? t.other).share, "%", "high"],
  ["Shapes in the right place", "every later visit of that person", (t) => t.other.share, "%", "high"],
  ["Shapes in the right place", "the data changed since the last visit", (t) => t.changed.share, "%", "high"],
  ["Page height is wrong by", "later visits of that person, on average", (t) => t.other.off, " px", "low"],
  ["Size", "compressed, added to a React app", (t) => t.size, "size", "low"],
  ["Shapes that ship with the app", "compressed, for these three pages", (t) => t.ships, "size", "low"],
  ["Capturing them before you ship", "three pages, one command", (t) => t.took, " s", "low"],
  ["Elements in the page for it", "while it waits", (t) => t.same.added, "", "low"],
  ["Skeleton is on screen after", "processor slowed four times", (t) => t.first, " ms", "low"],
  ["Work on the page's own thread", "in three seconds of waiting", (t) => t.busy, " ms", "low"],
  ["Work of the whole browser", "in three seconds of waiting, no graphics card", (t) => t.wait, " ms", "low"],
];
const WORDS = [
  ["What you do for each page", ["Nothing. One command for all pages, if first visits matter", "Wrap it, and run a command after each change", "Draw it by hand", "Draw it by hand", "Draw it by hand"]],
  ["Works with", ["React, Preact, Vue, Svelte, Angular, Solid, web components, plain HTML", "React, Preact, Vue, Svelte, Angular, React Native", "React", "React", "React"]],
];
const value = (n, unit) => (unit === "size" ? kb(n) : `${n.toLocaleString("en")}${unit}`);
const cells = ROWS.map(([name, about, of, unit, way]) => {
  const n = all.map((k) => of(tools[k]));
  const top = Math[way === "high" ? "max" : "min"](...n.filter((v) => v !== undefined));
  return { name, about, cells: n.map((v) => (v === undefined ? { text: "none" } : { text: value(v, unit), best: unit === " ms" ? v <= top * 1.15 : v === top })) };
});
const fill = (file, mark, body) => {
  const at = new URL(file, docs);
  const s = readFileSync(at, "utf8");
  const [a, b] = [`<!-- ${mark} -->`, `<!-- /${mark} -->`];
  if (!s.includes(a) || !s.includes(b)) throw new Error(`${file} has no ${a}`);
  writeFileSync(at, `${s.slice(0, s.indexOf(a) + a.length)}\n${body}\n${s.slice(s.indexOf(b))}`);
};
const head = all.map((k) => `<th scope="col">${NAMES[k]}</th>`).join("");
fill("index.html", "versus", `<thead><tr><th></th>${head}</tr></thead>\n<tbody>\n${[
  ...cells.map((r) => `<tr><td>${r.name}<small>${r.about}</small></td>${r.cells.map((c) => `<td${c.best ? ' class="best"' : ""}>${c.text}</td>`).join("")}</tr>`),
  ...WORDS.map(([name, w]) => `<tr><td>${name}</td>${w.map((x) => `<td>${x}</td>`).join("")}</tr>`),
].join("\n")}\n</tbody>`);
fill("index.html", "shots", all.map((k) => `    <figure${k === "dejabone" ? ' class="own"' : ""}><img src="vs/${k}.png" width="800" height="500" loading="lazy" alt="The dashboard's skeleton, by ${NAMES[k]}"><figcaption>${NAMES[k]} <span>${shots[k][0]} of ${shots[k][1]} in place</span></figcaption></figure>`).join("\n"));
fill("../README.md", "versus", `| | ${all.map((k) => (k === "dejabone" ? "**dejabone**" : NAMES[k])).join(" | ")} |\n|---|${all.map(() => "---").join("|")}|\n${[
  ...cells.map((r) => `| **${r.name}**<br>${r.about} | ${r.cells.map((c) => (c.best ? `**${c.text}**` : c.text)).join(" | ")} |`),
  ...WORDS.map(([name, w]) => `| **${name}** | ${w.join(" | ")} |`),
].join("\n")}`);
const RAW = "https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/vs";
const cell = (img, name, more) => `<td align="center" width="33%"><img src="${RAW}/${img}.png" alt="${name}"><br><b>${name}</b><br>${more}</td>`;
const tiles = [cell("page", "The page that came", "what it should look like"), ...all.map((k) => cell(k, NAMES[k], `${shots[k][0]} of ${shots[k][1]} in place`))];
fill("../README.md", "shots", `<table>\n<tr>${tiles.slice(0, 3).join("")}</tr>\n<tr>${tiles.slice(3).join("")}</tr>\n</table>`);

// ------------------------------------------------------ the real websites

const says = [
  ["First visit, widths most screens have", web.mean.common],
  ["First visit, any other width", web.mean.any],
  ["Coming back", [web.mean.back, web.mean.common[1]]],
];
fill("index.html", "sites", `  <h2>Tried on ${web.measured} real websites</h2>
  <p class="lead">News, shops, banks, universities, documentation and the home pages of the big UI libraries, light and dark. Each dot is one of them. The further right, the more of the page had its shape in place. Point at one, or look one up.</p>
  <div class="ask-sites"><div class="tabs" role="group" aria-label="Which visit"><button data-visit="common" aria-pressed="true">First visit, common screens</button><button data-visit="any" aria-pressed="false">First visit, odd widths</button><button data-visit="back" aria-pressed="false">Coming back</button></div><label>Find a website <input id="find" list="names" placeholder="react.dev" autocomplete="off"></label><datalist id="names"></datalist></div>
  <div class="dots" id="dots"></div>
  <p class="says" id="says" aria-live="polite">&nbsp;</p>
  <table class="sum"><thead><tr><th>Shapes in place, average of all websites</th><th scope="col">dejabone</th><th scope="col">boneyard</th></tr></thead><tbody>${says.map(([w, [a, b]]) => `<tr><td>${w}</td><td><b>${a}%</b></td><td>${b}%</td></tr>`).join("")}<tr><td>First visit, by area instead of edges</td><td><b>${web.area.common[0]}%</b></td><td>${web.area.common[1]}%</td></tr><tr><td>Shapes to ship for a page, typically</td><td>${kb(web.bytes[0])}</td><td><b>${kb(web.bytes[1])}</b></td></tr></tbody></table>
  <details><summary>How this was done, and what it does not say</summary><p>We opened ${web.tried} websites once. ${web.left.refused} refused an automatic browser, ${web.left.slow} took too long, ${web.left.empty} had next to nothing to see. For a first visit, both tools captured the page at the widths their own commands choose: up to 32 for dejabone, 3 for boneyard. Then we asked what each would draw at 11 widths people really have, ten of which dejabone's command captures itself, and at 15 odd ones no command had captured. In place means both edges and the middle within 8 pixels. That is strict, so the table also counts by area, which forgives more. For coming back, the main part of ${web.returned} pages was taken out, a placeholder waited, and it was put back.</p><p>These are pages as they were, with the same content before and after. A page that turns out different is <a href="#compared">another row</a>. The sites that do worst move by themselves: running counters, moving banners, pictures that change on every visit.</p></details>`);
fill("../README.md", "sites", `| Shapes in place, average of ${web.measured} websites | **dejabone** | boneyard |\n|---|---|---|\n${says.map(([w, [a, b]]) => `| ${w} | **${a}%** | ${b}% |`).join("\n")}\n| First visit, counted by area instead of edges | **${web.area.common[0]}%** | ${web.area.common[1]}% |\n| Shapes to ship for a page, typically | ${kb(web.bytes[0])} | **${kb(web.bytes[1])}** |`);
