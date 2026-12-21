// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Wire-to-board and power connectors, and routes for the wires between them.
 * A plug lies with its mating axis along local +x (mating face at x = 0, body toward -x, wires
 * leaving at the back); it stands on z = 0. Anchors: `wire:<i>` at the back where wire i enters,
 * `mate` at the mating face. Sizes: parts/SOURCES.md.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import { builder } from "../core/part.mjs";
import * as g from "../core/geo.mjs";

const at = (A, s, x, y) => [0, 1, 2].map((i) => A.o[i] + A.a[i] * s + A.u[i] * x + A.v[i] * y);
const rect = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];

/** The face of a bar at s: a closed outline through cross-section points. */
const faceAt = (A, P, s, poly) => k.pathOf(poly.map(([x, y]) => k.iso(at(A, s, x, y), P)), true);

/**
 * A JST crimp housing (PH 2.0 or XH 2.5) on the end of a lead. `series` "ph" or "xh", `pins` ways.
 * Draws the housing with its locking ramp, the contact windows on the mating face and the ribs on top.
 */
export function jstPlug(P, opts = {}) {
  const { series = "ph", pins = 2 } = opts;
  const pitch = series === "xh" ? 2.5 : 2.0;
  const across = series === "xh" ? pitch * (pins - 1) + 4.9 : pitch * (pins - 1) + 3.8;
  const tall = series === "xh" ? 5.75 : 4.5;
  const long = series === "xh" ? 9.8 : 6.0;
  const b = builder(P, opts, opts.name ?? `jst-${series}`);
  const { F } = b;
  const o = [0, 0, 0];
  const ys = Array.from({ length: pins }, (_, i) => -((pins - 1) * pitch) / 2 + i * pitch);
  b.mat(opts.material ?? "ivory", () => {
    b.bar(o, [-1, 0, 0], rect(across, tall), 0, long, { tone: "hi", name: "housing" }, {
      inner: (A) => k.lineSvg(ys.slice(1).map((y) => k.pathOf([k.iso(at(A, 0, -y + pitch / 2, tall), P), k.iso(at(A, long, -y + pitch / 2, tall), P)])).join(""), { tone: "faint" }),
    });
    const ramp = [[-across * 0.3, tall], [across * 0.3, tall], [across * 0.22, tall + 0.9], [-across * 0.22, tall + 0.9]];
    b.bar([-long * 0.35, 0, 0], [-1, 0, 0], ramp, 0, long * 0.4, { tone: "mid", name: "ramp" }, { record: false });
    const win = ys.map((y) => {
      const s = 0.4;
      return [[-y - s, tall * 0.35], [-y + s, tall * 0.35], [-y + s, tall * 0.35 + 2 * s], [-y - s, tall * 0.35 + 2 * s]];
    });
    const A0 = g.axis(F, o, [-1, 0, 0]);
    b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${win.map((w) => faceAt(A0, P, 0, w)).join("")}"/>`);
    b.line(win.map((w) => faceAt(A0, P, 0, w)).join(""), { tone: "mid" });
  });
  ys.forEach((y, i) => b.anchor(`wire:${i}`, [-long, y, tall / 2]).anchor(`pin:${i}`, [0, y, tall / 2]));
  b.anchor("mate", [0, 0, tall / 2]);
  return b.done();
}

/** A top-entry JST header on a board (B2B-PH / B2B-XH style): a walled shroud with the pins inside. */
export function jstHeader(P, opts = {}) {
  const { series = "ph", pins = 2 } = opts;
  const pitch = series === "xh" ? 2.5 : 2.0;
  const across = series === "xh" ? pitch * (pins - 1) + 4.9 : pitch * (pins - 1) + 3.9;
  const deep = series === "xh" ? 5.75 : 4.5;
  const h = series === "xh" ? 7.0 : 6.0;
  const b = builder(P, opts, opts.name ?? `header-${series}`);
  const { F } = b;
  const plan = { x: -across / 2, y: -deep / 2, w: across, d: deep, r: 0.2 };
  const well = k.insetPlan(plan, 0.6);
  b.mat(opts.material ?? "ivory", () => {
    b.box(plan, 0, h, { tone: "mid", name: "shroud" }, { steps: 1, bevel: 0.15 });
    b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${g.planLine(F, P, well, h, 1)}"/>`);
    b.line(g.planLine(F, P, well, h, 1), { tone: "hi" });
    b.line(g.onTop(F, P, [[-across / 2 + 0.6, deep / 2 - 0.6], [-across / 2 + 0.6, -deep / 2 + 0.6]], h + 0.01), { tone: "lo" });
  });
  const xs = Array.from({ length: pins }, (_, i) => -((pins - 1) * pitch) / 2 + i * pitch);
  b.mat("gold", () => b.dotsAt(xs.map((x) => [x, 0, h]), { size: 0.32, tone: "hi" }));
  xs.forEach((x, i) => b.anchor(`pin:${i}`, [x, 0, h]));
  return b.done();
}

/**
 * An XT60 connector: the yellow D-shaped body (two chamfered corners mark the polarity), two
 * gold contacts, solder cups at the back. `gender` "male" (pins) or "female" (sockets).
 * Anchors: `wire+`, `wire-` at the back of the cups, `mate`.
 */
export function xt60(P, opts = {}) {
  const { gender = "male" } = opts;
  const W = 15.5;
  const H = 8.1;
  const L = 16;
  const spacing = 7.2;
  const c = 2.2;
  const b = builder(P, opts, opts.name ?? `xt60-${gender}`);
  const { F } = b;
  const d = [[-W / 2, 0], [W / 2 - c, 0], [W / 2, c], [W / 2, H - c], [W / 2 - c, H], [-W / 2, H]];
  const cups = [-spacing / 2, spacing / 2];
  b.mat("brass", () => {
    for (const y of cups) b.turned([-L, y, H / 2], [-1, 0, 0], [[0, 1.9], [3.5, 1.9], [3.5, 1.4]], { tone: "mid", name: "cup" }, { record: true });
  });
  b.mat("yellow", () => {
    const A = b.bar([0, 0, 0], [-1, 0, 0], d, 0, L, { tone: "hi", name: "body" }, {
      inner: (A) => k.lineSvg(k.pathOf([k.iso(at(A, L * 0.42, -W / 2, H), P), k.iso(at(A, L * 0.42, W / 2 - c, H), P), k.iso(at(A, L * 0.42, W / 2, H - c), P)]), { tone: "faint" }),
    });
    for (const y of cups) {
      const ring = Array.from({ length: 24 }, (_, i) => [-y + Math.cos((i / 24) * Math.PI * 2) * 2.4, H / 2 + Math.sin((i / 24) * Math.PI * 2) * 2.4]);
      b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${faceAt(A, P, 0, ring)}"/>`);
      b.line(faceAt(A, P, 0, ring), { tone: "mid" });
    }
  });
  b.mat("gold", () => {
    for (const y of cups) {
      if (gender === "male") b.turned([0, y, H / 2], [1, 0, 0], [[-1, 1.75], [5, 1.75, 1], [5.6, 1.2, 1]], { tone: "hi", name: "pin" });
      else b.turned([0.01, y, H / 2], [1, 0, 0], [[0, 1.0], [0.05, 1.0]], { tone: "lo", name: "socket" }, { record: false });
    }
  });
  b.anchor("wire+", [-L - 3.5, spacing / 2, H / 2]).anchor("wire-", [-L - 3.5, -spacing / 2, H / 2]).anchor("mate", [0, 0, H / 2]);
  return b.done();
}

/**
 * A wire route between two terminals: leave `a` along its surface normal `na` for `out` mm (or [atA, atB]) (a wire
 * must leave a pad or a cup square to it, or it reads as lying in the surface), rise to `lift` above
 * the higher of the two (`rise: false` climbs on the diagonal instead), cross over, and come down
 * into `b` along `nb`. Points for `sc.cable`.
 */
export function leadOf(a, na, b, nb, { out = 3, lift = 5, via = [], rise = true } = {}) {
  const step = (p, n, s) => [p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s];
  const [outA, outB] = Array.isArray(out) ? out : [out, out];
  const a1 = step(a, na, outA);
  const b1 = step(b, nb, outB);
  const top = Math.max(a1[2], b1[2]) + lift;
  const pts = [a, a1, ...(rise ? [[a1[0], a1[1], top]] : []), ...via, [b1[0], b1[1], top], b1, b];
  return pts.filter((p, i) => {
    if (i === 0 || i === pts.length - 1) return true;
    const [u, v] = [pts[i - 1], pts[i + 1]];
    const d1 = [p[0] - u[0], p[1] - u[1], p[2] - u[2]];
    const d2 = [v[0] - p[0], v[1] - p[1], v[2] - p[2]];
    const cross = Math.hypot(d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]);
    return Math.hypot(...d1) > 1e-6 && cross > 1e-6;
  });
}
