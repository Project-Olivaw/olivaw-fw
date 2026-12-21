// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Small components and the boards they sit on: SOT-23 (a MOSFET), 0603 chip resistor, SOD-123 diode,
 * a radial electrolytic capacitor, and a perfboard or PCB patch with copper traces. Parts stand on
 * z = 0 (put them on a board by giving `at` the board's top). Sizes: parts/SOURCES.md.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";
import { builder } from "../core/part.mjs";
import * as g from "../core/geo.mjs";
import { PITCH, chip } from "./common.mjs";

/** Pads (copper or tin) under a footprint, flush on the board. */
function landing(b, rects, mat = "tin") {
  b.mat(mat, () => rects.forEach((r) => b.box({ ...r, r: 0.05 }, 0, 0.04, { tone: "lo", crease: "none", name: "land" }, { steps: 1, record: false })));
}

/** SOT-23 (JEDEC TO-236): 2.9 x 1.3 x 1.0 mm body, three gull-wing leads at 0.95 mm pitch. */
export function sot23(P, opts = {}) {
  const { pads = true, mark = true } = opts;
  const b = builder(P, opts, opts.name ?? "sot23");
  const { F } = b;
  const body = { x: -1.45, y: -0.65, w: 2.9, d: 1.3, r: 0.08 };
  const leads = [[-0.95, -1, "g"], [0.95, -1, "s"], [0, 1, "d"]];
  if (pads) landing(b, leads.map(([x, s]) => ({ x: x - 0.5, y: s > 0 ? 0.75 : -1.45, w: 1, d: 0.7 })));
  const draw = leads.map(([x, s, key]) => [[x, s * 0.9, 0], () => {
    b.mat("tin", () => {
      b.box({ x: x - 0.2, y: s > 0 ? 0.65 : -0.85, w: 0.4, d: 0.2, r: 0 }, 0.35, 0.15, { tone: "mid", name: "lead" }, { steps: 1, record: false });
      b.box({ x: x - 0.2, y: s > 0 ? 0.8 : -1.25, w: 0.4, d: 0.45, r: 0.02 }, 0.02, 0.13, { tone: "mid", name: "foot" }, { steps: 1, record: false });
    });
    b.anchor(key, [x, s * 1.05, 0.1]);
  }]);
  const front = draw.filter(([q]) => k.depthOf(F.p(q), P) > k.depthOf(F.p([0, 0, 0]), P));
  b.sorted(draw.filter((d) => !front.includes(d)));
  b.mat("black", () => {
    b.box(body, 0.08, 0.92, { tone: "hi", name: "body" }, { steps: 2, bevel: 0.08 });
    if (mark) b.line(g.rules(F, P, -0.7, -0.15, 1.0, [1.2, 0.8], 0.35), { tone: "lo", free: true });
  });
  b.sorted(front);
  return b.done();
}

/** 0603 chip resistor (1.6 x 0.8 x 0.45 mm) on its two lands. `mat` "black" (resistor) or "ceramic" (capacitor). */
export function r0603(P, opts = {}) {
  const b = builder(P, opts, opts.name ?? "r0603");
  landing(b, [{ x: -1.15, y: -0.45, w: 0.8, d: 0.9 }, { x: 0.35, y: -0.45, w: 0.8, d: 0.9 }]);
  chip(b, 0, 0, 0.04, { l: 1.6, w: 0.8, h: 0.45, cap: 0.3, mat: opts.mat ?? "black" });
  b.shape("extruded", g.ringIn(b.F, { x: -0.8, y: -0.4, w: 1.6, d: 0.8, r: 0 }, 1), b.F.at[2], 0.49, { name: `${b.name}.chip` });
  b.anchor("a", [-0.8, 0, 0.3]).anchor("b", [0.8, 0, 0.3]);
  return b.done();
}

/** SOD-123 diode: 2.7 x 1.6 x 1.15 mm body, flat leads at both ends, a cathode band at +x. */
export function sod123(P, opts = {}) {
  const b = builder(P, opts, opts.name ?? "sod123");
  const { F } = b;
  landing(b, [{ x: -2.1, y: -0.5, w: 0.9, d: 1 }, { x: 1.2, y: -0.5, w: 0.9, d: 1 }]);
  b.mat("tin", () => {
    b.box({ x: -1.85, y: -0.3, w: 0.6, d: 0.6, r: 0.02 }, 0.02, 0.12, { tone: "mid", name: "lead" }, { steps: 1, record: false });
    b.box({ x: 1.25, y: -0.3, w: 0.6, d: 0.6, r: 0.02 }, 0.02, 0.12, { tone: "mid", name: "lead" }, { steps: 1, record: false });
  });
  b.mat("black", () => {
    b.box({ x: -1.35, y: -0.8, w: 2.7, d: 1.6, r: 0.1 }, 0.05, 1.1, { tone: "hi", name: "body" }, { steps: 2, bevel: 0.1 });
  });
  b.mat("ceramic", () => b.box({ x: 0.75, y: -0.8, w: 0.35, d: 1.6, r: 0 }, 1.1, 0.06, { tone: "hi", name: "band" }, { steps: 1, record: false }));
  b.anchor("a", [-1.6, 0, 0.1]).anchor("k", [1.6, 0, 0.1]);
  return b.done();
}

/**
 * A radial electrolytic capacitor drawn into a builder: rubber seal, aluminium can under a printed
 * sleeve with the crimp groove, the scored vent on top and the minus stripe facing `stripe` degrees.
 */
export function electrolytic(b, x, y, top, { d = 6.3, h = 11.2, sleeve = "black", band = "tin", stripe = 200 } = {}) {
  const { P } = b;
  const r = d / 2;
  const profile = [[0, r - 0.35, 1], [0.35, r, 1], [1.3, r], [1.55, r - 0.3], [1.85, r], [h - 0.45, r, 1], [h, r - 0.45, 1]];
  b.mat(sleeve, () => {
    const A = b.turned([x, y, top], [0, 0, 1], profile, { tone: "mid", name: "e-cap" }, {
      inner: (A) => k.lineSvg(G.arcOf(A, 1.55, r - 0.3, P), { tone: "lo" }),
    });
    const V = G.viewOf(P);
    const facing = (t) => G.dot3(G.radialOf(A, t), V) > 0.15;
    const span = Array.from({ length: 7 }, (_, i) => ((stripe - 18 + i * 6) * Math.PI) / 180).filter(facing);
    b.mat(band, () => b.line(span.map((t) => k.pathOf([k.iso(G.pointOf(A, 1.85, r, t), P), k.iso(G.pointOf(A, h - 0.45, r, t), P)])).join(""), { tone: "mid" }));
    b.mat("tin", () => {
      const arm = r - 0.7; // the vent scores run to the vent ring
      const cross = [[[-arm, 0], [arm, 0]], [[0, -arm], [0, arm]]].map(([a, z]) => g.onTop(b.F, P, [[x + a[0], y + a[1]], [x + z[0], y + z[1]]], top + h)).join("");
      b.line(g.circleTop(b.F, P, x, y, r - 0.7, top + h, 32) + cross, { tone: "lo" });
    });
  });
}

/** An electrolytic capacitor as a part on z = 0, with its two legs under it. Anchors `+`, `-`. */
export function capacitor(P, opts = {}) {
  const { d = 6.3, h = 11.2, pitch = 2.5, legs = 3 } = opts;
  const b = builder(P, opts, opts.name ?? "e-cap");
  b.mat("tin", () => b.sorted([-1, 1].map((s) => [[s * pitch / 2, 0, 0], () => b.cyl(s * pitch / 2, 0, 0.25, 0, legs, { tone: "mid", name: "leg" }, { steps: 10 })])));
  electrolytic(b, 0, 0, legs, { d, h, sleeve: opts.sleeve ?? "black" });
  b.anchor("+", [pitch / 2, 0, 0]).anchor("-", [-pitch / 2, 0, 0]);
  return b.done();
}

/**
 * A perfboard (or a PCB patch with `traces`) of nx by ny holes at 2.54 mm, top at z = 0.
 * traces: [[[i, j], [i, j], ...], ...] in hole coordinates, drawn as copper (or tin) strips.
 * Anchors: `h:i,j` on each hole's top.
 */
export function perfboard(P, opts = {}) {
  const { nx = 12, ny = 8, mask = "pcb-white", traces = [], copper = "copper", margin = 1.8, t = 1.6 } = opts;
  const b = builder(P, opts, opts.name ?? "perfboard");
  const { F } = b;
  const w = (nx - 1) * PITCH + 2 * margin;
  const d = (ny - 1) * PITCH + 2 * margin;
  const plan = { x: -w / 2, y: -d / 2, w, d, r: 0.6 };
  const hx = (i) => -w / 2 + margin + i * PITCH;
  const hy = (j) => -d / 2 + margin + j * PITCH;
  b.mat(mask, () => b.box(plan, -t, t, { tone: "mid", name: "board", inner: k.lineSvg(g.seam(F, P, plan, -t / 2, 3), { tone: "faint" }) }, { steps: 3, bevel: 0.25 }));
  const rings = [];
  const bores = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    rings.push(g.circleTop(F, P, hx(i), hy(j), 0.9, 0.01, 14));
    bores.push(g.circleTop(F, P, hx(i), hy(j), 0.5, 0.02, 12));
    b.anchor(`h:${i},${j}`, [hx(i), hy(j), 0]);
  }
  b.mat(copper, () => {
    b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-1)" d="${rings.join("")}"/>`);
    b.line(rings.join(""), { tone: "lo" });
    for (const route of traces) {
      const pts = route.map(([i, j]) => [hx(i), hy(j)]);
      b.line(g.onTop(F, P, pts, 0.03), { tone: "mid", width: 0.9 });
    }
  });
  b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${bores.join("")}"/>`);
  b.line(bores.join(""), { tone: "mid" });
  return b.done();
}
