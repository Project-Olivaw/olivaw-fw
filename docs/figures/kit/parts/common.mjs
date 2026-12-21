// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Small pieces that boards and modules are made of, drawn into a part builder `b` in its local
 * frame (mm, z up, the board's top face at z = top): header rows, pads, chip resistors, ICs with
 * leads, tact switches, a micro-USB socket, LEDs, mounting holes, silkscreen marks.
 * Sizes come from parts/SOURCES.md; anything marked [measure] there is a typical value.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as g from "../core/geo.mjs";

export const PITCH = 2.54;

/** A mounting hole or via through a board: a dark bore with a ring of plating round it. */
export function hole(b, x, y, top, r, { ring = 0.5, mat = "tin" } = {}) {
  const { F, P } = b;
  b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${g.circleTop(F, P, x, y, r, top + 0.01, 28)}"/>`);
  b.mat(mat, () => b.line(g.circleTop(F, P, x, y, r + ring, top + 0.01, 28), { tone: "mid" }));
  b.line(g.circleTop(F, P, x, y, r, top + 0.01, 28), { tone: "hi" });
}

/**
 * A straight male header under (or over) a board: a black spacer and square pins.
 * pins: local [x, y] of each pin. side "down" puts the spacer under the board (bottom at z = 0 - pcb),
 * "up" on top. Returns nothing; anchors `pin<N>` are set by the caller.
 */
export function headerUnder(b, pins, { along = "x", pcb = 1.6, spacer = 2.5, below = 6, pin = 0.64 } = {}) {
  if (!pins.length) return;
  const xs = pins.map(([x]) => x);
  const ys = pins.map(([, y]) => y);
  const half = PITCH / 2;
  const plan = along === "x"
    ? { x: Math.min(...xs) - half, y: Math.min(...ys) - half, w: Math.max(...xs) - Math.min(...xs) + PITCH, d: PITCH, r: 0.2 }
    : { x: Math.min(...xs) - half, y: Math.min(...ys) - half, w: PITCH, d: Math.max(...ys) - Math.min(...ys) + PITCH, r: 0.2 };
  const z0 = -pcb - spacer;
  b.sorted(pins.map(([x, y]) => [[x, y, z0 - below], () => b.mat("tin", () => b.box({ x: x - pin / 2, y: y - pin / 2, w: pin, d: pin, r: 0.05 }, z0 - below, below, { tone: "mid", name: "pin" }, { steps: 1 }))]));
  b.mat("black", () => {
    const step = along === "x" ? [PITCH, 0] : [0, PITCH];
    const notches = pins.slice(1).map((_, i) => {
      const [x, y] = pins[i];
      const cx = x + step[0] / 2;
      const cy = y + step[1] / 2;
      return along === "x" ? g.path(b.F, b.P, [[cx, plan.y + plan.d, z0], [cx, plan.y + plan.d, -pcb]]) : g.path(b.F, b.P, [[plan.x + plan.w, cy, z0], [plan.x + plan.w, cy, -pcb]]);
    }).join("");
    b.box(plan, z0, spacer, { tone: "mid", name: "spacer", inner: k.lineSvg(notches, { tone: "lo" }) }, { steps: 1 });
  });
}

/** Through-hole pads on a top face with the pin tips and a solder fillet on each. */
export function pads(b, pins, top, { r = 0.85, tip = 0.6, mat = "tin" } = {}) {
  b.sorted(pins.map(([x, y]) => [[x, y, top], () => b.mat(mat, () => {
    b.cyl(x, y, r, top, 0.04, { tone: "lo", crease: "none", name: "pad" }, { steps: 18, record: false });
    b.cyl(x, y, r * 0.62, top + 0.04, 0.22, { tone: "mid", crease: "none", name: "fillet" }, { steps: 16, record: false });
    b.box({ x: x - 0.32, y: y - 0.32, w: 0.64, d: 0.64, r: 0.06 }, top + 0.26, tip, { tone: "mid", name: "tip" }, { steps: 1, record: false });
  })]));
}

/** A two-terminal chip (0603 resistor or capacitor): body with tinned end caps. along "x" or "y". */
export function chip(b, x, y, top, { l = 1.6, w = 0.8, h = 0.45, cap = 0.3, along = "x", mat = "black", body = "hi" } = {}) {
  const ax = along === "x";
  const L = ax ? l : w;
  const W = ax ? w : l;
  const ends = ax ? [[x - l / 2, x - l / 2 + cap], [x + l / 2 - cap, x + l / 2]] : [[y - l / 2, y - l / 2 + cap], [y + l / 2 - cap, y + l / 2]];
  const draw = [];
  for (const [a0, a1] of ends) {
    const plan = ax ? { x: a0, y: y - W / 2, w: a1 - a0, d: W, r: 0.04 } : { x: x - L / 2, y: a0, w: L, d: a1 - a0, r: 0.04 };
    draw.push([[ax ? (a0 + a1) / 2 : x, ax ? y : (a0 + a1) / 2, top], () => b.mat("tin", () => b.box(plan, top, h, { tone: "mid", name: "cap" }, { steps: 1, record: false }))]);
  }
  const mid = ax ? { x: x - l / 2 + cap, y: y - W / 2 + 0.02, w: l - 2 * cap, d: W - 0.04, r: 0.02 } : { x: x - L / 2 + 0.02, y: y - l / 2 + cap, w: L - 0.04, d: l - 2 * cap, r: 0.02 };
  draw.push([[x, y, top], () => b.mat(mat, () => b.box(mid, top, h - 0.02, { tone: body, name: "chip" }, { steps: 1, record: false }))]);
  b.sorted(draw);
}

/**
 * An IC with gull-wing leads on two sides (SOP, SOT-223 style) or four (QFP): body w x d x h,
 * `n` leads per side at `pitch`, leads `lead` long. Pin 1 is marked with a dimple.
 */
export function ic(b, x, y, top, { w, d, h, n = 4, pitch = 1.27, lead = 0.9, sides = 2, mat = "black", marks = true } = {}) {
  const { F, P } = b;
  const leads = [];
  const row = (count, span, fixed, axis, dir) => {
    for (let i = 0; i < count; i++) {
      const at = -((count - 1) * pitch) / 2 + i * pitch;
      const lw = Math.min(0.45, pitch * 0.5);
      const plan = axis === "y"
        ? { x: x + at - lw / 2, y: dir > 0 ? y + fixed : y - fixed - lead, w: lw, d: lead, r: 0.03 }
        : { x: dir > 0 ? x + fixed : x - fixed - lead, y: y + at - lw / 2, w: lead, d: lw, r: 0.03 };
      leads.push([[plan.x + plan.w / 2, plan.y + plan.d / 2, top], () => b.mat("tin", () => b.box(plan, top, 0.18, { tone: "mid", name: "lead" }, { steps: 1, record: false }))]);
    }
  };
  row(n, w, d / 2, "y", 1);
  row(n, w, d / 2, "y", -1);
  if (sides === 4) {
    row(n, d, w / 2, "x", 1);
    row(n, d, w / 2, "x", -1);
  }
  const body = { x: x - w / 2, y: y - d / 2, w, d, r: 0.25 };
  const far = leads.filter(([q]) => k.depthOf(F.p(q), P) < k.depthOf(F.p([x, y, top]), P));
  const near = leads.filter((l) => !far.includes(l));
  b.sorted(far);
  b.mat(mat, () => {
    b.box(body, top + 0.05, h, { tone: "hi", name: "ic" }, { steps: 3, bevel: 0.15, record: false });
    b.line(g.circleTop(F, P, x - w / 2 + 0.7, y - d / 2 + 0.7, 0.28, top + 0.05 + h, 12), { tone: "lo" });
    if (marks) b.line(g.rules(F, P, x - w / 2 + 1.4, y - 0.2, top + 0.05 + h, [w * 0.5, w * 0.35], 0.7), { tone: "lo", free: true });
  });
  b.sorted(near);
}

/** An SMD tact switch: metal-topped square body and a round black plunger. */
export function tact(b, x, y, top, { w = 4.2, d = 3.2, h = 1.6, r = 0.9, stem = 0.6 } = {}) {
  b.mat("tin", () => b.box({ x: x - w / 2, y: y - d / 2, w, d, r: 0.2 }, top, h, { tone: "mid", name: "tact" }, { steps: 2, bevel: 0.15, record: false }));
  b.mat("black", () => b.cyl(x, y, r, top + h, stem, { tone: "hi", name: "plunger" }, { steps: 20, record: false }));
  b.dotsAt([[x - w / 2 + 0.5, y - d / 2 + 0.5, top + h], [x + w / 2 - 0.5, y + d / 2 - 0.5, top + h]], { size: 0.3, tone: "lo" });
}

/** A micro-USB B socket lying on the board, its mouth facing local +x at x = mouth. */
export function microUsb(b, mouth, y, top, { w = 7.5, l = 5.6, h = 2.5, over = 0.6 } = {}) {
  const { F, P } = b;
  const plan = { x: mouth - l + over, y: y - w / 2, w: l, d: w, r: 0.35 };
  const face = mouth + over;
  const opening = [[face, y - w / 2 + 0.6, top + 0.45], [face, y + w / 2 - 0.6, top + 0.45], [face, y + w / 2 - 1.2, top + h - 0.5], [face, y - w / 2 + 1.2, top + h - 0.5]];
  b.mat("tin", () => {
    b.box({ x: plan.x - 0.8, y: y - w / 2 - 0.7, w: 1.6, d: w + 1.4, r: 0.2 }, top, 0.3, { tone: "lo", name: "tabs" }, { steps: 1, record: false });
    b.box(plan, top, h, { tone: "mid", name: "usb", inner: k.lineSvg(g.seam(F, P, plan, top + h * 0.45, 2), { tone: "faint" }) }, { steps: 2, bevel: 0.2, record: false });
    b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${g.path(F, P, opening, true)}"/>`);
    b.line(g.path(F, P, opening, true), { tone: "hi" });
  });
}

/** A 0603 LED; `on` lights it in its colour with a small glow. */
export function led(b, x, y, top, { color = "red", on = false, along = "x" } = {}) {
  const material = `led-${color}`;
  if (on) {
    const [sx, sy] = g.at(b.F, b.P, [x, y, top + 0.5]);
    b.raw(`<circle class="om-glow" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${(k.cameraOf(b.P).k * 1.6).toFixed(1)}" style="--glow:var(--anatomy-${color === "green" ? "green" : color === "blue" ? "blue" : "red"})"/>`);
  }
  chip(b, x, y, top, { l: 1.6, w: 0.8, h: 0.55, along, mat: on ? material : "ivory", body: on ? "hi" : "mid" });
}

/** A silkscreen box (component outline) on a top face: a closed outline, so it has no loose ends. */
export const silkBox = (b, plan, top, tone = "lo") => b.line(g.planLine(b.F, b.P, plan, top + 0.01, 1), { tone });

/** A row of short silkscreen marks beside pins (pin labels standing for text): free on purpose. */
export function pinMarks(b, pins, top, dx, dy, len = 1.2) {
  b.line(pins.map(([x, y]) => g.onTop(b.F, b.P, [[x + dx, y + dy], [x + dx + Math.sign(dx || 1) * len * (dx ? 1 : 0), y + dy + (dx ? 0 : len)]], top + 0.01)).join(""), { tone: "lo", free: true });
}
