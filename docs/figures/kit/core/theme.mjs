// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * The Olivaw look for anatomy figures: the brand colours (core/brand.mjs, generated from
 * brand/tokens.json) mapped onto the anatomy tokens. Light is the paper theme (PDF manual, video);
 * dark is for the docs on a dark page.
 *
 * One accent: the lit part is brand orange. Colour appears only where colour is the subject, through
 * materials: a group with class `om-<name>` gets its own token set (a PCB's solder mask, a wire's
 * insulation, a brass insert, an LED that is on). Every value is computed here, so the CSS is plain
 * hex and renders the same in Chrome, in a PNG and inside a standalone SVG.
 */
import { ISO_CSS } from "../vendor/anatomy/kit/iso-kit.mjs";
import { BRAND } from "./brand.mjs";

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (rgb) => "#" + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();
/** a mixed toward b by share (0 = a, 1 = b). */
export const mix = (a, b, share) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * share));

/** The figure palette, all from the brand. Green is not a brand colour: only LEDs and wires use it. */
export const OLIVAW = { ...BRAND, accent: BRAND.orange, green: "#2E9E4F" };

const ink = BRAND.ink;
const shadeOf = (share) => mix(BRAND.white, ink, share);

/** Paper: the brand's warm neutrals, ink line work, orange for the one lit part. */
const LIGHT = {
  page: BRAND.paper, card: BRAND.white, text: BRAND.grey, strong: ink, muted: mix(BRAND.grey, BRAND.white, 0.3),
  paper: BRAND.white, face: BRAND.white, top: BRAND.white,
  "shade-0": shadeOf(0.15), "shade-1": shadeOf(0.11), "shade-2": shadeOf(0.075), "shade-3": shadeOf(0.04),
  "lit-top": mix(BRAND.orangeTint, BRAND.white, 0.4), "lit-shade": BRAND.orangeTint,
  hi: ink, mid: mix(ink, BRAND.white, 0.47), lo: mix(ink, BRAND.white, 0.67), faint: mix(ink, BRAND.white, 0.83), lit: BRAND.orange,
  halo: mix(ink, BRAND.grey, 0.4), "halo-opacity": ".24", dot: ink,
  red: BRAND.red, green: "#2E9E4F", blue: mix(BRAND.iceBlue, ink, 0.3),
};

/** Dark docs pages: a warm near-black card, light line work, a lighter orange. */
const card = mix(BRAND.black, ink, 0.85);
const DARK = {
  page: mix(BRAND.black, ink, 0.55), card, text: mix(BRAND.grey, BRAND.white, 0.35), strong: BRAND.paper, muted: BRAND.grey,
  paper: card, face: mix(card, BRAND.white, 0.03), top: mix(card, BRAND.white, 0.05),
  "shade-0": mix(card, BRAND.black, 0.35), "shade-1": mix(card, BRAND.black, 0.22), "shade-2": mix(card, BRAND.black, 0.1), "shade-3": mix(card, BRAND.white, 0.02),
  "lit-top": mix(card, BRAND.orange, 0.42), "lit-shade": mix(card, BRAND.orange, 0.26),
  hi: mix(BRAND.paper, card, 0.08), mid: mix(BRAND.paper, card, 0.52), lo: mix(BRAND.paper, card, 0.74), faint: mix(BRAND.paper, card, 0.86), lit: mix(BRAND.orange, BRAND.white, 0.18),
  halo: BRAND.black, "halo-opacity": ".85", dot: BRAND.paper,
  red: mix(BRAND.red, BRAND.white, 0.3), green: "#5CC98A", blue: BRAND.iceBlue,
};

export const THEMES = { light: LIGHT, dark: DARK };

/**
 * Materials: base colour per theme and how strongly it shows. `strength` near 1 keeps the hue
 * (wire insulation, solder mask); low values only tint a neutral (steel, aluminium).
 */
export const MATERIALS = {
  // Printed robot parts, in the brand's rule: white bodies, orange or red outer parts, black tyres.
  "print-white": { base: BRAND.printWhite, strength: 0.35 },
  "print-orange": { base: BRAND.printOrange, strength: 0.85 },
  "print-red": { base: BRAND.printRed, strength: 0.85 },
  "print-ice": { base: BRAND.printIce, strength: 0.8 },
  "print-yellow": { base: BRAND.printYellow, strength: 0.85 },
  "print-black": { base: BRAND.printBlack, strength: 0.85 },
  "print-brown": { base: BRAND.printBrown, strength: 0.85 },
  rubber: { base: BRAND.tpuBlack, strength: 0.9 },
  "pcb-black": { base: "#23272B", strength: 0.9 },
  "pcb-blue": { base: "#1C4F9C", strength: 0.8 },
  "pcb-green": { base: "#1F6B3A", strength: 0.8 },
  "pcb-purple": { base: "#5B3A8C", strength: 0.8 },
  "pcb-white": { base: "#E9ECEE", strength: 0.5 },
  gold: { base: "#C9A227", strength: 0.75 },
  tin: { base: "#B9C0C6", strength: 0.35 },
  copper: { base: "#B8692F", strength: 0.75 },
  brass: { base: "#C59A2E", strength: 0.75 },
  steel: { base: "#8E979D", strength: 0.25 },
  black: { base: "#2A2E33", strength: 0.85 },
  "black-alu": { base: "#30353A", strength: 0.8 },
  ivory: { base: "#EDE6D2", strength: 0.45 },
  yellow: { base: "#E8B10C", strength: 0.8 },
  "wire-red": { base: "#D7263D", strength: 0.9 },
  "wire-black": { base: "#262A2E", strength: 0.9 },
  "wire-yellow": { base: "#E5B000", strength: 0.9 },
  "wire-blue": { base: "#1F5FBF", strength: 0.9 },
  "wire-green": { base: "#2E9E4F", strength: 0.9 },
  "wire-white": { base: "#F2F2EE", strength: 0.4 },
  "wire-orange": { base: "#E8781E", strength: 0.9 },
  "wire-brown": { base: "#7A4A26", strength: 0.9 },
  "lipo-silver": { base: "#A9B1B7", strength: 0.35 },
  "lipo-blue": { base: "#2B5D9E", strength: 0.75 },
  "shrink-blue": { base: "#2D6FC2", strength: 0.85 },
  "servo-blue": { base: "#2F63B8", strength: 0.8 },
  "led-red": { base: "#E5302B", strength: 1, glow: true },
  "led-green": { base: "#22B24C", strength: 1, glow: true },
  "led-blue": { base: "#2F7DE1", strength: 1, glow: true },
  "ferrite": { base: "#3A3D40", strength: 0.85 },
  "ceramic": { base: "#B9A27A", strength: 0.7 },
};

/** The token set of one material in one theme. */
export function materialTokens(name, theme) {
  const m = MATERIALS[name];
  if (!m) throw new Error(`theme: no material called "${name}"`);
  const T = THEMES[theme];
  const s = m.strength;
  if (theme === "light") {
    // Surfaces lighten toward white as they face the light; lines darken toward ink.
    const body = (k) => mix(m.base, "#FFFFFF", 1 - s * k);
    return {
      paper: body(0.62), face: body(0.5), top: body(0.42),
      "shade-0": body(0.86), "shade-1": body(0.76), "shade-2": body(0.66), "shade-3": body(0.56),
      "lit-top": body(0.3), "lit-shade": body(0.6),
      hi: mix(m.base, T.hi, 0.6), mid: mix(m.base, T.hi, 0.25), lo: mix(m.base, "#FFFFFF", 0.25), faint: mix(m.base, "#FFFFFF", 0.5),
      dot: mix(m.base, T.hi, 0.5),
    };
  }
  const body = (k) => mix(T.card, m.base, s * k);
  return {
    paper: body(0.5), face: body(0.6), top: body(0.68),
    "shade-0": body(0.34), "shade-1": body(0.42), "shade-2": body(0.5), "shade-3": body(0.58),
    "lit-top": body(0.85), "lit-shade": body(0.65),
    hi: mix(m.base, "#FFFFFF", 0.62), mid: mix(m.base, "#FFFFFF", 0.2), lo: mix(T.card, m.base, 0.75), faint: mix(T.card, m.base, 0.5),
    dot: mix(m.base, "#FFFFFF", 0.7),
  };
}

const decl = (tokens) => Object.entries(tokens).map(([k, v]) => `--anatomy-${k}:${v}`).join(";");

/** Everything a page or standalone SVG needs: anatomy's CSS, the Olivaw tokens and every material. */
export function olivawCss() {
  const rules = [ISO_CSS];
  rules.push(`.iso{${decl(DARK)}}`, `.iso[data-theme="light"]{${decl(LIGHT)}}`);
  for (const name of Object.keys(MATERIALS)) {
    rules.push(`.iso .om-${name}{${decl(materialTokens(name, "dark"))}}`);
    rules.push(`.iso[data-theme="light"] .om-${name}{${decl(materialTokens(name, "light"))}}`);
  }
  // A lit LED: its body is the saturated colour, its halo a soft pool of the same hue.
  rules.push(`.om-glow{fill:var(--glow);stroke:none;filter:blur(2.2px);opacity:.55}`);
  rules.push(`.iso[data-theme="light"] .om-glow{opacity:.4;mix-blend-mode:multiply}`);
  // Olivaw corners: the manual's ink and muted grey; the readout is the one place for numbers.
  rules.push(`.iso-plate{box-shadow:0 0 0 1px var(--anatomy-faint)}`);
  rules.push(`.iso-plate-corner[data-corner="readout"]{color:var(--anatomy-strong)}`);
  return rules.join("\n");
}

/** CSS custom property value for a LED glow of a material, for `style="--glow:…"`. */
export const glowOf = (name, theme = "light") => MATERIALS[name].base ?? THEMES[theme].lit;
