import { dejabone } from "./index.js";

if (typeof document !== "undefined") {
  if (document.body) dejabone();
  else document.addEventListener("DOMContentLoaded", () => dejabone(), { once: true });
}
