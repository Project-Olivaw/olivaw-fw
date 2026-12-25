<a href="https://github.com/Project-Olivaw"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/olivaw-lockup-project-dark.png">
  <img src="docs/brand/olivaw-lockup-project-light.png" alt="Project Olivaw" width="300">
</picture></a><br>
<sub>Part of <a href="https://github.com/Project-Olivaw">Project Olivaw</a> · <a href="https://github.com/Project-Olivaw/.github/blob/main/brand/README.md">brand guidelines</a></sub>

# olivaw-fw

Firmware for the Olivaw car: an ESP32-WROOM-32D driving two DC motors through an L298N,
controlled over Bluetooth LE from the [olivaw-pilot](https://github.com/Project-Olivaw/olivaw-pilot)
app, with battery telemetry and — behind cargo features — an RPLIDAR C1 stream, a Wi-Fi/MQTT
uplink to [olivaw-hub](https://github.com/Project-Olivaw/olivaw-hub), a droid voice on a buzzer and
one animated OLED eye ([voice and eye](docs/voice-and-eyes.md)).

Pure Rust, `no_std`, [esp-hal](https://github.com/esp-rs/esp-hal) + Embassy + [TrouBLE](https://github.com/embassy-rs/trouble).
Part of [Project Olivaw](https://github.com/Project-Olivaw).

## How it works

![Fig 1: phone to wheel](docs/figures/img/fig-drive.png)

**Drive.** The app sends a `"<left>,<right>"` frame about 20 times a second over BLE. Every 20 ms the
drive task runs the newest one through `olivaw-drive`: the 500 ms watchdog, the E-stop latch, the
duty cap (550 per-mille, so the 6 V TT motors see about 5 V on average from a 3S pack) and the slew
limit (60 per-mille per tick). GPIO 16/17 set the direction on the L298N's IN1/IN2 and GPIO 22 the
1 kHz PWM duty on ENA (the left motor: 18/19 and 23). When the frames stop for 500 ms the target
drops to zero and the motors coast; the E-stop brakes at once.

![Fig 2: one pack, two rails](docs/figures/img/fig-power.png)

**Power.** The 3S pack goes through the switch to the motor rail (1000 uF, then the L298N) and to a
5 V buck that feeds the ESP32's VIN, the L298N's logic (5V-EN jumper off) and the lidar. A
100 kOhm / 22 kOhm divider puts 0.18 of the pack on GPIO 34; `olivaw-battery` warns below 10.5 V and
stops driving below 9.9 V. This is the target wiring from the vault; the car as first built (2026-09)
ran the ESP32 from the L298N's own 5 V pin, with no buck and no divider.

![Fig 3: lidar scan to the hub](docs/figures/img/fig-lidar.png)

**Lidar.** The RPLIDAR C1 streams on UART1 at 460800 baud (C1 TX to GPIO 27, GPIO 25 to C1 RX, 5 V
from the buck). `olivaw-lidar-pump` cuts the stream into rotations, the uplink publishes them to
`olivaw/<car>/scan`, and the hub turns each return into a point of the map.

**Voice and eye.** With the `voice` and `eyes` features (off by default) a buzzer on GPIO 4 and a
0.96 inch OLED on I2C0 (GPIO 32/33) say and show what the car does: a greeting when the app
connects, a chirp when it moves off, an alarm on the E-stop, a tired face when the pack runs low,
chatter and blinks when idle. They run on the ESP32's second core, so the drive, BLE and E-stop
paths are the same as without them. Events, pins, console mutes and timing:
[`docs/voice-and-eyes.md`](docs/voice-and-eyes.md). Compiled, never flashed.

**Telemetry for the simulator.** With the `twin` feature (off by default) the car or POTRO sends an
IMU, its duties, its battery and its events to a computer, over USB or Wi-Fi, for
[olivaw-twin](https://github.com/Project-Olivaw/olivaw-twin): record a run, look at it, lay it over a
simulated one. [`docs/twin.md`](docs/twin.md). Compiled, never flashed.

The figures are drawn with the Olivaw makerkit (`docs/figures/`, `./build.sh --audit --lines`);
`docs/figures/out/<id>-light.html` is the live version you can drag. Numbers that come from a seller
listing rather than a measurement (the TT motor's speed, the C1 plug's wire order) are marked
`[measure]` in the captions.

## Layout

| Crate | Runs on | What |
| --- | --- | --- |
| `olivaw-proto` | host + car | Wire types: BLE telemetry/control frames, MQTT scan frames and topics |
| `olivaw-drive` | host + car | Drive pipeline: `"<left>,<right>"` frames, 500 ms watchdog, E-stop, duty cap, slew, L298N |
| `olivaw-battery` | host + car | Divider maths, ADC model, LiPo state of charge, low-battery hysteresis |
| `olivaw-lidar-pump` | host + car | Streaming RPLIDAR parser over `olivaw-lidar`'s protocol core |
| `olivaw-report` | host + car | Telemetry for olivaw-twin (feature `twin`): which numbers, which units, which events |
| `olivaw-expression` | host + car | Voice and eye (features only): telemetry edges to olivaw-voice and olivaw-eyes, console words |
| `olivaw-board-esp32` | car | The pin map and `Board::init()`: motors, battery ADC, LED, lidar UART, buzzer and eye bus |
| `olivaw-car` | car | The binary: one Embassy task per concern (`src/tasks/`) |

The five host crates are the ones with logic; the two ESP32 crates only wire hardware to them.

## One-time setup

```sh
cargo install espup espflash --locked
espup install                       # Xtensa Rust toolchain, channel "esp"
. ~/export-esp.sh                   # every new shell (or add to ~/.zshrc)
```

## Build, flash, monitor

```sh
./scripts/setup.sh                              # once per machine: espup, the esp toolchain, espflash
./scripts/flash.sh                              # Phase 1: BLE car + battery telemetry (build + flash + monitor)
./scripts/flash.sh lidar                        # + RPLIDAR C1 on UART1
cp olivaw-car/secrets.example.toml olivaw-car/secrets.toml   # Wi-Fi + broker credentials (gitignored)
./scripts/flash.sh lidar,uplink                 # + Wi-Fi/MQTT uplink to olivaw-hub
./scripts/flash.sh potro,twin,uplink            # POTRO, with telemetry for olivaw-twin (docs/twin.md)
./scripts/flash.sh voice,eyes                   # + buzzer voice and OLED eye (docs/voice-and-eyes.md)
./scripts/monitor.sh                            # serial monitor only; LOG=boot.log to keep a transcript
```

`cargo run --release` inside `olivaw-car` does the same as `flash.sh` (runner = `espflash flash --monitor`).
Expected boot log: `olivaw-car 0.1.0 starting` → `ble: advertising as OLIVAW-CAR` → a telemetry line every 5 s.

Never have the L298N 5V → ESP32 VIN wire and the USB cable connected at the same time.

## Verify (no hardware)

```sh
cargo test                                      # host crates
cargo clippy --all-targets -- -D warnings
cd olivaw-car && cargo clippy --features lidar,uplink -- -D warnings && cargo build --release --features lidar,uplink
cd olivaw-car && cargo clippy --features voice,eyes -- -D warnings && cargo build --release --features voice,eyes
```

`cargo test` fetches the two kits (git dependencies of `olivaw-expression`) the first time.

## Protocol

BLE peripheral `OLIVAW-CAR`, service `12345678-1234-5678-1234-56789abcdef0`:

| Char | UUID suffix | Props | Payload |
| --- | --- | --- | --- |
| drive | `…def1` | write, write w/o response | ASCII `"<left>,<right>"` per-mille, `-1000..=1000` |
| telemetry | `…def2` | read, notify (5 Hz) | 19-byte packed `Telemetry` (`olivaw-proto`) |
| control | `…def3` | write | `Control` opcode: E-stop, clear, lidar on/off, uplink on/off, set max duty |

Plus the standard Battery Service (`0x180F` / `0x2A19`). MQTT topics: `olivaw/<car>/{status,telemetry,scan,cmd}`.
The voice and eye features add nothing to the BLE protocol; their switches are serial-console commands.

## Wiring and the rest

Pin map: `olivaw-board-esp32/src/pins.rs`. Power, wiring diagram, bring-up checklist and the
lessons learned live in the project vault (`P-Olivaw-Second-Brain`).
