//! What the car says and shows, `no_std`, host-tested.
//!
//! The firmware's `voice` and `eyes` features (both off by default) run one small task that
//! snapshots the car state, the same `olivaw_proto::Telemetry` frame the phone receives, and hands
//! it to [`Show::step`]. Out come a droid-voice request (`olivaw-voice`) and an eye cue
//! (`olivaw-eyes`) for the back-end tasks, plus the live telemetry both kits bend themselves with.
//!
//! ```text
//! Telemetry ──Snapshot──▶ Detector ──CarEvent──▶ voice Director ──Request──▶ buzzer task
//!                                           └──▶ eyes Director  ──Cue─────▶ eye task
//! ```
//!
//! Both directors get the same event, and every [`CarEvent`] maps to a voice mood and an eye
//! expression with the same index, so the sound and the face show one mood. Idle chatter comes
//! from the voice director and the eye follows it.
//!
//! Nothing here blocks, allocates or touches hardware. The console words that mute either kit at
//! run time are parsed in [`cli`].

#![cfg_attr(not(test), no_std)]
// Tests may unwrap freely; library code returns `Option`.
#![cfg_attr(test, allow(clippy::unwrap_used, clippy::expect_used))]

pub mod cli;
pub mod config;
pub mod events;
pub mod show;
pub mod snapshot;

pub use cli::Command;
pub use config::Config;
pub use events::{CarEvent, Detector, Events};
pub use show::{Output, Show};
pub use snapshot::Snapshot;

/// The eyes kit's core crate, re-exported for the same reason.
pub use eyes_core;
/// The voice kit's core crate, re-exported so the firmware names one dependency.
pub use voice_core;
