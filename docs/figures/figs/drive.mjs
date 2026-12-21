// Fig 1: the drive path. The phone sends "<left>,<right>" frames over BLE about 20 times a second;
// the ESP32 runs them through the pipeline in olivaw-drive (500 ms watchdog, 550 per-mille duty cap,
// 60 per-mille slew per 20 ms tick) and drives the L298N: GPIO 16/17 set the direction (IN1/IN2),
// GPIO 22 the 1 kHz PWM duty (ENA). One motor of two is drawn, the right one.
import { benchPlate } from "../kit/parts/bench.mjs";
import { esp32DevkitV1 } from "../kit/parts/esp32.mjs";
import { l298nModule, lipo } from "../kit/parts/power.mjs";
import { ttMotor } from "../kit/parts/motors.mjs";
import { leadOf } from "../kit/parts/connectors.mjs";
import { clamp } from "../kit/core/time.mjs";
import { motorTabs, phone, phoneScreen, speedWheel, ttCradle } from "./car-parts.mjs";

// Firmware numbers (olivaw-car/src/config.rs, olivaw-drive): watchdog, cap, slew, tick.
const WATCHDOG = 0.5;
const CAP = 550;
const SLEW = 60;
const TICK = 0.02;
// Motor: about 200 rpm without load at 6 V [measure], seller listings for 1:48 TT motors; the
// L298N drops about 2 V; a 3S pack is 11.1 V nominal. The wheel turns 4 times slower than that.
const RPM_6V = 200;
const PACK = 11.1;
const DROP = 2.0;
const SLOW = 4;
const QUIET = [7, 10.5]; // the app is closed between these seconds of the tour

const BOARD = [-35, 0, 10.1];
const DRIVER = [45, 0, 1.6];
const MOTOR = [132, -8, 0];
const CRADLE = 12;

function tour(t) {
  if (t < 1) return 0;
  if (t < 2) return t - 1;
  if (t < 4.5) return 1;
  if (t < 5.5) return 1 - (t - 4.5) * 1.6;
  // the app closes at 7 s: the last frame said -0.6, and the car keeps it until the watchdog trips
  if (t < QUIET[1]) return -0.6;
  return 0;
}

/** A cubic curve from p0 to p3 with control points c1, c2, as world points. */
const bezier = (p0, c1, c2, p3, n = 60) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  const u = 1 - t;
  return [0, 1, 2].map((j) => u * u * u * p0[j] + 3 * u * u * t * c1[j] + 3 * u * t * t * c2[j] + t * t * t * p3[j]);
});
const approach = (now, want) => now + clamp(want - now, -SLEW, SLEW);
const volts = (duty) => (Math.abs(duty) / 1000) * (PACK - DROP);

export default {
  id: "drive",
  fig: "Fig 1",
  title: "Phone to wheel",
  hint: "drag the stick",
  caption: "The app sends a drive frame about 20 times a second over Bluetooth LE. The ESP32 caps it at 550 per-mille, so the 6 V motor sees about 5 V on average from the 3S pack, and ramps it by at most 60 per-mille every 20 ms. GPIO 16 and 17 set the direction on IN1 and IN2, GPIO 22 the PWM duty on ENA. When the app goes quiet for 500 ms the watchdog sets zero and the motor coasts; the E-stop button brakes at once. One motor of two is drawn, the wheel turns 4 times slower than the real one, and the TT speed is a seller figure [measure].",
  keys: [{ mark: "lit", label: "wheel: follows the duty" }, { mark: "mid", label: "the stick on the phone" }],
  width: 920,
  height: 560,
  camera: { azimuth: 36, pad: 22 },
  model: {
    duration: 11,
    init: () => ({ t: 0, stick: 0, quiet: 0, acc: 0, duty: 0, rpm: 0, deg: 0, on: true }),
    input: (t) => ({ stick: tour(t), on: !(t >= QUIET[0] && t < QUIET[1]) }),
    step: (s, u, dt) => {
      const t = s.t + dt;
      const stick = s.stick + (clamp(u.stick, -1, 1) - s.stick) * Math.min(1, dt / 0.12);
      const quiet = u.on ? 0 : s.quiet + dt;
      const target = quiet > WATCHDOG ? 0 : Math.round((Math.round(stick * 1000) * CAP) / 1000);
      let { acc, duty } = s;
      for (acc += dt; acc >= TICK; acc -= TICK) duty = approach(duty, target);
      const want = (Math.sign(duty) * RPM_6V * volts(duty)) / 6;
      const rpm = s.rpm + (want - s.rpm) * Math.min(1, dt / 0.12);
      return { t, stick, quiet, acc, duty, rpm, deg: (s.deg + (rpm * 6 * dt) / SLOW) % 360, on: u.on };
    },
    readout: (s) => {
      const dir = s.duty > 0 ? "IN1 1 IN2 0" : s.duty < 0 ? "IN1 0 IN2 1" : "coast";
      if (!s.on && s.quiet <= WATCHDOG) return `no frame ${Math.round(s.quiet * 1000)} ms · duty ${s.duty}`;
      if (!s.on) return `watchdog · duty ${s.duty} · ${dir}`;
      return `duty ${s.duty} · ${volts(s.duty).toFixed(1)} V · ${dir}`;
    },
  },
  control: { key: "stick", min: -1, max: 1, step: 0.1, label: "stick", initial: 0, describe: (v) => `stick at ${Math.round(v * 100)} percent` },
  scene(sc, s) {
    sc.add("bench", (P) => benchPlate(P, { w: 350, d: 178, at: [9, 3, 0] }));
    sc.add("phone", (P) => phone(P, { at: [-118, -2, 0], rot: 90 }));
    sc.add("screen", (P) => phoneScreen(P, { at: sc.anchor("phone", "screen"), rot: 90, stick: s.stick, on: s.on }), { live: true });
    sc.add("board", (P) => esp32DevkitV1(P, { at: BOARD, rot: 180 }));
    sc.add("driver", (P) => l298nModule(P, { at: DRIVER, rot: 180 }));
    sc.add("pack", (P) => lipo(P, { cells: 3, at: [74, 66, 0] }));
    sc.add("cradle", (P) => ttCradle(P, { at: MOTOR, rot: 180, h: CRADLE }));
    sc.add("motor", (P) => ttMotor(P, { at: [MOTOR[0], MOTOR[1], CRADLE], rot: 180 }));
    sc.add("wheel", (P) => speedWheel(P, { at: sc.anchor("motor", "shaft-left"), rot: -90, angle: s.deg, lit: true }), { live: true });

    const up = [0, 0, 1];
    const pin = (p) => sc.anchor("board", `pin:${p}`);
    // the pin farthest from the driver climbs highest, so no rise passes through a crossing run
    [["D22", "ena", "wire-yellow", 6], ["TX2", "in2", "wire-green", 9], ["RX2", "in1", "wire-blue", 12]].forEach(([p, q, material, lift]) => {
      sc.cable(`sig-${q}`, leadOf(pin(p), up, sc.anchor("driver", q), up, { out: 4, lift }), 0.45, { material, fillet: 10 });
    });
    // two wires share the GND terminal: one at each side of its mouth
    const shift = (q, dy) => [q[0], q[1] + dy, q[2]];
    const gnd = sc.anchor("driver", "gnd");
    sc.cable("gnd-board", leadOf(pin("GND"), up, shift(gnd, -0.8), [-1, 0, 0], { out: [3, 6], lift: 16 }), 0.45, { material: "wire-black", fillet: 10 });
    // The pack's leads leave its -x end and turn back into the terminal along +x: GND, the outer
    // curve, reaches farther both ways, so the two never meet.
    const pv = sc.anchor("pack", "lead+");
    const pg = sc.anchor("pack", "lead-");
    const vs = sc.anchor("driver", "vs");
    const g2 = shift(gnd, 0.8);
    const uturn = (p, q, arm) => [p, ...bezier([p[0] - 3, p[1], p[2]], [p[0] - arm, p[1], p[2]], [q[0] - arm, q[1], q[2]], [q[0] - 3, q[1], q[2]]), q];
    sc.cable("pack-vs", uturn(pv, vs, 18), 0.7, { material: "wire-red", fillet: 0 });
    sc.cable("pack-gnd", uturn(pg, g2, 30), 0.7, { material: "wire-black", fillet: 0 });
    // OUT1 and OUT2 to the two tabs on the motor's back end (local x 27, 4 mm each side of the bearing)
    sc.add("tabs", (P) => motorTabs(P, { at: [MOTOR[0] - 27, MOTOR[1], CRADLE + 22.5 / 2 - 5.8] }));
    // S-curves: each leaves its mouth along +x and arrives on its tab along +x, so no bend is sharp on screen.
    [["out1", "face:0", "wire-red"], ["out2", "face:1", "wire-black"]].forEach(([q, t, material]) => {
      const a = sc.anchor("driver", q);
      const b = sc.anchor("tabs", t);
      sc.cable(`motor-${q}`, [a, ...bezier([a[0] + 3, a[1], a[2]], [a[0] + 16, a[1], a[2]], [b[0] - 16, b[1], b[2]], [b[0] - 3, b[1], b[2]]), b], 0.5, { material, fillet: 0 });
    });
  },
  stills: [{ name: "fig-drive", t: 3.5 }],
  still: 3.5,
  video: { from: 0, to: 11 },
  // The ENA lead rises from the D22 pad right beside the module's shield can: a 0.8 px sliver where
  // the can's edge and the lead's first chunk overlap, checked at 4x in both themes.
  audit: { allow: [["sig-ena*", "board"]] },
};
