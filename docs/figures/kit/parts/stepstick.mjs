// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
// A TMC2209 step-stick on two female headers. Sizes from kit/cad/SOURCES.md: 15.24 x 20.32 mm,
// rows 12.7 mm apart; the heat sink is [measure]. Local frame: z = 0 on the surface the part stands on.
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import { builder } from "../core/part.mjs";
import * as g from "../core/geo.mjs";
import { PITCH, chip, pads, pinMarks, silkBox } from "./common.mjs";

const PCB_T = 1.6;
export const TMC_LEFT = ["EN", "MS1", "MS2", "UART", "PDN", "CLK", "STEP", "DIR"];
export const TMC_RIGHT = ["VM", "GND", "2B", "2A", "1A", "1B", "VDD", "GND2"];

/** Female header strips of `n` ways along y at local x = each of `xs`, `h` tall, on z = 0. */
function femaleHeaders(b, xs, n, h) {
  const { F, P } = b;
  const len = n * PITCH;
  b.sorted(xs.map((x) => [[x, 0, h / 2], () => b.mat("black", () => {
    const plan = { x: x - PITCH / 2, y: -len / 2, w: PITCH, d: len, r: 0.15 };
    const joints = Array.from({ length: n - 1 }, (_, i) => -len / 2 + (i + 1) * PITCH);
    const side = x > 0 ? x + PITCH / 2 : x - PITCH / 2;
    b.box(plan, 0, h, { tone: "mid", name: "socket", inner: k.lineSvg(joints.map((y) => g.path(F, P, [[side, y, 0], [side, y, h], [x + (x > 0 ? -1 : 1) * PITCH / 2, y, h]])).join(""), { tone: "lo" }) }, { steps: 1 });
  })]));
}

/**
 * TMC2209 module on female headers 8.5 mm tall. Rows along local y; pin 1 (EN, VM) at -y.
 * opts: { at, rot, headers = 8.5 }. Anchors: `pin:<label>` on the module's pads, `foot:<label>`
 * where the header row meets the board under that pin.
 */
export function tmc2209(P, opts = {}) {
  const { headers = 8.5 } = opts;
  const b = builder(P, opts, opts.name ?? "tmc2209");
  const { F } = b;
  const W = 15.24;
  const L = 20.32;
  const rx = 6.35;
  const ys = Array.from({ length: 8 }, (_, i) => -L / 2 + PITCH / 2 + i * PITCH);
  femaleHeaders(b, [-rx, rx], 8, headers);
  const top = headers + PCB_T;
  b.mat("tin", () => b.sorted([-rx, rx].flatMap((x) => ys.map((y) => [[x, y, headers - 2.5], () => b.box({ x: x - 0.32, y: y - 0.32, w: 0.64, d: 0.64, r: 0.05 }, headers - 2.5, 2.5, { tone: "mid", name: "pin" }, { steps: 1, record: false })]))));
  const plan = { x: -W / 2, y: -L / 2, w: W, d: L, r: 0.5 };
  b.mat("pcb-black", () => {
    b.box(plan, headers, PCB_T, { tone: "mid", name: "pcb", inner: k.lineSvg(g.seam(F, P, plan, headers + PCB_T / 2, 3), { tone: "faint" }) }, { steps: 3, bevel: 0.25 });
    silkBox(b, { x: -3.6, y: -5.4, w: 7.2, d: 9.6, r: 0.3 }, top);
    pinMarks(b, ys.map((y) => [-rx, y]), top, 1.3, 0, 1.0);
    pinMarks(b, ys.map((y) => [rx, y]), top, -2.3, 0, 1.0);
  });
  pads(b, [...ys.map((y) => [-rx, y]), ...ys.map((y) => [rx, y])], top, { r: 0.75, tip: 0.5 });
  const parts = [];
  // the heat sink over the chip: a base and seven fins along y
  parts.push([[0, -0.6, top + 4], () => b.mat("steel", () => {
    b.box({ x: -4.5, y: -5.1, w: 9, d: 9, r: 0.3 }, top, 1.4, { tone: "mid", name: "sink-base" }, { steps: 1, bevel: 0.1 });
    b.sorted(Array.from({ length: 7 }, (_, i) => {
      const fx = -4.1 + i * 1.37;
      return [[fx, -0.6, top + 4], () => b.box({ x: fx - 0.3, y: -5.1, w: 0.6, d: 9, r: 0.05 }, top + 1.4, 6.6, { tone: "hi", name: "fin" }, { steps: 1, record: i === 3 })];
    }));
  })]);
  // the current trimmer at the +y end, between the rows
  parts.push([[0, 7.2, top + 1], () => {
    b.mat("ivory", () => b.box({ x: -1.7, y: 5.6, w: 3.4, d: 3.4, r: 0.4 }, top, 1.2, { tone: "mid", name: "trimmer" }, { steps: 2, bevel: 0.15 }));
    b.mat("steel", () => {
      b.cyl(0, 7.3, 1.2, top + 1.2, 0.6, { tone: "hi", name: "wiper" }, { steps: 20, record: false });
      b.line(g.onTop(F, P, [[-0.8, 7.3], [0.8, 7.3]], top + 1.8) + g.onTop(F, P, [[0, 6.5], [0, 8.1]], top + 1.8), { tone: "lo" });
    });
  }]);
  for (const [x, y, along] of [[-3.2, 6.6, "y"], [3.2, 6.6, "y"], [-3.2, -8.4, "x"], [3.2, -8.4, "x"]]) parts.push([[x, y, top], () => chip(b, x, y, top, { along, mat: "ceramic" })]);
  b.sorted(parts);
  TMC_LEFT.forEach((name, i) => b.anchor(`pin:${name}`, [-rx, ys[i], top]).anchor(`foot:${name}`, [-rx - PITCH / 2, ys[i], 0]));
  TMC_RIGHT.forEach((name, i) => b.anchor(`pin:${name}`, [rx, ys[i], top]).anchor(`foot:${name}`, [rx + PITCH / 2, ys[i], 0]));
  return b.done();
}
