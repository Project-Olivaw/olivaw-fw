//! One file per task. Each task owns its hardware and talks to the others
//! only through `crate::shared`.

pub mod battery;
pub mod ble;
#[cfg(any(feature = "voice", feature = "eyes"))]
pub mod console;
pub mod drive;
#[cfg(any(feature = "voice", feature = "eyes"))]
pub mod expression;
#[cfg(feature = "eyes")]
pub mod eyes;
#[cfg(feature = "lidar")]
pub mod lidar;
#[cfg(feature = "uplink")]
pub mod mqtt;
pub mod status_led;
pub mod telemetry;
#[cfg(feature = "twin")]
pub mod twin;
#[cfg(all(feature = "twin", feature = "uplink"))]
pub mod twin_wifi;
#[cfg(feature = "voice")]
pub mod voice;
#[cfg(feature = "uplink")]
pub mod wifi;
