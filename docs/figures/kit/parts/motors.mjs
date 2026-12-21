// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Motors: a NEMA 17 stepper (standing, shaft up), a TT gear motor and a JGA25-370 encoder gear
 * motor (lying, length along local x, standing on z = 0), and an 8520 coreless motor with its
 * propeller (standing, shaft up). Turning parts take `angle` in degrees, so a live item can spin
 * them. Anchors: `shaft` (the shaft's tip), `+` / `-` or `wire:<i>` (terminals). Sizes: parts/SOURCES.md.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";
import { builder } from "../core/part.mjs";
import * as g from "../core/geo.mjs";

const RAD = Math.PI / 180;
const dark = (b, d) => b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${d}"/>`);
const octagon = (s, c) => [[-s / 2 + c, -s / 2], [s / 2 - c, -s / 2], [s / 2, -s / 2 + c], [s / 2, s / 2 - c], [s / 2 - c, s / 2], [-s / 2 + c, s / 2], [-s / 2, s / 2 - c], [-s / 2, -s / 2 + c]];

/** NEMA 17 stepper: end caps, laminated stator, pilot boss, four screws, D-flat shaft, side socket. */
export function nema17(P, opts = {}) {
  const { length = 40, angle = 0, lit = false } = opts;
  const b = builder(P, opts, opts.name ?? "nema17");
  const { F } = b;
  const S = 42.3;
  const oct = octagon(S, 4.6);
  const cap = 8;
  const ring = g.polyIn(F, oct);
  b.raw(`<path class="iso-halo" d="${k.extrude(ring, F.at[2], 0.01, P).fill}"/>`);
  const socket = () => b.mat("ivory", () => {
    b.box({ x: -S / 2 - 1.5, y: -5.4, w: 1.5, d: 10.8, r: 0.2 }, 1.6, 5.2, { tone: "mid", name: "socket" }, { steps: 1, bevel: 0.15 });
    b.dotsAt(Array.from({ length: 6 }, (_, i) => [-S / 2 - 1.52, -3.75 + i * 1.5, 4.2]), { size: 0.3, tone: "hi" });
  });
  b.sorted([[[-S / 2 - 0.75, 0, 4], socket], [[0, 0, 4], () => b.mat("black-alu", () => b.prism(oct, 0, cap, { tone: "mid", name: "rear-cap" }, { bevel: 0.6 }))]]);
  b.mat("black", () => {
    const laminations = Array.from({ length: 11 }, (_, i) => k.ringSeam(ring, F.at[2] + cap + 2 + i * 2, P)).join("");
    b.prism(octagon(S - 0.6, 4.4), cap, length - 2 * cap, { tone: "hi", name: "stator", inner: k.lineSvg(laminations, { tone: "lo" }) });
  });
  b.mat("black-alu", () => {
    b.prism(oct, length - cap, cap, { tone: "mid", name: "front-cap" }, { bevel: 0.6 });
    const holes = k.corners({ x: -15.5, y: -15.5, w: 31, d: 31 }, 0);
    dark(b, holes.map(([x, y]) => g.circleTop(F, P, x, y, 2.75, length, 18)).join(""));
    b.line(holes.map(([x, y]) => g.circleTop(F, P, x, y, 2.75, length, 18)).join(""), { tone: "lo" });
    b.cyl(0, 0, 11, length, 2, { tone: "mid", name: "pilot" }, { steps: 64, bevel: 0.3 });
    b.line(g.circleTop(F, P, 0, 0, 5.5, length + 2, 40), { tone: "lo" });
  });
  b.mat("steel", () => {
    for (const [x, y] of k.corners({ x: -15.5, y: -15.5, w: 31, d: 31 }, 0)) {
      b.cyl(x, y, 2.2, length - 0.8, 0.8, { tone: "mid", name: "screw" }, { steps: 18, record: false });
      b.line(g.circleTop(F, P, x, y, 0.9, length, 6), { tone: "lo" });
    }
  });
  shaft(b, 0, 0, length + 2, 2.5, 24, angle, lit);
  b.anchor("shaft", [0, 0, length + 26]).anchor("socket", [-S / 2, 0, 4.2]);
  return b.done();
}

/** An upright shaft with a D flat turned `angle` degrees: the flat's edge is drawn as a line. */
function shaft(b, x, y, z, r, h, angle, lit) {
  const { F, P } = b;
  b.mat("steel", () => {
    b.cyl(x, y, r, z, h, { tone: "hi", lit, name: "shaft", inner: k.lineSvg(g.arc(F, P, x, y, r, z + 0.6, 24), { tone: "faint" }) }, { steps: 32, bevel: 0.2 });
    const c = Math.cos(angle * RAD);
    const s = Math.sin(angle * RAD);
    const f = r * 0.6;
    const chord = Math.sqrt(r * r - f * f);
    b.line(g.onTop(F, P, [[x + c * f - s * chord, y + s * f + c * chord], [x + c * f + s * chord, y + s * f - c * chord]], z + h), { tone: "mid" });
  });
}

/** A double-D shaft cross-section (across the flats `flat`, round `d`) turned `angle` degrees. */
function doubleD(d, flat, angle, steps = 20) {
  const c = Math.cos(angle * RAD);
  const s = Math.sin(angle * RAD);
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const u = Math.cos(t) * d / 2;
    const v = Math.max(-flat / 2, Math.min(flat / 2, Math.sin(t) * d / 2));
    pts.push([c * u - s * v, s * u + c * v]);
  }
  return G.hullOf(pts);
}

/** TT gear motor: yellow two-half gearbox with a double-D shaft through it, a 130-size can at the back. */
export function ttMotor(P, opts = {}) {
  const { angle = 0, lit = false, shafts = 2 } = opts;
  const b = builder(P, opts, opts.name ?? "tt");
  const { F } = b;
  const H = 22.5;
  const W = 18.8;
  const box = { x: -35, y: -W / 2, w: 37, d: W, r: 1 };
  const outX = -35 + 11.4;
  b.raw(`<path class="iso-halo" d="${k.extrude(g.ringIn(F, { x: -35, y: -W / 2, w: 64, d: W, r: 2 }, 4), F.at[2], 0.01, P).fill}"/>`);
  const shaftOn = (side) => () => {
    b.mat("yellow", () => b.turned([outX, side * W / 2, H / 2], [0, side, 0], [[0, 3.6], [1.4, 3.6, 1], [1.8, 3.2, 1]], { tone: "mid", name: "boss" }));
    b.mat("ivory", () => b.bar([outX, side * (W / 2 + 1.8), H / 2], [0, side, 0], doubleD(5.4, 3.7, angle), 0, 8.5, { tone: "hi", lit, name: "shaft" }));
  };
  const can = () => b.mat("tin", () => {
    b.turned([2, 0, H / 2], [1, 0, 0], [[0, 9.6], [22.5, 9.6, 1], [25, 8.2, 1]], { tone: "mid", name: "can", inner: (A) => k.lineSvg(G.arcOf(A, 4, 9.6, P), { tone: "faint" }) });
    b.turned([27, 0, H / 2], [1, 0, 0], [[0, 3.2], [1.6, 3.2, 1], [2.2, 2.2]], { tone: "hi", name: "bearing" }, { record: false });
    b.mat("brass", () => [-4, 4].forEach((y) => b.box({ x: 23.5, y: y - 1, w: 2.5, d: 2, r: 0 }, H / 2 + 6.4, 0.5, { tone: "mid", name: "tab" }, { steps: 1, record: false })));
  });
  const gearbox = () => b.mat("yellow", () => {
    b.box(box, 0, H, { tone: "mid", name: "gearbox", inner: k.lineSvg(g.seam(F, P, box, H / 2, 3), { tone: "lo" }) }, { steps: 3, bevel: 0.6 });
    const hole = g.circleTop(F, P, -31.5, 0, 1.6, H, 14);
    dark(b, hole);
    b.line(hole + g.planLine(F, P, k.insetPlan(box, 2.4), H, 3), { tone: "lo" });
    b.dotsAt([[-18, -5, H], [-6, 5, H]], { size: 0.7, tone: "hi" });
    b.line(g.rules(F, P, -28, -5.6, H, [14, 10], 2.2), { tone: "lo", free: true });
  });
  const clip = () => b.mat("ivory", () => b.box({ x: 2.5, y: -W / 2 - 0.4, w: 4, d: W + 0.8, r: 0.6 }, 1.8, H - 3.6, { tone: "mid", name: "clip" }, { steps: 2, bevel: 0.3 }));
  const parts = [[[14, 0, H / 2], can], [[-16, 0, H / 2], gearbox], [[4.5, 0, H / 2], clip], [[outX, W / 2 + 4, H / 2], shaftOn(1)]];
  if (shafts === 2) parts.push([[outX, -W / 2 - 4, H / 2], shaftOn(-1)]);
  b.sorted(parts);
  b.anchor("shaft", [outX, W / 2 + 10.3, H / 2]).anchor("shaft-left", [outX, -W / 2 - 10.3, H / 2]);
  b.anchor("+", [24.7, 4, H / 2 + 6.9]).anchor("-", [24.7, -4, H / 2 + 6.9]);
  return b.done();
}

/** JGA25-370 gear motor with Hall encoder, lying along x: gearbox, can, magnet disc and encoder board. */
export function jga25(P, opts = {}) {
  const { angle = 0, lit = false } = opts;
  const b = builder(P, opts, opts.name ?? "jga25");
  const { F } = b;
  const z = 12.5;
  b.raw(`<path class="iso-halo" d="${k.extrude(g.ringIn(F, { x: -10, y: -12.5, w: 80, d: 25, r: 4 }, 4), F.at[2], 0.01, P).fill}"/>`);
  const parts = [];
  parts.push([[66, 0, z], () => {
    b.mat("pcb-green", () => b.turned([62, 0, z], [1, 0, 0], [[0, 12], [1.6, 12]], { tone: "mid", name: "encoder-board", inner: (A) => k.lineSvg(G.circleOf(A, 1.6, 10.5, P, 64), { tone: "lo" }) }));
    b.mat("black", () => [-4.5, 4.5].forEach((y) => b.box({ x: 63.6, y: y - 1.5, w: 1, d: 3, r: 0.1 }, z + 6.5, 1.5, { tone: "hi", name: "hall" }, { steps: 1, record: false })));
    b.mat("ivory", () => {
      b.box({ x: 63.6, y: -6.2, w: 5.8, d: 12.4, r: 0.2 }, z - 2.25, 4.5, { tone: "mid", name: "encoder-socket" }, { steps: 1, bevel: 0.15 });
      const mouth = [[69.41, -5.4, z - 1.4], [69.41, 5.4, z - 1.4], [69.41, 5.4, z + 1.4], [69.41, -5.4, z + 1.4]];
      b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${g.path(F, P, mouth, true)}"/>`).line(g.path(F, P, mouth, true), { tone: "mid" });
    });
    b.mat("gold", () => b.dotsAt(Array.from({ length: 6 }, (_, i) => [69.42, -5 + i * 2, z]), { size: 0.3, tone: "hi" }));
  }]);
  parts.push([[59, 0, z], () => b.mat("black", () => b.turned([57, 0, z], [1, 0, 0], [[0, 8], [5, 8]], { tone: "hi", name: "magnet" }))]);
  parts.push([[40, 0, z], () => b.mat("tin", () => b.turned([21, 0, z], [1, 0, 0], [[0, 12], [34, 12, 1], [36, 10.5, 1]], { tone: "mid", name: "can", inner: (A) => k.lineSvg(G.arcOf(A, 2, 12, P) + G.arcOf(A, 30, 12, P), { tone: "faint" }) }))]);
  parts.push([[10, 0, z], () => b.mat("brass", () => {
    b.turned([0, 0, z], [1, 0, 0], [[0, 12.5], [21, 12.5]], { tone: "hi", name: "gearbox", inner: (A) => k.lineSvg([3.5, 7, 10.5, 14, 17.5].map((s) => G.arcOf(A, s, 12.5, P)).join(""), { tone: "lo" }) });
    b.turned([0, 0, z], [-1, 0, 0], [[0, 3.5], [2.5, 3.5, 1], [3, 3, 1]], { tone: "mid", name: "collar" });
  })]);
  b.sorted(parts);
  const face = G.frameAlong(F.p([0, 0, z]), F.v([-1, 0, 0]));
  const holes = [-8.5, 8.5].map((u) => G.circleOf({ ...face, o: G.pointOf(face, 0, u, 0) }, 0.01, 1.5, P, 18)).join("");
  b.mat("brass", () => {
    dark(b, holes);
    b.line(holes + G.circleOf(face, 0.01, 11.2, P, 64), { tone: "lo" });
  });
  b.mat("steel", () => b.bar([-3, 0, z], [-1, 0, 0], doubleD(4, 3.5, angle).map(([u, v]) => [u, v]), 0, 9.5, { tone: "hi", lit, name: "shaft" }));
  b.anchor("shaft", [-12.5, 0, z]);
  for (let i = 0; i < 6; i++) b.anchor(`wire:${i}`, [69.4, -5 + i * 2, z]);
  return b.done();
}

/**
 * 8520 coreless motor standing shaft up (8.5 x 20 mm can), with a two-blade propeller turned `angle`
 * (`prop: 0` leaves it off, for a live propeller item). Leads `+` and `-` leave the can's -x side.
 */
export function coreless8520(P, opts = {}) {
  const { angle = 0, prop = 75, blur = 0, lit = false, cw = true } = opts;
  const b = builder(P, opts, opts.name ?? "8520");
  const { F } = b;
  const r = 4.25;
  b.mat("tin", () => b.turned([0, 0, 0], [0, 0, 1], [[0, r - 0.4, 1], [0.6, r, 1], [19.4, r, 1], [20, r - 0.6, 1]], { tone: "mid", name: "can", inner: (A) => k.lineSvg(G.arcOf(A, 2.2, r, P) + G.arcOf(A, 17, r, P), { tone: "faint" }) }));
  b.mat("brass", () => b.cyl(0, 0, 1.6, 20, 0.8, { tone: "mid", name: "bushing" }, { steps: 20 }));
  b.mat("steel", () => b.cyl(0, 0, 0.5, 20.8, 2.4, { tone: "hi", name: "shaft" }, { steps: 12 }));
  if (prop) b.add(propeller(P, { at: F.p([0, 0, 23.2]), rot: F.rot + angle, d: prop, blur, lit, cw, name: `${b.name}-prop` }));
  const side = -Math.sqrt(r * r - 1.2 * 1.2);
  b.anchor("+", [side, 1.2, 1.6]).anchor("-", [side, -1.2, 1.6]).anchor("top", [0, 0, 23.2]);
  return b.done();
}

/** A two-blade propeller lying flat at its hub. `blur` 0..1 fades the blades into a spinning disc. */
export function propeller(P, opts = {}) {
  const { d = 75, blur = 0, lit = false, cw = true, material = "print-white" } = opts;
  const b = builder(P, opts, opts.name ?? "prop");
  const { F } = b;
  const R = d / 2;
  const blade = (sign) => {
    const chord = (t) => 2.2 + 6 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - 0.55 * t);
    const lead = [];
    const trail = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = sign * (2.2 + t * (R - 2.2));
      const c = chord(t);
      lead.push([x, sign * (cw ? 1 : -1) * c * 0.35]);
      trail.push([x, -sign * (cw ? 1 : -1) * c * 0.65]);
    }
    return G.hullOf([...lead, ...trail.reverse()]);
  };
  const disc = g.circleTop(F, P, 0, 0, R, 1.2, 72);
  if (blur > 0.05) b.raw(`<path class="iso-fill" style="fill:var(--anatomy-lit);fill-opacity:${(0.12 * blur).toFixed(3)}" d="${disc}"/>`).line(disc, { tone: "faint" });
  b.mat(material, () => {
    b.raw(`<g style="opacity:${(1 - 0.7 * blur).toFixed(3)}">`);
    b.sorted([-1, 1].map((sign) => [[sign * R / 2, 0, 0.6], () => b.prism(blade(sign), 0.2, 0.9, { tone: "hi", lit, name: "blade" }, { bevel: 0.15 })]));
    b.raw("</g>");
    b.cyl(0, 0, 2.6, 0, 4.4, { tone: "mid", name: "hub", inner: k.lineSvg(g.arc(F, P, 0, 0, 2.6, 2.2, 24), { tone: "faint" }) }, { steps: 32, bevel: 0.3 });
    b.line(g.circleTop(F, P, 0, 0, 0.5, 4.4, 10), { tone: "lo" });
  });
  b.bound(F.p([-R, -R, 0]), F.p([R, R, 1]));
  return b.done();
}
