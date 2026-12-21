// Parts of the Olivaw car's figures that the kit does not have, built like the kit's parts
// (kit/core/part.mjs): local frame in mm, z up, placed by `at` and `rot`. The phone, the printed
// bench cradle for a TT motor and the speed wheel on its shaft, and the printed switch box are this
// project's own; sizes not taken from a datasheet are [measure].
import * as k from "../kit/vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../kit/vendor/anatomy/kit/lathe.mjs";
import { builder } from "../kit/core/part.mjs";
import * as g from "../kit/core/geo.mjs";

const dark = (b, d) => b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${d}"/>`);
const halo = (b, plan) => b.raw(`<path class="iso-halo" d="${k.extrude(g.ringIn(b.F, plan, 6), b.F.at[2], 0.01, b.P).fill}"/>`);

/** A round opening on a face whose outward normal is `n`, centred at local q. */
function mouth(b, q, n, r) {
  const A = G.frameAlong(b.F.p(q), b.F.v(n));
  const d = G.circleOf(A, 0.02, r, b.P, 20);
  dark(b, d);
  b.line(d, { tone: "hi" });
}

/** A phone lying screen up, its top end toward local +x: frame, glass, side keys, earpiece slot. */
export const PHONE = { l: 147, w: 71.5, t: 7.8, r: 9 };

export function phone(P, opts = {}) {
  const b = builder(P, opts, opts.name ?? "phone");
  const { F } = b;
  const { l, w, t, r } = PHONE;
  const plan = { x: -l / 2, y: -w / 2, w: l, d: w, r };
  halo(b, plan);
  b.mat("black-alu", () => {
    b.box(plan, 0, t - 0.7, { tone: "mid", name: "frame", inner: k.lineSvg(g.seam(F, P, plan, (t - 0.7) / 2, 8), { tone: "faint" }) }, { steps: 8, bevel: 1.2 });
    // side keys on the +y edge, drawn on top of the frame's side face
    for (const [x0, len] of [[10, 22], [38, 10]]) b.box({ x: x0, y: w / 2 - 0.2, w: len, d: 0.8, r: 0.3 }, 2.4, 2.4, { tone: "hi", name: "key" }, { steps: 1, record: false });
  });
  b.mat("black", () => {
    const glass = k.insetPlan(plan, 0.9);
    b.box(glass, t - 0.7, 0.7, { tone: "lo", name: "glass" }, { steps: 8, bevel: 0.3 });
    const slot = { x: l / 2 - 5.2, y: -6, w: 1.4, d: 12, r: 0.7 };
    dark(b, g.planLine(F, P, slot, t, 4));
    b.line(g.planLine(F, P, slot, t, 4), { tone: "lo" });
  });
  b.anchor("screen", [0, 0, t]);
  return b.done();
}

/**
 * The app on the phone's screen, its own live item on the glass: the drive stick (ring and knob,
 * pushed toward the phone's top by `stick`, -1..1) and the round E-stop button. `on: false` is the
 * app closed: a dark screen.
 */
export function phoneScreen(P, opts = {}) {
  const { stick = 0, on = true } = opts;
  const b = builder(P, opts, opts.name ?? "screen");
  const { F } = b;
  const { l, w } = PHONE;
  const panel = { x: -l / 2 + 7, y: -w / 2 + 4, w: l - 14, d: w - 8, r: 5 };
  b.mat("black", () => b.box(panel, 0, 0.05, { tone: on ? "mid" : "lo", name: "panel" }, { steps: 6 }));
  if (!on) return b.done();
  const jx = 22;
  b.mat("tin", () => {
    b.line(g.circleTop(F, P, jx, 0, 19, 0.06, 48) + g.circleTop(F, P, jx, 0, 18, 0.06, 48), { tone: "mid" });
    b.line(g.onTop(F, P, [[jx - 18, 0], [jx + 18, 0]], 0.06), { tone: "faint" });
    b.cyl(jx + stick * 11, 0, 7, 0.05, 0.4, { tone: "hi", name: "knob" }, { steps: 32, bevel: 0.1, record: false });
  });
  b.mat("led-red", () => b.cyl(-38, 0, 8, 0.05, 0.4, { tone: "mid", name: "estop" }, { steps: 32, bevel: 0.1, record: false }));
  b.mat("tin", () => {
    b.line(g.rules(F, P, -60, 20, 0.06, [26, 18], 2.2), { tone: "lo", free: true });
    b.line(g.planLine(F, P, { x: l / 2 - 20, y: -w / 2 + 7, w: 9, d: 4, r: 0.6 }, 0.06, 2), { tone: "lo" });
  });
  return b.done();
}

/**
 * A printed bench cradle for a TT gear motor (white PLA+): a block under the gearbox, so the motor's
 * shaft sits `h` mm higher and a wheel turns clear of the bench. Same `at` and `rot` as the motor's
 * local frame; put the motor at z = h.
 */
export function ttCradle(P, opts = {}) {
  const { h = 14, material = "print-white" } = opts;
  const b = builder(P, opts, opts.name ?? "cradle");
  const { F } = b;
  const plan = { x: -37, y: -12.4, w: 41, d: 24.8, r: 2 };
  halo(b, plan);
  b.mat(material, () => {
    b.box(plan, 0, h, { tone: "mid", name: "block", inner: k.lineSvg(g.seam(F, P, plan, 2.4, 6), { tone: "faint" }) }, { steps: 6, bevel: 0.6 });
    const holes = [-33, 0].map((x) => g.circleTop(F, P, x, -10.4 + 0.2, 0.9, h, 14)).join("") + [-33, 0].map((x) => g.circleTop(F, P, x, 10.4 - 0.2, 0.9, h, 14)).join("");
    dark(b, holes);
    b.line(holes, { tone: "lo" });
  });
  return b.done();
}

/**
 * A speed wheel on a motor shaft: printed orange hub with two lips and six holes, a black TPU tyre.
 * Axis along local -x from the inner face at `at`. `angle` turns the face (degrees).
 */
export function speedWheel(P, opts = {}) {
  const { angle = 0, lit = false, r = 22, rim = 19.5, width = 12 } = opts;
  const b = builder(P, opts, opts.name ?? "wheel");
  const a = [-1, 0, 0];
  b.mat("print-orange", () => b.turned([0, 0, 0], a, [[0, rim], [1.2, rim]], { tone: "mid", name: "lip" }));
  b.mat("rubber", () => b.turned([-1.2, 0, 0], a, [[0, r - 1, 1], [0.6, r, 1], [width - 3, r, 1], [width - 2.4, r - 1, 1]], { tone: "mid", name: "tyre" }, {
    inner: (A) => k.lineSvg(G.arcOf(A, (width - 2.4) / 2, r, P), { tone: "faint" }),
  }));
  b.mat("print-orange", () => {
    const f = b.turned([-(width - 1.2), 0, 0], a, [[0, rim], [1.2, rim]], { tone: "hi", lit, name: "face" });
    const F2 = { ...f, o: G.pointOf(f, 1.2, 0, 0) };
    const turn = (deg) => (deg * Math.PI) / 180;
    const holes = Array.from({ length: 6 }, (_, i) => G.circleOf({ ...F2, o: G.pointOf(F2, 0, rim * 0.55, turn(angle + 30 + i * 60)) }, 0.02, rim * 0.16, P, 28)).join("");
    b.mat("black", () => dark(b, holes));
    b.line(holes, { tone: "mid" });
    b.line(G.circleOf(F2, 0.02, rim * 0.28, P, 32) + G.circleOf(F2, 0.02, rim - 2, P, 64), { tone: "lo" });
    const screw = G.pointOf(F2, 0.02, rim * 0.8, turn(angle));
    b.dots([k.iso(screw, P)], { size: (1.1 * k.cameraOf(P).k).toFixed(2), tone: "hi" });
  });
  b.anchor("axle", [0, 0, 0]);
  return b.done();
}

/**
 * A printed box carrying one round rocker switch on top (white PLA+), the leads entering through
 * the -x face and leaving through the +x face. `on` lights the rocker's lamp.
 */
export function switchBox(P, opts = {}) {
  const { on = true, w = 34, d = 26, h = 24 } = opts;
  const b = builder(P, opts, opts.name ?? "switch");
  b.mat("print-white", () => {
    b.box({ x: 0, y: -d / 2, w, d, r: 2 }, 0, h, { tone: "mid", name: "box" }, { steps: 4, bevel: 0.8 });
    mouth(b, [-0.02, 0, h / 2], [-1, 0, 0], 2.2);
    mouth(b, [w + 0.02, 0, h / 2], [1, 0, 0], 2.2);
  });
  b.mat("black", () => {
    b.cyl(w / 2, 0, 11, h, 1.6, { tone: "mid", name: "bezel" }, { steps: 40, bevel: 0.4 });
    b.box({ x: w / 2 - 6.5, y: -4.5, w: 13, d: 9, r: 1 }, h + 1.6, 2.2, { tone: "hi", name: "rocker" }, { steps: 3, bevel: 0.4 });
    b.line(g.onTop(b.F, P, [[w / 2, -4.5], [w / 2, 4.5]], h + 3.8), { tone: "lo" });
  });
  b.mat(on ? "led-red" : "black", () => b.dotsAt([[w / 2 + 3.5, 0, h + 3.8]], { size: 1, tone: "hi" }));
  b.anchor("in", [0, 0, h / 2]).anchor("out", [w, 0, h / 2]);
  return b.done();
}

/**
 * The two brass solder tabs on the back end of a TT motor's can, as drawn on the motor's end face:
 * `at` is the centre of that face, the tabs stand out along local -x (toward the motor's rot 180
 * world -x) 4.5 mm each side of the bearing. Anchors `tab:<i>` on their tops and
 * `face:<i>` on their outer faces, 0 at +y and 1 at -y.
 */
export function motorTabs(P, opts = {}) {
  const b = builder(P, opts, opts.name ?? "tabs");
  b.mat("brass", () => [4.5, -4.5].forEach((y, i) => {
    b.box({ x: -2.5, y: y - 1, w: 2.52, d: 2, r: 0.1 }, 2.2, 2.4, { tone: "hi", name: "tab" }, { steps: 1, bevel: 0.1 });
    b.anchor(`tab:${i}`, [-1.2, y, 4.6]).anchor(`face:${i}`, [-2.5, y, 3.4]);
  }));
  return b.done();
}

/**
 * An axial resistor on a perfboard: a beige body along local +x with its colour bands, the legs bent
 * down into two holes `span` mm apart (local x = 0 and x = span). `bands` are four materials.
 */
export function axialResistor(P, opts = {}) {
  const { span = 10.16, bands = ["wire-brown", "black", "wire-yellow", "gold"], len = 6.3, r = 1.2, lift = 1.2 } = opts;
  const b = builder(P, opts, opts.name ?? "resistor");
  const z = lift + r;
  const x0 = (span - len) / 2;
  b.mat("tin", () => {
    for (const x of [0, span]) b.cyl(x, 0, 0.3, 0, z, { tone: "mid", name: "leg" }, { steps: 10 });
    b.turned([0, 0, z], [1, 0, 0], [[0, 0.3], [x0 + 0.4, 0.3]], { tone: "mid", name: "lead" });
    b.turned([span - x0 - 0.4, 0, z], [1, 0, 0], [[0, 0.3], [x0 + 0.4, 0.3]], { tone: "mid", name: "lead" });
  });
  b.mat("ceramic", () => b.turned([x0, 0, z], [1, 0, 0], [[0, r * 0.8], [0.3, r, 1], [len - 0.3, r, 1], [len, r * 0.8]], { tone: "hi", name: "body" }));
  const A = G.frameAlong(b.F.p([x0, 0, z]), b.F.v([1, 0, 0]));
  // each band: two arcs of its colour round the body
  bands.forEach((mat, i) => {
    const s = 1.1 + i * (i === 3 ? 1.25 : 1.1);
    b.mat(mat, () => b.line(G.arcOf(A, s, r, P) + G.arcOf(A, s + 0.5, r, P), { tone: "mid", width: 0.25 }));
  });
  b.anchor("a", [0, 0, 0]).anchor("b", [span, 0, 0]);
  return b.done();
}
