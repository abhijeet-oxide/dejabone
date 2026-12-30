<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/hero-dark.svg">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/hero-light.svg" width="100%" alt="dejabone: loading skeletons that remember your page">
</picture>

<p align="center">
  <a href="https://github.com/abhijeet-oxide/dejabone/actions/workflows/test.yml"><img src="https://github.com/abhijeet-oxide/dejabone/actions/workflows/test.yml/badge.svg?branch=main" alt="Tests"></a>
</p>
<p align="center">
  <a href="https://abhijeet-oxide.github.io/dejabone/"><b>Live demo</b></a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#the-numbers">Numbers</a> &nbsp;·&nbsp;
  <a href="#next-to-other-tools">Compared</a> &nbsp;·&nbsp;
  <a href="#install">Install</a> &nbsp;·&nbsp;
  <a href="#faq">FAQ</a>
</p>

## The problem

Let's play a quick game. You open a page and see this while it loads:

```
┌──────────────────────────────┐
│  ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒    │
│  ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒             │
│  ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒        │
└──────────────────────────────┘
```

**What is about to appear?** Take a guess, then open one:

<details>
<summary>🅰️ Three lines of text</summary>
<br>

That is what the skeleton said. But no. It was a dashboard with a banner, four cards and a table.

</details>

<details>
<summary>🅱️ A dashboard with a banner, four cards and a table</summary>
<br>

Correct! But you could not have known. Nothing on the screen told you.

</details>

<details>
<summary>🤷 No idea</summary>
<br>

The honest answer. And the skeleton did not know either: somebody drew it by hand, once, as a guess.

</details>

<br>

That is the trouble with skeletons drawn by hand:

- **They are wrong.** The shapes are not where your data will be, so the page moves when it comes.
- **They go stale.** You change the page and forget the skeleton.
- **They are boring work.** One for every screen, again and again.

## What dejabone does

**It looks at your real page, remembers where everything is, and shows exactly that next time it loads.**

![The same dashboard loading twice, side by side. The usual skeleton is three grey bars and grows when data arrives; the one with dejabone already has every card and row in place.](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/compare.gif)

You add one line. Nobody draws a skeleton, and nobody has to keep one up to date. When the page changes, it learns the new one by itself.

**And somebody who was never here?** They have nothing to remember. So one command opens your pages before you ship and puts their shapes into your app:

```sh
npx dejabone http://localhost:3000 /orders /settings
```

Now the very first visit looks like a second one, [in a window of any width](#any-window-width-from-a-few-captures).

## How it works

Think of a friend who has been in the room before. Ask them in the dark where the sofa is, and they can point.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/how-dark.svg">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/how-light.svg" width="100%" alt="The page loads and is measured. Only places and sizes are kept. Next time those shapes are drawn first.">
</picture>

The moment your data arrives, you see it. The shapes fade behind it, and data never waits for an animation.

### Any window width, from a few captures

A page looks different at every window width, and nobody can capture them all. Here is the trick.

Make a window slowly wider and watch one shape. It moves in a **straight line**. Then something turns: a menu folds, a column drops, a word wraps. After that it is a straight line again.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/turns-dark.svg">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/turns-light.svg" width="100%" alt="The place of a shape against the window width: straight lines, broken where the page turns. One capture on each side of a break says everything between.">
</picture>

And two points are all it takes to know a straight line. So the command looks for the **turning points**:

1. It captures your page at the widths most screens have.
2. It predicts each capture from the ones around it, and looks where it was wrong.
3. There it captures again: on both sides of a turning point your stylesheet names, or else in the middle.
4. It drops every capture the others foretell exactly.

[Drag the window yourself](https://abhijeet-oxide.github.io/dejabone/#first) and watch the shapes stay on the page.

### Which skeleton does it draw?

The same page is not always the same. So it asks four questions, and the first yes decides. What this browser has seen itself comes before what was shipped.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/choose-dark.svg">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/choose-light.svg" width="100%" alt="First this same address, then the same click, then the most typical page, then your own placeholder.">
</picture>

### The logic, one step deeper

<details>
<summary><b>What exactly is remembered?</b></summary>
<br>

For each line of text, picture, button and card: its kind, place, size and roundness. Neighbours are nearly alike, so only the difference to the one before is written down. That makes a page one to three kilobytes. It lives in `localStorage`, under a short code for the address and the place in the page. All pages together may take 64,000 characters. The ones you have not used for longest go first, and all go after 30 days.

</details>

<details>
<summary><b>How does it find the "most typical" page?</b></summary>
<br>

You open a product you never saw, but you have seen ten others. It lays those ten drawings on top of each other and measures how much each one overlaps with the rest. The one that overlaps most is drawn. It is a real page, not an average of pages, so it always looks right. The odd product without a picture never wins.

</details>

<details>
<summary><b>What if an error page comes once?</b></summary>
<br>

It compares the new page with the remembered one. Is the new one much poorer, and of another kind? Then it is noted, not believed. Only if the same thing comes a second time does it take over. A richer page is believed at once.

</details>

<details>
<summary><b>What if data arrives in pieces?</b></summary>
<br>

Each piece shows the moment it lands. The shapes under it go, and the others stay. What sits below a list that is still loading is held at its remembered place, so nothing jumps twice.

</details>

<details>
<summary><b>What about long lists, other window sizes and other text sizes?</b></summary>
<br>

A long list is stored as one screen, and its rows are carried on in the same rhythm. A window up to 15% wider or narrower gets the same shapes, stretched. Beyond that, and for another text size, it learns a new layout.

</details>

<details>
<summary><b>How can it draw without touching my page?</b></summary>
<br>

All shapes together are one picture. It is put on the waiting box through a stylesheet that is not part of your document. No element is added and no attribute is changed, so React finds nothing strange, and a click goes straight to what is really there.

While most of the screen is a skeleton, it does not scroll, because there is nothing to scroll to yet. It scrolls again when the data comes, or after ten seconds, whatever happens.

</details>

## See the difference

**A shop in dark mode.** Cards keep their own colours.

![A dark shop page loading twice, side by side](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/shop.gif)

**Two letters are gone since last time.** The data shows at once, and the shapes close up around it.

![An inbox where two rows close as the data arrives](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/changed.gif)

| What happens | Usual skeleton | dejabone |
|---|---|---|
| You click the second tab | The same grey bars as the first tab | The second tab's own shapes |
| You open a product you never saw | The same grey bars | The shape of a typical product page |
| Your app's code is still downloading | A white screen | The whole page as it was (with the script in `<head>`) |
| The server fails once | Grey bars | Still the full page next time |

[Try it live](https://abhijeet-oxide.github.io/dejabone/): reload both, take some data away, and lay the shapes over the finished page.

## The numbers

Everything here is measured by code in this repository, in Chromium. Your numbers will differ a little.

**On real websites.** News, shops, banks, universities, documentation, the big UI libraries. Each dot is one of them, on its first visit:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/sites-dark.svg">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/sites-light.svg" width="100%" alt="Every website as a dot, by how much of it had its shape in place on a first visit, for dejabone and boneyard. The table below sums it up.">
</picture>

<!-- sites -->
| Shapes in place, average of 241 websites | **dejabone** | boneyard |
|---|---|---|
| First visit, widths most screens have | **92%** | 18% |
| First visit, any other width | **80%** | 6% |
| Coming back | **95%** | 18% |
| First visit, counted by area instead of edges | **89%** | 68% |
| Shapes to ship for a page, typically | 2.3 kB | **0.9 kB** |
<!-- /sites -->

<details>
<summary><b>How was this done, and what does it not say?</b></summary>
<br>

- Both tools captured each page at the widths their own commands choose: up to 32 for dejabone, 3 for boneyard. Then we asked what each would draw at 11 widths people really have (ten of them dejabone's command captures itself), and at 15 odd ones no command had captured.
- "In place" is strict: both edges and the middle within 8 pixels. By area is kinder, so it is there too.
- The content was the same before and after. When it changes, see [the next table](#next-to-other-tools).
- The sites that do worst move by themselves: running counters, moving banners, pictures that change on every visit.
- The list is [`test/sites/list.txt`](test/sites/list.txt), every result is in [`docs/sites.json`](docs/sites.json), and `npm run sites` does it again.

</details>

**On our own demo pages, with five tools.** We count the lines, pictures and buttons on the finished page. How many had a shape of their own size, within 8 pixels of the right place?

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/chart-dark.svg">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/chart-light.svg" width="100%" alt="Share of the page's lines, pictures and buttons whose shape was in the right place, for five tools. The table below has the same numbers.">
</picture>

**What does it cost to run?** With the processor slowed down four times, and its memory full. The ranges are our fastest and slowest runs:

| Page | Learning the page | Whole load without | Whole load with |
|---|---|---|---|
| 30 rows | 10 to 30 ms | 30 to 58 ms | 100 to 225 ms |
| 1,000 rows | 10 to 30 ms | 90 to 160 ms | 190 to 400 ms |
| 10,000 rows | 10 to 30 ms | 720 to 1,330 ms | 920 to 1,660 ms |

| | |
|---|---|
| Size | 17.0 kB compressed, no dependencies |
| Storage | 64,000 characters at most |
| Ten thousand product pages | Under 4,000 characters, and your other pages stay remembered |
| Memory | About half a megabyte, when full |
| While a page waits | One look a second, each about half a millisecond |
| On a busy page that is not loading | Under 0.1 ms a frame |

## Next to other tools

One dashboard, loading for a person with a shorter list than the skeletons were made with. This is what each tool showed while it waited:

<!-- shots -->
<table>
<tr><td align="center" width="33%"><img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/vs/page.png" alt="The page that came"><br><b>The page that came</b><br>what it should look like</td><td align="center" width="33%"><img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/vs/dejabone.png" alt="dejabone"><br><b>dejabone</b><br>45 of 45 in place</td><td align="center" width="33%"><img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/vs/boneyard.png" alt="boneyard"><br><b>boneyard</b><br>2 of 45 in place</td></tr>
<tr><td align="center" width="33%"><img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/vs/react-loading-skeleton.png" alt="react-loading-skeleton"><br><b>react-loading-skeleton</b><br>2 of 45 in place</td><td align="center" width="33%"><img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/vs/mui.png" alt="MUI"><br><b>MUI</b><br>2 of 45 in place</td><td align="center" width="33%"><img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/vs/antd.png" alt="Ant Design"><br><b>Ant Design</b><br>1 of 45 in place</td></tr>
</table>
<!-- /shots -->

<br>

<!-- versus -->
| | **dejabone** | boneyard | react-loading-skeleton | MUI | Ant Design |
|---|---|---|---|---|---|
| **Shapes in the right place**<br>first visit, on a laptop, a monitor and a phone | **100%** | 63% | 15% | 21% | 17% |
| **Shapes in the right place**<br>first visit, in windows nobody captured | **98%** | 30% | 15% | 24% | 19% |
| **Shapes in the right place**<br>first visit, a person with a shorter list | **50%** | 39% | 13% | 18% | 17% |
| **Shapes in the right place**<br>every later visit of that person | **100%** | 39% | 13% | 18% | 17% |
| **Shapes in the right place**<br>the data changed since the last visit | **50%** | 39% | 13% | 18% | 17% |
| **Page height is wrong by**<br>later visits of that person, on average | **0 px** | 179 px | 173 px | 152 px | 157 px |
| **Size**<br>compressed, added to a React app | 18.0 kB | 6.8 kB | **1.9 kB** | 31.2 kB | 50.4 kB |
| **Shapes that ship with the app**<br>compressed, for these three pages | 7.1 kB | **3.5 kB** | none | none | none |
| **Capturing them before you ship**<br>three pages, one command | 48 s | **13 s** | none | none | none |
| **Elements in the page for it**<br>while it waits | **1** | 47 | 191 | 99 | 179 |
| **Skeleton is on screen after**<br>processor slowed four times | 124 ms | **100 ms** | 148 ms | 120 ms | 188 ms |
| **Work on the page's own thread**<br>in three seconds of waiting | **18 ms** | **18 ms** | 27 ms | **16 ms** | 290 ms |
| **Work of the whole browser**<br>in three seconds of waiting, no graphics card | 930 ms | 860 ms | 730 ms | **600 ms** | 1,600 ms |
| **What you do for each page** | Nothing. One command for all pages, if first visits matter | Wrap it, and run a command after each change | Draw it by hand | Draw it by hand | Draw it by hand |
| **Works with** | React, Preact, Vue, Svelte, Angular, Solid, web components, plain HTML | React, Preact, Vue, Svelte, Angular, React Native | React | React | React |
<!-- /versus -->

**When another tool is the better choice:**

- **React Native.** boneyard has it. dejabone is for browsers only.
- **Every kilobyte counts.** boneyard is less than half the size and its shapes are half as big. It captures them faster too, because it takes three widths. react-loading-skeleton is smaller still.
- **You want a skeleton for one box, with a fixed look.** Then drawing it by hand with the library you have is fine. dejabone also works on top of MUI and Ant Design.

<details>
<summary><b>How was this measured, and is it fair?</b></summary>
<br>

- Three pages (dashboard, shop, inbox) on three screens (1280, 1440 and 390 pixels wide), in one small React app. Only the skeleton tool is swapped.
- Every tool is used as its documentation says. boneyard's own command captured the pages at its own three widths.
- The skeletons for react-loading-skeleton, MUI and Ant Design are drawn by us, with care: the page's own cards and grid, and the right number of rows. Only the widths of the texts are guessed. **With enough patience they can match too**, page by page, until the page changes. So these three say more about drawing by hand than about the libraries.
- For first visits, dejabone's own command captured the pages, as boneyard's did. Without running it, a first visit shows your own placeholder: 0% in place.
- The windows nobody captured are 377, 455, 540, 702, 948, 1093, 1333 and 1625 pixels wide. On a system that draws fonts a little differently we got 94% there: one line that wraps a few pixels sooner moves all that is below it.
- The browser ran without a graphics card. With one, moving shapes costs all of them less.
- react-content-loader is not here: you draw each skeleton as an SVG, so its fit is the fit of your drawing.
- Versions: boneyard-js 1.10.0, react-loading-skeleton 3.5.0, @mui/material 9.6.0, antd 6.7.5, react 19.3.1, chromium 159.0.8154.112.

It is all in [`test/versus`](test/versus). Run it with `npm run versus`, and tell us if we used a tool wrongly.

</details>

**Works with**, tested on every change with the real packages, and not one warning is allowed: React (also server-rendered) · Preact · Vue · Svelte · Angular · Solid · web components · plain HTML · Ant Design · MUI · Chakra UI · Mantine · Bootstrap · react-loading-skeleton · ngx-skeleton-loader

## Install

**One line, in the `<head>` of your page.** This is the fastest way, because it can draw before your app's code arrives:

```html
<script src="/dejabone.js"></script>
```

The file is [`docs/dejabone.head.js`](docs/dejabone.head.js) in this repository: copy it to your site as `dejabone.js`.

**Or one line at the top of your app:**

```js
import "dejabone/auto";
```

The package is not on npm yet. Until it is, build it from this repository: `npm install && npm run build && npm pack`, and install the file that makes.

**Now it needs to know when something is loading.**

- You already use skeletons from Ant Design, MUI, Chakra, Mantine, Bootstrap, Vuetify, Element Plus, PrimeVue, shadcn/ui, Ionic, Shoelace, Fluent, Carbon, Radix or react-loading-skeleton? You are done.
- You have your own? Tell it the class:

  ```js
  import { dejabone } from "dejabone";

  dejabone({ classes: ["my-skeleton"] });
  ```

- You have none? Put a `bone` where the data will come:

  ```jsx
  {data ? <List data={data} /> : <div className="bone" />}
  ```

<details>
<summary><b>Download it only once</b></summary>
<br>

Skeletons are never downloaded: they are already in the browser. For the script itself, let your server send this header. The browser then fetches it once and keeps it. Change the file's name when you update it.

```
Cache-Control: public, max-age=31536000, immutable
```

</details>

<details>
<summary><b>Make the very first visit good too</b></summary>
<br>

Start your app, with test data in it. Then:

```sh
npx dejabone http://localhost:3000 /orders /orders/1 /settings
```

It opens each page as a new visitor would, and writes `dejabone.seed.js`. Import that file instead of `dejabone/auto`. That is all.

| | |
|---|---|
| `--script` | one plain file for `<script src>`, dejabone and shapes together |
| `--out shapes.json` | only the shapes, for `dejabone({ seed })` |
| `--login` | opens the browser first, so you can sign in |
| `--widths 390,768,1440` | the window widths to begin with |

It needs Node 22 and a Chrome, Edge or Chromium that is already on the machine, and installs nothing. If a newer Ubuntu refuses to start a downloaded Chromium, it says so and what to do. A page takes about 15 seconds, and one to three kilobytes. Run it again when your pages change a lot. If you forget, only first visits are out of date: everybody else's browser learns by itself.

Until the package is on npm, run `node dist/cli.js` in this repository instead of `npx dejabone`.

</details>

<details>
<summary><b>All options</b></summary>
<br>

```js
import { dejabone, forget } from "dejabone";

const bones = dejabone({
  classes: ["my-skeleton"],            // your own placeholders: classes or CSS selectors
  reducedMotion: () => settings.calm,  // default: the system's setting
  delay: 0,                            // ms a wait may last before its skeleton shows; default: 150, so a fast answer never flashes one
  variant: () => settings.density,     // what else changes every size, such as a compact view
  seed: shapes,                        // from the command, or from memory()
});

bones.stop(); // stop
forget();     // forget every page: call it when somebody signs out
```

With the script in `<head>`, set options before it:

```html
<script>window.dejabone = { classes: ["my-skeleton"] }</script>
<script src="/dejabone.js"></script>
```

Colours:

```css
:root {
  --dejabone-color: #dde3e8; /* the shapes; default: your text colour, made light */
  --dejabone-light: #ffffff; /* the light that crosses them */
}
```

</details>

## FAQ

<details>
<summary><b>What does the very first visit look like?</b></summary>
<br>

Your own placeholder, unless you [run the command](#install) before you ship. Then it looks like a second visit.

What no tool can do is know how many rows a stranger has. The command draws the page as it was with your test data. When the real data comes, it shows at once, and the next visit is right.

</details>

<details>
<summary><b>What if the page changed since last time?</b></summary>
<br>

You see the old shapes for a moment. When the data comes, it shows at once and the shapes glide to it. The new page is learnt for next time.

</details>

<details>
<summary><b>Can the skeleton get stuck?</b></summary>
<br>

We tried hard to make it. On every change, 5,600 random steps are played on a page: data comes and goes, boxes move and hide, themes and addresses change. Data that has arrived must always be visible, and nothing may be left at the end. Even then, a skeleton can never take a click.

</details>

<details>
<summary><b>Do you save my users' data?</b></summary>
<br>

No text, no pictures, no addresses that can be read. Only shapes and card colours, only in their own browser. Shapes can still tell how many rows somebody had, so call `forget()` when they sign out.

</details>

<details>
<summary><b>Does it work in Firefox and Safari?</b></summary>
<br>

It uses only things they have. But the tests run in Chromium only, so we cannot promise it yet. In a browser that is too old, it does nothing and your own placeholders show.

</details>

<details>
<summary><b>And Next.js, Nuxt, Vuetify, shadcn/ui?</b></summary>
<br>

dejabone reads the finished page, not your code, so it does not matter what drew it. What we test on every change is listed [above](#next-to-other-tools). Next.js itself is not, but server-rendered React is, which it builds on. The class names of the other libraries are known to it.

</details>

<details>
<summary><b>How much does it store? Can that break my site?</b></summary>
<br>

64,000 characters at most, which is 128 kB of the 5 MB a browser gives each site. If the storage is full, dejabone empties its own part and goes on without it. It never touches what is not its own.

</details>

<details>
<summary><b>Can somebody tamper with what is stored?</b></summary>
<br>

Only a script that already runs on your site can write there, and such a script could do far worse. Still, nothing in the store is trusted. Every value is checked before it is used, no text from it is ever put into your page, and a store that was tampered with draws at worst a wrong grey shape, until the page has loaded. A test tries 18 such attacks on every change.

</details>

<details>
<summary><b>A part of my page never gets a skeleton. Why?</b></summary>
<br>

- It may have a placeholder that never goes away, so the page never counts as loaded. Do not list a class like `animate-pulse` if you also use it for a dot that always pulses.
- Its placeholder may be inside a shadow root. What is in there is drawn, but a placeholder in there is not noticed. Put one outside.
- dejabone may start too late. Load it before your app draws anything, in the head of the page. Started later, it still draws what it remembers, but your own placeholders show until it is there.

</details>

<details>
<summary><b>I have a strict security policy, or storage is blocked</b></summary>
<br>

If `data:` images are forbidden, you get the shapes without the cards. If storage is blocked, it does nothing and your own placeholders show.

</details>

<details>
<summary><b>Does it touch my CSS?</b></summary>
<br>

Only while a part is loading: it uses that box's `::before` and `::after`, and gives them back.

</details>

## Working on dejabone

```sh
npm install
npx playwright install chromium
npm test             # everything, about six minutes
npm run test:fuzz    # more random steps; FUZZ=7 takes other ones
```

Every push to `main` and every pull request runs all of it. A change that makes the skeleton less exact, slower, bigger or stuck does not pass.

| Test | What it holds us to |
|---|---|
| `accuracy` | Every shape within a pixel; light, dark and phone |
| `fidelity` | Clean shapes: words side by side are one bar, and nothing runs into anything else |
| `compare` | No page jumps, on laptop and phone, and the website's live score is right |
| `versus` | The comparison with other tools, and that its numbers are still true |
| `robust` | Every bug we ever found, and every way an app can say "loaded" |
| `frameworks` | Every framework and library named above |
| `fuzz` | 5,600 random steps |
| `speed` | Time, memory and size |
| `seed` | First visits: the command, and that shapes stand right at every width |
| `trust` | 18 ways to tamper with the store |
| `unit` | How a skeleton is chosen, and ten thousand pages |

The website is `docs/`. `node scripts/gifs.mjs` films the GIFs again, `npm run versus` measures the comparison and draws its pictures, and `npm run sites` goes through the real websites (half an hour; it needs the internet, so it is not part of the tests). To release, change the version in `package.json` and publish a GitHub release.

## Licence

[MIT](LICENSE)
