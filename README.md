<div align="center">
  <img src="https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/logo.svg" width="88" alt="">
  <h1>dejabone</h1>
  <p><b>Loading skeletons that remember your page.</b></p>
  <p><a href="https://abhijeet-oxide.github.io/dejabone/">Website and live demo</a> · <a href="#start">Start</a> · <a href="#how-it-works">How it works</a> · <a href="#options">Options</a></p>
</div>

![The same dashboard loading twice, side by side. The usual skeleton jumps when data arrives; the one with dejabone already has every card and row in place.](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/compare.gif)

Most skeletons are drawn by hand, so they are a guess, and the page jumps when the data comes. dejabone draws the page **as it was on the last visit**: every line, card, avatar and button in its own place.

- **Add it once.** One import, and nothing to design for any screen.
- **Accurate.** When the page comes back the same, every shape is within about a pixel.
- **Works with what you have.** React, Vue, Svelte or plain HTML. It reads the page, not your code.
- **Light.** 10 kB compressed, no dependencies, and it does nothing while a page waits.
- **Looks after itself.** Storage is capped, old pages go, changed pages are learnt again.

## Start

```sh
npm install dejabone
```

Import it once, first thing in your app:

```js
import "dejabone/auto";
```

That is all, if you already show `react-loading-skeleton` or MUI's `Skeleton` while loading.

**No skeletons yet?** Put a `bone` where the data will come. It is only seen on the first visit, so rough is fine:

```jsx
{data ? <List data={data} /> : <div className="bone" />}
```

**Something else?** Say what class it has:

```js
import { dejabone } from "dejabone";

dejabone({ classes: ["my-skeleton"] });
```

**No bundler?**

```html
<script type="module" src="https://unpkg.com/dejabone"></script>
```

## More examples

A shop, in dark mode. Cards keep their own colours:

![A dark shop page loading twice, side by side](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/shop.gif)

Two rows are gone since last time. The data shows at once, and the shapes glide to it:

![An inbox where two rows close as the data arrives](https://raw.githubusercontent.com/abhijeet-oxide/dejabone/main/docs/changed.gif)

## How it works

1. **It looks.** When your page has loaded and gone quiet, it measures what is there.
2. **It remembers.** It keeps the shapes and card colours in `localStorage`, about a kilobyte a page. No text, and addresses only as short hashes.
3. **It draws.** Next time that page waits, those shapes stand where the real page will be.

| Visit | What shows while it loads |
|---|---|
| The page is the same as last time | The page itself in shapes, within about a pixel |
| Something changed | The page as it was; the shapes glide to the new one |
| A new page like one seen before | That page's shapes: right in kind, not in every width |
| The very first visit | Your own placeholder. There is nothing to remember yet |

## Options

```js
import { dejabone, forget } from "dejabone";

const bones = dejabone({
  classes: ["my-skeleton"],            // your own placeholder classes
  reducedMotion: () => settings.calm,  // default: the system's setting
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

## Good to know

- Import it before your app renders. If it starts after the first paint, it leaves that visit alone rather than move what is already on screen.
- A placeholder class must go away when the data comes. Do not list a class like `animate-pulse` if you also use it for a dot that pulses for good.
- If storage is blocked, the browser is too old, or the code runs on a server, it does nothing and your own placeholders show.
- It keeps at most 64,000 characters, and drops a page after 30 days unused.
- It is tested in Chromium. Firefox and Safari have had what it uses since 2024, but are not part of the tests yet.

## How the accuracy is checked

`npm test` opens three made-up apps (a dashboard, a shop, an inbox) in light, dark and phone size, comes back, and compares every shape drawn with the element that takes its place. The code that reads the page shares nothing with the library. Every shape must be within a pixel, and the browser's own layout shift score must be under 0.001.

## Develop

```sh
npm install
npx playwright install chromium
npm test
```

The website is `docs/`, served as it is. `node scripts/gifs.mjs` films the GIFs again.

To release: change the version in `package.json`, then publish a GitHub release. The workflow puts it on npm.

## Licence

[MIT](LICENSE)
