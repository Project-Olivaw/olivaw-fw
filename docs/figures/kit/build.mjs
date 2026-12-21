// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Builds every figure of a project (or of the gallery).
 *
 *   node kit/build.mjs [dir] [--only a,b] [--no-stills] [--no-video] [--audit] [--lines]
 *
 * `dir` (default: the current folder) holds `figures.mjs`:
 *   export default {
 *     out: "out",                               // where everything is written, relative to dir
 *     manual: "../manual/img",                  // PNG stills are copied here (omit to skip)
 *     video: "../../video/public/figures",      // MP4 clips are copied here when that video/ exists
 *     figures: ["figs/pwm.mjs", { module: "figs/servo.mjs", video: false }],
 *   };
 * Writes out/<id>.html and out/<id>-light.html (live pages), out/<id>.svg and out/<id>-light.svg
 * (standalone cards), out/png/<still>.png, out/video/<id>.mp4 and out/figures.json.
 * `--audit` runs anatomy's geometry audit, `--lines` its line-end check on both themes; either
 * exits 1 on any problem.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openChrome } from "./core/chrome.mjs";
import { audit, livePage, prepare, standalone, stills, video } from "./core/make.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const value = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
const dir = resolve(argv.find((a, i) => !a.startsWith("--") && !(i > 0 && argv[i - 1] === "--only")) ?? ".");
const only = value("--only")?.split(",") ?? null;

const config = (await import(pathToFileURL(join(dir, "figures.mjs")).href)).default;
const out = resolve(dir, config.out ?? "out");
const entries = config.figures.map((e) => (typeof e === "string" ? { module: e } : e));
const started = Date.now();
let problems = 0;
const meta = [];
const chrome = flag("--no-stills") && flag("--no-video") ? null : await openChrome();

try {
  for (const entry of entries) {
    const t0 = Date.now();
    const prep = await prepare(resolve(dir, entry.module));
    const f = prep.figure;
    if (only && !only.includes(f.id)) continue;
    mkdirSync(out, { recursive: true });
    const files = [];
    for (const theme of ["dark", "light"]) {
      const suffix = theme === "light" ? "-light" : "";
      writeFileSync(join(out, `${f.id}${suffix}.html`), livePage(prep, theme));
      writeFileSync(join(out, `${f.id}${suffix}.svg`), standalone(prep, theme));
      files.push(`${f.id}${suffix}.html`, `${f.id}${suffix}.svg`);
    }
    const record = { id: f.id, title: f.title, readout: prep.readout, items: prep.order.length, live: prep.live, stills: [], video: null };
    if (chrome && !flag("--no-stills") && entry.stills !== false) {
      for (const png of await stills(prep, chrome, join(out, "png"))) {
        record.stills.push(png.slice(out.length + 1));
        if (config.manual && entry.manual !== false) {
          const target = resolve(dir, config.manual);
          mkdirSync(target, { recursive: true });
          copyFileSync(png, join(target, png.split("/").pop()));
        }
      }
    }
    if (chrome && !flag("--no-video") && entry.video !== false && f.video !== false) {
      const clip = await video(prep, chrome, join(out, "video", `${f.id}.mp4`));
      record.video = { file: `video/${f.id}.mp4`, secs: clip.secs, frames: clip.frames };
      if (config.video && entry.video !== false) {
        const target = resolve(dir, config.video);
        if (existsSync(dirname(target))) {
          mkdirSync(target, { recursive: true });
          copyFileSync(clip.out, join(target, `${f.id}.mp4`));
        }
      }
    }
    console.log(`${f.id}: ${prep.order.length} items (${prep.live.length} live) · ${record.stills.length} stills · ${record.video ? `${record.video.secs} s clip` : "no clip"} · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    if (flag("--audit")) {
      const result = audit(prep);
      console.log(result.text.split("\n").map((line) => `  ${line}`).join("\n"));
      problems += result.count;
    }
    if (flag("--lines")) {
      for (const theme of ["", "-light"]) {
        const url = `${pathToFileURL(join(out, `${f.id}${theme}.html`)).href}#t=${prep.still}`;
        const shot = join(out, "checks", `${f.id}${theme}-lines.png`);
        mkdirSync(dirname(shot), { recursive: true });
        const run = spawnSync(process.execPath, [join(HERE, "vendor/anatomy/scripts/lines.mjs"), url, "--out", shot, "--height", "1300"], { encoding: "utf8" });
        const text = `${run.stdout}${run.stderr}`.trim();
        console.log(text.split("\n").map((line) => `  ${theme || "-dark"} ${line}`).join("\n"));
        if (run.status !== 0) problems += 1;
      }
    }
    meta.push(record);
  }
} finally {
  chrome?.close();
}
if (!only) writeFileSync(join(out, "figures.json"), JSON.stringify(meta, null, 1) + "\n");
console.log(`figures: ${meta.length} built in ${((Date.now() - started) / 1000).toFixed(1)} s${problems ? ` · ${problems} problem(s)` : ""}`);
if (problems) process.exitCode = 1;
