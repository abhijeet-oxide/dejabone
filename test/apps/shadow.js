// Data drawn by web components: what they show is in trees of their own, and in what was put into them.
customElements.define("x-card", class extends HTMLElement {
  connectedCallback() {
    this.attachShadow({ mode: "open" }).innerHTML = `<style>:host{display:block;margin:0 0 12px}.c{border:1px solid #ccc;border-radius:8px;padding:16px;background:#fff}h3{margin:0 0 8px;font:600 16px sans-serif}</style><div class="c"><h3>${this.title}</h3><slot></slot></div>`;
  }
});
document.getElementById("root").innerHTML = '<main><h1>Orders</h1><button id="b">pressed 0</button><section><div class="bone"></div><div class="bone"></div></section></main>';
let n = 0;
document.getElementById("b").onclick = (e) => { e.target.textContent = `pressed ${++n}`; };
setTimeout(() => { document.querySelector("section").innerHTML = [1, 2, 3].map((r) => `<x-card title="Order ${r}"><p>Two mugs and a clock</p></x-card>`).join(""); }, +(sessionStorage.w ?? 150));
