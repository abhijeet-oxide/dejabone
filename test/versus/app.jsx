// One page, loading with one tool after the other. The page is the demo app's
// own; `HTML` is what its "server" sends. LIB is set when it is bundled, so
// each bundle holds one tool and nothing of the others.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Loading } from "tool";

const { page, header, title, html, wait } = window.PAGE;
function App() {
  const [data, setData] = useState(null);
  useEffect(() => {
    setTimeout(() => {
      window.beforeData?.();
      setData(html);
    }, wait);
  }, []);
  return (
    <>
      <header dangerouslySetInnerHTML={{ __html: header }} />
      <main>
        {title && <h1>{title}</h1>}
        <Loading page={page} loading={!data}>
          {data && <div dangerouslySetInnerHTML={{ __html: data }} />}
        </Loading>
      </main>
    </>
  );
}
createRoot(document.getElementById("app")).render(<App />);
