//! What the robot tells the computer about itself, `no_std`, host-tested.
//!
//! The firmware's `twin` feature (off by default) looks at the car state at the rate of the IMU and
//! gives it to [`Reporter::look`]. Out come samples for the groups in [`groups`] and events, ready
//! for an `olivaw_wire::Telemeter`. Names, units and signs follow the contract of olivaw-twin
//! (`core/src/olivaw_twin/log/signals.py`): the simulator writes the same ones.
//!
//! It only reports. Nothing that comes back over this link can move a motor.

#![cfg_attr(not(test), no_std)]

use olivaw_proto::Flags;
use olivaw_wire::{Field, Group, Level, Ty};

/// Which robot this firmware runs.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Robot {
    /// Two sides, two duties.
    Car,
    /// The walker: both motors on one drivetrain, one duty.
    Potro,
}

impl Robot {
    /// Its name in olivaw-twin.
    #[must_use]
    pub const fn name(self) -> &'static str {
        match self {
            Self::Car => "car",
            Self::Potro => "potro",
        }
    }
}

/// Position of the group `imu` in [`groups`].
pub const IMU: usize = 0;
const CMD: usize = 1;
const BATTERY: usize = 2;

const fn duty(name: &'static str) -> Field {
    Field::new(name, "1", Ty::I16, 1, -3)
}

const VOLTS: Group = Group {
    name: "battery",
    fields: &[Field::new("v", "V", Ty::U16, 1, -3)],
};
const MOTION: Group = Group {
    name: "imu",
    fields: &olivaw_imu::FIELDS,
};
static CAR: [Group; 3] = [
    MOTION,
    Group {
        name: "cmd",
        fields: &[duty("duty_left"), duty("duty_right")],
    },
    VOLTS,
];
static POTRO: [Group; 3] = [
    MOTION,
    Group {
        name: "cmd",
        fields: &[duty("duty")],
    },
    VOLTS,
];

/// The numbers this robot sends.
#[must_use]
pub fn groups(robot: Robot) -> &'static [Group] {
    match robot {
        Robot::Car => &CAR,
        Robot::Potro => &POTRO,
    }
}

/// The state of the robot at one moment. Times are the robot's clock, in microseconds, wrapping.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Look {
    /// Left duty after every limit, per-mille.
    pub left: i16,
    /// Right duty after every limit, per-mille.
    pub right: i16,
    /// When those duties were given to the motors.
    pub drive_us: u32,
    /// Pack voltage, millivolts; 0 when it is not measured.
    pub battery_mv: u16,
    /// When it was measured.
    pub battery_us: u32,
    /// Status bits.
    pub flags: Flags,
}

/// Something to send.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum News {
    /// One sample of group number `group`; the first `len` values count.
    Sample {
        /// Index in [`groups`].
        group: usize,
        /// When it was measured.
        t_us: u32,
        /// Raw values, in the order of the group's fields.
        values: [i32; 6],
        /// How many of them.
        len: usize,
    },
    /// Something happened.
    Event {
        /// When it was seen.
        t_us: u32,
        /// How serious.
        level: Level,
        /// What, in words.
        text: &'static str,
    },
}

impl News {
    /// An IMU sample, already in the robot's axes.
    #[must_use]
    pub const fn imu(t_us: u32, values: [i32; 6]) -> Self {
        Self::Sample {
            group: IMU,
            t_us,
            values,
            len: 6,
        }
    }
}

/// How serious it is, and what to say.
type Words = (Level, &'static str);

/// A status bit, the words when it rises and the words when it falls.
const EDGES: [(Flags, Words, Words); 5] = [
    (
        Flags::BLE_CONNECTED,
        (Level::Info, "app connected"),
        (Level::Info, "app disconnected"),
    ),
    (
        Flags::E_STOP,
        (Level::Fault, "emergency stop"),
        (Level::Info, "emergency stop released"),
    ),
    (
        Flags::WATCHDOG_STALE,
        (Level::Warn, "no more commands: motors stopped"),
        (Level::Info, "commands arriving"),
    ),
    (
        Flags::LOW_BATTERY,
        (Level::Warn, "battery low"),
        (Level::Info, "battery no longer low"),
    ),
    (
        Flags::CRITICAL_BATTERY,
        (Level::Fault, "battery empty: driving is blocked"),
        (Level::Info, "battery no longer empty"),
    ),
];

/// Turns looks at the state into what is new since the last one.
#[derive(Debug, Clone, Copy)]
pub struct Reporter {
    robot: Robot,
    last: Option<Look>,
}

impl Reporter {
    /// Nothing seen yet.
    #[must_use]
    pub const fn new(robot: Robot) -> Self {
        Self { robot, last: None }
    }

    /// Look at the state; `send` gets each new sample and event once.
    pub fn look(&mut self, now: &Look, now_us: u32, mut send: impl FnMut(News)) {
        let before = self.last.replace(*now);
        if before.is_none_or(|b| b.drive_us != now.drive_us) {
            let (l, r) = (i32::from(now.left), i32::from(now.right));
            let (values, len) = match self.robot {
                Robot::Car => ([l, r, 0, 0, 0, 0], 2),
                Robot::Potro => ([(l + r) / 2, 0, 0, 0, 0, 0], 1),
            };
            send(News::Sample {
                group: CMD,
                t_us: now.drive_us,
                values,
                len,
            });
        }
        // 0 means "nobody measures it", which is not the same as an empty pack: say nothing
        if now.battery_mv > 0 && before.is_none_or(|b| b.battery_us != now.battery_us) {
            send(News::Sample {
                group: BATTERY,
                t_us: now.battery_us,
                values: [i32::from(now.battery_mv), 0, 0, 0, 0, 0],
                len: 1,
            });
        }
        let Some(before) = before else { return };
        for (flag, rise, fall) in EDGES {
            let (was, is) = (before.flags.contains(flag), now.flags.contains(flag));
            if was != is {
                let (level, text) = if is { rise } else { fall };
                send(News::Event {
                    t_us: now_us,
                    level,
                    text,
                });
            }
        }
    }
}

#[cfg(test)]
mod tests;
