// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * A part's own coordinates. Every library part is written in a local frame (x along its length,
 * y across, z up, 1 unit = 1 mm) and placed in the world by `place(at, rot)`: a position and a turn
 * about z in degrees. The helpers here draw anatomy solids and lines in that local frame, so a part
 * can face any way without its author thinking about it.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";

const RAD = Math.PI / 180;

/** A placement: local (x, y, z) to world, and local directions to world directions. */
export function place(at = [0, 0, 0], rot = 0) {
  const c = Math.cos(rot * RAD);
  const s = Math.sin(rot * RAD);
  const p = ([x, y, z = 0]) => [at[0] + c * x - s * y, at[1] + s * x + c * y, at[2] + z];
  const v = ([x, y, z = 0]) => [c * x - s * y, s * x + c * y, z];
  return { at, rot, p, v, xy: (x, y) => { const [wx, wy] = p([x, y, 0]); return [wx, wy]; } };
}

/** A placement inside another one (a component on a board). */
export const within = (F, at = [0, 0, 0], rot = 0) => {
  const inner = place(at, rot);
  return { at: F.p(at), rot: F.rot + rot, p: (q) => F.p(inner.p(q)), v: (d) => F.v(inner.v(d)), xy: (x, y) => { const [wx, wy] = F.p(inner.p([x, y, 0])); return [wx, wy]; } };
};

/** The rounded rectangle `plan` ({x, y, w, d, r} in local units) as a world floor ring. */
export const ringIn = (F, plan, steps = 6) => k.roundedPlan(plan, steps).map(([x, y]) => F.xy(x, y));
/** Any local polygon as a world floor ring. */
export const polyIn = (F, points) => points.map(([x, y]) => F.xy(x, y));

/** A rounded box standing on z, from a local plan. */
export const box = (F, plan, z, h, P, { steps = 4, bevel = 0 } = {}) => k.extrude(ringIn(F, plan, steps), F.at[2] + z, h, P, { convex: true, bevel });
/** Any local outline, extruded up. */
export const prism = (F, points, z, h, P, { convex = true, bevel = 0 } = {}) => k.extrude(polyIn(F, points), F.at[2] + z, h, P, { convex, bevel });
/** An upright cylinder at local (x, y). */
export const cyl = (F, x, y, r, z, h, P, steps = 32, bevel = 0) => {
  const [wx, wy] = F.xy(x, y);
  return k.cylinder(wx, wy, r, F.at[2] + z, h, P, steps, bevel);
};

/** A turned part along a local axis: `o` local origin, `a` local direction. */
export const axis = (F, o, a) => G.frameAlong(F.p(o), F.v(a));

/** Screen points and paths of local points. */
export const at = (F, P, q) => k.iso(F.p(q), P);
export const path = (F, P, points, closed = false) => k.pathOf(points.map((q) => k.iso(F.p(q), P)), closed);
/** A line on a horizontal face at height z. */
export const onTop = (F, P, points, z, closed = false) => path(F, P, points.map(([x, y]) => [x, y, z]), closed);
/** The outline of a local plan on a top face: grooves, inlays, footprints. */
export const planLine = (F, P, plan, z, steps = 4) => k.onTop(ringIn(F, plan, steps), F.at[2] + z, P, true);
/** A circle on a top face. */
export const circleTop = (F, P, x, y, r, z, steps = 24) => {
  const [wx, wy] = F.xy(x, y);
  return k.ring(wx, wy, r, F.at[2] + z, P, steps);
};
/** A seam round a box at height z: the visible near half of its plan, ending on the silhouette. */
export const seam = (F, P, plan, z, steps = 4) => k.ringSeam(ringIn(F, plan, steps), F.at[2] + z, P);
/** The visible front half of a horizontal circle on an upright cylinder. */
export const arc = (F, P, x, y, r, z, steps = 24) => {
  const [wx, wy] = F.xy(x, y);
  return k.sideArc(wx, wy, r, F.at[2] + z, P, steps);
};

/** Text laid on a top face, reading along local +x (or `dir` degrees from it), baseline at (x, y). */
export function textTop(F, P, x, y, z, dir = 0) {
  const o = F.p([x, y, z]);
  const c = Math.cos(dir * RAD);
  const s = Math.sin(dir * RAD);
  const right = F.v([c, s, 0]);
  const up = F.v([-s, c, 0]);
  const O = k.iso(o, P);
  const R = k.iso([o[0] + right[0], o[1] + right[1], o[2] + right[2]], P);
  const D = k.iso([o[0] - up[0], o[1] - up[1], o[2] - up[2]], P);
  const n = (v) => Math.round(v * 1000) / 1000;
  return `matrix(${n(R[0] - O[0])} ${n(R[1] - O[1])} ${n(D[0] - O[0])} ${n(D[1] - O[1])} ${n(O[0])} ${n(O[1])})`;
}

/**
 * Rule lines standing for printed or engraved text: `rows` lines of the given lengths, `pitch`
 * apart, starting at (x, y) along local +x. They are marked free: they stop on a bare face on purpose.
 */
export function rules(F, P, x, y, z, lengths, pitch = 0.8, dir = 0) {
  const c = Math.cos(dir * RAD);
  const s = Math.sin(dir * RAD);
  return lengths.map((len, i) => {
    const ox = x - s * i * pitch;
    const oy = y + c * i * pitch;
    return onTop(F, P, [[ox, oy], [ox + c * len, oy + s * len]], z);
  }).join("");
}

/** Sort sub-parts far to near: each entry is [localPoint, svg]. */
export function byDepth(F, P, entries) {
  return entries
    .map(([q, svg]) => [k.depthOf(F.p(q), P), svg])
    .sort((a, b) => a[0] - b[0])
    .map(([, svg]) => svg)
    .join("");
}

/** World points of a local plan's corners and height, for `fitProjection`. */
export const corners3 = (F, plan, z0, z1) => [
  [plan.x, plan.y], [plan.x + plan.w, plan.y], [plan.x, plan.y + plan.d], [plan.x + plan.w, plan.y + plan.d],
].flatMap(([x, y]) => [F.p([x, y, z0]), F.p([x, y, z1])]);
