<div align="center">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/logo.svg" width="88" alt="">
  <h1>dejabone</h1>
  <p><b>Loading skeletons that remember your page.</b></p>
  <p><a href="https://abhijeet-oxide.github.io/dejabone/">Website and live demo</a> · <a href="#install">Install</a> · <a href="#how-it-works">How it works</a> · <a href="#the-numbers">Numbers</a> · <a href="#faq">FAQ</a></p>
</div>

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

- **They are wrong.** So the page jumps when the real data comes, and you click the wrong thing.
- **They go stale.** You change the page and forget the skeleton.
- **They are boring work.** One for every screen, again and again.

## What dejabone does

**It remembers what your page looked like last time, and shows that.**

![The same dashboard loading twice, side by side. The usual skeleton jumps when data arrives; the one with dejabone already has every card and row in place.](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/compare.gif)

You add one line. After that:

| | Drawn by hand | dejabone |
|---|---|---|
| Who makes it | You, for every screen | Nobody |
| When the page changes | You fix it, if you remember | It learns by itself |
| Does it match the page? | It is a guess | Within a pixel, when the page is the same as last time |
| When the data comes | The page may jump | Everything is already in its place |
| Can it get in the way? | It is part of your page | It is not in your page, so it cannot be clicked or get stuck on top |

## How it works

Think of a friend who has been in the room before. Ask them in the dark where the sofa is, and they can point.

```mermaid
flowchart LR
    A[Your page<br>has loaded] -->|1. look| B[Measure where<br>everything is]
    B -->|2. remember| C[(Keep only<br>the shapes)]
    C -->|3. draw| D[Next visit:<br>show those shapes<br>while it loads]
    D -->|4. step aside| E[Data is here:<br>show it at once]
    E -.->|page changed?<br>learn it again| B
```

1. **Look.** When the page is loaded and quiet, it measures every line, picture, button and card.
2. **Remember.** It saves the shapes and card colours in the browser, one to three kilobytes a page. No text is saved, and addresses only as short codes.
3. **Draw.** Next time, it shows those shapes as one single picture, while your page loads.
4. **Step aside.** The moment data arrives, you see it. The shapes glide into place and fade. Data never waits for an animation.

### How does it pick the right skeleton?

The same page is not always the same. So it asks a few simple questions:

```mermaid
flowchart TD
    A[Something is loading] --> B{Have I seen<br>this address?}
    B -->|Yes, one layout| C[Draw it]
    B -->|Yes, several<br>like tabs or steps| D[Draw the one that<br>came after this same<br>click last time]
    B -->|No| E{Have I seen<br>pages like it?}
    E -->|Yes| F[Draw the most<br>typical of them]
    E -->|No| G[Show your own<br>placeholder, and learn]
```

- **"Most typical"** is real maths, but easy to say: lay all the similar pages on top of each other, and take the one that overlaps most with the rest. A strange page never wins.
- **An error page does not fool it.** If a good page suddenly turns into "Something went wrong", it keeps the good one. A poorer page has to come twice in a row before it is believed.
- **Long lists** are saved as one screen. If you are further down, it carries the rows on in the same rhythm.

### Why can it not break your page?

Most tools put grey boxes into your page. dejabone does not. It draws through a stylesheet that sits outside your document. No element is added and no attribute is changed. So React finds nothing strange, and a click goes straight to what is really there.

While most of the screen is a skeleton, it does not scroll, because there is nothing to scroll to yet. It scrolls again when the data comes, or after ten seconds, whatever happens.

## See the difference

**A shop in dark mode.** Cards keep their own colours.

![A dark shop page loading twice, side by side](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/shop.gif)

**Two letters are gone since last time.** The data shows at once, and the shapes close up around it.

![An inbox where two rows close as the data arrives](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/changed.gif)

**Other moments you will meet:**

| What happens | Usual skeleton | dejabone |
|---|---|---|
| You click the second tab | The same grey bars as the first tab | The second tab's own shapes |
| You open a product you never saw | The same grey bars | The shape of a typical product page |
| Your app's code is still downloading | A white screen | The whole page as it was (with the script in `<head>`) |
| The server fails once | Grey bars | Still the full page next time |

[Try it live](https://abhijeet-oxide.github.io/dejabone/): press reload, take some data away, switch to dark.

## The numbers

Every number here comes from a test in this repository. All were measured in Chromium. Your numbers will differ a little.

**How much does the page jump?** This is the browser's own layout shift score. Zero is perfect.

| Demo app | Its own skeleton | dejabone |
|---|---|---|
| Dashboard, phone | 0.399 | **0.000** |
| Inbox, phone | 0.196 | **0.000** |
| Dashboard, laptop | 0.082 | **0.000** |
| Inbox, laptop | 0.000 | 0.000 |
| Shop, laptop and phone | 0.000 | 0.000 |

To be fair: where nothing sits below the loading part, a usual skeleton does not jump either. It is just the wrong shape.

**What does it cost?** With the processor slowed down four times, and its memory full:

| Page | Learning the page | Whole load without | Whole load with |
|---|---|---|---|
| 30 rows | 10 ms | about 30 ms | about 100 ms |
| 1,000 rows | 10 ms | about 95 ms | about 200 ms |
| 10,000 rows | 10 ms | about 750 ms | about 950 ms |

**And the rest:**

| | |
|---|---|
| Size | 15 kB compressed, no dependencies |
| Storage | 64,000 characters at most |
| Ten thousand product pages | Under 4,000 characters, and your other pages stay remembered |
| Memory | About half a megabyte, when full |
| While a page waits | One look a second, under a millisecond each |
| On a busy page that is not loading | Under 0.1 ms a frame |

**Does it work with my framework?** These run on every change, with real packages, and not one warning is allowed:

React (also server-rendered) · Preact · Vue · Svelte · custom elements · Ant Design · MUI · react-loading-skeleton

## Install

**One line, in the `<head>` of your page.** This is the fastest way, because it can draw before your app's code arrives:

```html
<script src="/dejabone.js"></script>
```

The file is [`docs/dejabone.head.js`](docs/dejabone.head.js) in this repository: copy it to your site as `dejabone.js`. With `npm install dejabone` it is `node_modules/dejabone/dist/dejabone.js`.

**Or one line at the top of your app:**

```js
import "dejabone/auto";
```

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
npm test             # everything, about two minutes
npm run test:fuzz    # more random steps; FUZZ=7 takes other ones
```

Every push to `main` and every pull request runs all of it. A change that makes the skeleton less exact, slower, bigger or stuck does not pass.

| Test | What it holds us to |
|---|---|
| `accuracy` | Every shape within a pixel; light, dark and phone |
| `compare` | The table of page jumps above |
| `robust` | Every bug we ever found, and every way an app can say "loaded" |
| `frameworks` | Every framework and library named above |
| `fuzz` | 5,600 random steps |
| `speed` | Time, memory and size |
| `unit` | How a skeleton is chosen, and ten thousand pages |

The website is `docs/`. `node scripts/gifs.mjs` films the GIFs again. To release, change the version in `package.json` and publish a GitHub release.

## Licence

[MIT](LICENSE)
