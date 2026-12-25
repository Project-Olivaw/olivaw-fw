//! The IMU's bus: I2C1 on GPIO21 (SDA) and GPIO26 (SCL), shared with nothing.

use esp_hal::Async;
use esp_hal::i2c::master::{Config, ConfigError, I2c, SoftwareTimeout};
use esp_hal::peripherals::{GPIO21, GPIO26, I2C1};
use esp_hal::time::{Duration, Rate};

use crate::pins::IMU_I2C_KHZ;

/// What the IMU driver talks through.
pub type ImuBus = I2c<'static, Async>;

/// The bus at `IMU_I2C_KHZ`. A loose wire gives an error after 3 ms, never a hang.
pub(crate) fn init(
    i2c: I2C1<'static>,
    sda: GPIO21<'static>,
    scl: GPIO26<'static>,
) -> Result<ImuBus, ConfigError> {
    let config = Config::default()
        .with_frequency(Rate::from_khz(IMU_I2C_KHZ))
        .with_software_timeout(SoftwareTimeout::Transaction(Duration::from_millis(3)));
    Ok(I2c::new(i2c, config)?
        .with_sda(sda)
        .with_scl(scl)
        .into_async())
}
