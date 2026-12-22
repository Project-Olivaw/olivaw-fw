//! The eye (feature `eyes`): one SSD1306 on I2C0, drawn by the olivaw-eyes task from what the
//! expression task posts to `EYES`. Second core. The bus is shared with nothing; a missing display
//! is probed again every 3 s and costs nothing else.

use esp_hal::Async;
use esp_hal::i2c::master::I2c;

use crate::config;
use crate::shared::EYES;

/// Owns I2C0 (GPIO32 SDA, GPIO33 SCL).
#[embassy_executor::task]
pub async fn run(i2c: I2c<'static, Async>) {
    log::info!("eyes: cyclops on I2C0, SSD1306 at 0x3C");
    eyes_esp::run(i2c, config::EYES_SETUP, &EYES).await;
}
