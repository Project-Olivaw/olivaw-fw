# CLAUDE.md — olivaw-fw

> ESP32 firmware for the Olivaw car. `no_std`, esp-hal 1.1 line + Embassy + TrouBLE + esp-radio.
> Part of Project Olivaw. House standards and lessons: `../P-Olivaw-Second-Brain/P-Olivaw-Second-Brain/Home.md`.

## Rules

- **Logic lives in the host crates** (`olivaw-proto`, `olivaw-drive`, `olivaw-battery`, `olivaw-lidar-pump`,
  `olivaw-expression`, `olivaw-report`)
  and is unit-tested on the host. The ESP32 crates only own hardware. Never put a number or a
  decision in a task that could live in `olivaw-car/src/config.rs` or a host crate.
- One task per file under `olivaw-car/src/tasks/`; tasks talk only through `shared.rs`.
- No `unwrap`/`expect`/`panic` outside tests. Errors are logged with what to do.
- Units on the wire are fixed: mV, per-mille, seconds, dBm, lidar Q6/Q2. Convert on the hub.
- Never gate CI on hardware. `cargo test` at the root and `cargo clippy` in `olivaw-car` must be green.
- `voice` and `eyes` stay off by default and add nothing to the default image: other repos
  (olivaw-rover, olivaw-hub) use the host crates by path. The kits are git deps pinned by `rev`.
- `twin` (telemetry for olivaw-twin) only reports: never let a frame of that link reach a motor. Its names and
  units follow `../olivaw-twin/core/src/olivaw_twin/log/signals.py`. `../olivaw-twin` must be cloned next to this
  repo even without the feature (path dependencies).
- A release build without a Wi-Fi name drops the whole uplink at link time: to check it, build with
  `OLIVAW_SECRETS` pointing at a file with a made-up name.
- Version line is **esp-hal 1.1.2 / esp-rtos 0.3 / esp-radio 1.0.0-beta.0 / trouble-host 0.6** — they
  are pinned together; bump them together (see the vault decision note before touching them).

## Commands

```sh
cargo test                                             # host
cd olivaw-car && cargo clippy --features lidar,uplink -- -D warnings
cd olivaw-car && cargo clippy --features potro,twin,uplink -- -D warnings   # docs/twin.md
cd olivaw-car && cargo clippy --features voice,eyes -- -D warnings   # docs/voice-and-eyes.md
cd olivaw-car && cargo run --release [--features lidar,uplink]   # flash + monitor
```
