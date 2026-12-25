import type { Layout } from "./core.js";
import { type Dejabone, install, KEY, type Options, read } from "./engine.js";

export type { Dejabone, Layout, Options };

/**
 * Turns every loading placeholder on the page into the page as it will most
 * likely be. Call it once, before the first render. On a server, in a browser
 * too old for it, or where storage is refused, it does nothing and your own
 * placeholders show.
 */
export function dejabone(options?: Options): Dejabone {
  const nothing = { stop() {} };
  try {
    return typeof document === "undefined" ? nothing : install(options);
  } catch {
    return nothing;
  }
}

/** Forgets every remembered page, in every tab. Call it when somebody signs out. */
export function forget(): void {
  try {
    localStorage.removeItem(KEY);
    // Browsers tell the other tabs only.
    dispatchEvent(new StorageEvent("storage", { key: KEY }));
  } catch {
    // Storage is refused, so nothing is stored.
  }
}

/** Everything this browser has learnt, to be passed as `seed` to browsers that have not. */
export function memory(): Layout[] {
  return typeof localStorage === "undefined" ? [] : read();
}

export default dejabone;
