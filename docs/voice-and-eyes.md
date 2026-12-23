# Voice and eye (features `voice` and `eyes`)

A droid voice on a passive buzzer ([olivaw-voice](https://github.com/Project-Olivaw/olivaw-voice))
and one animated OLED eye ([olivaw-eyes](https://github.com/Project-Olivaw/olivaw-eyes)), for any
robot that runs this firmware. Both are cargo features, **off by default**: without them nothing
below is compiled, and the code and data of the image are the same bytes as before (checked when
the features were added, see the end of this page).

**Status: compiled, never flashed.** Nobody has heard the buzzer or seen the eye on this firmware.

```sh
./scripts/flash.sh voice            # buzzer only
./scripts/flash.sh eyes             # eye only
./scripts/flash.sh voice,eyes       # both (combine with lidar,uplink as needed)
```

## Pins

| Signal | GPIO | Peripheral | Feature |
| --- | --- | --- | --- |
| Buzzer, through a transistor stage | 4 | LEDC timer 1, channel 2 | `voice` |
| Eye SDA | 32 | I2C0, 400 kHz | `eyes` |
| Eye SCL | 33 | I2C0 | `eyes` |
| Console RX | 3 | UART0 (the USB serial port) | either |

Checked against the pin map (`olivaw-board-esp32/src/pins.rs`): the car uses 2, 16, 17, 18, 19,
22, 23, 34, and 25 / 27 with `lidar`; `uplink` uses no pins. No collision. The motors keep LEDC
timer 0 and channels 0 and 1; the buzzer needs a timer of its own because it changes the
frequency at every step. The car uses no I2C, so the eye has I2C0 to itself. The voice kit
reserves 13 (amplifier) and 14 / 35 (clip player) for later back ends; they are not used yet.

Wiring: the buzzer's transistor stage (NPN, 1 kOhm base resistor, 10 kOhm base pull-down,
33 Ohm series resistor and a 1N4148 across a magnetic element) is in olivaw-voice
`docs/02-buzzer.md`; the eye is four wires (SDA, SCL, 3.3 V, GND) to a 0.96 inch SSD1306 at 0x3C.

## What it says and shows

A task looks at the car 20 times a second: the same telemetry frame the phone receives
(`CarState::snapshot`). `olivaw-expression` (a host crate, unit-tested) turns the change since the
last look into events and gives each one to both kits' directors. Every event maps to a voice
mood and an eye expression with the same index, so the sound and the face show one mood.

| Event | When (an edge, once) | Voice | Eye |
| --- | --- | --- | --- |
| Boot | first look after start | Boot | Boot, then the resting eye |
| Connected | the pilot app connects (BLE) | Greeting | Greeting |
| Disconnected | the pilot app drops | Negative | Negative |
| Drive start | the faster wheel passes 6 percent of the duty cap from rest, forward or back | Affirmative | Affirmative |
| Driving | every look while moving | pitch rises with speed | squints with speed, looks into turns |
| Walking | every 9 s while moving | Thinking (soft blips) | Thinking |
| Drive stop | back to rest on a command | Curious | Curious |
| E-stop | the pilot latches the E-stop | Alarmed | Alarmed |
| E-stop cleared | the pilot releases it | Affirmative | Affirmative |
| Watchdog stop | the 500 ms command watchdog trips while the wheels turn | Alarmed | Alarmed |
| Low battery | `LOW_BATTERY` rises (divider wired), again every 2 minutes while low | LowBattery chirp | LowBattery face, battery glyph in the lens; lids droop under 30 percent |
| Shutdown | `CRITICAL_BATTERY` rises: driving is inhibited, the robot goes to sleep | Shutdown | Shutdown, then dark |
| Battery recovered | `CRITICAL_BATTERY` falls | Boot | Boot |
| Idle | nothing happens | chatter every 20 to 60 s | chatters with the voice; blinks and glances always; sleepy after 45 s, asleep after 150 s; any event or movement wakes it |

Speed is the mean of the two wheel duties over the cap in force; turn is half their difference
(right faster is a left turn). A robot whose wheels always get the same command (POTRO, the
Jansen-linkage walker, version 1) never turns, so the eye never looks aside. With no divider on GPIO 34 the battery reads
as unknown: full for both kits, and no low-battery event. The numbers are in
`olivaw-car/src/config.rs` (`EXPRESSION`, from `olivaw_expression::Config::CAR`).

With only one feature built, the other director is switched off and the built one decides alone.

## The console: runtime mutes

The pilot app's BLE control characteristic has no opcode for these, and adding one would change
its wire format, so the switches are serial-console commands (115200 baud, the port the log
already uses; `./scripts/monitor.sh`):

| Command | Does |
| --- | --- |
| `voice on` / `voice off` | the voice mute (default on). Off: silent at once, the eye carries on alone |
| `eyes on` / `eyes off` | the eye mute (default on). Off: the display goes dark |
| `chatter on` / `chatter off` | idle talk; events still speak |
| `say <mood>` | say and show a mood now: `happy`, `curious`, `alarmed`, `low-battery`, ... (`help` lists them) |
| `stats` | the buzzer's longest wake-up, whether the display answers, frames, bus time per frame |
| `help` | the list |

The settings are not stored: every boot starts with both on.

## Timing: motors, BLE and the E-stop are never delayed

- **Two cores.** With either feature the firmware starts the ESP32's second core with its own
  executor and runs the expression task, the eye task and the console there. The first core keeps
  exactly the tasks it has without the features (drive, BLE, battery, telemetry, LED, lidar,
  uplink) plus the buzzer task. The eye's page rendering, the phrase generation and the console
  parsing therefore never run between two `.await`s of the drive or BLE tasks.
- **The buzzer task** is the only addition on the first core. Each wake-up reprograms one LEDC
  timer and one duty register (microseconds; `stats` prints the longest) every 4 ms while it
  sounds, and it sleeps on a signal when silent.
- **Non-blocking links.** The expression task posts a phrase (`VoiceLink::say`, a signal: a newer
  request replaces one not yet taken) and a cue (`EyesLink::cue`, the same) and stores telemetry
  in atomics. Nothing waits for a speaker or a display; a missing one changes nothing.
- **Shared state** is read through the existing `with_state` lock, held for a copy of the car
  state; the drive task takes the same lock for a few stores per tick. The two cores meet only in
  these short critical sections.
- **Buses and interrupts.** The eye has I2C0 to itself (no other I2C device on the car), and its
  driver and the console UART are created on the second core, so their interrupts are handled
  there. Every I2C write has a 20 ms timeout and an absent display is probed every 3 s.
- **The E-stop path** (BLE write, control dispatch, drive queue, next 20 ms drive tick) is the same
  code on the same core as without the features.

Measure at bring-up and write the numbers here: `stats` for the buzzer's and the eye's longest
wake-up and the eye's bus time per frame `[measure]`.

## Sizes

`cargo build --release` in `olivaw-car`, image size as `espflash save-image` reports it, on
2026-12-22:

| Features | Image | `.text` | `.rodata` | `.data` + `.bss` (RAM) |
| --- | --- | --- | --- | --- |
| none (default) | 327,536 B | 218,113 | 48,632 | 43,956 |
| `voice` | 386,016 B | 265,713 | 55,144 | 66,756 |
| `eyes` | 446,272 B | 317,533 | 61,848 | 70,800 |
| `voice,eyes` | 453,584 B | 323,177 | 62,272 | 73,484 |

The RAM includes the second core's 16 KB stack.

## The default build did not change

Built before and after, without features and with `lidar,uplink`: `.text`, `.data`, `.rwtext`,
`.vectors` and the Wi-Fi sections are byte-identical. `.rodata` differs in six 32-bit words, each
the line number inside a panic location of `main.rs` or `shared.rs` (lines moved by the new
`#[cfg]` items), and the app descriptor's ELF hash differs because the debug information moved
with them. The host tests of the four existing crates are unchanged.

Dependents that use these crates by path (olivaw-rover: proto, drive, battery, lidar-pump;
olivaw-hub: proto) are untouched by this: none of those crates changed, and their lockfiles did
not move.

## Where the code is

| Piece | File |
| --- | --- |
| Events, both directors, the console words (host-tested) | `olivaw-expression/` |
| Buzzer back end and `VoiceLink`, copied from olivaw-voice for esp-hal 1.1 | `olivaw-board-esp32/src/voice/` |
| The eye's bus and the second core's peripherals | `olivaw-board-esp32/src/second_core.rs` |
| Second core start | `olivaw-car/src/second_core.rs` |
| Tasks | `olivaw-car/src/tasks/{expression,voice,eyes,console}.rs` |

The kits are git dependencies pinned to a commit (`[workspace.dependencies]` in the root
`Cargo.toml`). `voice-esp` cannot be used directly (it is pinned to esp-hal 1.2.2), so its buzzer
file is copied; `eyes-esp` takes any async I2C and is used as is. `eyes-core`'s `voice` feature
(its `Director::follow`) cannot be enabled through a git dependency, because it points at the voice
kit by a relative path; `olivaw-expression` does the same mapping itself.

## Open points

- Nothing is flashed, heard or seen. First bench: `stats` numbers, buzzer loudness over the motor
  noise, whether the module is an SSD1306 or an SH1106 (`[measure]`).
- Second core with BLE on the classic ESP32 under esp-rtos 0.3: compiled, not run. If BLE
  misbehaves with it, the fallback is to run the eye and expression tasks on the first core (they
  yield between pages) and keep only the console on the second.
- The mutes are console-only and not stored. A BLE switch needs a new control opcode in
  `olivaw-proto` and in olivaw-pilot (a wire-format change, for the owner to decide).
- Shutdown is the critical-battery cut-off: the firmware has no power-off event (the switch cuts
  power at once).
- The amplifier (I2S on GPIO 13) and clip-player (UART2 on 14 / 35) back ends are not ported to
  esp-hal 1.1 yet; the buzzer path is.
- `eyes-core`'s `voice` feature should become a git dependency in olivaw-eyes, so robots can use
  `Director::follow` directly.
