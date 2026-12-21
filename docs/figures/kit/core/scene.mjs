// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * A scene is the list of drawn items of one figure for one state. A figure's `scene(sc, state)`
 * adds items to it; every item is a thunk `(P) => Part | string`, so the page can rebuild only the
 * live ones each frame. The build (Node) evaluates everything once, settles the painter's order
 * from true depth (kit/audit.mjs) and writes each item as `<g data-item="name">`; the page then
 * replaces only the live items' contents.
 */
import * as k from "../vendor/anatomy/kit/iso-kit.mjs";
import * as G from "../vendor/anatomy/kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../vendor/anatomy/kit/tube.mjs";

/**
 * `only`: a Set of item names to evaluate (the page passes the live ones); null evaluates all.
 * `anchors`: anchors of items that are not evaluated (the page gets them from the build).
 */
export function sceneOf(P, { only = null, anchors = {} } = {}) {
  const items = [];
  const routes = [];
  const sc = {
    P,
    items,
    routes,
    /** Add an item. `live` items are rebuilt every frame from the state. */
    add(name, thunk, { live = false, bias = 0, layer = 0, at = null } = {}) {
      if (items.some((item) => item.name === name)) throw new Error(`scene: two items called "${name}"`);
      const item = { name, live, bias, layer, at, thunk, part: null };
      items.push(item);
      if (!only || only.has(name)) {
        const made = thunk(P);
        item.part = typeof made === "string" ? { name, svg: made, shapes: [], pts: [], anchors: {}, at } : made;
        if (!item.at) item.at = item.part.at ?? centreOf(item.part.pts);
      }
      return item.part;
    },
    /**
     * A wire or cable along world points, in a material (theme.mjs). `r` is the radius in mm.
     * A static cable is cut into chunks that sort on their own; a live one is one item.
     */
    cable(name, points, r, { material = "wire-black", live = false, rings = null, maxLength = 14, gaps = [], caps = true, ends = [true, true], fillet = 2.6, bias = 0, touch, bundle } = {}) {
      const route = fillet ? G.fillet(points, Math.max(r * fillet, 0.8), 7, { P, tube: r }) : points;
      const draw = (P2) => tubePieces(route, r, P2, { maxLength, gaps, caps, ...(rings ? { rings } : {}) });
      routes.push({ name, points: route, r, options: { limp: true, gaps, ends, touch, bundle } });
      const tube = (piece) => ({ kind: "tube", args: [piece.points, piece.radii, { name }] });
      if (live) {
        return sc.add(name, (P2) => {
          const pieces = draw(P2).sort((a, b) => k.depthOf(a.mid, P2) - k.depthOf(b.mid, P2));
          return { name, svg: `<g class="om-${material}">${pieces.map((p) => tubeSvg(p)).join("")}</g>`, shapes: pieces.map(tube), pts: route, anchors: {}, at: route[Math.floor(route.length / 2)], route: name };
        }, { live: true, bias });
      }
      if (only) return route;
      const pieces = draw(P);
      pieces.forEach((piece, index) => {
        sc.add(`${name}:${index}`, () => ({ name: `${name}:${index}`, svg: `<g class="om-${material}">${tubeSvg(piece)}</g>`, shapes: [tube(piece)], pts: piece.points, anchors: {}, at: piece.mid, route: name, chunk: index }), { bias });
      });
      return route;
    },
    /** A named world point of an item's part (an anchor), for routing wires to pins. */
    anchor(itemName, key) {
      const item = items.find((i) => i.name === itemName);
      const point = item?.part?.anchors?.[key] ?? anchors[itemName]?.[key];
      if (!point) throw new Error(`scene: no anchor "${key}" on "${itemName}" (has: ${Object.keys(item?.part?.anchors ?? {}).join(", ")})`);
      return point;
    },
  };
  return sc;
}

export const centreOf = (pts) => {
  if (!pts?.length) return [0, 0, 0];
  const min = [0, 1, 2].map((i) => Math.min(...pts.map((q) => q[i])));
  const max = [0, 1, 2].map((i) => Math.max(...pts.map((q) => q[i])));
  return min.map((v, i) => (v + max[i]) / 2);
};

/** The camera for a figure: fit every point of every item (and `extra`) into the view box. */
export function cameraFor(figure, state) {
  const unit = { origin: [0, 0], scale: 1, azimuth: figure.camera?.azimuth ?? 45, elevation: figure.camera?.elevation ?? 30 };
  const sc = sceneOf(unit);
  figure.scene(sc, state);
  const pts = sc.items.flatMap((item) => item.part?.pts ?? []).concat(figure.camera?.extra ?? []);
  return k.fitProjection(pts, figure.width, figure.height, { pad: figure.camera?.pad ?? 28, azimuth: unit.azimuth, elevation: unit.elevation });
}

/** Default order without the audit: layer, then depth of each item's centre plus its bias. */
export function orderByDepth(items, P) {
  return [...items].sort((a, b) => a.layer - b.layer || k.depthOf(a.at, P) + a.bias - (k.depthOf(b.at, P) + b.bias));
}

/** The drawing: every item in order, each in its own group the page can find. */
export const bodyOf = (items) => items.map((item) => `<g data-item="${item.name}"${item.live ? " data-live" : ""}>${item.part?.svg ?? ""}</g>`).join("");

/** A soft shadow under a floor plan, as the first item of a scene. */
export const haloSvg = (plan, z, h, P) => `<path class="iso-halo" d="${k.haloOf(plan, z, h, P)}"/>`;
