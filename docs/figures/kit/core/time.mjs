// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * Time, deterministically. A figure's model is
 *   { duration, init() => state, input(t) => input, step(state, input, dt) => state }
 * where `input(t)` is the scripted tour (what a hand would do) and `step` is the physics. The state
 * at time t is the integral from 0 on a fixed grid of DT, so it is a pure function of t: the page,
 * the PNG stills and every video frame agree to the last digit. A model with a closed form may give
 * `at(t)` instead and skip the integration.
 */
export const DT = 1 / 240;

/** A clock over a model: `at(t)` reuses the last integration when t moves forward. */
export function clockOf(model) {
  let n = 0;
  let state = model.at ? null : model.init();
  const reset = () => {
    n = 0;
    state = model.init();
  };
  return {
    at(t) {
      if (model.at) return model.at(Math.max(0, t));
      const target = Math.max(0, Math.round(t / DT));
      if (target < n) reset();
      while (n < target) {
        state = model.step(state, model.input(n * DT), DT);
        n++;
      }
      return state;
    },
  };
}

/** One live step of `dt` seconds with a given input, in sub-steps of at most DT. */
export function advance(model, state, input, dt) {
  let left = dt;
  let s = state;
  while (left > 1e-9) {
    const h = Math.min(DT, left);
    s = model.step(s, input, h);
    left -= h;
  }
  return s;
}

/** Smooth helpers for scripted inputs: all pure functions of t. */
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** Piecewise-constant script: [[t0, value], [t1, value], ...] holds each value from its time. */
export const steps = (table, t) => {
  let value = table[0][1];
  for (const [from, v] of table) if (t >= from) value = v;
  return value;
};
/** Piecewise script with eased ramps of `ramp` seconds between holds. */
export const ramps = (table, t, ramp = 0.6) => {
  let value = table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [from, v] = table[i];
    value = value + (v - value) * smooth(from, from + ramp, t);
  }
  return value;
};
