// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Things a person turns or presses: a 9 mm rotary potentiometer standing shaft up with its three
 * legs, and a knurled knob that sits on it (a separate part, so a live item can turn it), and a
 * motor test stand. Sizes: parts/SOURCES.md.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";
import { builder } from "../core/part.mjs";
import * as g from "../core/geo.mjs";

const RAD = Math.PI / 180;

/**
 * A 9 mm rotary potentiometer (RK09 class) standing on z = 0: metal-cased body, threaded bushing and
 * shaft. Its legs leave the front face (local -y). Anchors: `pin:0..2` (on top of each leg, for a wire soldered from above), `shaft`.
 */
export function potentiometer(P, opts = {}) {
  const b = builder(P, opts, opts.name ?? "pot");
  const { F } = b;
  const body = { x: -4.9, y: -4.75, w: 9.8, d: 9.5, r: 0.4 };
  const legs = [-2.5, 0, 2.5];
  b.mat("tin", () => b.sorted(legs.map((x) => [[x, -6.5, 0.4], () => b.box({ x: x - 0.4, y: -8.5, w: 0.8, d: 3.8, r: 0 }, 0, 0.4, { tone: "mid", name: "leg" }, { steps: 1 })])));
  b.mat("black", () => b.box(body, 0, 5, { tone: "mid", name: "base" }, { steps: 2, bevel: 0.3 }));
  b.mat("steel", () => {
    b.box(k.insetPlan(body, 0.2), 5, 1.5, { tone: "hi", name: "case", inner: k.lineSvg(g.seam(F, P, k.insetPlan(body, 0.2), 5.75, 2), { tone: "faint" }) }, { steps: 2, bevel: 0.2 });
    b.dotsAt([[-3.6, -3.4, 6.5], [3.6, 3.4, 6.5]], { size: 0.35, tone: "mid" });
    b.cyl(0, 0, 3.5, 6.5, 5, { tone: "mid", name: "bushing", inner: k.lineSvg([7.5, 8.5, 9.5, 10.5].map((z) => g.arc(F, P, 0, 0, 3.5, z, 28)).join(""), { tone: "lo" }) }, { steps: 36, bevel: 0.2 });
  });
  b.mat("tin", () => b.cyl(0, 0, 3, 11.5, 2, { tone: "hi", name: "shaft" }, { steps: 32 }));
  legs.forEach((x, i) => b.anchor(`pin:${i}`, [x, -7.4, 0.4]));
  b.anchor("shaft", [0, 0, 13.5]);
  return b.done();
}

/** A knurled knob on a shaft top at local (0, 0, 0), its index line pointing `angle` degrees. */
export function knob(P, opts = {}) {
  const { angle = 0, r = 7, h = 8, lit = true, material = "black" } = opts;
  const b = builder(P, opts, opts.name ?? "knob");
  const { F } = b;
  const A = G.frameAlong(F.p([0, 0, 0]), [0, 0, 1]);
  b.mat(material, () => {
    b.turned([0, 0, 0], [0, 0, 1], [[0, r], [h - 1.2, r, 1], [h - 0.4, r - 0.6, 1], [h, r - 1.4, 1]], { tone: "mid", name: "knob", inner: () => k.lineSvg(G.ribsOf(A, 0.4, h - 1.4, r, 40, P, { phase: angle * RAD, seams: true }), { tone: "lo" }) });
    b.line(g.circleTop(F, P, 0, 0, r - 2.4, h, 32), { tone: "lo" });
  });
  const c = Math.cos(angle * RAD);
  const s = Math.sin(angle * RAD);
  b.line(g.onTop(F, P, [[c * 1.2, s * 1.2], [c * (r - 2.4), s * (r - 2.4)]], h), { tone: lit ? "lit" : "hi" });
  b.dotsAt([[c * 1.2, s * 1.2, h]], { size: 0.45, tone: lit ? "lit" : "hi" });
  return b.done();
}

/**
 * A printed motor test stand: a base plate with two screw holes, a column, and a cradle ring the
 * motor stands in. `top` is where the motor's bottom sits. Anchor `seat`.
 */
export function motorStand(P, opts = {}) {
  const { top = 12, r = 6, material = "print-white" } = opts;
  const b = builder(P, opts, opts.name ?? "stand");
  const { F } = b;
  const base = { x: -11, y: -9, w: 22, d: 18, r: 2 };
  b.raw(`<path class="iso-halo" d="${k.extrude(g.ringIn(F, base, 6), F.at[2], 0.01, P).fill}"/>`);
  b.mat(material, () => {
    b.box(base, 0, 2.4, { tone: "mid", name: "base" }, { steps: 6, bevel: 0.5 });
    for (const x of [-7.5, 7.5]) {
      const hole = g.circleTop(F, P, x, 0, 1.6, 2.4, 16);
      b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${hole}"/>`).line(hole, { tone: "lo" });
    }
    b.turned([0, 0, 2.4], [0, 0, 1], [[0, r + 1.5], [1.2, r, 1], [top - 2.4 - 1, r, 1], [top - 2.4, r + 0.2]], { tone: "hi", name: "column", inner: (A) => k.lineSvg(G.arcOf(A, (top - 2.4) / 2, r, P), { tone: "faint" }) });
    b.line(g.circleTop(F, P, 0, 0, r - 1.5, top, 28), { tone: "lo" });
  });
  b.anchor("seat", [0, 0, top]);
  return b.done();
}
