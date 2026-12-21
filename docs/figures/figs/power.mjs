// Fig 2: the power path of the vault's target wiring (Hardware/Power and the 3S pack). The 3S pack
// feeds a switch; behind it a perfboard carries the + and GND rails, the 1000 uF capacitor and the
// 100k / 22k divider. The motor rail goes to the L298N, the 5 V buck feeds the ESP32's VIN and the
// L298N's logic (5V-EN jumper off), and the divider node goes to GPIO 34. The battery monitor in
// olivaw-battery (MonitorConfig::CAR_3S) warns below 10.5 V and stops driving below 9.9 V.
import { benchPlate } from "../kit/parts/bench.mjs";
import { esp32DevkitV1 } from "../kit/parts/esp32.mjs";
import { buckMp1584, l298nModule, lipo } from "../kit/parts/power.mjs";
import { ttMotor } from "../kit/parts/motors.mjs";
import { capacitor, perfboard } from "../kit/parts/smd.mjs";
import { leadOf } from "../kit/parts/connectors.mjs";
import { clamp } from "../kit/core/time.mjs";
import { axialResistor, motorTabs, speedWheel, switchBox, ttCradle } from "./car-parts.mjs";

const WARN = 10.5;
const CRITICAL = 9.9;
const DIVIDER = 22 / 122; // 100 kOhm over 22 kOhm
const CAP = 550;
const SLEW = 60;
const TICK = 0.02;
const RPM_6V = 200; // [measure], as in Fig 1
const SLOW = 4;

const DRIVER = [80, 0, 1.6];
const MOTOR = [167, -8, 0];
const CRADLE = 12;
const PERF = { at: [15, 0, 1.6], nx: 14, ny: 11 };

const bezier = (p0, c1, c2, p3, n = 60) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  const u = 1 - t;
  return [0, 1, 2].map((j) => u * u * u * p0[j] + 3 * u * u * t * c1[j] + 3 * u * t * t * c2[j] + t * t * t * p3[j]);
});

/** Switch on at 1 s, then the pack drains from 12.4 V to 9.6 V (about 300 times faster than driving). */
const tour = (t) => ({ on: t >= 1, mv: t < 2 ? 12400 : Math.max(9600, 12400 - (t - 2) * 330) });
const stateOf = (v) => (v < CRITICAL ? "critical: drive off" : v < WARN ? "low: head home" : "ok");

export default {
  id: "power",
  fig: "Fig 2",
  title: "One pack, two rails",
  hint: "drag the pack voltage",
  caption: "The 3S pack goes through the switch to a perfboard: the + rail feeds the L298N's motor input through a 1000 uF capacitor, and a 5 V buck that powers the ESP32 (VIN) and the L298N's logic with its 5V-EN jumper removed (and the lidar, Fig 3). A 100 kOhm / 22 kOhm divider brings the pack down to 0.18 of its voltage on GPIO 34 (12.6 V reads 2.27 V). Below 10.5 V the app is told to head home; below 9.9 V the firmware stops driving and the motor coasts. The drain is shown about 300 times faster than a real drive; the motor is held at full stick, capped at 550 per-mille, and turns 4 times slower than the real one. The 100 nF capacitor at the divider node is not drawn.",
  keys: [{ mark: "lit", label: "wheel: what the pack can still drive" }, { mark: "mid", label: "rails and the divider" }],
  width: 920,
  height: 560,
  camera: { azimuth: 36, pad: 20 },
  model: {
    duration: 12,
    init: () => ({ on: false, mv: 12400, acc: 0, duty: 0, rpm: 0, deg: 0 }),
    input: tour,
    step: (s, u, dt) => {
      const mv = s.mv + (clamp(u.mv, 9000, 12600) - s.mv) * Math.min(1, dt / 0.1);
      const v = mv / 1000;
      const target = u.on && v >= CRITICAL ? CAP : 0;
      let { acc, duty } = s;
      for (acc += dt; acc >= TICK; acc -= TICK) duty += clamp(target - duty, -SLEW, SLEW);
      const want = u.on ? (RPM_6V * (duty / 1000) * (v - 2)) / 6 : 0;
      const rpm = s.rpm + (want - s.rpm) * Math.min(1, dt / 0.12);
      return { on: u.on, mv, acc, duty, rpm, deg: (s.deg + (rpm * 6 * dt) / SLOW) % 360 };
    },
    readout: (s) => {
      if (!s.on) return "switch off";
      const v = s.mv / 1000;
      return `${v.toFixed(1)} V · GPIO34 ${(v * DIVIDER).toFixed(2)} V · ${stateOf(v)}`;
    },
  },
  control: { key: "mv", min: 9000, max: 12600, step: 100, label: "pack voltage", initial: 12400, describe: (v) => `pack at ${(v / 1000).toFixed(1)} volts` },
  scene(sc, s) {
    sc.add("bench", (P) => benchPlate(P, { w: 370, d: 136, at: [6, -20, 0] }));
    sc.add("pack", (P) => lipo(P, { cells: 3, at: [-115, 0, 0], rot: 180 }));
    sc.add("switch", (P) => switchBox(P, { at: [-50, 24, 0], on: s.on }), { live: true });
    sc.add("perf", (P) => perfboard(P, { ...PERF, name: "perf", traces: [
      [[0, 10], [13, 10]], [[0, 0], [13, 0]], // + rail at the front (j 10), GND rail at the back (j 0)
      [[3, 8], [3, 10]], [[3, 6], [3, 0]], // the capacitor's legs to the rails
      [[9, 6], [11, 6]], [[11, 2], [11, 0]], // the divider's node, and R2 to GND
    ] }));
    const hole = (i, j) => sc.anchor("perf", `h:${i},${j}`);
    const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
    sc.add("ecap", (P) => capacitor(P, { at: mid(hole(3, 6), hole(3, 8)), rot: 90, pitch: 5.08, d: 10, h: 16, legs: 2, name: "ecap" }));
    sc.add("r1", (P) => axialResistor(P, { at: hole(9, 10), rot: -90, name: "r1" }));
    sc.add("r2", (P) => axialResistor(P, { at: hole(11, 6), rot: -90, bands: ["wire-red", "wire-red", "wire-orange", "gold"], name: "r2" }));
    sc.add("buck", (P) => buckMp1584(P, { at: [15, -45, 1.6] }));
    sc.add("board", (P) => esp32DevkitV1(P, { at: [55, -60, 10.1], rot: 180 }));
    sc.add("driver", (P) => l298nModule(P, { at: DRIVER, rot: 180 }));
    sc.add("cradle", (P) => ttCradle(P, { at: MOTOR, rot: 180, h: CRADLE }));
    sc.add("motor", (P) => ttMotor(P, { at: [MOTOR[0], MOTOR[1], CRADLE], rot: 180 }));
    sc.add("tabs", (P) => motorTabs(P, { at: [MOTOR[0] - 27, MOTOR[1], CRADLE + 22.5 / 2 - 5.8] }));
    sc.add("wheel", (P) => speedWheel(P, { at: sc.anchor("motor", "shaft-left"), rot: -90, angle: s.deg, lit: true }), { live: true });

    const up = [0, 0, 1];
    const shiftX = (q, dx) => [q[0] + dx, q[1], q[2]]; // two leads share the out+ pad, one each side
    const X = [1, 0, 0];
    const NX = [-1, 0, 0];
    const A = (item, key) => sc.anchor(item, key);
    const wire = (name, pts, material, r = 0.6) => sc.cable(name, pts, r, { material, fillet: 10 });
    // `lean` tips the first control point: a lead that rises from a hole and then runs toward +x
    // leans back (-y) on the way up, or its tangent passes through the line of sight and pinches.
    const curve = (name, a, na, b, nb, arms, material, r = 0.6, lean = [0, 0, 0]) => {
      const step = (p, n, d) => p.map((v, i) => v + n[i] * d);
      const c1 = step(step(a, na, arms[0]), lean, 1);
      sc.cable(name, [a, ...bezier(step(a, na, 3), c1, step(b, nb, arms[1]), step(b, nb, 3)), b], r, { material, fillet: 0 });
    };
    // pack + to the switch, switch to the + rail; the pack's - runs behind the switch to the GND rail
    curve("pack-switch", A("pack", "lead+"), X, A("switch", "in"), NX, [12, 12], "wire-red", 0.7);
    curve("switch-rail", A("switch", "out"), X, hole(0, 10), up, [10, 10], "wire-red", 0.7);
    curve("pack-gnd", A("pack", "lead-"), X, hole(0, 0), up, [30, 12], "wire-black", 0.7);
    // the rails to the L298N's motor input and GND
    curve("rail-vs", hole(13, 10), up, A("driver", "vs"), NX, [24, 8], "wire-red", 0.7, [0, -12, 0]);
    curve("rail-gnd", hole(13, 0), up, A("driver", "gnd"), NX, [24, 10], "wire-black", 0.7, [-14, 6, 0]);
    // the rails to the buck's input
    curve("rail-buck", hole(7, 10), up, A("buck", "in+"), up, [26, 26], "wire-red");
    curve("gnd-buck", hole(5, 0), up, A("buck", "in-"), up, [12, 12], "wire-black");
    // 5 V out: to the ESP32's VIN and GND, and to the L298N's logic input
    curve("buck-vin", shiftX(A("buck", "out+"), -0.9), up, A("board", "pin:VIN"), up, [10, 9], "wire-red", 0.5);
    curve("buck-gnd", A("buck", "out-"), up, A("board", "pin:GND2"), up, [12, 12], "wire-black", 0.5);
    curve("buck-5v", shiftX(A("buck", "out+"), 0.9), up, A("driver", "5v"), NX, [22, 22], "wire-orange", 0.5);
    // the divider's node to GPIO 34
    curve("node-34", hole(10, 6), up, A("board", "pin:D34"), up, [24, 24], "wire-yellow", 0.45);
    // OUT1 and OUT2 to the motor, as in Fig 1
    [["out1", "face:0", "wire-red"], ["out2", "face:1", "wire-black"]].forEach(([q, t, material]) => {
      curve(`motor-${q}`, A("driver", q), X, A("tabs", t), NX, [16, 16], material, 0.5);
    });
  },
  stills: [{ name: "fig-power", t: 4 }],
  still: 4,
  video: { from: 0, to: 12 },
  // The GND lead drops onto the buck's IN- pad beside a capacitor chip: a 1.8 px sliver of the chip
  // and the lead's last chunk overlap, checked at 4x in both themes.
  audit: { allow: [["gnd-buck*", "buck"]] },
};
