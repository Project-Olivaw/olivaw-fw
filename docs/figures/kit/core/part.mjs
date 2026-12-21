// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * The part builder. A library part is `(P, opts) => Part`, written in its own local frame and placed
 * by `opts.at` (world mm) and `opts.rot` (degrees about z). Inside, it draws with a builder `b`:
 * solids, lines and dots are appended in painter's order, materials wrap groups of them, and every
 * solid records its true shape so the anatomy audit can check it.
 *
 *   Part = { name, svg, shapes, pts, anchors, at }
 *     shapes   audit shape descriptors in world units ({ kind, args }), turned into kit/audit.mjs shapes in Node
 *     pts      world points that bound the part, for fitting the camera
 *     anchors  named world points: pins, terminals, ports, where wires and screws land
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";
import * as g from "./geo.mjs";

export function builder(P, opts = {}, name = "part") {
  const F = g.place(opts.at ?? [0, 0, 0], opts.rot ?? 0);
  const out = [];
  const shapes = [];
  const pts = [];
  const anchors = {};
  const b = {
    P,
    F,
    name,
    /** Raw markup in order. */
    raw(svg) {
      if (svg) out.push(svg);
      return b;
    },
    /** Any SolidPaths with a style; `shape` is its audit descriptor. */
    solid(paths, style = {}, shape = null, bound = []) {
      out.push(k.solidSvg(paths, style));
      if (shape) shapes.push(shape);
      pts.push(...bound);
      return b;
    },
    /** A rounded box from a local plan (x, y, w, d, r), z to z + h. */
    box(plan, z, h, style = {}, { steps = 4, bevel = 0, inner = "", record = true } = {}) {
      const ring = g.ringIn(F, plan, steps);
      out.push(k.solidSvg(g.box(F, plan, z, h, P, { steps, bevel }), { ...style, inner }));
      if (record) shapes.push({ kind: "extruded", args: [ring, F.at[2] + z, h, { name: `${name}.${style.name ?? "box"}` }] });
      pts.push(...g.corners3(F, plan, z, z + h));
      return b;
    },
    /** Any convex local outline extruded up. */
    prism(points, z, h, style = {}, { bevel = 0, inner = "", record = true } = {}) {
      out.push(k.solidSvg(g.prism(F, points, z, h, P, { bevel }), { ...style, inner }));
      const ring = g.polyIn(F, points);
      if (record) shapes.push({ kind: "extruded", args: [ring, F.at[2] + z, h, { name: `${name}.${style.name ?? "prism"}` }] });
      for (const [x, y] of points) pts.push(F.p([x, y, z]), F.p([x, y, z + h]));
      return b;
    },
    /** An upright cylinder at local (x, y). */
    cyl(x, y, r, z, h, style = {}, { steps = 32, bevel = 0, inner = "", record = true } = {}) {
      out.push(k.solidSvg(g.cyl(F, x, y, r, z, h, P, steps, bevel), { ...style, inner }));
      const [wx, wy] = F.xy(x, y);
      if (record) shapes.push({ kind: "cylinder", args: [wx, wy, r, F.at[2] + z, h, { name: `${name}.${style.name ?? "cyl"}` }] });
      pts.push(F.p([x - r, y - r, z]), F.p([x + r, y + r, z + h]), F.p([x - r, y + r, z + h]), F.p([x + r, y - r, z]));
      return b;
    },
    /** A turned part: `profile` [[s, r], ...] along local axis from `o` in direction `a`. */
    turned(o, a, profile, style = {}, { inner = "", record = true, ...options } = {}) {
      const A = g.axis(F, o, a);
      out.push(k.solidSvg(G.solidOf(profile, A, P, options), { ...style, inner: typeof inner === "function" ? inner(A) : inner }));
      if (record) shapes.push({ kind: "solid", args: [A, profile, { name: `${name}.${style.name ?? "turned"}` }] });
      const rMax = Math.max(...profile.map(([, r]) => r));
      for (const [s] of [profile[0], profile[profile.length - 1]]) for (const t of [0, 1, 2, 3]) pts.push(G.pointOf(A, s, rMax, (t * Math.PI) / 2));
      return A;
    },
    /**
     * A convex prism along a local axis from `o` in direction `a`, s0 to s1 along it. `polygon` is
     * its cross-section: for a horizontal axis, x runs to the axis' left and y runs up.
     */
    bar(o, a, polygon, s0, s1, style = {}, { inner = "", record = true } = {}) {
      const A = g.axis(F, o, a);
      out.push(k.solidSvg(G.prismOf(A, polygon, s0, s1, P), { ...style, inner: typeof inner === "function" ? inner(A) : inner }));
      if (record) shapes.push({ kind: "prism", args: [A, polygon, s0, s1, { name: `${name}.${style.name ?? "bar"}` }] });
      for (const [x, y] of polygon) for (const s of [s0, s1]) pts.push([0, 1, 2].map((i) => A.o[i] + A.a[i] * s + A.u[i] * x + A.v[i] * y));
      return A;
    },
    /** A ball. */
    ball(q, r, style = {}) {
      const c = F.p(q);
      out.push(k.solidSvg(G.sphereOf(c, r, P), style));
      shapes.push({ kind: "ball", args: [c, r, { name: `${name}.ball` }] });
      pts.push([c[0] - r, c[1] - r, c[2] - r], [c[0] + r, c[1] + r, c[2] + r]);
      return b;
    },
    /** A line; `width` (mm) draws a strip as wide as a real trace or wire instead of a hairline. */
    line(d, { width, ...style } = {}) {
      const svg = k.lineSvg(d, style);
      out.push(width ? svg.replace("<path", `<path style="stroke-width:${(width * k.cameraOf(P).k).toFixed(2)}px"`) : svg);
      return b;
    },
    dots(points, style = {}) {
      if (points.length) out.push(k.dotsSvg(points, style));
      return b;
    },
    /** Dots at local points; `size` is the dot's radius in mm (at least half a pixel). */
    dotsAt(local, { size = 0.4, ...style } = {}) {
      return b.dots(local.map((q) => g.at(F, P, q)), { ...style, size: Math.max(0.5, size * k.cameraOf(P).k).toFixed(2) });
    },
    /** Wrap what `draw` appends in a material group (theme.mjs MATERIALS). */
    mat(material, draw) {
      out.push(`<g class="om-${material}">`);
      draw();
      out.push("</g>");
      return b;
    },
    /** Sub-parts drawn far to near: entries are [localPoint, draw]. */
    sorted(entries) {
      entries
        .map(([q, draw]) => [k.depthOf(F.p(q), P), draw])
        .sort((x, y) => x[0] - y[0])
        .forEach(([, draw]) => draw());
      return b;
    },
    /** Merge another part (a component on a board) into this one. */
    add(part) {
      out.push(part.svg);
      shapes.push(...part.shapes);
      pts.push(...part.pts);
      for (const [key, value] of Object.entries(part.anchors)) anchors[`${part.name}.${key}`] = value;
      return b;
    },
    anchor(key, q) {
      anchors[key] = F.p(q);
      return b;
    },
    /** An audit shape descriptor in world units, for something drawn with raw markup. */
    shape(kind, ...args) {
      shapes.push({ kind, args });
      return b;
    },
    bound(...world) {
      pts.push(...world);
      return b;
    },
    done() {
      return { name, svg: `<g data-part="${name}">${out.join("")}</g>`, shapes, pts, anchors, at: F.at };
    },
  };
  return b;
}

/** The world bounding box of some parts' points. */
export function boundsOf(parts) {
  const pts = parts.flatMap((p) => p.pts);
  const min = [0, 1, 2].map((i) => Math.min(...pts.map((q) => q[i])));
  const max = [0, 1, 2].map((i) => Math.max(...pts.map((q) => q[i])));
  return { min, max };
}
