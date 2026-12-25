// Three made-up apps with made-up data. Each draws its frame and a few grey
// bars, waits for its "server", then draws what came: like any page does.
//
// One line is about dejabone. The rest is the app.
const settings = { with: true, wait: 1200, fewer: false, theme: "light", ...JSON.parse(window.name || "{}") };
if (settings.with) (await import("./dejabone.js")).dejabone({ classes: ["sk"] });

document.documentElement.dataset.theme = settings.theme;
const app = document.getElementById("app");
const answer = (data, after = 1) => new Promise((done) => setTimeout(done, settings.wait * after, data));
const face = (name, hue) => `<span class="face" style="background:hsl(${hue} 48% 46%)">${name.split(" ").map((w) => w[0]).join("")}</span>`;
const bars = (...widths) => widths.map((w) => `<span class="sk" style="width:${w}"></span>`).join("");
const frame = (name, links, body) => {
  app.innerHTML = `<header><b>${name}</b>${links.map((l, i) => `<span${i ? "" : ' class="on"'}>${l}</span>`).join("")}</header><main>${body}</main>`;
};
const fill = (id, html) => {
  document.getElementById(id).innerHTML = html;
};

const art = (a, b, shape) => `<svg class="art" viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice"><rect width="300" height="150" fill="${a}"/>${shape(b)}</svg>`;
const goods = [
  ["Tall mug", "Stoneware, 350 ml", "$18", "#dfe7f7", "#5a72c4", (c) => `<path d="M112 38h60v64a14 14 0 0 1-14 14h-32a14 14 0 0 1-14-14z" fill="${c}"/><path d="M172 54h10a16 16 0 0 1 0 32h-10" fill="none" stroke="${c}" stroke-width="9"/>`],
  ["Desk lamp", "Warm light, folds flat", "$64", "#fbe7d3", "#d9772b", (c) => `<path d="M110 60l70-26 14 36z" fill="${c}"/><path d="M160 58l-22 54" stroke="${c}" stroke-width="7"/><rect x="108" y="110" width="66" height="9" rx="4" fill="${c}"/>`],
  ["Round clock", "Silent movement", "$42", "#dff1ea", "#2f8f6b", (c) => `<circle cx="150" cy="75" r="44" fill="${c}"/><path d="M150 48v28l20 12" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`],
  ["Wool throw", "Undyed, 130 x 180 cm", "$89", "#f3e1ea", "#b5487e", (c) => [0, 1, 2, 3].map((i) => `<rect x="${92 + i * 30}" y="36" width="22" height="78" rx="4" fill="${c}" opacity="${1 - i * 0.18}"/>`).join("")],
  ["Bud vase", "Hand-blown glass", "$26", "#e4e4f8", "#6a5bc9", (c) => `<path d="M138 34h24v28c22 8 26 52 2 56h-28c-24-4-20-48 2-56z" fill="${c}"/>`],
  ["Oak tray", "Oiled, two handles", "$38", "#f4ead8", "#a87432", (c) => `<rect x="78" y="58" width="144" height="42" rx="12" fill="${c}"/><rect x="92" y="68" width="116" height="22" rx="7" fill="#fff" opacity=".35"/>`],
  ["Linen apron", "One size, deep pockets", "$45", "#dcebf0", "#33788e", (c) => `<path d="M128 32h44l8 34 10 50h-80l10-50z" fill="${c}"/><rect x="132" y="82" width="36" height="20" rx="3" fill="#fff" opacity=".35"/>`],
  ["Notebook", "Dotted, 192 pages", "$14", "#f9e0dd", "#c9493d", (c) => `<rect x="112" y="30" width="76" height="90" rx="7" fill="${c}"/><rect x="120" y="30" width="5" height="90" fill="#fff" opacity=".5"/>`],
];
async function shop() {
  frame("Oddments", ["Shop", "New in", "Journal", "Basket"], `<h1>Things for the house</h1><section id="goods">${bars("100%", "100%", "100%", "70%")}</section>`);
  const all = await answer(settings.fewer ? goods.filter((_, i) => i !== 1 && i !== 5) : goods);
  fill("goods", `<div class="goods">${all.map(([name, about, price, a, b, shape], i) => `<article class="card">${art(a, b, shape)}<div class="body"><b>${name}</b><br><small>${about}</small><div class="row"><span class="price">${price}</span>${i === 2 ? '<span class="tag bad">Sold out</span>' : "<button>Add</button>"}</div></div></article>`).join("")}</div>`);
}

const letters = [
  ["Mira Sand", 210, "9:42", "Friday's menu", "I moved the soup to the start and dropped the second dessert."],
  ["Theo Birch", 28, "9:15", "Photos from the lake", "Forty of them, sorry. The good ones are at the end."],
  ["Print shop", 150, "8:50", "Your order is ready", "Two hundred cards, matt, boxed. We are open until six."],
  ["Ana Reyes", 330, "8:31", "Re: spare keys", "Under the blue pot. Not the green one, the cat sits there."],
  ["Book club", 262, "Mon", "Next month's pick", "Votes are in and it was close. The long one won."],
  ["Jonas Vale", 96, "Mon", "Bike repair", "New chain, new pads, and the bell works again."],
  ["City library", 190, "Sun", "Two books due soon", "You can renew both online, once each."],
];
async function inbox() {
  frame("Postbox", ["Inbox", "Starred", "Sent", "Drafts"], `<div class="mail"><section class="card list" id="list">${bars("90%", "90%", "90%")}</section><section class="card open" id="open">${bars("60%", "100%", "100%")}</section></div>`);
  answer(letters[0], 1.25).then(([name, hue]) =>
    fill("open", `<h1 style="margin:0">Friday's menu</h1><div class="who">${face(name, hue)}<div><b>${name}</b><br><small>to me, 9:42</small></div></div><p>Morning! I moved the soup to the start and dropped the second dessert, nobody finished it last time.</p><p>The bread comes from the corner bakery at four. Could you pick it up on your way? They close at five, so there is some room.</p><p>If anyone cannot eat nuts, tell me before Thursday and I will change the salad.</p><button>Reply</button>`),
  );
  const all = await answer(settings.fewer ? letters.filter((_, i) => i !== 2 && i !== 4) : letters);
  fill("list", `<ul>${all.map(([name, hue, at, title, text]) => `<li>${face(name, hue)}<div><p><b>${name}</b><small>${at}</small></p>${title}<small>${text}</small></div></li>`).join("")}</ul>`);
}

const orders = [["Lena Frost", 200, "Tall mug, 2 more", "Shipped", "$74"], ["Omar Quill", 24, "Desk lamp", "Packing", "$64"], ["Ida Marsh", 320, "Wool throw", "Shipped", "$89"], ["Paul Reed", 140, "Oak tray, bud vase", "Refunded", "$64"], ["Nia Holt", 265, "Notebook, 5 more", "Shipped", "$84"]];
async function board() {
  frame("Counter", ["Today", "Orders", "Stock", "People"], `<h1>Today</h1><div id="page"><section id="stats">${bars("100%", "60%")}</section><div class="split"><section class="card"><h2>Latest orders</h2><div id="orders">${bars("100%", "100%", "80%")}</div></section><section class="card"><h2>Best sellers</h2><div id="top">${bars("100%", "70%")}</div></section></div></div>`);
  answer(0, 0.8).then(() => {
    fill("stats", `<div class="stats">${[["Orders", "128", "12 more than Monday"], ["Takings", "$6,204", "$48 an order"], ["To pack", "17", "Next pickup 16:00"], ["Returns", "3", "Same as Monday"]].map(([a, b, c]) => `<div class="card"><small>${a}</small><strong>${b}</strong><small>${c}</small></div>`).join("")}</div>`);
    if (settings.fewer) return;
    const notice = document.createElement("section");
    notice.className = "notice card";
    notice.innerHTML = "<div><b>Two things are nearly sold out</b><br><small>Round clock: 2 left. Wool throw: 4 left.</small></div><button>Order more</button>";
    document.getElementById("page").prepend(notice);
  });
  answer(0, 1.2).then(() => fill("top", `<div class="top">${[["Tall mug", 41, 96], ["Notebook", 33, 78], ["Wool throw", 19, 46], ["Bud vase", 11, 28]].map(([n, c, w]) => `<div>${n}<small>${c}</small></div><i style="width:${w}%"></i>`).join("")}</div>`));
  const all = await answer(settings.fewer ? orders.slice(0, 3) : orders);
  fill("orders", `<table><thead><tr><th>Customer</th><th>Bought</th><th>State</th><th>Total</th></tr></thead><tbody>${all.map(([n, h, what, state, sum]) => `<tr><td><span class="cell">${face(n, h)}${n}</span></td><td>${what}</td><td><span class="tag ${state === "Refunded" ? "bad" : state === "Shipped" ? "good" : ""}">${state}</span></td><td>${sum}</td></tr>`).join("")}</tbody></table>`);
}

await ({ "#/shop": shop, "#/inbox": inbox }[location.hash.split("?")[0]] ?? board)();
