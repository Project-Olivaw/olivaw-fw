// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Pages and files around a drawing: the live HTML page (an anatomy card with fig, title, hint and
 * readout), the standalone SVG (the same card drawn in SVG, for READMEs and Markdown), and the
 * 1920 x 1080 layout the video frames are shot from.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import { THEMES, olivawCss } from "./theme.mjs";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PAGE_CSS = `
*{box-sizing:border-box}
html{color-scheme:dark}
body[data-theme="light"]{color-scheme:light}
body{margin:0;background:var(--anatomy-page);color:var(--anatomy-text);font:14px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
.iso-page{width:min(__WIDTH__px,100% - 32px);margin:64px auto 96px}
.iso-stage{outline:none;touch-action:pan-y}
.iso-stage:focus-visible{outline:1px solid var(--anatomy-muted);outline-offset:6px}
.iso-caption{display:block}
`;

/** Video frames: one card centred on the manual's mist, corners large enough to read on a phone. */
const videoCss = (plateWidth) => `
html,body{width:1920px;height:1080px;overflow:hidden}
body{display:flex;align-items:center;justify-content:center}
.iso-page{width:${plateWidth}px;margin:0}
.iso-figure{margin:0}
.iso-plate{padding:78px 40px}
.iso-plate-corners{inset:30px 36px}
.iso-plate-corner{font-size:24px}
.iso-legend{display:none}
`;

/** A whole page around a plate. `layout` is "page" (docs) or "video" (1920 x 1080 frames). */
export function pageHtml({ title, theme = "dark", body, script = "", width = 650, layout = "page", aspect = 1.6 }) {
  const plateWidth = Math.round(Math.min(1700, ((1080 - 80 - 156) * aspect) + 80));
  const css = olivawCss() + PAGE_CSS.replace("__WIDTH__", String(width)) + (layout === "video" ? videoCss(plateWidth) : "");
  const tail = script ? `<script>${script.replace(/<\/(script)/gi, "<\\/$1")}</script>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head><body class="iso" data-theme="${theme}"><main class="iso-page">${body}</main>${tail}</body></html>`;
}

/** The anatomy card around a figure's SVG, with the stage the runtime drives. */
export function plateOf(figure, svg, readout) {
  const control = figure.control;
  const aria = control
    ? ` tabindex="0" role="slider" aria-label="${esc(figure.ariaLabel ?? `${figure.title}: arrow keys change the ${control.label}`)}" aria-valuemin="${control.min}" aria-valuemax="${control.max}"`
    : ` tabindex="0" role="group" aria-label="${esc(figure.title)}"`;
  return k.plateHtml({
    fig: figure.fig ?? "Fig",
    title: figure.title,
    hint: figure.hint ?? "",
    readout,
    keys: figure.keys ?? [],
    caption: figure.caption ?? "",
    body: `<div class="iso-stage"${aria}>${svg}</div>`,
  });
}

/**
 * The card as one standalone SVG: frame, the four corners and the drawing, styled for one theme.
 * Mirrors anatomy's plate (52 px top and bottom, 24 px at the sides, corners 18 px in).
 */
export function cardSvg({ width, height, label, body, fig = "Fig", title = "", hint = "", readout = "", theme = "light" }) {
  const T = THEMES[theme];
  const W = width + 48;
  const H = height + 104;
  const font = `font-family="ui-monospace,SF Mono,Menlo,Consolas,monospace" font-size="10.5"`;
  const corner = (x, y, text, anchor, color, upper) =>
    text ? `<text x="${x}" y="${y}" ${font} text-anchor="${anchor}" fill="${color}" letter-spacing="${upper ? 1.05 : 0.42}">${esc(upper ? text.toUpperCase() : text)}</text>` : "";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" class="iso" data-theme="${theme}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">`,
    `<style>${olivawCss()}</style>`,
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${T.card}" stroke="${T.faint}"/>`,
    corner(20, 28, fig, "start", T.text, false),
    corner(W - 20, 28, title, "end", T.muted, true),
    corner(20, H - 18, hint, "start", T.muted, true),
    corner(W - 20, H - 18, readout, "end", T.strong, false),
    `<g transform="translate(24 52)" style="--anatomy-paper:${T.card}">${body}</g>`,
    `</svg>`,
  ].join("");
}
