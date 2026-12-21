// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Hobby servos: an MG90S-class micro servo and an STS3215-class serial bus servo, and their horns.
 * The body stands on z = 0 with its length along local x and the output shaft toward +x. The horn
 * is part of the body by default; for a horn that moves, draw the body with `horn: false` and the
 * horn as its own live item with `servoHorn(P, { at: <the body's shaft anchor>, angle })`.
 * Anchors: `shaft` (top of the spline), `cable` or `bus:<i>` (where leads leave). Sizes: parts/SOURCES.md.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";
import { builder } from "../core/part.mjs";
import * as g from "../core/geo.mjs";

const RAD = Math.PI / 180;
const dark = (b, d) => b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${d}"/>`);

/**
 * A horn on a spline at local (0, 0, 0), turned `angle` degrees about z (0 = along +x).
 * kind "arm" (one arm), "cross" (four), or "disc" (round metal horn with four holes).
 * `lit` makes it the figure's one accent.
 */
export function servoHorn(P, opts = {}) {
  const { kind = "arm", angle = 0, reach = 14, hub = 3.5, t = 1.6, material = "ivory", lit = false } = opts;
  const b = builder(P, opts, opts.name ?? "horn");
  const { F } = b;
  const at = (a, r) => [Math.cos((a + angle) * RAD) * r, Math.sin((a + angle) * RAD) * r];
  if (kind === "disc") {
    const r = opts.r ?? 10;
    b.mat(material === "ivory" ? "steel" : material, () => {
      b.cyl(0, 0, r, 0, t, { tone: "hi", lit, name: "disc", inner: k.lineSvg(g.arc(F, P, 0, 0, r, t * 0.5, 48), { tone: "faint" }) }, { steps: 64, bevel: 0.3 });
      const holes = [0, 90, 180, 270].map((a) => g.circleTop(F, P, ...at(a + 45, r * 0.7), 0.8, t, 14)).join("");
      dark(b, holes);
      b.line(holes + g.circleTop(F, P, 0, 0, r * 0.32, t, 28), { tone: "lo" });
      b.line(g.onTop(F, P, [at(0, r * 0.32), at(0, r * 0.94)], t), { tone: lit ? "hi" : "lit" });
    });
    screwHead(b, 0, 0, t, 1.3);
    b.anchor("tip", [...at(0, r * 0.94), t]);
    return b.done();
  }
  const arms = kind === "cross" ? [0, 90, 180, 270] : [0];
  const lengthOf = (a) => (kind === "cross" && a % 180 ? reach * 0.72 : reach);
  b.mat(material, () => {
    b.sorted(arms.map((a) => [[...at(a, lengthOf(a) * 0.5), 0], () => {
      const len = lengthOf(a);
      const c = Math.cos((a + angle) * RAD);
      const s = Math.sin((a + angle) * RAD);
      const local = G.stadium(hub * 0.9, 1.5, len, 20).map(([x, y]) => [c * x - s * y, s * x + c * y]);
      b.prism(local, 0, t, { tone: "hi", lit: lit && a === 0, name: "arm" }, { bevel: 0.2 });
      const holes = [len, len - 2.2, len - 4.4, len - 6.6].filter((d) => d > hub + 1.5).map((d) => g.circleTop(F, P, c * d, s * d, 0.45, t, 10)).join("");
      dark(b, holes);
      b.line(holes, { tone: "lo" });
    }]));
    b.cyl(0, 0, hub, t, 1.4, { tone: "mid", name: "hub" }, { steps: 32, bevel: 0.2 });
  });
  screwHead(b, 0, 0, t + 1.4, 1.1);
  b.anchor("tip", [...at(0, reach), t]);
  return b.done();
}

/** A small pan-head screw seen from above: a low dome and its cross recess as a closed outline. */
function screwHead(b, x, y, top, r) {
  const { F, P } = b;
  b.mat("steel", () => {
    b.cyl(x, y, r, top, r * 0.5, { tone: "hi", name: "screw" }, { steps: 20, bevel: r * 0.2, record: false });
    const [a, w] = [r * 0.62, r * 0.16];
    const plus = [[w, w], [a, w], [a, -w], [w, -w], [w, -a], [-w, -a], [-w, -w], [-a, -w], [-a, w], [-w, w], [-w, a], [w, a]].map(([u, v]) => [x + u, y + v]);
    const d = g.onTop(F, P, plus, top + r * 0.5, true);
    b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${d}"/>`).line(d, { tone: "lo" });
  });
}

/** MG90S-class micro servo: 22.8 x 12.2 mm case, ears with mounting holes, gear boss and spline. */
export function servoMg90s(P, opts = {}) {
  const { horn = true, angle = 0, material = "black", hornKind = "arm", lit = false } = opts;
  const b = builder(P, opts, opts.name ?? "mg90s");
  const { F } = b;
  const L = 22.8;
  const W = 12.2;
  const plan = { x: -L / 2, y: -W / 2, w: L, d: W, r: 0.6 };
  const shaftX = L / 2 - 6.1;
  b.mat(material, () => {
    b.box(plan, 0, 2.5, { tone: "mid", name: "bottom" }, { steps: 3, bevel: 0.5 });
    b.box(k.insetPlan(plan, 0.15), 2.5, 13.9, { tone: "hi", name: "middle" }, { steps: 3, bevel: 0.3 });
    b.box({ x: -16, y: -W / 2, w: 32, d: W, r: 0.6 }, 16.4, 2.5, { tone: "mid", name: "ears" }, { steps: 3, bevel: 0.4 });
    for (const x of [-13.9, 13.9]) {
      const slot = g.circleTop(F, P, x, 0, 1, 18.9, 16);
      dark(b, slot);
      b.line(slot, { tone: "lo" });
    }
    b.box(plan, 18.9, 3.8, { tone: "mid", name: "top" }, { steps: 3, bevel: 0.5 });
    b.line(g.rules(F, P, -L / 2 + 2, -2.4, 22.7, [8, 5.5], 2), { tone: "lo", free: true });
    b.sorted([
      [[shaftX - 5.4, 0, 22.7], () => b.cyl(shaftX - 5.4, 0, 2.6, 22.7, 1.4, { tone: "mid", name: "boss-small" }, { steps: 28, bevel: 0.2 })],
      [[shaftX, 0, 22.7], () => b.cyl(shaftX, 0, 5.9, 22.7, 3.6, { tone: "hi", name: "boss", inner: k.lineSvg(g.arc(F, P, shaftX, 0, 5.9, 24.2, 40), { tone: "faint" }) }, { steps: 48, bevel: 0.35 })],
    ]);
  });
  const spline = G.frameAlong(F.p([shaftX, 0, 26.3]), [0, 0, 1]);
  b.mat("brass", () => b.cyl(shaftX, 0, 2.4, 26.3, 2.2, { tone: "hi", name: "spline", inner: k.lineSvg(G.ribsOf(spline, 0.25, 1.95, 2.4, 20, P, { seams: true }), { tone: "lo" }) }, { steps: 32 }));
  if (horn) b.add(servoHorn(P, { at: F.p([shaftX, 0, 28.5]), rot: F.rot, angle, kind: hornKind, lit, name: `${b.name}-horn` }));
  b.anchor("shaft", [shaftX, 0, 28.5]).anchor("cable", [-L / 2 + 0.15, 0, 5]);
  return b.done();
}

/** STS3215-class bus servo: 45.2 x 24.7 x 35 mm case, two daisy-chain sockets, a round metal horn. */
export function servoSts3215(P, opts = {}) {
  const { horn = true, angle = 0, material = "black", lit = false } = opts;
  const b = builder(P, opts, opts.name ?? "sts3215");
  const { F } = b;
  const L = 45.2;
  const W = 24.7;
  const plan = { x: -L / 2, y: -W / 2, w: L, d: W, r: 2.2 };
  const shaftX = L / 2 - 12.35;
  const back = -L / 2;
  const sockets = () => b.mat("ivory", () => {
    for (const y of [-6.2, 6.2]) {
      b.box({ x: back - 0.95, y: y - 4, w: 1.2, d: 8, r: 0.2 }, 9, 5, { tone: "mid", name: "socket" }, { steps: 1, bevel: 0.15 });
      const mouth = [[back - 0.96, y - 3.2, 9.8], [back - 0.96, y + 3.2, 9.8], [back - 0.96, y + 3.2, 13.2], [back - 0.96, y - 3.2, 13.2]];
      b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${g.path(F, P, mouth, true)}"/>`).line(g.path(F, P, mouth, true), { tone: "mid" });
      b.dotsAt([-2, 0, 2].map((d) => [back - 0.97, y + d, 11.5]), { size: 0.35, tone: "hi" });
    }
  });
  const body = () => b.mat(material, () => {
    b.box(plan, 0, 3, { tone: "mid", name: "bottom" }, { steps: 4, bevel: 0.8 });
    b.box(k.insetPlan(plan, 0.25), 3, 28.2, { tone: "hi", name: "case" }, { steps: 4, bevel: 0.4 });
    b.box(plan, 31.2, 3.8, { tone: "mid", name: "top" }, { steps: 4, bevel: 0.8 });
    const screws = k.corners(plan, 2.6);
    dark(b, screws.map(([x, y]) => g.circleTop(F, P, x, y, 1.1, 35, 14)).join(""));
    b.dotsAt(screws.map(([x, y]) => [x, y, 35]), { size: 0.45, tone: "mid" });
    b.line(g.rules(F, P, -L / 2 + 5, -6, 35, [14, 10, 12], 2.4), { tone: "lo", free: true });
    b.cyl(shaftX, 0, 9.5, 35, 1.2, { tone: "mid", name: "boss" }, { steps: 56, bevel: 0.3 });
  });
  b.sorted([[[back - 0.6, 0, 11], sockets], [[0, 0, 11], body]]);
  b.mat("steel", () => b.cyl(shaftX, 0, 2.6, 36.2, 1.2, { tone: "hi", name: "spline" }, { steps: 32 }));
  if (horn) b.add(servoHorn(P, { at: F.p([shaftX, 0, 37.4]), rot: F.rot, angle, kind: "disc", r: 10, t: 2.5, lit, name: `${b.name}-horn` }));
  b.anchor("shaft", [shaftX, 0, 37.4]).anchor("bus:0", [back, -6.2, 11.5]).anchor("bus:1", [back, 6.2, 11.5]);
  return b.done();
}
