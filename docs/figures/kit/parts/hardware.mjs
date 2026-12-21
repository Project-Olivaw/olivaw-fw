// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Fasteners and bearings, along any axis. `axis` is the local direction the part points: for a
 * screw, from the head toward the tip (default [0, 0, -1], driven down); for an insert or a bearing,
 * its own axis (default up). `at` is the head's underside, the insert's top or the bearing's face
 * centre. The screw colours of the manual's hardware kit can be given as `material`.
 * Sizes: parts/SOURCES.md.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";
import { builder } from "../core/part.mjs";

const hexagon = (F, s, af, P, turn = 0) => {
  const r = af / Math.sqrt(3);
  return k.pathOf(Array.from({ length: 6 }, (_, i) => k.iso(G.pointOf(F, s, r, turn + (i * Math.PI) / 3), P)), true);
};
const dark = (b, d) => b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-0)" d="${d}"/>`);

/** Thread crests: arcs every `pitch` along a shank from s0 to s1. */
const threads = (F, s0, s1, r, pitch, P) => {
  const out = [];
  for (let s = s0 + pitch / 2; s < s1 - 0.1; s += pitch) out.push(G.arcOf(F, s, r, P));
  return out.join("");
};

/**
 * A metric screw. head "socket" (ISO 4762), "button" (ISO 7380) or "pan"; `length` under the head;
 * `shown` how much of the shank is drawn (the rest is inside the part it holds).
 */
export function screw(P, opts = {}) {
  const { d = 3, length = 10, head = "socket", shown = length, material = "black", axis = [0, 0, -1], lit = false } = opts;
  const b = builder(P, opts, opts.name ?? `m${d}x${length}`);
  const r = d / 2;
  const H = head === "socket" ? { r: d * 0.92, h: d, key: d * 0.83 } : head === "button" ? { r: 2.85, h: 1.65, key: 2 } : { r: d, h: d * 0.6, key: 0 };
  const up = axis.map((v) => -v);
  b.mat(material, () => {
    if (shown > 0) {
      b.turned([0, 0, 0], axis, [[0, r * 0.82], [shown - 0.3, r * 0.82, 1], [shown, r * 0.6, 1]], { tone: "mid", name: "shank", inner: (A) => k.lineSvg(threads(A, 0.4, shown - 0.3, r, d === 3 ? 0.5 : d * 0.17, P), { tone: "lo" }) });
    }
    const profile = head === "socket"
      ? [[0, H.r], [H.h - 0.3, H.r, 1], [H.h, H.r - 0.3, 1]]
      : [[0, H.r], [H.h * 0.3, H.r, 1], [H.h * 0.75, H.r * 0.8, 1], [H.h, H.r * 0.55, 1]];
    const A = b.turned([0, 0, 0], up, profile, { tone: "hi", lit, name: "head", inner: (A) => (head === "socket" ? k.lineSvg(G.ribsOf(A, 0.25, H.h - 0.5, H.r, 36, P, { seams: true }), { tone: "lo" }) : "") });
    if (H.key) {
      const key = hexagon(A, H.h, H.key, P);
      dark(b, key);
      b.line(key, { tone: "mid" });
    } else {
      b.line([0, Math.PI / 2].map((t) => k.pathOf([k.iso(G.pointOf(A, H.h, H.r * 0.5, t), P), k.iso(G.pointOf(A, H.h, H.r * 0.5, t + Math.PI), P)])).join(""), { tone: "mid" });
    }
  });
  b.anchor("head", up.map((v) => v * H.h)).anchor("tip", axis.map((v) => v * length));
  return b.done();
}

/** A heat-set threaded insert (M3 x 5.7, 4.6 mm across the knurl): two knurl bands and a threaded bore. */
export function insert(P, opts = {}) {
  const { d = 4.6, length = 5.7, bore = 3, axis = [0, 0, 1], shown = length } = opts;
  const b = builder(P, opts, opts.name ?? "insert");
  const r = d / 2;
  const down = axis.map((v) => -v);
  b.mat("brass", () => {
    const profile = [[0, r - 0.2, 1], [0.3, r], [length * 0.45, r], [length * 0.5, r - 0.45], [length * 0.6, r - 0.45], [length * 0.65, r], [length - 0.4, r], [length, r - 0.5]];
    const cut = profile.filter(([s]) => s <= shown);
    const A = b.turned([0, 0, 0], down, cut, { tone: "hi", name: "insert", inner: (A) => k.lineSvg(
      G.ribsOf(A, 0.35, Math.min(shown, length * 0.45), r, 28, P, { twist: 0.5 }) + (shown > length * 0.65 ? G.ribsOf(A, length * 0.65, Math.min(shown, length - 0.4), r, 28, P, { twist: -0.5 }) : ""),
      { tone: "lo" }) });
    const hole = G.circleOf(A, 0, bore / 2, P, 28);
    dark(b, hole);
    b.line(hole + G.circleOf(A, 0, bore / 2 + 0.35, P, 28), { tone: "mid" });
  });
  b.anchor("top", [0, 0, 0]);
  return b.done();
}

/** A hex nut, across flats `af`, thickness `m` (M3: 5.5 x 2.4). */
export function nut(P, opts = {}) {
  const { af = 5.5, m = 2.4, bore = 3, axis = [0, 0, 1], material = "steel" } = opts;
  const b = builder(P, opts, opts.name ?? "nut");
  const A = G.frameAlong(b.F.p([0, 0, 0]), b.F.v(axis));
  const R = af / Math.sqrt(3);
  const ring = Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * R, Math.sin((i * Math.PI) / 3) * R]);
  b.mat(material, () => {
    b.bar([0, 0, 0], axis, ring, 0, m, { tone: "hi", name: "nut" });
    const hole = G.circleOf(A, m, bore / 2, P, 24);
    dark(b, hole);
    b.line(hole + G.circleOf(A, m, af / 2 - 0.15, P, 36), { tone: "lo" });
  });
  return b.done();
}

/**
 * A shielded deep-groove ball bearing (608: 8 x 22 x 7, 623: 3 x 10 x 4) with its shield, snap
 * ring and inner race. `spin` turns the index mark on the inner race, for a bearing that turns.
 */
export function bearing(P, opts = {}) {
  const { bore = 8, od = 22, width = 7, axis = [0, 0, 1], spin = 0, lit = false } = opts;
  const b = builder(P, opts, opts.name ?? `bearing-${bore}x${od}x${width}`);
  const R = od / 2;
  const ri = bore / 2;
  const land = ri + (R - ri) * 0.22;
  const lip = R - (R - ri) * 0.16;
  b.mat("steel", () => {
    const A = b.turned([0, 0, 0], axis, [[0, R - 0.4, 1], [0.4, R], [width - 0.4, R, 1], [width, R - 0.4, 1]], { tone: "mid", name: "outer" });
    const shield = G.circleOf(A, width, lip, P, 72);
    b.raw(`<path class="iso-fill" style="fill:var(--anatomy-shade-2)" d="${shield}"/>`);
    b.line(shield + G.circleOf(A, width, lip - 0.5, P, 72), { tone: "lo" });
    const inner = G.circleOf(A, width, land, P, 56);
    b.raw(`<path class="iso-fill" style="fill:var(--anatomy-top)" d="${inner}"/>`);
    b.line(inner, { tone: "mid" });
    const hole = G.circleOf(A, width, ri, P, 48);
    dark(b, hole);
    b.line(hole, { tone: "hi" });
    const t = (spin * Math.PI) / 180;
    b.line(k.pathOf([k.iso(G.pointOf(A, width, ri + 0.3, t), P), k.iso(G.pointOf(A, width, land - 0.2, t), P)]), { tone: lit ? "lit" : "hi" });
  });
  b.anchor("bore", [0, 0, 0]);
  return b.done();
}
