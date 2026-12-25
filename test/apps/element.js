// A custom element without a shadow root, as plain HTML sites use them.
customElements.define("x-orders", class extends HTMLElement {
  connectedCallback() {
    let n = 0;
    this.innerHTML = '<main><h1>Orders</h1><button id="b">pressed 0</button><section><div class="bone"></div><div class="bone"></div></section></main>';
    this.querySelector("button").onclick = (e) => { e.target.textContent = `pressed ${++n}`; };
    setTimeout(() => { this.querySelector("section").innerHTML = [1, 2, 3, 4].map((r) => `<p>Row number ${r} of the list</p>`).join(""); }, +(sessionStorage.w ?? 150));
  }
});
document.getElementById("root").append(document.createElement("x-orders"));
