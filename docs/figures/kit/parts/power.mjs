// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Power parts: a mini buck converter (MP1584EN module), an L298N dual H-bridge module with its heat
 * sink, and LiPo packs. Boards lie with their top face at z = 0 and their origin at the centre;
 * packs stand on z = 0. Wires are not part of these: route them in the scene with `sc.cable` from
 * the anchors (`in+`, `out-`, `lead+`, `balance:0` ...). Sizes: parts/SOURCES.md.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import { builder } from "../core/part.mjs";
import * as g from "../core/geo.mjs";
import { chip, hole, ic, led, pads, silkBox } from "./common.mjs";
import { electrolytic } from "./smd.mjs";

const PCB_T = 1.6;

function pcb(b, plan, mask, holes = []) {
  const { F, P } = b;
  b.mat(mask, () => {
    b.box(plan, -PCB_T, PCB_T, { tone: "mid", name: "pcb", inner: k.lineSvg(g.seam(F, P, plan, -PCB_T / 2, 3), { tone: "faint" }) }, { steps: 3, bevel: 0.3 });
    for (const [x, y, r] of holes) hole(b, x, y, 0, r);
  });
}

/** A screw terminal block of `n` ways at `pitch`, wire entries facing local `face` ("+x" or "-x"). */
export function terminal(b, x, y, top, { n = 2, pitch = 5.08, face = "-x", w = 8.2, h = 10, mat = "servo-blue" } = {}) {
  const { F, P } = b;
  const d = n * pitch;
  const plan = { x: x - w / 2, y: y - d / 2, w, d, r: 0.3 };
  const fx = face === "-x" ? x - w / 2 : x + w / 2;
  const mouths = Array.from({ length: n }, (_, i) => {
    const cy = y - d / 2 + pitch * (i + 0.5);
    return [[fx, cy - 1.6, top + 1.4], [fx, cy + 1.6, top + 1.4], [fx, cy + 1.6, top + 4.6], [fx, cy - 1.6, top + 4.6]];
  });
  const grooves = Array.from({ length: n - 1 }, (_, i) => y - d / 2 + pitch * (i + 1));
  b.mat(mat, () => {
    b.box(plan, top, h, { tone: "mid", name: "terminal", inner: k.lineSvg(grooves.map((gy) => g.path(F, P, [[fx, gy, top], [fx, gy, top + h], [x + (face === "-x" ? 1 : -1) * w / 2, gy, top + h]])).join(""), { tone: "lo" }) }, { steps: 2, bevel: 0.4 });
    for (const m of mouths) b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${g.path(F, P, m, true)}"/>`).line(g.path(F, P, m, true), { tone: "hi" });
  });
  b.mat("steel", () => {
    for (let i = 0; i < n; i++) {
      const cy = y - d / 2 + pitch * (i + 0.5);
      const sx = x + (face === "-x" ? 1.2 : -1.2);
      b.line(g.circleTop(F, P, sx, cy, 1.5, top + h, 20), { tone: "mid" });
      b.line(g.onTop(F, P, [[sx - 1.5, cy], [sx + 1.5, cy]], top + h), { tone: "hi" });
    }
  });
  return Array.from({ length: n }, (_, i) => [fx, y - d / 2 + pitch * (i + 0.5), top + 3]);
}

/** MP1584EN mini buck module, 22 x 17 mm: four corner pads, inductor, SOIC-8 regulator, trim pot. */
export function buckMp1584(P, opts = {}) {
  const { mask = "pcb-green" } = opts;
  const b = builder(P, opts, opts.name ?? "buck");
  const { F } = b;
  const L = 22;
  const W = 17;
  pcb(b, { x: -L / 2, y: -W / 2, w: L, d: W, r: 0.5 }, mask);
  const corners = { "in+": [-L / 2 + 1.8, W / 2 - 1.8], "in-": [-L / 2 + 1.8, -W / 2 + 1.8], "out+": [L / 2 - 1.8, W / 2 - 1.8], "out-": [L / 2 - 1.8, -W / 2 + 1.8] };
  b.mat(mask, () => {
    for (const [x, y] of Object.values(corners)) silkBox(b, { x: x - 1.5, y: y - 1.5, w: 3, d: 3, r: 0.3 }, 0);
    b.line(g.rules(F, P, -L / 2 + 4, W / 2 - 2.4, 0.01, [2.4], 0.6), { tone: "lo", free: true });
    b.line(g.rules(F, P, L / 2 - 7.6, W / 2 - 2.4, 0.01, [3], 0.6), { tone: "lo", free: true });
  });
  b.mat("tin", () => {
    for (const [x, y] of Object.values(corners)) {
      b.cyl(x, y, 1.25, 0, 0.05, { tone: "lo", crease: "none", name: "pad" }, { steps: 20, record: false });
      b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${g.circleTop(F, P, x, y, 0.55, 0.06, 16)}"/>`);
    }
  });
  const parts = [];
  parts.push([[-2.5, 0, 2], () => b.mat("ferrite", () => {
    b.box({ x: -5.4, y: -2.9, w: 5.8, d: 5.8, r: 0.9 }, 0, 4, { tone: "mid", name: "inductor" }, { steps: 3, bevel: 0.35 });
    b.line(g.circleTop(F, P, -2.5, 0, 1.9, 4, 24), { tone: "lo" });
    b.line(g.rules(F, P, -3.6, -0.4, 4, [2.2, 1.6], 0.8), { tone: "lo", free: true });
  })]);
  parts.push([[4, 0.8, 1], () => ic(b, 4, 0.8, 0, { w: 3.9, d: 4.9, h: 1.5, n: 4, pitch: 1.27, lead: 1.0 })]);
  parts.push([[4.2, -5.2, 1], () => ic(b, 4.2, -5.2, 0, { w: 4.3, d: 2.6, h: 2.1, n: 1, pitch: 1, lead: 0.9, marks: false })]);
  parts.push([[-6.2, 5.6, 1], () => trimPot(b, -5.8, 5.4, 0)]);
  for (const [x, y, along] of [[-7.4, -4.2, "y"], [8.4, -1.4, "y"], [8.6, 3.4, "y"], [0.6, 5.8, "x"], [0.6, -5.8, "x"]]) parts.push([[x, y, 0.5], () => chip(b, x, y, 0, { along, mat: "ceramic", l: 2, w: 1.25, h: 0.9, cap: 0.4 })]);
  b.sorted(parts);
  for (const [key, [x, y]] of Object.entries(corners)) b.anchor(key, [x, y, 0.1]);
  return b.done();
}

/** A small square trimmer: white body, brass wiper with a cross slot. */
function trimPot(b, x, y, top, { s = 3.4, h = 1.6 } = {}) {
  const { F, P } = b;
  b.mat("ivory", () => b.box({ x: x - s / 2, y: y - s / 2, w: s, d: s, r: 0.3 }, top, h, { tone: "mid", name: "pot" }, { steps: 2, bevel: 0.2, record: false }));
  b.mat("brass", () => {
    b.cyl(x, y, 1.1, top + h, 0.4, { tone: "hi", name: "wiper" }, { steps: 20, record: false });
    const [a, w] = [0.75, 0.16];
    const plus = [[w, w], [a, w], [a, -w], [w, -w], [w, -a], [-w, -a], [-w, -w], [-a, -w], [-a, w], [-w, w], [-w, a], [w, a]].map(([u, v]) => [x + u, y + v]);
    const d = g.onTop(F, P, plus, top + h + 0.4, true);
    b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${d}"/>`).line(d, { tone: "lo" });
  });
}

/** L298N dual H-bridge module, 43 x 43 mm: heat sink with the Multiwatt15 IC, terminals, regulator. */
export function l298nModule(P, opts = {}) {
  const { mask = "pcb-black", power = true } = opts;
  const b = builder(P, opts, opts.name ?? "l298n");
  const { F } = b;
  const S = 43;
  const hi = S / 2 - 3;
  pcb(b, { x: -S / 2, y: -S / 2, w: S, d: S, r: 1.2 }, mask, [[-hi, -hi, 1.5], [hi, -hi, 1.5], [-hi, hi, 1.5], [hi, hi, 1.5]]);
  const parts = [];
  const sink = { x: -3, y: -11.5, w: 16, d: 23 };
  parts.push([[sink.x + 8, 0, 8], () => heatSink(b, sink, 0)]);
  parts.push([[-17, 0, 4], () => {
    const a = terminal(b, -S / 2 + 4.5, 12.5, 0, { n: 2, face: "-x" });
    const c = terminal(b, -S / 2 + 4.5, -12.5, 0, { n: 2, face: "-x" });
    a.forEach((q, i) => b.anchor(`out${i + 1}`, q));
    c.forEach((q, i) => b.anchor(`out${i + 3}`, q));
  }]);
  parts.push([[S / 2 - 5, -11, 4], () => terminal(b, S / 2 - 4.5, -11, 0, { n: 3, face: "+x" }).forEach((q, i) => b.anchor(["vs", "gnd", "5v"][i], q))]);
  parts.push([[-8, 10, 5], () => electrolytic(b, -9, 10, 0, { d: 6.3, h: 11.2 })]);
  parts.push([[-8, -10, 5], () => electrolytic(b, -9, -10, 0, { d: 6.3, h: 11.2 })]);
  parts.push([[S / 2 - 8, 6, 1], () => ic(b, S / 2 - 8, 4.6, 0, { w: 6.5, d: 6.1, h: 2.3, n: 2, pitch: 2.3, lead: 1.2, marks: false })]);
  const header = Array.from({ length: 6 }, (_, i) => [S / 2 - 3.6, 18.5 - i * 2.54]);
  parts.push([[S / 2 - 3.6, 12, 3], () => pinsUp(b, header, 0)]);
  parts.push([[S / 2 - 10, 16, 1], () => led(b, S / 2 - 10, 17, 0, { color: "red", on: power })]);
  for (const [x, y, along] of [[S / 2 - 10, 12.6, "x"], [S / 2 - 13, 1.2, "y"], [-1, 16.8, "x"], [-1, -16.8, "x"]]) parts.push([[x, y, 0.5], () => chip(b, x, y, 0, { along, mat: "black", l: 2, w: 1.25, h: 0.6, cap: 0.4 })]);
  b.sorted(parts);
  header.forEach(([x, y], i) => b.anchor(["ena", "in1", "in2", "in3", "in4", "enb"][i], [x, y, 8.5]));
  return b.done();
}

/** Straight header pins standing up from a board (jumper rows, signal headers). */
function pinsUp(b, pins, top, { spacer = 2.5, above = 6 } = {}) {
  const xs = pins.map(([x]) => x);
  const ys = pins.map(([, y]) => y);
  const plan = { x: Math.min(...xs) - 1.27, y: Math.min(...ys) - 1.27, w: Math.max(...xs) - Math.min(...xs) + 2.54, d: Math.max(...ys) - Math.min(...ys) + 2.54, r: 0.2 };
  pads(b, pins, top, { tip: 0 });
  b.mat("black", () => b.box(plan, top, spacer, { tone: "mid", name: "spacer" }, { steps: 1 }));
  b.sorted(pins.map(([x, y]) => [[x, y, top], () => b.mat("gold", () => b.box({ x: x - 0.32, y: y - 0.32, w: 0.64, d: 0.64, r: 0.05 }, top + spacer, above, { tone: "hi", name: "pin" }, { steps: 1 }))]));
}

/** An extruded aluminium heat sink: base plate, vertical fins, and the Multiwatt IC bolted to its back. */
function heatSink(b, plan, top, { h = 25, fins = 7, base = 3 } = {}) {
  const { F, P } = b;
  const ic15 = { x: plan.x + plan.w - 0.2, y: -9.8, w: 5, d: 19.6, r: 0.1 };
  const legs = Array.from({ length: 15 }, (_, i) => -8.9 + i * 1.27);
  b.mat("tin", () => b.sorted(legs.map((y, i) => [[ic15.x + 2.5, y, 0], () => b.box({ x: ic15.x + (i % 2 ? 3.6 : 1.2), y: y - 0.25, w: 0.5, d: 0.5, r: 0 }, top, 2.4, { tone: "mid", name: "leg" }, { steps: 1, record: false })])));
  b.mat("black", () => b.box(ic15, top + 2.4, 10.7, { tone: "mid", name: "multiwatt", inner: k.lineSvg(g.rules(F, P, ic15.x + 5.01, -6, top + 9, [0], 1), { tone: "lo" }) }, { steps: 1, bevel: 0.3 }));
  b.mat("black-alu", () => {
    b.box({ ...plan, r: 0.3 }, top, base, { tone: "mid", name: "sink-base" }, { steps: 1, bevel: 0.3 });
    const pitch = plan.w / fins;
    const order = Array.from({ length: fins }, (_, i) => plan.x + pitch * (i + 0.5));
    b.sorted(order.map((x) => [[x, 0, top + base], () => b.box({ x: x - 0.6, y: plan.y, w: 1.2, d: plan.d, r: 0.2 }, top + base, h - base, { tone: "mid", name: "fin" }, { steps: 1, bevel: 0.2 })]));
  });
  b.mat("steel", () => b.dotsAt([[ic15.x + 5, 0, top + 9]], { size: 0.9, tone: "hi" }));
}

/**
 * A LiPo pack standing on z = 0, its long side along x, leads leaving the -x end.
 * cells 1: a pouch with a kapton-wrapped protection board at the end. cells 2+: a shrink-wrapped pack.
 * Anchors: `lead+`, `lead-` (and `balance:0..cells` for 2+), each on the end face.
 */
export function lipo(P, opts = {}) {
  const { cells = 1, l = cells === 1 ? 50 : 105, w = cells === 1 ? 30 : 35, t = cells === 1 ? 8 : 24, wrap = cells === 1 ? "lipo-silver" : "lipo-blue", label = true } = opts;
  const b = builder(P, opts, opts.name ?? "lipo");
  const { F, P: Pp } = b;
  const plan = { x: -l / 2, y: -w / 2, w: l, d: w, r: cells === 1 ? 1.2 : 3 };
  const halo = k.extrude(g.ringIn(F, plan, 6), F.at[2], 0.01, Pp).fill;
  b.raw(`<path class="iso-halo" d="${halo}"/>`);
  if (cells === 1) {
    const end = { x: -l / 2, y: -w / 2 + 1, w: 5, d: w - 2, r: 0.8 };
    const pouch = { x: -l / 2 + 4, y: -w / 2, w: l - 4, d: w, r: 1.2 };
    b.sorted([
      [[-l / 2 + 2.5, 0, t / 2], () => b.mat("yellow", () => b.box(end, 0.8, t - 1.6, { tone: "mid", name: "kapton" }, { steps: 3, bevel: 0.3 }))],
      [[2, 0, t / 2], () => b.mat(wrap, () => {
        b.box(pouch, 0, t, { tone: "hi", name: "pouch", inner: k.lineSvg(g.seam(F, Pp, pouch, t / 2, 4), { tone: "faint" }) }, { steps: 4, bevel: 0.9 });
        b.line(g.planLine(F, Pp, { x: -l / 2 + 7, y: -w / 2 + 3, w: l - 10, d: w - 6, r: 0.6 }, t, 4), { tone: "faint" });
        if (label) b.line(g.rules(F, Pp, -l / 2 + 12, -6, t, [18, 12, 15], 2.4), { tone: "lo", free: true });
      })],
    ]);
    b.anchor("lead+", [-l / 2, 2, t / 2]).anchor("lead-", [-l / 2, -2, t / 2]);
  } else {
    const cap = { x: -l / 2, y: -w / 2 + 0.6, w: 2.4, d: w - 1.2, r: 2.4 };
    const band = { x: -l / 2 + 2, y: -w / 2, w: l - 2, d: w, r: 3 };
    const pack = () => b.mat(wrap, () => {
      b.box(band, 0, t, { tone: "hi", name: "pack", inner: k.lineSvg([0.3, 0.7].map((s) => g.seam(F, Pp, band, t * s, 4)).join(""), { tone: "faint" }) }, { steps: 4, bevel: 1.6 });
      const panel = { x: -l / 2 + 14, y: -w / 2 + 4, w: l - 28, d: w - 8, r: 1.2 };
      const stripe = { x: panel.x + panel.w - 16, y: panel.y, w: 10, d: panel.d, r: 0 };
      b.line(g.planLine(F, Pp, panel, t, 4) + g.planLine(F, Pp, stripe, t, 1), { tone: "lo" });
      b.line(g.circleTop(F, Pp, stripe.x + 5, 0, 3.2, t, 24), { tone: "mid" });
      if (label) b.line(g.rules(F, Pp, panel.x + 6, panel.y + 5, t, [40, 26, 32, 18], 4.5), { tone: "lo", free: true });
    });
    b.sorted([[[-l / 2 + 1.2, 0, t / 2], () => b.mat("shrink-blue", () => b.box(cap, 1.2, t - 2.4, { tone: "mid", name: "end-cap" }, { steps: 4, bevel: 0.6 }))], [[2, 0, t / 2], pack]]);
    b.anchor("lead+", [-l / 2, -4, t * 0.55]).anchor("lead-", [-l / 2, 4, t * 0.55]);
    for (let i = 0; i <= cells; i++) b.anchor(`balance:${i}`, [-l / 2, -w / 2 + 6 + i * 2.0, t * 0.25]);
  }
  return b.done();
}
