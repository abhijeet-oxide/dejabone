import "@angular/compiler";
import { Component, provideZonelessChangeDetection, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { NgxSkeletonLoaderComponent } from "ngx-skeleton-loader";

const kit = window.__app === "ngx";
const Page = Component({
  selector: "app-page",
  imports: kit ? [NgxSkeletonLoaderComponent] : [],
  template: `<main><h1>Orders</h1><button id="b" (click)="n.set(n() + 1)">pressed {{ n() }}</button>
    <section>@if (on()) { @for (r of rows; track r) { <p>Row number {{ r }} of the list</p> } } @else { ${kit ? '<ngx-skeleton-loader count="3" />' : '<div class="bone"></div><div class="bone"></div>'} }</section></main>`,
})(class {
  n = signal(0);
  on = signal(false);
  rows = [1, 2, 3, 4];
  constructor() { setTimeout(() => this.on.set(true), +(sessionStorage.w ?? 150)); }
});
document.getElementById("root").append(document.createElement("app-page"));
bootstrapApplication(Page, { providers: [provideZonelessChangeDetection()] }).catch((e) => console.error(e));
