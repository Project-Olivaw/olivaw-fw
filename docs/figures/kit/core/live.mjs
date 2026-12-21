// Olivaw makerkit file. Do not edit it in a project: change it in olivaw-makerkit and run `kit apply`.
/**
 * The page runtime, bundled into every live figure page. It rebuilds only the live items from the
 * model's state, writes the readout, runs the idle tour, follows pointer and keyboard on the figure's
 * one control, stops when offscreen and goes still under reduced motion.
 *
 * Frame mode: `window.__olivawFrame(t)` (or `#t=<seconds>` in the URL) stops the loop and draws the
 * state at exactly t, integrated from 0 on the fixed grid of time.mjs. Stills and video frames use it,
 * so what the page shows at t is what the PDF and the video show at t.
 */
import { sceneOf } from "./scene.mjs";
import { advance, clockOf } from "./time.mjs";

export function mount(FIG, DATA) {
  const stage = document.querySelector(".iso-stage");
  const svg = stage.querySelector("svg");
  const readout = document.querySelector("[data-readout]");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const model = FIG.model;
  const control = FIG.control ?? null;
  const live = new Set(DATA.live);
  const slots = new Map([...svg.querySelectorAll("[data-item][data-live]")].map((el) => [el.dataset.item, el]));
  const clock = clockOf(model);
  const duration = model.duration ?? 10;

  let state = clock.at(DATA.still ?? 0);
  let tourAt = DATA.still ?? 0;
  let touring = !still.matches;
  let value = control ? control.initial ?? control.min : 0;
  let frame = 0;
  let last = 0;
  let visible = false;
  let idle = 0;
  let frozen = false;

  const render = () => {
    const sc = sceneOf(DATA.P, { only: live, anchors: DATA.anchors });
    FIG.scene(sc, state);
    for (const item of sc.items) {
      if (!item.live || !item.part) continue;
      const slot = slots.get(item.name);
      if (slot) slot.innerHTML = item.part.svg;
    }
    const text = model.readout(state);
    if (readout && readout.textContent !== text) readout.textContent = text;
    return text;
  };
  const inputNow = () => {
    const base = model.input(tourAt % duration);
    return control && !touring ? { ...base, [control.key]: value } : base;
  };
  const describe = () => {
    if (!control) return;
    stage.setAttribute("aria-valuenow", String(value));
    stage.setAttribute("aria-valuetext", (control.describe ?? ((v) => `${control.label} ${v}`))(value));
  };
  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    if (touring) tourAt += dt;
    state = advance(model, state, inputNow(), dt);
    render();
    frame = visible && !frozen ? requestAnimationFrame(tick) : 0;
  }
  const run = () => {
    if (!frame && visible && !frozen && !still.matches) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  };
  const steer = (next) => {
    if (!control || frozen) return;
    const snapped = Math.round(Math.min(control.max, Math.max(control.min, next)) / control.step) * control.step;
    value = Number(snapped.toFixed(6));
    touring = false;
    describe();
    clearTimeout(idle);
    idle = setTimeout(() => {
      touring = !still.matches;
      run();
    }, 3600);
    if (still.matches) {
      state = advance(model, state, inputNow(), 8);
      render();
    }
    run();
  };

  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) run();
  }, { rootMargin: "120px 0px" }).observe(stage);

  if (control) {
    stage.addEventListener("pointermove", (event) => {
      const box = svg.getBoundingClientRect();
      const share = Math.min(1, Math.max(0, ((event.clientX - box.left) / box.width - 0.15) / 0.7));
      steer(control.min + share * (control.max - control.min));
    });
    stage.addEventListener("keydown", (event) => {
      const big = event.shiftKey ? 5 : 1;
      let next = null;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") next = value + control.step * big;
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") next = value - control.step * big;
      if (event.key === "Home") next = control.min;
      if (event.key === "End") next = control.max;
      if (next === null) return;
      event.preventDefault();
      steer(next);
    });
    describe();
  }

  window.__olivawFrame = (t) => {
    frozen = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    state = clock.at(t);
    return render();
  };
  const hash = /[#&]t=([0-9.]+)/.exec(location.hash);
  if (hash) window.__olivawFrame(Number(hash[1]));
  else render();
}
