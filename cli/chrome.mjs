// Talks to a Chrome that is already on the machine, over the protocol its own
// developer tools use. So there is nothing to install.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, platform, tmpdir } from "node:os";
import { join } from "node:path";

/** Where a Chrome, Edge or Chromium usually is. */
export function findChrome(given = process.env.CHROME_PATH) {
  if (given) return given;
  const { LOCALAPPDATA = "", PROGRAMFILES = "", "PROGRAMFILES(X86)": x86 = "", PLAYWRIGHT_BROWSERS_PATH } = process.env;
  const known = {
    darwin: ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"],
    win32: [LOCALAPPDATA, PROGRAMFILES, x86].flatMap((d) => [join(d, "Google/Chrome/Application/chrome.exe"), join(d, "Microsoft/Edge/Application/msedge.exe")]),
  }[platform()] ?? ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"].flatMap((n) => (process.env.PATH ?? "").split(":").map((d) => join(d, n)));
  const cache = PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), { darwin: "Library/Caches", win32: "AppData/Local" }[platform()] ?? ".cache", "ms-playwright");
  const bundled = existsSync(cache) ? readdirSync(cache).filter((d) => /^chromium-\d/.test(d)).sort().reverse().flatMap((d) => ["chrome-linux/chrome", "chrome-linux64/chrome", "chrome-win/chrome.exe", "chrome-win64/chrome.exe", "chrome-mac/Chromium.app/Contents/MacOS/Chromium"].map((p) => join(cache, d, p))) : [];
  return [...known, ...bundled].find((p) => existsSync(p));
}

export async function launch(path, { shown = false, sandbox = true } = {}) {
  const home = mkdtempSync(join(tmpdir(), "dejabone-"));
  // Root in a container has no sandbox to start. Anybody else keeps it unless they say so.
  const args = ["--remote-debugging-port=0", `--user-data-dir=${home}`, "--no-first-run", "--no-default-browser-check", ...(shown ? [] : ["--headless=new"]), ...(!sandbox || process.getuid?.() === 0 ? ["--no-sandbox"] : []), "about:blank"];
  const child = spawn(path, args, { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((resolve, reject) => {
    let said = "";
    const late = setTimeout(() => reject(new Error("Chrome did not start within 20 seconds")), 20_000);
    child.on("error", reject);
    child.on("exit", () => {
      clearTimeout(late);
      rmSync(home, { recursive: true, force: true });
      // Chrome prints a stack after what went wrong, so the last line says nothing.
      const why = said.split("\n").map((l) => l.trim()).find((l) => /FATAL|ERROR|error/.test(l))?.replace(/^\[[^\]]*\]\s*/, "") ?? said.trim().split("\n")[0];
      reject(new Error(/no usable sandbox/i.test(said)
        ? "this system does not let that browser start its sandbox. Use an installed Chrome (--chrome <path>), or add --no-sandbox if you trust the pages you open."
        : `Chrome stopped at once: ${why}`));
    });
    child.stderr.on("data", (d) => {
      said += d;
      const found = /DevTools listening on (ws:\S+)/.exec(said);
      if (found) resolve(found[1]);
      if (found) clearTimeout(late);
    });
  });
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error("Chrome does not answer")); });
  let id = 0;
  const waits = new Map();
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    const w = waits.get(m.id);
    if (!w) return;
    waits.delete(m.id);
    if (m.error) w.reject(new Error(m.error.message));
    else w.resolve(m.result);
  };
  socket.onclose = () => { for (const w of waits.values()) w.reject(new Error("Chrome was closed")); };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    waits.set(++id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return {
    send,
    /** A tab with a memory of its own. */
    async tab() {
      const { browserContextId } = await send("Target.createBrowserContext");
      const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const say = (method, params) => send(method, params, sessionId);
      return { browserContextId, say, close: () => send("Target.disposeBrowserContext", { browserContextId }) };
    },
    async close() {
      const ended = new Promise((r) => child.once("exit", r));
      await send("Browser.close").catch(() => child.kill());
      await ended;
      rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}

export async function evaluate(say, expression) {
  const { result, exceptionDetails } = await say("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}
