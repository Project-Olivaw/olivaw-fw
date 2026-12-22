//! The droid voice's buzzer back end (feature `voice`): a [`VoiceLink`] in a `static` that the
//! firmware posts requests to, and [`buzzer::run`], the task that plays them on the LEDC.

// The two files are kept as close to the kit's as possible; the kit allows these two lints.
#![allow(clippy::must_use_candidate, clippy::single_match_else)]

pub mod buzzer;
pub mod link;

pub use buzzer::{Error as BuzzerError, LedcBuzzer};
pub use link::VoiceLink;
pub use voice_buzzer::Profile;
