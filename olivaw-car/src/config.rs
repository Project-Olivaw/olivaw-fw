//! Every tunable number in the firmware, named and documented.
//!
//! Change behaviour here, not inside the tasks.

use olivaw_battery::{AdcModel, Divider, MonitorConfig};
use olivaw_drive::DriveConfig;

/// Identifier used in MQTT topics (`olivaw/<CAR_ID>/…`) and as MQTT client id.
#[cfg_attr(not(feature = "uplink"), allow(dead_code))]
pub const CAR_ID: &str = "car-01";

/// BLE advertised name. The app filters on this.
pub const BLE_NAME: &str = "OLIVAW-CAR";
/// Static random BLE address (top two bits set). Change per car.
pub const BLE_ADDRESS: [u8; 6] = [0xC2, 0x01, 0x1A, 0xC0, 0xFF, 0xEE];

/// Drive pipeline: 500 ms watchdog, 55 % duty cap for 6 V TT motors on a
/// 3S pack through an L298N, ramp of 60 ‰ per tick (= 0 → full in ~0.35 s).
pub const DRIVE: DriveConfig = DriveConfig {
    watchdog_ms: 500,
    max_duty_permille: 550,
    slew_step_permille: 60,
};
/// Drive loop period, milliseconds (50 Hz).
pub const DRIVE_TICK_MS: u64 = 20;

/// Battery sampling period, milliseconds (2 Hz).
pub const BATTERY_PERIOD_MS: u64 = 500;
/// ADC samples averaged per reading.
pub const BATTERY_SAMPLES: usize = 8;
/// Series cells in the pack.
pub const BATTERY_CELLS: u8 = 3;
/// The divider on the board.
pub const BATTERY_DIVIDER: Divider = Divider::CAR_3S;
/// Raw-code → millivolt model. Calibrate with a multimeter and replace.
pub const BATTERY_ADC_MODEL: AdcModel = AdcModel::ESP32_11DB_NOMINAL;
/// Low / critical thresholds and hysteresis.
pub const BATTERY_MONITOR: MonitorConfig = MonitorConfig::CAR_3S;
/// Readings below this are treated as "no divider wired to GPIO34" (a floating pin reads noise):
/// telemetry reports 0 mV / 0 % and driving is never inhibited. A real 3S pack is never below 9 V.
pub const BATTERY_MIN_PLAUSIBLE_MV: u32 = 6_000;

/// Telemetry snapshot period, milliseconds (5 Hz → BLE notify rate).
pub const TELEMETRY_PERIOD_MS: u64 = 200;
/// Battery Level (0x2A19) notify period, in telemetry ticks (every 5 s).
pub const BATTERY_LEVEL_EVERY_TICKS: u32 = 25;
/// RSSI read period, in telemetry ticks (every 1 s).
pub const RSSI_EVERY_TICKS: u32 = 5;

/// MQTT telemetry publish period, in telemetry ticks (1 Hz).
#[cfg_attr(not(feature = "uplink"), allow(dead_code))]
pub const MQTT_TELEMETRY_EVERY_TICKS: u32 = 5;
/// MQTT keep-alive, seconds.
#[cfg_attr(not(feature = "uplink"), allow(dead_code))]
pub const MQTT_KEEP_ALIVE_S: u16 = 30;
/// Reconnect back-off after a network failure, seconds.
#[cfg_attr(not(feature = "uplink"), allow(dead_code))]
pub const NET_RETRY_S: u64 = 5;

/// Which robot this is, for the computer (feature `twin`).
#[cfg(feature = "twin")]
pub const ROBOT: olivaw_report::Robot = if cfg!(feature = "potro") {
    olivaw_report::Robot::Potro
} else {
    olivaw_report::Robot::Car
};
/// How the IMU board is mounted: which of its arrows points forward, left and up. Check it on the
/// robot: nose down must read as a positive pitch, right side down as a positive roll.
#[cfg(feature = "twin")]
pub const IMU_AXES: olivaw_imu::Axes = olivaw_imu::Axes::FLAT;
/// IMU sampling period, milliseconds (100 Hz).
#[cfg(feature = "twin")]
pub const TWIN_TICK_MS: u64 = 10;
/// One frame of the description every this many ticks (4 a second).
#[cfg(feature = "twin")]
pub const TWIN_DESCRIBE_TICKS: u32 = 25;
/// Ticks between two tries to find the IMU (5 s).
#[cfg(feature = "twin")]
pub const TWIN_IMU_RETRY_TICKS: u32 = 500;
/// UDP port of `twin record --udp`.
#[cfg(all(feature = "twin", feature = "uplink"))]
pub const TWIN_UDP_PORT: u16 = 47_800;
/// The computer pings once a second; after this long without one, stop sending.
#[cfg(all(feature = "twin", feature = "uplink"))]
pub const TWIN_QUIET_MS: u64 = 5_000;

/// Voice and eye character: salt, thresholds, chatter gap (features `voice` / `eyes`).
#[cfg(any(feature = "voice", feature = "eyes"))]
pub const EXPRESSION: olivaw_expression::Config = olivaw_expression::Config::CAR;
/// Expression task period, milliseconds (20 Hz: looks at the car state, posts to the back ends).
#[cfg(any(feature = "voice", feature = "eyes"))]
pub const EXPRESSION_TICK_MS: u64 = 50;
/// Stack of the second core's main thread, bytes (its tasks live in static memory, not here).
#[cfg(any(feature = "voice", feature = "eyes"))]
pub const SECOND_CORE_STACK: usize = 16 * 1024;
/// Buzzer behaviour: 4 ms steps, 150 Hz to 7 kHz, duty capped at 50 percent.
#[cfg(feature = "voice")]
pub const BUZZER_PROFILE: olivaw_board_esp32::voice::Profile =
    olivaw_board_esp32::voice::Profile::DEFAULT;
/// The eye: one 0.96 inch SSD1306 at 0x3C, the cyclops lens eye, 25 frames a second.
#[cfg(feature = "eyes")]
pub const EYES_SETUP: eyes_esp::Setup = eyes_esp::Setup {
    layout: olivaw_expression::eyes_core::Layout::CYCLOPS,
    ..eyes_esp::Setup::pair(EXPRESSION.salt)
};
