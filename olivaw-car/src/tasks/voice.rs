//! The buzzer (feature `voice`): plays what the expression task posts to `VOICE`.
//!
//! Runs on the first core: each wake-up reprograms one LEDC timer and one duty register (a few
//! microseconds, `VOICE.worst_us()` on the console says how many), and it sleeps on the signal
//! when there is nothing to say.

use olivaw_board_esp32::voice::LedcBuzzer;

use crate::config;
use crate::shared::VOICE;

/// Owns GPIO4 and LEDC timer 1 / channel 2.
#[embassy_executor::task]
pub async fn run(out: LedcBuzzer) {
    olivaw_board_esp32::voice::buzzer::run(out, &VOICE, config::BUZZER_PROFILE).await;
}
