import { type Dejabone, install, KEY, type Options } from "./engine.js";

export type { Dejabone, Options };

/**
 * Turns every loading placeholder on the page into the page as it was last
 * time. Call it once, before the first render. On a server, in a browser too
 * old for it, or where storage is refused, it does nothing and your own
 * placeholders show.
 */
export function dejabone(options?: Options): Dejabone {
  const nothing = { stop() {} };
  try {
    return typeof document === "undefined" || !document.body ? nothing : install(options);
  } catch {
    return nothing;
  }
}

/** Forgets every remembered page, in every tab. Call it when somebody signs out. */
export function forget(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage is refused, so nothing is stored.
  }
}

export default dejabone;
