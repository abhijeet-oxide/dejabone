import React, { useEffect, useState } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { Page, Whole } from "./react-page.jsx";

const data = window.__app;
const App = () => {
  const [rows, set] = useState();
  useEffect(() => {
    const t = setTimeout(() => set([1, 2, 3, 4]), +(sessionStorage.w ?? 150));
    return () => clearTimeout(t);
  }, []);
  return data === "whole" ? <Whole rows={rows} /> : <Page rows={rows} />;
};
const recovered = { onRecoverableError: (e) => console.error(`recovered: ${e.message}`) };
if (data === "whole") hydrateRoot(document, <App />, recovered);
else if (data === "part") hydrateRoot(document.getElementById("root"), <App />, recovered);
else createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
