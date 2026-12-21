// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * ESP32 boards. Local frame: x along the board (antenna end at -x, USB at +x), y across, z up,
 * the board's top face at z = 0, the origin at its centre. Pins hang below (headers) or are bare
 * pads (`headers: false`). Anchors: `pin:<label>` on the top pad, `tip:<label>` at the pin's end.
 * Sizes and sources: parts/SOURCES.md.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import { builder } from "../core/part.mjs";
import * as g from "../core/geo.mjs";
import { PITCH, chip, headerUnder, hole, ic, led, microUsb, pads, pinMarks, silkBox, tact } from "./common.mjs";

/** DOIT ESP32 DevKit V1, 30 pins. Left column at -y, right at +y, antenna end first. */
export const DEVKIT_V1_PINS = {
  left: ["EN", "VP", "VN", "D34", "D35", "D32", "D33", "D25", "D26", "D27", "D14", "D12", "D13", "GND", "VIN"],
  right: ["D23", "D22", "TX0", "RX0", "D21", "D19", "D18", "D5", "TX2", "RX2", "D4", "D2", "D15", "GND2", "3V3"],
};

const PCB_T = 1.6;

/** The ESP32-WROOM-32 module: its own PCB, the shield can and the printed antenna at -x. */
function wroom(b, x0, y, top, { l = 25.5, w = 18, pcb = 0.8, height = 3.1, antenna = 6.4 } = {}) {
  const { F, P } = b;
  const plan = { x: x0, y: y - w / 2, w: l, d: w, r: 0.3 };
  const ztop = top + pcb;
  b.mat("pcb-black", () => {
    b.box(plan, top, pcb, { tone: "mid", name: "module" }, { steps: 2 });
    const castle = [];
    for (let i = 0; i < 14; i++) castle.push([x0 + antenna + 2 + i * 1.27, y - w / 2 + 0.25, ztop], [x0 + antenna + 2 + i * 1.27, y + w / 2 - 0.25, ztop]);
    b.mat("gold", () => b.dotsAt(castle, { size: 0.42, tone: "hi" }));
    const ax = x0 + 1.2;
    const meander = [];
    for (let i = 0; i <= 7; i++) {
      const yy = y - w / 2 + 2.2 + i * 1.9;
      meander.push([i % 2 ? ax + 3.6 : ax, yy], [i % 2 ? ax : ax + 3.6, yy]);
    }
    b.mat("gold", () => {
      b.line(g.onTop(F, P, meander, ztop + 0.01), { tone: "mid" });
      b.dotsAt([[meander[0][0], meander[0][1], ztop], [meander[meander.length - 1][0], meander[meander.length - 1][1], ztop]], { size: 0.45, tone: "hi" });
    });
  });
  const can = { x: x0 + antenna, y: y - w / 2 + 0.6, w: l - antenna - 0.5, d: w - 1.2, r: 0.4 };
  const canTop = top + height;
  b.mat("tin", () => {
    b.box(can, ztop, canTop - ztop, { tone: "hi", name: "can", inner: k.lineSvg(g.seam(F, P, can, ztop + 0.5, 2), { tone: "faint" }) }, { steps: 2, bevel: 0.35 });
    b.line(g.planLine(F, P, k.insetPlan(can, 1.2), canTop, 2), { tone: "faint" });
    b.line(g.rules(F, P, can.x + 3, can.y + 4, canTop, [10, 7.5, 9, 5], 1.6), { tone: "lo", free: true });
    b.dotsAt([[can.x + can.w - 2.2, can.y + can.d - 2.4, canTop]], { size: 0.6, tone: "mid" });
  });
}

/**
 * opts: { at, rot, name, mask = "pcb-black", headers = true, uart = "cp2102", leds = { power: true, gpio2: false } }
 */
export function esp32DevkitV1(P, opts = {}) {
  const { mask = "pcb-black", headers = true, uart = "cp2102", leds = {} } = opts;
  const b = builder(P, opts, opts.name ?? "devkit");
  const { F } = b;
  const L = 51.8;
  const W = 28.2;
  const rows = 22.86;
  const first = -L / 2 + 9.5;
  const left = DEVKIT_V1_PINS.left.map((name, i) => [first + i * PITCH, -rows / 2, name]);
  const right = DEVKIT_V1_PINS.right.map((name, i) => [first + i * PITCH, rows / 2, name]);
  const all = [...left, ...right];
  if (headers) {
    headerUnder(b, left.map(([x, y]) => [x, y]), { pcb: PCB_T });
    headerUnder(b, right.map(([x, y]) => [x, y]), { pcb: PCB_T });
  }
  const plan = { x: -L / 2, y: -W / 2, w: L, d: W, r: 1 };
  b.mat(mask, () => {
    b.box(plan, -PCB_T, PCB_T, { tone: "mid", name: "pcb", inner: k.lineSvg(g.seam(F, P, plan, -PCB_T / 2, 3), { tone: "faint" }) }, { steps: 3, bevel: 0.3 });
    for (const [x, y] of k.corners({ x: plan.x, y: plan.y, w: L, d: W }, 0).map(([cx, cy]) => [cx + Math.sign(-cx) * 3.95, cy + Math.sign(-cy) * 2.2])) hole(b, x, y, 0, 1.4);
    silkBox(b, { x: -L / 2 + 0.6, y: -9.6, w: 26.7, d: 19.2, r: 0.4 }, 0);
    pinMarks(b, left.map(([x, y]) => [x, y]), 0, 0, 1.2, 1.1);
    pinMarks(b, right.map(([x, y]) => [x, y]), 0, 0, -2.3, 1.1);
  });
  pads(b, all.map(([x, y]) => [x, y]), 0);
  const parts = [];
  parts.push([[-L / 2 + 12.75, 0, 1], () => wroom(b, -L / 2 + 0.1, 0, 0)]);
  parts.push([[L / 2 - 2.5, 0, 1], () => microUsb(b, L / 2 - 0.6, 0, 0)]);
  parts.push([[L / 2 - 4.6, -7.4, 1], () => tact(b, L / 2 - 4.6, -7.4, 0)]);
  parts.push([[L / 2 - 4.6, 7.4, 1], () => tact(b, L / 2 - 4.6, 7.4, 0)]);
  parts.push([[9.5, -5, 1], () => ic(b, 9.5, -5, 0, { w: 6.5, d: 3.5, h: 1.6, n: 3, pitch: 2.3, lead: 1.0, marks: false })]);
  parts.push([[9.5, 4.8, 1], () => (uart === "ch340" ? ic(b, 10, 4.8, 0, { w: 10, d: 3.9, h: 1.5, n: 8, pitch: 1.27, lead: 0.8 }) : ic(b, 9.5, 4.8, 0, { w: 5, d: 5, h: 0.9, n: 7, pitch: 0.5, lead: 0.3, sides: 4 }))]);
  parts.push([[3.2, 8.6, 1], () => led(b, 3.2, 8.6, 0, { color: "red", on: leds.power ?? true })]);
  parts.push([[3.2, -8.6, 1], () => led(b, 3.2, -8.6, 0, { color: "blue", on: leds.gpio2 ?? false })]);
  for (const [x, y, along] of [[3.2, 4.4, "y"], [3.2, -4.2, "y"], [5.4, 0, "x"], [15.8, -2.2, "y"], [16.4, 6.8, "x"], [14.8, -8.8, "x"], [19.5, 0.4, "y"]]) {
    parts.push([[x, y, 0.5], () => chip(b, x, y, 0, { along, mat: along === "y" ? "ceramic" : "black" })]);
  }
  b.sorted(parts);
  for (const [x, y, name] of all) {
    b.anchor(`pin:${name}`, [x, y, 0]);
    b.anchor(`tip:${name}`, [x, y, headers ? -PCB_T - 8.5 : -PCB_T]);
  }
  b.anchor("usb", [L / 2, 0, 1.25]);
  b.anchor("bottom", [0, 0, headers ? -PCB_T - 8.5 : -PCB_T]);
  return b.done();
}

/** LOLIN (WEMOS) S2 Mini: ESP32-S2 on the board, printed antenna at -x, USB-C at +x, 2 x 2 rows of 8 pads. */
export function esp32S2Mini(P, opts = {}) {
  const { mask = "pcb-blue", headers = false, led: on = false } = opts;
  const b = builder(P, opts, opts.name ?? "s2mini");
  const { F } = b;
  const L = 34.3;
  const W = 25.4;
  const xs = Array.from({ length: 8 }, (_, i) => -L / 2 + 9.6 + i * PITCH);
  const rowsY = [-11.43, -8.89, 8.89, 11.43];
  const pins = rowsY.flatMap((y) => xs.map((x) => [x, y]));
  if (headers) for (const y of rowsY) headerUnder(b, xs.map((x) => [x, y]), { pcb: PCB_T });
  const plan = { x: -L / 2, y: -W / 2, w: L, d: W, r: 1.2 };
  b.mat(mask, () => {
    b.box(plan, -PCB_T, PCB_T, { tone: "mid", name: "pcb", inner: k.lineSvg(g.seam(F, P, plan, -PCB_T / 2, 3), { tone: "faint" }) }, { steps: 3, bevel: 0.3 });
    const keep = { x: -L / 2 + 0.8, y: -7.4, w: 7.4, d: 14.8, r: 0.4 };
    silkBox(b, keep, 0, "faint");
    const meander = [];
    for (let i = 0; i <= 6; i++) {
      const yy = keep.y + 1.2 + i * 2.06;
      meander.push([i % 2 ? keep.x + 5.6 : keep.x + 1, yy], [i % 2 ? keep.x + 1 : keep.x + 5.6, yy]);
    }
    b.mat("gold", () => {
      b.line(g.onTop(F, P, meander, 0.01), { tone: "mid" });
      b.dotsAt([[...meander[0], 0], [...meander[meander.length - 1], 0]], { size: 0.45, tone: "hi" });
    });
    hole(b, L / 2 - 3.2, -W / 2 + 3.6, 0, 0.5, { ring: 0.35 });
    hole(b, L / 2 - 3.2, W / 2 - 3.6, 0, 0.5, { ring: 0.35 });
    pinMarks(b, xs.map((x) => [x, -7.6]), 0, 0, 0, 1.0);
    pinMarks(b, xs.map((x) => [x, 6.6]), 0, 0, 0, 1.0);
  });
  pads(b, pins, 0, { r: 0.8, tip: headers ? 0.6 : 0 });
  const parts = [];
  parts.push([[-2, 0, 1], () => ic(b, -2.2, 0, 0, { w: 7, d: 7, h: 0.9, n: 14, pitch: 0.4, lead: 0.25, sides: 4 })]);
  parts.push([[4.2, -4.6, 1], () => b.mat("tin", () => b.box({ x: 2.6, y: -5.85, w: 3.2, d: 2.5, r: 0.2 }, 0, 0.8, { tone: "hi", name: "crystal" }, { steps: 2, bevel: 0.15 }))]);
  parts.push([[L / 2 - 3.4, 0, 1.5], () => usbC(b, L / 2 + 0.6, 0, 0)]);
  parts.push([[8.5, -5.2, 1], () => tact(b, 8.5, -5.2, 0, { w: 3, d: 2, h: 1.2, r: 0.6 })]);
  parts.push([[8.5, 5.2, 1], () => tact(b, 8.5, 5.2, 0, { w: 3, d: 2, h: 1.2, r: 0.6 })]);
  parts.push([[5.6, 0.2, 1], () => ic(b, 5.6, 0.4, 0, { w: 2.9, d: 1.6, h: 1.0, n: 3, pitch: 0.95, lead: 0.45, marks: false })]);
  parts.push([[3.4, 4, 0.5], () => led(b, 3.4, 4.2, 0, { color: "blue", on })]);
  for (const [x, y, along] of [[2.4, 2, "y"], [2.6, -2.2, "x"], [-7.8, 3.8, "x"], [-7.8, -3.8, "x"], [5.8, -2.4, "x"]]) parts.push([[x, y, 0.5], () => chip(b, x, y, 0, { along, mat: "ceramic", l: 1.0, w: 0.5, h: 0.35, cap: 0.2 })]);
  b.sorted(parts);
  pins.forEach(([x, y], i) => b.anchor(`pin:${i}`, [x, y, 0]));
  b.anchor("usb", [L / 2, 0, 1.6]);
  return b.done();
}

/** A USB-C receptacle lying on a board, mouth at local x = mouth facing +x. */
function usbC(b, mouth, y, top, { w = 8.94, l = 7.35, h = 3.2 } = {}) {
  const { F, P } = b;
  const plan = { x: mouth - l, y: y - w / 2, w: l, d: w, r: 1.2 };
  const stadium = [];
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    const half = (w - 2.4) / 2;
    const r = h / 2 - 0.55;
    const c = Math.cos(t);
    stadium.push([mouth + 0.01, y + Math.sign(c) * half + c * r, top + h / 2 + Math.sin(t) * r]);
  }
  b.mat("tin", () => {
    b.box(plan, top, h, { tone: "mid", name: "usbc", inner: k.lineSvg(g.seam(F, P, plan, top + h - 0.6, 6), { tone: "faint" }) }, { steps: 6, bevel: 0.2 });
    b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${g.path(F, P, stadium, true)}"/>`);
    b.line(g.path(F, P, stadium, true), { tone: "hi" });
  });
}
