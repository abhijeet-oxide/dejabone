/** @jsx h */
import { h, render } from "preact";
import { useEffect, useState } from "preact/hooks";

const App = () => {
  const [rows, set] = useState();
  const [n, count] = useState(0);
  useEffect(() => { setTimeout(() => set([1, 2, 3, 4]), +(sessionStorage.w ?? 150)); }, []);
  return <main><h1>Orders</h1><button id="b" onClick={() => count(n + 1)}>{`pressed ${n}`}</button><section>{rows ? rows.map((r) => <p>Row number {r} of the list</p>) : [<div class="bone" />, <div class="bone" />]}</section></main>;
};
render(<App />, document.getElementById("root"));
