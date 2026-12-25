import React, { useState } from "react";

export const Page = ({ rows }) => {
  const [n, set] = useState(0);
  return (
    <main>
      <h1>Orders</h1>
      <button id="b" onClick={() => set(n + 1)}>{`pressed ${n}`}</button>
      <section>{rows ? rows.map((r) => <p key={r}>Row number {r} of the list</p>) : <><div className="bone" /><div className="bone" /></>}</section>
    </main>
  );
};
export const Whole = ({ rows }) => (
  <html lang="en">
    <head><title>Whole</title><script src="/dejabone.head.js" /></head>
    <body><div id="root"><Page rows={rows} /></div><script src="/start.js" /><script type="module" src="/react.js" /></body>
  </html>
);
