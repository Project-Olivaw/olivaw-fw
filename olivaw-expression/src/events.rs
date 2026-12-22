//! Edges, not levels: what changed on the car since the last look.
//!
//! The detector compares each [`Snapshot`] with the previous one and reports each change once
//! ("connected" when the flag rises, not every tick while it is up). The kits' cooldowns catch
//! mistakes; they are not relied on.

use voice_core::Event as Voice;

use crate::config::Config;
use crate::snapshot::Snapshot;
use eyes_core::Event as Eyes;

/// Something the car did that it can say and show.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CarEvent {
    /// The firmware started.
    Boot,
    /// The pilot app connected over BLE.
    Connected,
    /// The pilot app went away.
    Disconnected,
    /// The wheels started from rest, forward or back.
    DriveStart,
    /// The wheels came back to rest on a command.
    DriveStop,
    /// Still moving: a soft blip now and then.
    Walking,
    /// The pilot latched the E-stop.
    EStop,
    /// The pilot released the E-stop.
    EStopCleared,
    /// The command watchdog stopped the wheels while they were turning.
    WatchdogStop,
    /// The pack went under the warning level (and, while it stays there, a reminder).
    LowBattery,
    /// The pack went under the cut-off: the firmware inhibits driving, the car goes to sleep.
    CriticalBattery,
    /// The pack came back over the cut-off: the car wakes again.
    BatteryRecovered,
}

impl CarEvent {
    /// The voice kit's event. Its mood is the eye expression of [`Self::eyes`] (same index).
    #[must_use]
    pub const fn voice(self) -> Voice {
        match self {
            Self::Boot | Self::BatteryRecovered => Voice::Boot,
            Self::Connected => Voice::Connected,
            Self::Disconnected => Voice::Disconnected,
            Self::DriveStart => Voice::CommandOk,
            Self::DriveStop => Voice::Disarmed,
            Self::Walking => Voice::Thinking,
            Self::EStop | Self::WatchdogStop => Voice::Alarm,
            Self::EStopCleared => Voice::Armed,
            Self::LowBattery => Voice::LowBattery,
            Self::CriticalBattery => Voice::Shutdown,
        }
    }

    /// The eyes kit's event.
    #[must_use]
    pub const fn eyes(self) -> Eyes {
        match self {
            Self::Boot | Self::BatteryRecovered => Eyes::Boot,
            Self::Connected => Eyes::Connected,
            Self::Disconnected => Eyes::Disconnected,
            Self::DriveStart => Eyes::CommandOk,
            Self::DriveStop => Eyes::Disarmed,
            Self::Walking => Eyes::Thinking,
            Self::EStop | Self::WatchdogStop => Eyes::Alarm,
            Self::EStopCleared => Eyes::Armed,
            Self::LowBattery => Eyes::LowBattery,
            Self::CriticalBattery => Eyes::Shutdown,
        }
    }
}

/// The events of one look, in the order they are handed to the directors.
pub type Events = heapless::Vec<CarEvent, 8>;

/// Remembers the last look and turns the next one into events.
#[derive(Debug, Clone)]
pub struct Detector {
    started: bool,
    prev: Snapshot,
    moving: bool,
    /// The stop was already announced (E-stop, watchdog, link loss, cut-off): no `DriveStop`.
    stop_told: bool,
    next_blip_ms: u32,
    next_low_ms: u32,
}

impl Default for Detector {
    fn default() -> Self {
        Self::new()
    }
}

impl Detector {
    /// Before the first look: the first [`Self::update`] reports `Boot`.
    #[must_use]
    pub const fn new() -> Self {
        Self {
            started: false,
            prev: Snapshot {
                connected: false,
                estop: false,
                stale: true,
                low_battery: false,
                critical_battery: false,
                left: 0,
                right: 0,
                max_duty: 0,
                battery_mv: 0,
                battery_pct: 0,
            },
            moving: false,
            stop_told: false,
            next_blip_ms: 0,
            next_low_ms: 0,
        }
    }

    /// Whether the wheels counted as moving at the last look.
    #[must_use]
    pub const fn moving(&self) -> bool {
        self.moving
    }

    /// Compare `now` with the last look.
    pub fn update(&mut self, now_ms: u32, now: &Snapshot, cfg: &Config) -> Events {
        let mut out = Events::new();
        let mut push = |e: CarEvent| {
            // Eight slots and at most eight distinct events per look: never full.
            let _ = out.push(e);
        };
        let prev = self.prev;
        let moving = now.effort_permille() > cfg.moving_permille;

        if !self.started {
            self.started = true;
            push(CarEvent::Boot);
        }
        if now.connected != prev.connected {
            push(if now.connected {
                CarEvent::Connected
            } else {
                CarEvent::Disconnected
            });
            self.stop_told |= !now.connected;
        }
        if now.estop != prev.estop {
            push(if now.estop {
                CarEvent::EStop
            } else {
                CarEvent::EStopCleared
            });
            self.stop_told |= now.estop;
        }
        if now.critical_battery != prev.critical_battery && now.battery_known() {
            push(if now.critical_battery {
                CarEvent::CriticalBattery
            } else {
                CarEvent::BatteryRecovered
            });
            self.stop_told |= now.critical_battery;
        }
        let low = now.low_battery && now.battery_known() && !now.critical_battery;
        if low && (!prev.low_battery || reached(now_ms, self.next_low_ms)) {
            push(CarEvent::LowBattery);
            self.next_low_ms = now_ms.wrapping_add(cfg.low_battery_repeat_ms);
        }
        if self.moving && now.stale && !prev.stale && !self.stop_told {
            push(CarEvent::WatchdogStop);
            self.stop_told = true;
        }
        match (self.moving, moving) {
            (false, true) => {
                if !now.estop {
                    push(CarEvent::DriveStart);
                }
                self.stop_told = false;
                self.next_blip_ms = now_ms.wrapping_add(cfg.walk_think_ms);
            }
            (true, false) => {
                if !self.stop_told {
                    push(CarEvent::DriveStop);
                }
                self.stop_told = false;
            }
            (true, true) if cfg.walk_think_ms > 0 && reached(now_ms, self.next_blip_ms) => {
                push(CarEvent::Walking);
                self.next_blip_ms = now_ms.wrapping_add(cfg.walk_think_ms);
            }
            _ => {}
        }
        self.moving = moving;
        self.prev = *now;
        out
    }
}

/// `deadline` has passed on a wrapping millisecond clock.
fn reached(now_ms: u32, deadline: u32) -> bool {
    now_ms.wrapping_sub(deadline) < u32::MAX / 2
}

#[cfg(test)]
#[path = "events_tests.rs"]
mod tests;
