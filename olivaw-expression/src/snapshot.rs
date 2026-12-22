//! The part of the car's telemetry frame the voice and the eye care about, and the two kits'
//! telemetry built from it.

use olivaw_proto::{Flags, Telemetry};

/// One look at the car, taken from the telemetry frame the phone also receives.
// One bool per telemetry flag bit: they are independent, not states of one machine.
#[allow(clippy::struct_excessive_bools)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Snapshot {
    /// A BLE central (the pilot app) is connected.
    pub connected: bool,
    /// The E-stop latch is set (the pilot pressed stop).
    pub estop: bool,
    /// The drive watchdog has expired (no fresh command).
    pub stale: bool,
    /// Pack under the warning level.
    pub low_battery: bool,
    /// Pack under the cut-off: the firmware inhibits driving.
    pub critical_battery: bool,
    /// Left duty after the governor, per-mille.
    pub left: i16,
    /// Right duty after the governor, per-mille.
    pub right: i16,
    /// The duty cap in force, per-mille.
    pub max_duty: u16,
    /// Pack voltage, millivolts; 0 when no divider is wired (unknown).
    pub battery_mv: u16,
    /// State of charge, percent.
    pub battery_pct: u8,
}

impl Snapshot {
    /// Read the fields out of a telemetry frame.
    #[must_use]
    pub fn from_telemetry(t: &Telemetry) -> Self {
        Self {
            connected: t.flags.contains(Flags::BLE_CONNECTED),
            estop: t.flags.contains(Flags::E_STOP),
            stale: t.flags.contains(Flags::WATCHDOG_STALE),
            low_battery: t.flags.contains(Flags::LOW_BATTERY),
            critical_battery: t.flags.contains(Flags::CRITICAL_BATTERY),
            left: t.left,
            right: t.right,
            max_duty: t.max_duty_permille,
            battery_mv: t.battery_mv,
            battery_pct: t.battery_pct,
        }
    }

    /// `value` as a share of the duty cap, per-mille, clamped to -1000..=1000.
    fn share(&self, value: i32) -> i16 {
        if self.max_duty == 0 {
            return 0;
        }
        let permille = (value * 1000 / i32::from(self.max_duty)).clamp(-1000, 1000);
        i16::try_from(permille).unwrap_or(0)
    }

    /// Signed forward speed as a share of the cap: the mean of the two wheels.
    #[must_use]
    pub fn speed_permille(&self) -> i16 {
        self.share((i32::from(self.left) + i32::from(self.right)) / 2)
    }

    /// Turn rate as a share of the cap, + turning to the car's left (right wheel faster).
    #[must_use]
    pub fn turn_permille(&self) -> i16 {
        self.share((i32::from(self.right) - i32::from(self.left)) / 2)
    }

    /// The faster wheel as a share of the cap, unsigned (turning on the spot counts too).
    #[must_use]
    pub fn effort_permille(&self) -> u16 {
        let wheel = i32::from(self.left.unsigned_abs().max(self.right.unsigned_abs()));
        self.share(wheel).unsigned_abs()
    }

    /// Whether the battery reading is real (a divider is wired).
    #[must_use]
    pub fn battery_known(&self) -> bool {
        self.battery_mv != 0
    }

    /// State of charge, 0..=1000; 1000 when unknown, as both kits expect.
    #[must_use]
    pub fn battery_permille(&self) -> u16 {
        if self.battery_known() {
            u16::from(self.battery_pct.min(100)) * 10
        } else {
            1000
        }
    }

    /// What the voice bends its pitch and tempo with. No IMU, no range sensor: those stay 0.
    #[must_use]
    pub fn voice(&self) -> voice_core::Telemetry {
        voice_core::Telemetry {
            speed_permille: self.speed_permille(),
            battery_permille: self.battery_permille(),
            ..voice_core::Telemetry::NEUTRAL
        }
    }

    /// What the eye follows: it squints with speed, looks into turns, droops when the pack empties.
    #[must_use]
    pub fn eyes(&self) -> eyes_core::Telemetry {
        eyes_core::Telemetry {
            speed_permille: self.speed_permille(),
            turn_permille: self.turn_permille(),
            battery_permille: self.battery_permille(),
            ..eyes_core::Telemetry::NEUTRAL
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn drive(left: i16, right: i16) -> Snapshot {
        Snapshot {
            left,
            right,
            max_duty: 550,
            ..Snapshot::default()
        }
    }

    #[test]
    fn reads_the_flags_of_the_telemetry_frame() {
        let mut flags = Flags(0);
        flags.insert(Flags::BLE_CONNECTED);
        flags.insert(Flags::E_STOP);
        let t = Telemetry {
            flags,
            left: 100,
            right: -100,
            max_duty_permille: 550,
            ..Telemetry::default()
        };
        let s = Snapshot::from_telemetry(&t);
        assert!(s.connected && s.estop && !s.low_battery && !s.stale);
        assert_eq!((s.left, s.right, s.max_duty), (100, -100, 550));
    }

    #[test]
    fn full_duty_forward_is_full_speed_and_no_turn() {
        let s = drive(550, 550);
        assert_eq!((s.speed_permille(), s.turn_permille()), (1000, 0));
        assert_eq!(drive(-275, -275).speed_permille(), -500);
    }

    #[test]
    fn right_wheel_faster_turns_left_and_the_eye_looks_into_it() {
        let s = drive(0, 550);
        assert_eq!(s.turn_permille(), 500);
        assert!(s.eyes().gaze_bias().0 > 0.0);
        assert_eq!(drive(-550, 550).effort_permille(), 1000);
    }

    #[test]
    fn a_zero_cap_and_an_unwired_divider_are_neutral() {
        let s = Snapshot {
            left: 300,
            max_duty: 0,
            ..Snapshot::default()
        };
        assert_eq!(s.speed_permille(), 0);
        assert_eq!(s.battery_permille(), 1000);
        let wired = Snapshot {
            battery_mv: 11_100,
            battery_pct: 20,
            ..Snapshot::default()
        };
        assert_eq!(wired.battery_permille(), 200);
        assert!(wired.eyes().droop() > 0.0);
    }
}
