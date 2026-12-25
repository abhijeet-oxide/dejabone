import { createSignal, For, Show } from "solid-js";
import h from "solid-js/h";
import { render } from "solid-js/web";

const App = () => {
  const [n, setN] = createSignal(0);
  const [on, setOn] = createSignal(false);
  setTimeout(() => setOn(true), +(sessionStorage.w ?? 150));
  return h("main", h("h1", "Orders"), h("button#b", { onClick: () => setN(n() + 1) }, () => `pressed ${n()}`), h("section", h(Show, { when: on, fallback: () => [h("div.bone"), h("div.bone")] }, () => h(For, { each: () => [1, 2, 3, 4] }, (r) => h("p", `Row number ${r} of the list`)))));
};
render(App, document.getElementById("root"));
