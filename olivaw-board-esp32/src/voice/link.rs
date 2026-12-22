//! The one shared object between the robot and its voice task.
//!
//! Copied from olivaw-voice `firmware/voice-esp/src/link.rs` (rev 3b58efd), unchanged but for this
//! note and the crate paths: `voice-esp` is pinned to esp-hal 1.2.2 and cannot link next to the
//! car's 1.1.2 (olivaw-voice `docs/06-firmware.md`). The volume control, used only by the amplifier
//! back end, is left out.

use core::sync::atomic::{AtomicBool, AtomicU32, Ordering};

use embassy_sync::blocking_mutex::raw::CriticalSectionRawMutex;
use embassy_sync::signal::Signal;
use voice_core::director::Request;

/// Requests in, live controls and timing statistics out. Put one in a `static`.
pub struct VoiceLink {
    request: Signal<CriticalSectionRawMutex, Request>,
    stop: AtomicBool,
    enabled: AtomicBool,
    bend_permille: AtomicU32,
    worst_us: AtomicU32,
    busy: AtomicBool,
}

impl Default for VoiceLink {
    fn default() -> Self {
        Self::new()
    }
}

impl VoiceLink {
    /// A link with the voice enabled and no bend.
    pub const fn new() -> Self {
        Self {
            request: Signal::new(),
            stop: AtomicBool::new(false),
            enabled: AtomicBool::new(true),
            bend_permille: AtomicU32::new(1000),
            worst_us: AtomicU32::new(0),
            busy: AtomicBool::new(false),
        }
    }

    /// Posts a phrase. Never blocks; a newer request replaces one not yet picked up.
    pub fn say(&self, request: Request) {
        if self.enabled() {
            self.request.signal(request);
        }
    }

    /// Stops whatever is playing.
    pub fn stop(&self) {
        self.request.reset();
        self.stop.store(true, Ordering::Relaxed);
    }

    /// The runtime "voice present" switch: off silences every back end.
    pub fn set_enabled(&self, on: bool) {
        self.enabled.store(on, Ordering::Relaxed);
        if !on {
            self.stop();
        }
    }

    /// Whether the voice is on.
    pub fn enabled(&self) -> bool {
        self.enabled.load(Ordering::Relaxed)
    }

    /// Live pitch multiplier, permille (from `Telemetry::live_pitch_permille`).
    pub fn set_bend(&self, permille: u16) {
        self.bend_permille
            .store(u32::from(permille), Ordering::Relaxed);
    }

    /// Whether a back end is sounding.
    pub fn busy(&self) -> bool {
        self.busy.load(Ordering::Relaxed)
    }

    /// Longest time one wake-up of the voice task took, in microseconds (what it can delay the
    /// control loop by on a shared executor).
    pub fn worst_us(&self) -> u32 {
        self.worst_us.load(Ordering::Relaxed)
    }

    pub(crate) async fn wait(&self) -> Request {
        self.request.wait().await
    }

    pub(crate) fn take(&self) -> Option<Request> {
        self.request.try_take()
    }

    pub(crate) fn take_stop(&self) -> bool {
        // Load and store, not swap: the ESP32-S2 has no compare-and-swap.
        let stop = self.stop.load(Ordering::Relaxed);
        if stop {
            self.stop.store(false, Ordering::Relaxed);
        }
        stop
    }

    pub(crate) fn bend(&self) -> u16 {
        u16::try_from(self.bend_permille.load(Ordering::Relaxed)).unwrap_or(1000)
    }

    pub(crate) fn set_busy(&self, b: bool) {
        self.busy.store(b, Ordering::Relaxed);
    }

    pub(crate) fn record_us(&self, us: u32) {
        if us > self.worst_us.load(Ordering::Relaxed) {
            self.worst_us.store(us, Ordering::Relaxed);
        }
    }
}
