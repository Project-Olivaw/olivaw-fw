// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Headless Chrome from this machine, driven over the DevTools protocol: no browser download and
 * no network at render time (the same way the vendored anatomy scripts work). Used for PNG stills
 * and video frames. Needs Node 22 or newer (a global WebSocket).
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { chromePort } from "../vendor/anatomy/scripts/chrome-port.mjs";

export function chromePath() {
  const list = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const base of [join(homedir(), "Library/Caches/ms-playwright"), join(homedir(), ".cache/ms-playwright")]) {
    if (!existsSync(base)) continue;
    for (const dir of readdirSync(base).sort().reverse()) {
      for (const sub of ["chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing", "chrome-mac/Chromium.app/Contents/MacOS/Chromium", "chrome-linux64/chrome", "chrome-linux/chrome"]) list.push(join(base, dir, sub));
    }
  }
  return list.find((path) => existsSync(path));
}

/** Starts Chrome. Returns { page(width, height, scale), close() }. */
export async function openChrome() {
  if (typeof WebSocket === "undefined") throw new Error("figures: Node 22 or newer is needed (global WebSocket)");
  const binary = chromePath();
  if (!binary) throw new Error("figures: no Chrome found; set CHROME_PATH");
  const profile = mkdtempSync(join(tmpdir(), "olivaw-figures-"));
  const chrome = spawn(binary, [
    "--headless=new", ...(process.platform === "linux" ? ["--no-sandbox"] : []),
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
    "--hide-scrollbars", "--allow-file-access-from-files", "--force-color-profile=srgb", "--font-render-hinting=none", "about:blank",
  ]);
  const port = await chromePort(chrome, profile);
  const close = () => {
    chrome.kill("SIGKILL");
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {}
  };

  async function page(width, height, scale = 1) {
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    let id = 0;
    const pending = new Map();
    const problems = [];
    let loaded = () => {};
    socket.onmessage = (message) => {
      const data = JSON.parse(message.data);
      if (data.method === "Page.loadEventFired") loaded();
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)(data);
        pending.delete(data.id);
      } else if (data.method === "Runtime.exceptionThrown") {
        problems.push(data.params.exceptionDetails.exception?.description ?? data.params.exceptionDetails.text);
      } else if (data.method === "Runtime.consoleAPICalled" && data.params.type === "error") {
        problems.push(data.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
      }
    };
    await new Promise((done) => (socket.onopen = done));
    const send = (method, params = {}) =>
      new Promise((done, fail) => {
        const call = ++id;
        const timer = setTimeout(() => fail(new Error(`Chrome did not answer ${method}`)), 60000);
        pending.set(call, (data) => {
          clearTimeout(timer);
          if (data.error) fail(new Error(`${method}: ${data.error.message}`));
          else done(data.result);
        });
        socket.send(JSON.stringify({ id: call, method, params }));
      });
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
    return {
      problems,
      async load(url) {
        const done = new Promise((ok) => {
          loaded = ok;
          setTimeout(ok, 15000);
        });
        await send("Page.navigate", { url });
        await done;
        if (problems.length) throw new Error(`page errors in ${url}:\n${problems.join("\n")}`);
      },
      async eval(expression) {
        const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (result.exceptionDetails) throw new Error(`eval: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`);
        return result.result?.value;
      },
      /** PNG bytes of a clip in CSS px (or the viewport). */
      async shot(clip = null, clipScale = 1, format = "png") {
        const params = { format, captureBeyondViewport: !!clip, ...(format === "jpeg" ? { quality: 95 } : {}) };
        if (clip) params.clip = { ...clip, scale: clipScale };
        const result = await send("Page.captureScreenshot", params);
        return Buffer.from(result.data, "base64");
      },
      close: () => socket.close(),
    };
  }
  return { page, close };
}
