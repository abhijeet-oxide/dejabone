/**
 * Everything here can be themed with two variables, on :root or anywhere below:
 *   --dejabone-color   the shapes (default: the text colour, thinned)
 *   --dejabone-light   the light that crosses them (default: the page's ground)
 */
export const css = (names: readonly string[]) => {
  const each = (after = "") => names.map((n) => `[data-dejabone] .${CSS.escape(n)}${after}`).join();
  return `
@keyframes dejabone-in { from { opacity: 0 } }
@keyframes dejabone-light { to { transform: translateX(800%) } }
@keyframes dejabone-sweep { to { transform: translateX(100%) } }
:where(.bone) {
  position: relative; display: block; overflow: hidden; width: 100%; max-width: 100%; height: .9em; border-radius: 6px;
  background: var(--dejabone-color, color-mix(in srgb, currentColor 13%, transparent));
  animation: dejabone-in .2s ease-out .15s backwards;
}
:where(.bone)::after {
  content: ""; position: absolute; inset: 0; transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--dejabone-light, Canvas) 60%, transparent), transparent);
  animation: dejabone-sweep 1.4s ease infinite;
}
[data-dejabone] { isolation: isolate }
[data-dejabone]:not([data-dejabone~=free]) { height: var(--dejabone-h) !important; max-height: none !important; overflow-y: clip !important }
[data-dejabone~=gap] { margin-block: var(--dejabone-g) !important }
[data-dejabone~=in] { position: relative }
${each()} { visibility: hidden !important }
${each()}, ${each("::after")}, ${each("::before")} { animation: none !important }
.dejabone { position: absolute; z-index: 100; inset: 0; overflow: hidden; contain: strict; border-radius: inherit; pointer-events: none }
[data-dejabone] > .dejabone > .dejabone-veil { pointer-events: auto }
.dejabone:not(.dejabone-card, .is-now) { animation: dejabone-in .1s ease-out .15s backwards }
.dejabone.is-leaving { position: fixed; z-index: 900 }
.dejabone-card { position: relative; z-index: auto; inset: auto; flex: 0 0 auto }
.dejabone-veil, .dejabone-bars, .dejabone-light { position: absolute; inset: 0; overflow: clip }
.dejabone-bars, .dejabone-rules { display: block; width: 100%; max-width: none; height: 100%; fill: var(--dejabone-color, color-mix(in srgb, currentColor 13%, transparent)) }
.dejabone-bars.is-moving { background: var(--dejabone-color, color-mix(in srgb, currentColor 13%, transparent)) }
.dejabone-light::after {
  content: ""; position: absolute; inset-block: 0; width: 25%; transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--dejabone-light, Canvas) 65%, transparent) 50%, transparent);
  animation: dejabone-light 2.8s steps(84) var(--dejabone-at, 0ms) infinite;
}
.dejabone-surface { position: absolute; box-sizing: border-box; background: color-mix(in srgb, currentColor 3%, transparent) }
.dejabone-surface.is-raised { box-shadow: 0 1px 3px rgb(0 0 0 / .1) }
.dejabone-rules { position: absolute; inset: 0; opacity: .8 }
.is-leaving .dejabone-rules { display: none }
@media (prefers-reduced-motion: reduce) { :where(.bone)::after { animation: none } }
`;
};
