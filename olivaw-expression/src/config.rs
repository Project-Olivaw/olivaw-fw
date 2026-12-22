//! The numbers that shape the car's character. The firmware keeps its copy in `config.rs`.

/// Thresholds and timings for [`crate::Detector`] and [`crate::Show`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Config {
    /// Seed shared by both directors: two cars with different salts chatter differently.
    pub salt: u32,
    /// Duty share (of the cap in force, per-mille) above which a wheel counts as moving.
    pub moving_permille: u16,
    /// While moving, a soft "thinking" blip this often, milliseconds. 0 turns it off.
    pub walk_think_ms: u32,
    /// While the battery stays low, the low-battery face and chirp again this often, milliseconds.
    pub low_battery_repeat_ms: u32,
    /// Random gap between two idle chatters, milliseconds (min, max).
    pub chatter_gap_ms: (u32, u32),
}

impl Config {
    /// The car's defaults: chatter every 20 to 60 s, a blip every 9 s of walking, the low-battery
    /// reminder every 2 minutes.
    pub const CAR: Self = Self {
        salt: 0x0A1C_0FEE,
        moving_permille: 60,
        walk_think_ms: 9_000,
        low_battery_repeat_ms: 120_000,
        chatter_gap_ms: (20_000, 60_000),
    };
}

impl Default for Config {
    fn default() -> Self {
        Self::CAR
    }
}
