<div align="center">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/logo.svg" width="88" alt="">
  <h1>dejabone</h1>
  <p><b>Loading skeletons that remember your page.</b></p>
  <p><a href="https://abhijeet-oxide.github.io/dejabone/">Website and live demo</a> · <a href="#start">Start</a> · <a href="#how-it-works">How it works</a> · <a href="#options">Options</a></p>
</div>

![The same dashboard loading twice, side by side. The usual skeleton jumps when data arrives; the one with dejabone already has every card and row in place.](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/compare.gif)

Most skeletons are drawn by hand, so they are a guess, and the page jumps when the data comes. dejabone draws the page **as it was on the last visit**: every line, card, avatar and button in its own place.

- **One line.** Add it once. There is nothing to design for any screen, and nothing to update when the page changes.
- **Accurate.** When the page comes back the same, every shape is within a pixel.
- **Never in the way.** The skeleton is not in your page: no element is added, no attribute changed. It cannot be clicked, so it cannot block anything, and React has nothing to complain about.
- **Light.** 14 kB compressed, no dependencies. Learning a page takes the same time for 30 rows and for 10,000.
- **Looks after itself.** Storage is capped, and ten thousand product pages share a handful of drawings.

## Start

**With a bundler.** Import it first thing in your app:

```sh
npm install dejabone
```

```js
import "dejabone/auto";
```

**Or as a script**, first in `<head>`. This is the faster way: it draws the page while your app's own code is still downloading.

```html
<script src="/dejabone.js"></script>
```

The file is `node_modules/dejabone/dist/dejabone.js`. Serve it with this header, and a browser fetches it once and never again (change its name when you update it):

```
Cache-Control: public, max-age=31536000, immutable
```

The skeletons themselves are never fetched. They are in the browser already.

That is all, if you already show skeletons from Ant Design, MUI or `react-loading-skeleton`.

**No skeletons yet?** Put a `bone` where the data will come. It is only seen on the first visit, so rough is fine:

```jsx
{data ? <List data={data} /> : <div className="bone" />}
```

**Something else?** Say what class it has:

```js
import { dejabone } from "dejabone";

dejabone({ classes: ["my-skeleton"] });
```

With the script, say it before: `<script>window.dejabone = { classes: ["my-skeleton"] }</script>`.

## More examples

A shop, in dark mode. Cards keep their own colours:

![A dark shop page loading twice, side by side](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/shop.gif)

Two rows are gone since last time. The data shows at once, and the shapes glide to it:

![An inbox where two rows close as the data arrives](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/changed.gif)

## How it works

1. **It looks.** When your page has loaded and gone quiet, it measures what is there.
2. **It remembers.** It keeps the shapes and card colours in `localStorage`, about one to three kilobytes a page. No text, and addresses only as short hashes.
3. **It draws.** Next time that page waits, those shapes stand where the real page will be. All of them are one picture, set by a stylesheet that is not in your document.
4. **It gets out of the way.** Data shows the moment it lands. The shapes glide to it and fade.

While most of the window is a skeleton, it does not scroll: there is nothing to scroll to. It scrolls again as soon as the data is there, and after ten seconds whatever happens.

### Which page to draw

A page is not always the same page, so it picks the one most likely to come:

| What happens | What it draws |
|---|---|
| The same page again | That page, within a pixel |
| One address with several structures (tabs, steps of a form) | The structure that followed the same click last time |
| Something changed | The page as it was. The shapes glide to the new one, and it is learnt |
| An error or an empty list, once | Still the full page. A poorer page has to come twice in a row to replace it |
| A page never seen, like others that were | The most typical of them: the one that overlaps most with all the rest |
| A long list, scrolled down | Its rows, carried on in the same rhythm |
| The app's code has not arrived (script in `<head>`) | The whole window as it was |
| The very first visit | Your own placeholder, or a [seed](#first-visits) |

### First visits

Nobody can know a page that was never seen. But somebody has seen it: you. Open your pages once, copy what was learnt, and ship it:

```js
import { dejabone, memory } from "dejabone";

JSON.stringify(memory());                // in your browser: copy this into seed.json
dejabone({ seed });                      // in your app: a first visit is drawn like a second one
```

A seed fits windows up to 15% wider or narrower than the one it was learnt in, so visit once on a laptop and once on a phone.

## Options

```js
import { dejabone, forget } from "dejabone";

const bones = dejabone({
  classes: ["my-skeleton"],            // your own placeholders: classes or CSS selectors
  reducedMotion: () => settings.calm,  // default: the system's setting
  seed: layouts,                       // from memory(), see above
});

bones.stop(); // stop watching
forget();     // forget every page: call it when somebody signs out
```

```css
:root {
  --dejabone-color: #dde3e8; /* the shapes; default: your text colour, thinned */
  --dejabone-light: #ffffff; /* the light that crosses them */
}
```

## What it costs

Measured by `npm run test:speed` with the processor slowed four times and the store full. Your numbers will differ; the tests fail if these get much worse.

| Page | Learning it | Whole load without, and with |
|---|---|---|
| 30 rows | 10 ms, when idle | about 30 ms, 100 ms |
| 1,000 rows | 10 ms, when idle | about 95 ms, 200 ms |
| 10,000 rows | 10 ms, when idle | about 750 ms, 950 ms |

- **Memory:** about half a megabyte with a full store.
- **Storage:** 64,000 characters at most. Ten thousand products use under 4,000, and do not push your other pages out.
- **While a page waits:** no script runs except one short look a second. The light moves by a transform alone.
- **A busy page that is not waiting:** under 0.1 ms a frame.

## Good to know

- Load it before your app renders. If it starts when placeholders are already on screen, it leaves that visit alone rather than move them.
- It has to be told that something is loading. A page without any placeholder only gets the skeleton of the whole window, from the script in `<head>`.
- A placeholder may be removed, hidden or lose its class when the data comes. All of these work. But do not list a class like `animate-pulse` if you also use it for a dot that pulses for good.
- Placeholders inside a shadow root are not seen.
- While a container waits, its `::before` and `::after` are borrowed.
- If your security policy forbids `data:` images, shapes are drawn without cards.
- If storage is blocked, the browser is too old, or the code runs on a server, it does nothing and your own placeholders show.
- It drops a page after 30 days unused.

## How it is tested

`npm test` runs all of this in Chromium. Firefox and Safari have what it uses, but are not part of the tests yet.

- **Accuracy:** three made-up apps in light, dark and phone size. The code that reads the page back shares nothing with the library. Every shape must be within a pixel, and the browser's own layout shift score under 0.001.
- **Frameworks:** React (rendered, hydrated in part, and hydrated as a whole document), Preact, Vue, Svelte, a custom element, Ant Design, MUI and `react-loading-skeleton`, in development builds, with not one warning allowed. The classes of Chakra, Mantine, Vuetify, Element Plus, PrimeVue and shadcn/ui are known too, but not tested.
- **Never stuck:** a thousand random steps (data, routes, hidden boxes, moved boxes, scrolling, themes) on every run. After each one, data that arrived must be visible; at the end, nothing may be left.
- **Speed:** the numbers above.

## Develop

```sh
npm install
npx playwright install chromium
npm test            # everything, about two minutes
```

The website is `docs/`, served as it is. `node scripts/gifs.mjs` films the GIFs again.

To release: change the version in `package.json`, then publish a GitHub release. The workflow puts it on npm.

## Licence

[MIT](LICENSE)
