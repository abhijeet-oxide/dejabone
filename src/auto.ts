import { dejabone, type Options } from "./index.js";

// A page without a bundler says what it wants before this runs: window.dejabone = { classes: ["my-skeleton"] }.
const given = (globalThis as { dejabone?: unknown }).dejabone;
dejabone(typeof given === "object" && given ? (given as Options) : undefined);

export { dejabone, forget, memory } from "./index.js";
