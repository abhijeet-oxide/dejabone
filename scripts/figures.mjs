// Draws the README's pictures, light and dark, and writes the tables of the README
// and the website, all from docs/versus.json: node scripts/figures.mjs.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const docs = new URL("../docs/", import.meta.url);
const { tools, shots } = JSON.parse(readFileSync(new URL("versus.json", docs), "utf8"));
const NAMES = { dejabone: "dejabone", boneyard: "boneyard", "react-loading-skeleton": "react-loading-skeleton", mui: "MUI", antd: "Ant Design" };
const THEMES = {
  light: { ink: "#262422", dim: "#6b655c", line: "#d9d4ca", card: "#ffffff", ground: "#f3f1ed", bone: "#d6d0c4", rest: "#b3ab9e", on: "#f3f1ed" },
  dark: { ink: "#efebe3", dim: "#a8a196", line: "#48443f", card: "#2b2826", ground: "#211f1d", bone: "#57524b", rest: "#6f695f", on: "#211f1d" },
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
${text(50, 232, "One line. No dependencies. React, Vue, Svelte or plain HTML.", 16, t.dim)}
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
    const rows = [["This same address?", "Its own shapes from last time"], ["Several, like tabs or steps?", "The one this same click led to"], ["Only pages like it?", "The most typical of them"], ["Nothing like it yet?", "Your own placeholder, and it learns"]];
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
      panel(0, "Same data as the skeleton was made with", "The best case for every tool", "same") + panel(456, "Somebody else's data", "A person whose page holds less", "other"));
  },
};
mkdirSync(new URL("fig/", docs), { recursive: true });
for (const [name, f] of Object.entries(draw)) for (const [theme, t] of Object.entries(THEMES)) writeFileSync(new URL(`fig/${name}-${theme}.svg`, docs), f(t));

// ---------------------------------------------------------------- the tables

const all = Object.keys(NAMES);
const kb = (n) => `${(n / 1_000).toFixed(1)} kB`;
/** what, a word about it, a value for each tool, and which way is better. Times within 15% of the best are as good as it: runs differ that much. */
const ROWS = [
  ["Shapes in the right place", "same data as the skeleton was made with", (t) => t.same.share, "%", "high"],
  ["Shapes in the right place", "a person with a shorter list", (t) => t.other.share, "%", "high"],
  ["Shapes in the right place", "the data changed since the last visit", (t) => t.changed.share, "%", "high"],
  ["Shapes in the right place", "the very first visit", (t) => (t.unseen ?? t.same).share, "%", "high"],
  ["Page height is wrong by", "a person with a shorter list, on average", (t) => t.other.off, " px", "low"],
  ["Size", "compressed, added to a React app", (t) => t.size, "size", "low"],
  ["Elements in the page for it", "while it waits", (t) => t.same.added, "", "low"],
  ["Skeleton is on screen after", "processor slowed four times", (t) => t.first, " ms", "low"],
  ["Work on the page's own thread", "in three seconds of waiting", (t) => t.busy, " ms", "low"],
  ["Work of the whole browser", "in three seconds of waiting, no graphics card", (t) => t.wait, " ms", "low"],
];
const WORDS = [
  ["What you do for each page", ["Nothing", "Wrap it, and run a command after each change", "Draw it by hand", "Draw it by hand", "Draw it by hand"]],
  ["Works with", ["React, Preact, Vue, Svelte, plain HTML", "React, Preact, Vue, Svelte, Angular, React Native", "React", "React", "React"]],
];
const value = (n, unit) => (unit === "size" ? kb(n) : `${n.toLocaleString("en")}${unit}`);
const cells = ROWS.map(([name, about, of, unit, way]) => {
  const n = all.map((k) => of(tools[k]));
  const top = Math[way === "high" ? "max" : "min"](...n);
  return { name, about, cells: n.map((v) => ({ text: value(v, unit), best: unit === " ms" ? v <= top * 1.15 : v === top })) };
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
