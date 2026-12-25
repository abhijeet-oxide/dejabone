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

## How it works

Think of a friend who has been in the room before. Ask them in the dark where the sofa is, and they can point.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/how-dark.svg">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/how-light.svg" width="100%" alt="The page loads and is measured. Only places and sizes are kept. Next time those shapes are drawn first.">
</picture>

The moment your data arrives, you see it. The shapes fade behind it, and data never waits for an animation.

### Which skeleton does it draw?

The same page is not always the same. So it asks four questions, and the first yes decides:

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

Everything here is measured by tests in this repository, in Chromium. Your numbers will differ a little.

**How well does it fit?** We count the lines, pictures and buttons on the finished page. How many had a shape of their own size, within 8 pixels of the right place?

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/chart-dark.svg">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/fig/chart-light.svg" width="100%" alt="Share of the page's lines, pictures and buttons whose shape was in the right place, for five tools. The table below has the same numbers.">
</picture>

**What does it cost to run?** With the processor slowed down four times, and its memory full. The ranges are our fastest and slowest runs:

| Page | Learning the page | Whole load without | Whole load with |
|---|---|---|---|
| 30 rows | 10 to 24 ms | 30 to 58 ms | 100 to 200 ms |
| 1,000 rows | 10 to 24 ms | 90 to 160 ms | 190 to 340 ms |
| 10,000 rows | 10 to 24 ms | 720 to 1,240 ms | 920 to 1,520 ms |

| | |
|---|---|
| Size | 15.9 kB compressed, no dependencies |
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
| **Shapes in the right place**<br>same data as the skeleton was made with | **100%** | 63% | 15% | 21% | 17% |
| **Shapes in the right place**<br>a person with a shorter list | **100%** | 39% | 13% | 18% | 17% |
| **Shapes in the right place**<br>the data changed since the last visit | **50%** | 39% | 13% | 18% | 17% |
| **Shapes in the right place**<br>the very first visit | 0% | **63%** | 15% | 21% | 17% |
| **Page height is wrong by**<br>a person with a shorter list, on average | **0 px** | 179 px | 173 px | 152 px | 157 px |
| **Size**<br>compressed, added to a React app | 15.6 kB | 6.8 kB | **1.9 kB** | 31.2 kB | 50.4 kB |
| **Elements in the page for it**<br>while it waits | **1** | 47 | 191 | 99 | 179 |
| **Skeleton is on screen after**<br>processor slowed four times | **100 ms** | **96 ms** | 132 ms | 128 ms | 176 ms |
| **Work on the page's own thread**<br>in three seconds of waiting | 23 ms | **20 ms** | 32 ms | **18 ms** | 316 ms |
| **Work of the whole browser**<br>in three seconds of waiting, no graphics card | 1,100 ms | 950 ms | 810 ms | **670 ms** | 1,660 ms |
| **What you do for each page** | Nothing | Wrap it, and run a command after each change | Draw it by hand | Draw it by hand | Draw it by hand |
| **Works with** | React, Preact, Vue, Svelte, plain HTML | React, Preact, Vue, Svelte, Angular, React Native | React | React | React |
<!-- /versus -->

**When another tool is the better choice:**

- **The very first visit matters most.** [boneyard](https://github.com/0xGF/boneyard) captures your pages before you ship, so its shapes are there from the start. dejabone has nothing to remember yet. It shows your own placeholder, unless you [ship a seed](#install).
- **Every kilobyte counts.** react-loading-skeleton is much smaller.
- **You already load MUI or Ant Design.** Then their skeletons cost you far less than the size above. dejabone also works on top of them.
- **React Native.** boneyard has it. dejabone is for browsers only.

<details>
<summary><b>How was this measured, and is it fair?</b></summary>
<br>

- Three pages (dashboard, shop, inbox) on three screens (1280, 1440 and 390 pixels wide), in one small React app. Only the skeleton tool is swapped.
- Every tool is used as its documentation says. boneyard's own command captured the pages at its own three widths.
- The skeletons for react-loading-skeleton, MUI and Ant Design are drawn by us, with care: the page's own cards and grid, and the right number of rows. Only the widths of the texts are guessed. **With enough patience they can match too**, page by page, until the page changes. So these three say more about drawing by hand than about the libraries.
- dejabone's numbers are for a second visit. The first visit has a row of its own.
- The browser ran without a graphics card. With one, moving shapes costs all of them less.
- react-content-loader is not here: you draw each skeleton as an SVG, so its fit is the fit of your drawing.
- Versions: boneyard-js 1.10.0, react-loading-skeleton 3.5.0, @mui/material 9.6.0, antd 6.7.5, react 19.3.1, chromium 159.0.8154.112.

It is all in [`test/versus`](test/versus). Run it with `npm run versus`, and tell us if we used a tool wrongly.

</details>

**Works with**, tested on every change with the real packages, and not one warning is allowed: React (also server-rendered) · Preact · Vue · Svelte · custom elements · Ant Design · MUI · react-loading-skeleton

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

- You already use skeletons from Ant Design, MUI or react-loading-skeleton? You are done.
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

Nobody can remember a page they never saw. But you have seen it. Open your pages once, copy what was learnt, and ship it with your app:

```js
import { dejabone, memory } from "dejabone";

JSON.stringify(memory()); // in your own browser: save this as seed.json
dejabone({ seed });       // in your app
```

A seed fits screens up to 15% wider or narrower. So do it once on a laptop, and once on a phone.

</details>

<details>
<summary><b>All options</b></summary>
<br>

```js
import { dejabone, forget } from "dejabone";

const bones = dejabone({
  classes: ["my-skeleton"],            // your own placeholders: classes or CSS selectors
  reducedMotion: () => settings.calm,  // default: the system's setting
  variant: () => settings.density,     // what else changes every size, such as a compact view
  seed: layouts,                       // from memory()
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

Your own placeholder, because there is nothing to remember yet. Or ship a seed, and it looks like a second visit.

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
<summary><b>And Next.js, Angular, Chakra, shadcn/ui?</b></summary>
<br>

Not tested yet. Server-rendered React is tested, which is what Next.js builds on. The class names of Chakra, Mantine, Vuetify, Element Plus, PrimeVue and shadcn/ui are already known to it.

</details>

<details>
<summary><b>A part of my page never gets a skeleton. Why?</b></summary>
<br>

- It may have a placeholder that never goes away, so the page never counts as loaded. Do not list a class like `animate-pulse` if you also use it for a dot that always pulses.
- It may be inside a shadow root. Those are not seen.
- dejabone may start too late. Load it before your app draws anything.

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
npm test             # everything, about four minutes
npm run test:fuzz    # more random steps; FUZZ=7 takes other ones
```

Every push to `main` and every pull request runs all of it. A change that makes the skeleton less exact, slower, bigger or stuck does not pass.

| Test | What it holds us to |
|---|---|
| `accuracy` | Every shape within a pixel; light, dark and phone |
| `compare` | No page jumps, on laptop and phone, and the website's live score is right |
| `versus` | The comparison with other tools, and that its numbers are still true |
| `robust` | Every bug we ever found, and every way an app can say "loaded" |
| `frameworks` | Every framework and library named above |
| `fuzz` | 5,600 random steps |
| `speed` | Time, memory and size |
| `unit` | How a skeleton is chosen, and ten thousand pages |

The website is `docs/`. `node scripts/gifs.mjs` films the GIFs again, and `npm run versus` measures the comparison and draws its pictures. To release, change the version in `package.json` and publish a GitHub release.

## Licence

[MIT](LICENSE)
