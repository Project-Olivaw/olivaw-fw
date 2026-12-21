// The RPLIDAR C1 for the car's figures, copied from olivaw-rover/docs/figures/figs/rover-parts.mjs
// (the same lidar sits on both robots). Built like the kit's parts: local frame in mm, z up.
import * as k from "../kit/vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../kit/vendor/anatomy/kit/lathe.mjs";
import { builder } from "../kit/core/part.mjs";
import * as g from "../kit/core/geo.mjs";

/**
 * above it with the window band round the laser plane at z = 29.8, local x the 0 degree direction.
 * `angle` turns the mark on the head (clockwise from above, as the C1 counts); `beam` is a world
 * point the laser line runs to from the window.
 */
export const C1 = { base: 55.6, baseH: 23.1, total: 41.3, laser: 29.8, dome: 26 };

export function lidarC1(P, opts = {}) {
  const { angle = 0, beam = null } = opts;
  const b = builder(P, opts, opts.name ?? "lidar");
  const h = C1.base / 2;
  const a = (-angle * Math.PI) / 180;
  // the cable socket on the back face (-x), drawn first: from the front the base hides it
  b.mat("ivory", () => b.box({ x: -h - 1.2, y: -5, w: 1.6, d: 10, r: 0.2 }, 3.5, 5, { tone: "mid", name: "socket" }, { steps: 1 }));
  b.mat("black", () => {
    b.box({ x: -h, y: -h, w: C1.base, d: C1.base, r: 6 }, 0, C1.baseH - 1, { tone: "mid", name: "base" }, { steps: 6, bevel: 0.5 });
    b.line(g.seam(b.F, P, { x: -h, y: -h, w: C1.base, d: C1.base, r: 6 }, 8), { tone: "faint" });
  });
  b.mat("black-alu", () => b.box({ x: -h + 0.6, y: -h + 0.6, w: C1.base - 1.2, d: C1.base - 1.2, r: 5.4 }, C1.baseH - 1, 1, { tone: "mid", name: "trim" }, { steps: 6 }));
  b.mat("black", () => b.turned([0, 0, C1.baseH], [0, 0, 1], [[0, C1.dome], [C1.total - C1.baseH - 3, C1.dome, 1], [C1.total - C1.baseH, C1.dome - 3, 1]], {
    tone: "mid", name: "head",
  }, { inner: (A) => k.lineSvg([C1.laser - 3.2, C1.laser + 3.2].map((z) => G.arcOf(A, z - C1.baseH, C1.dome, P)).join(""), { tone: "lo" }) }));
  // the mark that shows the head turning
  b.mat("tin", () => b.dotsAt([[18 * Math.cos(a), 18 * Math.sin(a), C1.total]], { size: 1.4, tone: "hi" }));
  if (beam) {
    const from = [C1.dome * Math.cos(a), C1.dome * Math.sin(a), C1.laser];
    b.mat("led-red", () => b.line(k.pathOf([g.at(b.F, P, from), k.iso(beam, P)]), { tone: "mid", width: 0.7 }));
  }
  for (let i = 0; i < 4; i++) b.anchor(`wire:${i}`, [-h - 1.2, -3 + i * 2, 6]);
  b.anchor("centre", [0, 0, C1.laser]);
  return b.done();
}

