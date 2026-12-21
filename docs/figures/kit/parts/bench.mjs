// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * What a figure stands on: a bench plate on four feet with a groove, corner screws, a ruler strip
 * along the front edge (1 mm ticks, every 5th and 10th longer) and a label plate. Every figure
 * shares it, so a set of figures reads as one bench at one scale.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import { builder } from "../core/part.mjs";
import * as g from "../core/geo.mjs";

/**
 * opts: { at, rot, w, d, h = 5, foot = 3, ruler = true, label = true, step = 1 } in mm.
 * The plate's top is at z = at[2]; feet and slab hang below it. Anchors: `top` (centre of the top).
 */
export function benchPlate(P, opts = {}) {
  const { w = 120, d = 80, h = 5, foot = 3, ruler = true, label = true, step = 1 } = opts;
  const b = builder(P, opts, opts.name ?? "bench");
  const { F } = b;
  const plan = { x: -w / 2, y: -d / 2, w, d, r: Math.min(6, d / 10) };
  const fr = Math.min(5, d / 14);
  b.raw(`<path class="iso-halo" d="${k.extrude(g.ringIn(F, plan, 8), F.at[2] - h - foot, h, P).fill}"/>`);
  const feet = k.corners(plan, fr + 4).map(([x, y]) => [[x, y, -h], () => {
    b.cyl(x, y, fr + 1, -h - foot, 0.8, { tone: "lo", name: "foot-flange" }, { steps: 28 });
    b.cyl(x, y, fr, -h - foot + 0.8, foot - 0.8, { tone: "mid", name: "foot" }, { steps: 28 });
  }]);
  b.sorted(feet);
  b.box(plan, -h, h, { tone: "mid", name: "plate" }, { steps: 8, bevel: Math.min(1.2, h / 4) });
  b.line(g.planLine(F, P, k.insetPlan(plan, Math.min(4, d / 16)), 0, 8), { tone: "lo" });
  const screws = k.corners(plan, Math.min(8, d / 9));
  b.line(screws.map(([x, y]) => g.circleTop(F, P, x, y, 1.6, 0, 16)).join(""), { tone: "lo" });
  b.dotsAt(screws.map(([x, y]) => [x, y, 0]), { size: 0.5 });
  if (ruler) {
    const strip = { x: plan.x + 12, y: plan.y + plan.d - 10, w: w - 24, d: 5, r: 0.6 };
    b.box(strip, 0, 0.4, { tone: "lo", crease: "none", name: "ruler" }, { steps: 3, record: false });
    const minor = [];
    const major = [];
    for (let x = strip.x + 2, n = 0; x <= strip.x + strip.w - 2 + 1e-6; x += step, n++) {
      const len = n % 10 === 0 ? 3.4 : n % 5 === 0 ? 2.6 : 1.6;
      (n % 5 === 0 ? major : minor).push(g.onTop(F, P, [[x, strip.y + 0.01], [x, strip.y + len]], 0.4));
    }
    // Ticks hang from the strip's back edge; their inner ends stop on the strip by design.
    b.line(minor.join(""), { tone: "lo", free: "end" }).line(major.join(""), { tone: "mid", free: "end" });
    b.dotsAt([[strip.x + 1, strip.y + 3.6, 0.4], [strip.x + strip.w - 1, strip.y + 3.6, 0.4]], { size: 0.4 });
  }
  if (label) {
    const tag = { x: plan.x + 10, y: plan.y + 6, w: Math.min(30, w / 4), d: 8, r: 0.8 };
    b.box(tag, 0, 0.5, { tone: "lo", crease: "none", name: "label" }, { steps: 3, record: false });
    b.line(g.planLine(F, P, k.insetPlan(tag, 1), 0.5, 3), { tone: "faint" });
    b.line(g.rules(F, P, tag.x + 2.5, tag.y + 2.6, 0.5, [tag.w * 0.55, tag.w * 0.4, tag.w * 0.5], 1.4), { tone: "lo", free: true });
    b.dotsAt([[tag.x + tag.w - 2.2, tag.y + 2.2, 0.5], [tag.x + tag.w - 2.2, tag.y + tag.d - 2.2, 0.5]], { size: 0.4 });
  }
  b.anchor("top", [0, 0, 0]);
  return b.done();
}
