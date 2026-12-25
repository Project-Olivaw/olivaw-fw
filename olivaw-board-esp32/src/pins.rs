//! The pin map, in one place.
//!
//! | Function | GPIO | Why this pin |
//! | --- | --- | --- |
//! | Right motor EN (PWM) | 22 | Reference wiring (Hands-On-Robotics module 07) |
//! | Right motor IN1 / IN2 | 16 / 17 | Reference wiring |
//! | Left motor EN (PWM) | 23 | Reference wiring |
//! | Left motor IN3 / IN4 | 18 / 19 | Reference wiring |
//! | Battery sense | 34 | `ADC1_CH6`, input-only, unaffected by Wi-Fi (ADC2 is unusable with Wi-Fi) |
//! | Lidar RX (← C1 TX) | 27 | Plain GPIO-matrix pin, no strapping role |
//! | Lidar TX (→ C1 RX) | 25 | Plain GPIO-matrix pin (also DAC1, harmless) |
//! | Status LED | 2 | Onboard LED on `DevKit V1` (strapping pin, fine as output) |
//! | Buzzer (`voice`, through a transistor stage) | 4 | Free, not strapping; LEDC timer 1, channel 2 |
//! | Eye SDA (`eyes`) | 32 | I2C0; free, not strapping, not input-only |
//! | Eye SCL (`eyes`) | 33 | I2C0; same |
//! | IMU SDA (`imu`) | 21 | I2C1; free, not strapping. A bus of its own: the eye redraws for milliseconds at a time |
//! | IMU SCL (`imu`) | 26 | I2C1; same (also DAC2, harmless) |
//! | Console RX (`voice` or `eyes`) | 3 | UART0 RX, the `DevKit`'s USB serial bridge |
//!
//! Reserved by the voice kit for later back ends, not used yet: 13 (amplifier feed, I2S0) and
//! 14 / 35 (clip player TX / BUSY). None of the voice or eye pins is used by the lidar (25, 27) or
//! by the uplink (Wi-Fi only, no pins; GPIO4, 13 and 14 are ADC2 pins, which Wi-Fi blocks for
//! analog reads only, not for digital use).
//!
//! Avoided on purpose: GPIO 6–11 (flash), 0/5/12/15 (strapping), 34–39
//! (input-only, so never for outputs), and every ADC2 channel.

/// Right motor PWM enable (L298N ENA).
pub const MOTOR_RIGHT_EN: u8 = 22;
/// Right motor direction (L298N IN1).
pub const MOTOR_RIGHT_IN1: u8 = 16;
/// Right motor direction (L298N IN2).
pub const MOTOR_RIGHT_IN2: u8 = 17;
/// Left motor PWM enable (L298N ENB).
pub const MOTOR_LEFT_EN: u8 = 23;
/// Left motor direction (L298N IN3).
pub const MOTOR_LEFT_IN3: u8 = 18;
/// Left motor direction (L298N IN4).
pub const MOTOR_LEFT_IN4: u8 = 19;
/// Battery divider node (ADC1 channel 6).
pub const BATTERY_SENSE: u8 = 34;
/// UART RX from the lidar's TX.
pub const LIDAR_RX: u8 = 27;
/// UART TX to the lidar's RX.
pub const LIDAR_TX: u8 = 25;
/// Onboard status LED.
pub const STATUS_LED: u8 = 2;

/// Passive buzzer drive, through the transistor stage (feature `voice`).
pub const BUZZER: u8 = 4;
/// Eye display I2C data (feature `eyes`).
pub const EYE_SDA: u8 = 32;
/// Eye display I2C clock (feature `eyes`).
pub const EYE_SCL: u8 = 33;
/// IMU I2C data (feature `imu`).
pub const IMU_SDA: u8 = 21;
/// IMU I2C clock (feature `imu`).
pub const IMU_SCL: u8 = 26;
/// Console input, UART0 RX (features `voice` or `eyes`).
pub const CONSOLE_RX: u8 = 3;

/// Motor PWM frequency, hertz (reference firmware: 1 kHz).
pub const MOTOR_PWM_HZ: u32 = 1_000;
/// Lidar UART baud rate (RPLIDAR C1).
pub const LIDAR_BAUD: u32 = 460_800;
/// Eye display I2C clock, kilohertz (the eyes kit's budget assumes 400).
pub const EYE_I2C_KHZ: u32 = 400;
/// IMU I2C clock, kilohertz (the most an MPU-6500 takes).
pub const IMU_I2C_KHZ: u32 = 400;
/// Console baud rate (the same as the log output).
pub const CONSOLE_BAUD: u32 = 115_200;
