{
  const $ = (id) => document.getElementById(id);
  const frames = [$("f0"), $("f1")];
  const outs = [$("shift0"), $("shift1")];
  let app = "today";
  let round = 0;

  const fit = () => {
    for (const f of frames) f.style.transform = `scale(${f.parentElement.clientWidth / 1100})`;
  };
  new ResizeObserver(fit).observe(frames[0].parentElement);

  // The app in a pane reads how to behave from its window's name, which outlives a reload.
  const load = (wait) => {
    const mine = ++round;
    frames.forEach((f, i) => {
      outs[i].textContent = "";
      const win = f.contentWindow;
      win.name = JSON.stringify({ with: i === 1, wait, fewer: $("fewer").checked, theme: $("dark").checked ? "dark" : "light" });
      const url = `demo.html?${app}#/${app}`;
      const there = win.location.href.endsWith(url);
      // A change of hash alone does not load the page again.
      if (there) win.location.reload();
      else win.location.replace(url);
      f.onload = () => {
        if (mine !== round) return;
        let moved = 0;
        try {
          new f.contentWindow.PerformanceObserver((list) => {
            for (const e of list.getEntries()) moved += e.value;
            if (mine === round) outs[i].textContent = `Moved: ${moved.toFixed(3)}`;
          }).observe({ type: "layout-shift", buffered: true });
          outs[i].textContent = "Moved: 0.000";
        } catch {
          // Only Chromium reports it.
        }
      };
    });
    return mine;
  };
  /** The first visit teaches it, quickly; the second one shows it. */
  const show = async () => {
    const mine = load(250);
    await new Promise((r) => setTimeout(r, 2200));
    if (mine === round) load(1500);
  };
  for (const b of document.querySelectorAll("[data-app]")) {
    b.onclick = () => {
      app = b.dataset.app;
      for (const o of document.querySelectorAll("[data-app]")) o.setAttribute("aria-pressed", o === b);
      show();
    };
  }
  $("reload").onclick = () => load(1500);
  $("fewer").onchange = () => load(1500);
  $("dark").onchange = show;
  show();

  for (const pre of document.querySelectorAll("pre")) {
    const text = pre.textContent;
    const b = Object.assign(document.createElement("button"), { className: "copy", textContent: "Copy" });
    b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(text);
        b.textContent = "Copied";
      } catch {
        b.textContent = "Not allowed";
      }
      setTimeout(() => { b.textContent = "Copy"; }, 1500);
    };
    pre.append(b);
  }
}
