import { createApp } from "vue/dist/vue.esm-bundler.js";

// v-show: the placeholder is never taken out of the page, only hidden.
createApp({
  data: () => ({ rows: null, n: 0 }),
  mounted() { setTimeout(() => { this.rows = [1, 2, 3, 4]; }, +(sessionStorage.w ?? 150)); },
  template: `<main><h1>Orders</h1><button id="b" @click="n++">pressed {{ n }}</button><section><div v-show="!rows"><div class="bone"></div><div class="bone"></div></div><p v-for="r in rows">Row number {{ r }} of the list</p></section></main>`,
}).mount("#root");
