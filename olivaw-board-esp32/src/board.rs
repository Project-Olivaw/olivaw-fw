//! `Board::init`: peripherals in, typed parts out.

use esp_hal::gpio::Output;
use esp_hal::peripherals::{BT, Peripherals, SW_INTERRUPT, TIMG0, WIFI};

use crate::battery::BatteryAdc;
use crate::motors::{CarMotors, MotorPins};

/// Board bring-up failure.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub enum BoardError {
    /// LEDC timer/channel configuration was rejected.
    Pwm,
    /// The lidar UART configuration was rejected.
    LidarUart,
}

impl core::fmt::Display for BoardError {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        match self {
            Self::Pwm => write!(f, "LEDC PWM configuration rejected — check MOTOR_PWM_HZ"),
            Self::LidarUart => write!(f, "lidar UART configuration rejected — check LIDAR_BAUD"),
        }
    }
}

/// Radio and scheduler peripherals handed back to the binary untouched.
pub struct Radio {
    /// Bluetooth controller peripheral (for `esp_radio::ble::controller::BleConnector`).
    pub bt: BT<'static>,
    /// Wi-Fi peripheral (for `esp_radio::wifi::WifiController`).
    pub wifi: WIFI<'static>,
    /// Timer group 0 (esp-rtos time base).
    pub timg0: TIMG0<'static>,
    /// Software interrupts (esp-rtos scheduler + interrupt executors).
    pub sw_interrupt: SW_INTERRUPT<'static>,
}

/// Everything the firmware tasks need, already configured.
pub struct Board {
    /// Left + right motors through the L298N, stopped.
    pub motors: CarMotors,
    /// Battery divider ADC.
    pub battery: BatteryAdc,
    /// Onboard status LED, off.
    pub led: Output<'static>,
    /// RPLIDAR C1 UART, async.
    #[cfg(feature = "lidar")]
    pub lidar_uart: esp_hal::uart::Uart<'static, esp_hal::Async>,
    /// The voice's buzzer on GPIO4, silent; `None` if the LEDC refused it (logged).
    #[cfg(feature = "voice")]
    pub buzzer: Option<crate::voice::LedcBuzzer>,
    /// Peripherals for the second core (console, eye bus).
    #[cfg(any(feature = "voice", feature = "eyes"))]
    pub second_core: crate::second_core::SecondCore,
    /// The IMU's bus, async, bound to the core that called [`Board::init`]; `None` if the I2C
    /// refused its settings (logged).
    #[cfg(feature = "imu")]
    pub imu: Option<crate::imu::ImuBus>,
    /// Radio + scheduler peripherals.
    pub radio: Radio,
}

impl Board {
    /// Take the pins in [`crate::pins`] and configure every part.
    ///
    /// # Errors
    ///
    /// [`BoardError`] if a peripheral rejects its configuration.
    pub fn init(p: Peripherals) -> Result<Self, BoardError> {
        #[cfg(not(feature = "voice"))]
        let motors = crate::motors::init(
            p.LEDC,
            MotorPins {
                right_en: p.GPIO22,
                right_in1: p.GPIO16,
                right_in2: p.GPIO17,
                left_en: p.GPIO23,
                left_in3: p.GPIO18,
                left_in4: p.GPIO19,
            },
        )?;
        #[cfg(feature = "voice")]
        let (motors, buzzer) = {
            let (motors, ledc) = crate::motors::init_keeping_ledc(
                p.LEDC,
                MotorPins {
                    right_en: p.GPIO22,
                    right_in1: p.GPIO16,
                    right_in2: p.GPIO17,
                    left_en: p.GPIO23,
                    left_in3: p.GPIO18,
                    left_in4: p.GPIO19,
                },
            )?;
            let buzzer = crate::voice::buzzer::init(ledc, p.GPIO4)
                .inspect_err(|e| {
                    log::error!("buzzer: LEDC refused timer 1 / channel 2 ({e:?}); no voice");
                })
                .ok();
            (motors, buzzer)
        };
        let battery = BatteryAdc::new(p.ADC1, p.GPIO34);
        let led = crate::led::init(p.GPIO2);
        #[cfg(feature = "lidar")]
        let lidar_uart = crate::lidar_uart::init(p.UART1, p.GPIO27, p.GPIO25)
            .map_err(|_| BoardError::LidarUart)?;
        Ok(Self {
            motors,
            battery,
            led,
            #[cfg(feature = "lidar")]
            lidar_uart,
            #[cfg(feature = "voice")]
            buzzer,
            #[cfg(any(feature = "voice", feature = "eyes"))]
            second_core: crate::second_core::SecondCore {
                cpu_ctrl: p.CPU_CTRL,
                console: crate::second_core::ConsolePins {
                    uart: p.UART0,
                    rx: p.GPIO3,
                },
                #[cfg(feature = "eyes")]
                eyes: crate::second_core::EyesBus {
                    i2c: p.I2C0,
                    sda: p.GPIO32,
                    scl: p.GPIO33,
                },
            },
            #[cfg(feature = "imu")]
            imu: crate::imu::init(p.I2C1, p.GPIO21, p.GPIO26)
                .inspect_err(|e| log::error!("imu: I2C1 refused its settings ({e:?})"))
                .ok(),
            radio: Radio {
                bt: p.BT,
                wifi: p.WIFI,
                timg0: p.TIMG0,
                sw_interrupt: p.SW_INTERRUPT,
            },
        })
    }
}
