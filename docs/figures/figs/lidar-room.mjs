// The room of the lidar figure, in mm on the bench with the C1 at the origin: four walls of printed
// blocks (36 mm high, so the 29.8 mm laser plane meets them), a crate and a drum. `scan` casts one ray.

const H = 36;
const T = 6; // wall thickness
const IN = { x: 100, y: 80 }; // the inside of the room: x -100..100, y -80..80

function row(prefix, n, from, to, fixed, along, material = "print-white") {
  const len = (to - from) / n;
  return Array.from({ length: n }, (_, i) => {
    const a = from + i * len + 0.5;
    const plan = along === "x" ? { x: a, y: fixed, w: len - 1, d: T, r: 0.8 } : { x: fixed, y: a, w: T, d: len - 1, r: 0.8 };
    return { name: `${prefix}-${i}`, plan, h: H, material };
  });
}

export const BLOCKS = [
  ...row("wall-py", 6, -IN.x - T, IN.x + T, IN.y, "x"),
  ...row("wall-ny", 6, -IN.x - T, IN.x + T, -IN.y - T, "x"),
  ...row("wall-nx", 4, -IN.y, IN.y, -IN.x - T, "y"),
  ...row("wall-px", 4, -IN.y, IN.y, IN.x, "y"),
  { name: "crate", plan: { x: 36, y: -60, w: 32, d: 30, r: 1.2 }, h: 40, material: "print-white" },
  { name: "box", plan: { x: -80, y: 34, w: 22, d: 22, r: 1.2 }, h: 34, material: "print-black" },
];

export const CYLINDERS = [{ name: "drum", x: -52, y: -44, r: 16, h: 44, material: "print-black" }];

/** The nearest surface along the ray at `deg` (clockwise from +x, seen from above), or null. */
export function scan(deg) {
  const a = (-deg * Math.PI) / 180;
  const d = [Math.cos(a), Math.sin(a)];
  let best = null;
  const take = (t, owner, n) => {
    if (t > 26 && (!best || t < best.r)) best = { r: t, x: d[0] * t, y: d[1] * t, nx: n[0], ny: n[1], owner };
  };
  for (const b of BLOCKS) {
    const { x, y, w, d: dd } = b.plan;
    const hit = slab(d, [x, x + w], [y, y + dd]);
    if (hit) take(hit.t, b.name, hit.n);
  }
  for (const c of CYLINDERS) {
    const bq = d[0] * -c.x + d[1] * -c.y;
    const cq = c.x * c.x + c.y * c.y - c.r * c.r;
    const disc = bq * bq - cq;
    if (disc < 0) continue;
    const t = -bq - Math.sqrt(disc);
    if (t > 0) take(t, c.name, [(d[0] * t - c.x) / c.r, (d[1] * t - c.y) / c.r]);
  }
  return best;
}

/** Entry of a ray from the origin into an axis-aligned box: distance and the face normal. */
function slab(d, [x0, x1], [y0, y1]) {
  let tin = -Infinity;
  let tout = Infinity;
  let n = [0, 0];
  for (const [i, lo, hi] of [[0, x0, x1], [1, y0, y1]]) {
    if (Math.abs(d[i]) < 1e-9) {
      if (0 < lo || 0 > hi) return null;
      continue;
    }
    const ta = lo / d[i];
    const tb = hi / d[i];
    const [t0, t1] = ta < tb ? [ta, tb] : [tb, ta];
    if (t0 > tin) {
      tin = t0;
      n = i === 0 ? [d[0] > 0 ? -1 : 1, 0] : [0, d[1] > 0 ? -1 : 1];
    }
    tout = Math.min(tout, t1);
  }
  return tin <= tout && tin > 0 ? { t: tin, n } : null;
}
