// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * The bridge to anatomy's audit (vendor/anatomy/kit/audit.mjs), Node only. Every part records its
 * true shapes as descriptors; here they become audit shapes, the painter's order is settled from
 * true depth wherever two items overlap on screen, and `--audit` runs every check.
 *
 * Ground: anything whose lowest point is on the lowest level of the scene (the bench, a base plate's
 * feet) holds the rest up. Everything else must touch something that leads down to it.
 */
import * as A from "../vendor/anatomy/kit/audit.mjs";

export function recorderOf(sc, P) {
  const R = A.recorder(P);
  for (const route of sc.routes) R.route(route.name, route.points, route.r, route.options);
  const made = [];
  for (const item of sc.items) {
    const shapes = (item.part?.shapes ?? []).map((d) => {
      if (d.kind === "tube") return A.tube(...d.args);
      if (!A[d.kind]) throw new Error(`check: unknown shape kind "${d.kind}" in ${item.name}`);
      const shape = A[d.kind](...d.args);
      shape.owner ??= item.name; // shapes of one part may sit in each other (a pin in its spacer)
      made.push(shape);
      return R.solid(shape);
    });
    R.put({ name: item.name, at: item.at, bias: item.bias, svg: item.part?.svg ?? "", shapes, route: item.part?.route, chunk: item.part?.chunk, source: item });
  }
  const floor = Math.min(...made.map((shape) => A.boundsOf(shape).min[2]));
  for (const shape of made) if (A.boundsOf(shape).min[2] <= floor + 0.05) shape.ground = true;
  return R;
}

/** The scene's items in settled painter's order (back to front). */
export function settledOrder(sc, P) {
  const R = recorderOf(sc, P);
  A.settle(R, P);
  const order = [...R.items].sort((a, b) => a.key - b.key).map((item) => item.source);
  return { order, R };
}

/** Runs every audit check; returns { text, count }. `crowd` and `cover` excuse pairs you have looked at. */
export function auditOf(R, P, { crowd = [], cover = [], allow = [] } = {}) {
  const started = Date.now();
  const result = A.audit(R, P, { crowd, cover, allow });
  const { overlaps, solved, states } = R.settled;
  const count = A.failures(result);
  const text = [
    A.report(result),
    `audit · ${R.tubes.length} tubes · ${R.solids.length} solids · ${R.items.length} items · ${states.length} depth states · ${overlaps.pairs.length} overlaps · ${solved.rules} order rules · ${((Date.now() - started) / 1000).toFixed(1)} s`,
    count ? `audit failed: ${count} problem${count === 1 ? "" : "s"}` : "audit passed",
  ].join("\n");
  return { text, count };
}
