// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Turns one figure module into its outputs (Node). See docs/figures.md for the module contract:
 *   live HTML page per theme · standalone card SVG per theme · PNG stills (light, manual size) ·
 *   an MP4 clip for the video, shot frame by frame from the page in frame mode.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import { bundle } from "./bundle.mjs";
import { auditOf, settledOrder } from "./check.mjs";
import { cardSvg, pageHtml, plateOf } from "./page.mjs";
import { bodyOf, cameraFor, sceneOf } from "./scene.mjs";
import { clockOf } from "./time.mjs";

const CORE = dirname(fileURLToPath(import.meta.url));

/** Loads a figure module and builds its drawing at the rest pose. */
export async function prepare(file) {
  const path = resolve(file);
  const figure = (await import(pathToFileURL(path).href)).default;
  for (const key of ["id", "title", "width", "height", "model", "scene"]) if (figure[key] === undefined) throw new Error(`${file}: the figure has no "${key}"`);
  const still = figure.still ?? 0;
  const state = clockOf(figure.model).at(still);
  const P = cameraFor(figure, state);
  const sc = sceneOf(P);
  figure.scene(sc, state);
  const { order, R } = settledOrder(sc, P);
  const anchors = Object.fromEntries(sc.items.map((item) => [item.name, item.part?.anchors ?? {}]));
  return { path, figure, P, sc, order, R, still, state, readout: figure.model.readout(state), live: order.filter((i) => i.live).map((i) => i.name), anchors };
}

const svgOf = (prep) => k.figureSvg({ width: prep.figure.width, height: prep.figure.height, label: prep.figure.label ?? prep.figure.title, body: bodyOf(prep.order) });

/** The live page. `layout` "video" is the 1920 x 1080 frame layout. */
export function livePage(prep, theme, layout = "page", width = null) {
  const { script, roots } = bundle([prep.path, join(CORE, "live.mjs")]);
  const data = { P: prep.P, live: prep.live, anchors: prep.anchors, still: prep.still };
  const boot = `(() => {\n${script}\nconst FIG = __M[${JSON.stringify(roots[0])}].default;\n__M[${JSON.stringify(roots[1])}].mount(FIG, ${JSON.stringify(data)});\n})();`;
  const f = prep.figure;
  return pageHtml({ title: f.title, theme, body: plateOf(f, svgOf(prep), prep.readout), script: boot, width: width ?? f.pageWidth ?? 650, layout, aspect: f.width / f.height });
}

/** The card as a standalone SVG at the rest pose. */
export const standalone = (prep, theme) => {
  const f = prep.figure;
  return cardSvg({ width: f.width, height: f.height, label: f.label ?? f.title, body: bodyOf(prep.order), fig: f.fig, title: f.title, hint: f.hint, readout: prep.readout, theme });
};

export const audit = (prep) => auditOf(prep.R, prep.P, prep.figure.audit ?? {});

function tempPage(html) {
  const dir = mkdtempSync(join(tmpdir(), "olivaw-fig-"));
  const file = join(dir, "page.html");
  writeFileSync(file, html);
  return { url: pathToFileURL(file).href, done: () => rmSync(dir, { recursive: true, force: true }) };
}

/**
 * PNG stills on the light theme, one per `figure.stills` entry ({ name, t, width = 1000 }): the
 * card at `width` CSS px, shot at 1.8x (1800 px wide for the default), for docs/manual/img.
 */
export async function stills(prep, chrome, outDir, theme = "light") {
  const written = [];
  for (const still of prep.figure.stills ?? []) {
    const width = still.width ?? 1000;
    const page = await chrome.page(width + 120, 1400, 1.8);
    const temp = tempPage(livePage(prep, still.theme ?? theme, "page", width));
    await page.load(`${temp.url}#t=${still.t}`);
    await page.eval(`window.__olivawFrame(${still.t})`);
    const box = await page.eval(`(() => { const r = document.querySelector(".iso-plate").getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; })()`);
    const png = await page.shot(box);
    const out = join(outDir, `${still.name}.png`);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, png);
    written.push(out);
    page.close();
    temp.done();
  }
  return written;
}

/** The video clip: every frame of [from, to] at `fps`, in frame mode, piped to ffmpeg as JPEG. */
export async function video(prep, chrome, out, theme = "light") {
  const v = { from: 0, to: prep.figure.model.duration ?? 10, fps: 30, ...(prep.figure.video ?? {}) };
  const page = await chrome.page(1920, 1080, 1);
  const temp = tempPage(livePage(prep, theme, "video"));
  await page.load(`${temp.url}#t=${v.from}`);
  mkdirSync(dirname(out), { recursive: true });
  const ffmpeg = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(v.fps), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  const finished = new Promise((ok, fail) => ffmpeg.on("exit", (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg exited ${code}`)))));
  const count = Math.round((v.to - v.from) * v.fps);
  for (let n = 0; n < count; n++) {
    await page.eval(`window.__olivawFrame(${v.from + n / v.fps})`);
    const jpeg = await page.shot(null, 1, "jpeg");
    if (!ffmpeg.stdin.write(jpeg)) await new Promise((ok) => ffmpeg.stdin.once("drain", ok));
  }
  ffmpeg.stdin.end();
  await finished;
  page.close();
  temp.done();
  return { out, secs: count / v.fps, frames: count };
}
