//! What the second core needs (features `voice` or `eyes`): the CPU control, the console's UART0
//! receiver and, with `eyes`, the eye's I2C0. Handed over as bare peripherals, because an async
//! driver binds its interrupt to the core that creates it: call `into_async` on the second core so
//! the I2C and UART interrupts never land on the core that runs the motors and BLE.

use esp_hal::Async;
use esp_hal::peripherals::{CPU_CTRL, GPIO3, UART0};
use esp_hal::uart::{Config as UartConfig, ConfigError as UartError, UartRx};

use crate::pins::CONSOLE_BAUD;

/// Peripherals for the second core, untouched.
pub struct SecondCore {
    /// Starts the second core (`esp_rtos::start_second_core`).
    pub cpu_ctrl: CPU_CTRL<'static>,
    /// The serial console's input.
    pub console: ConsolePins,
    /// The eye display's bus.
    #[cfg(feature = "eyes")]
    pub eyes: EyesBus,
}

/// UART0 and its RX pin (GPIO3, the `DevKit`'s USB serial bridge). Logs keep going out on TX
/// through `esp-println`.
pub struct ConsolePins {
    /// The UART.
    pub uart: UART0<'static>,
    /// Its RX pin.
    pub rx: GPIO3<'static>,
}

impl ConsolePins {
    /// The console receiver at 115200 baud, async. Call on the core that reads it.
    ///
    /// # Errors
    ///
    /// [`UartError`] if the configuration is rejected (only with a changed `CONSOLE_BAUD`).
    pub fn into_async(self) -> Result<UartRx<'static, Async>, UartError> {
        Ok(
            UartRx::new(self.uart, UartConfig::default().with_baudrate(CONSOLE_BAUD))?
                .with_rx(self.rx)
                .into_async(),
        )
    }
}

/// I2C0 on GPIO32 (SDA) and GPIO33 (SCL): the eye's bus, shared with nothing.
#[cfg(feature = "eyes")]
pub struct EyesBus {
    /// The controller.
    pub i2c: esp_hal::peripherals::I2C0<'static>,
    /// Data.
    pub sda: esp_hal::peripherals::GPIO32<'static>,
    /// Clock.
    pub scl: esp_hal::peripherals::GPIO33<'static>,
}

#[cfg(feature = "eyes")]
impl EyesBus {
    /// The bus at `EYE_I2C_KHZ`, async. Call on the core that runs the eye task.
    ///
    /// # Errors
    ///
    /// The I2C configuration error if the clock is rejected (only with a changed `EYE_I2C_KHZ`).
    pub fn into_async(
        self,
    ) -> Result<esp_hal::i2c::master::I2c<'static, Async>, esp_hal::i2c::master::ConfigError> {
        use esp_hal::i2c::master::{Config, I2c};
        let config = Config::default()
            .with_frequency(esp_hal::time::Rate::from_khz(crate::pins::EYE_I2C_KHZ));
        Ok(I2c::new(self.i2c, config)?
            .with_sda(self.sda)
            .with_scl(self.scl)
            .into_async())
    }
}
