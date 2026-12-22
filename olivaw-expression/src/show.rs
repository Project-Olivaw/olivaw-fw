//! Both directors behind one call per tick: events in, one voice request and one eye cue out.

use eyes_core::expression::Expression;
use eyes_core::{Cue, Director as EyesDirector};
use voice_core::{Director as VoiceDirector, Mood, Request};

use crate::config::Config;
use crate::events::{Detector, Events};
use crate::snapshot::Snapshot;

/// What one tick produced. Post `voice` and `cue` if present, and the telemetry every tick.
#[derive(Debug, Clone)]
pub struct Output {
    /// The phrase to play now (the one that won the voice director's priorities this tick).
    pub voice: Option<Request>,
    /// The eye cue to post now (likewise the last one the eye director gave).
    pub cue: Option<Cue>,
    /// Live pitch multiplier for the voice back end, per-mille (it rises with speed).
    pub bend_permille: u16,
    /// Live telemetry for the eye task: squint with speed, gaze into turns, droop when low.
    pub eyes: eyes_core::Telemetry,
    /// The events this tick found, for the log.
    pub events: Events,
}

/// The car's voice and eye, decided together.
#[derive(Debug, Clone)]
pub struct Show {
    cfg: Config,
    detector: Detector,
    voice: VoiceDirector,
    eyes: EyesDirector,
}

impl Show {
    /// Both directors on, sharing the salt in `cfg`.
    #[must_use]
    pub fn new(cfg: Config) -> Self {
        let mut voice = VoiceDirector::new(cfg.salt);
        voice.set_chatter_gap(cfg.chatter_gap_ms.0, cfg.chatter_gap_ms.1);
        Self {
            cfg,
            detector: Detector::new(),
            voice,
            eyes: EyesDirector::new(cfg.salt),
        }
    }

    /// The voice mute: off, the voice says nothing and the eye decides alone.
    pub fn set_voice(&mut self, on: bool) {
        self.voice.set_enabled(on);
    }

    /// The eye mute: off, the eye director gives no cues.
    pub fn set_eyes(&mut self, on: bool) {
        self.eyes.set_enabled(on);
    }

    /// Idle chatter on or off (events still speak).
    pub fn set_chatter(&mut self, on: bool) {
        self.voice.set_chatter(on);
    }

    /// Whether the voice is on.
    #[must_use]
    pub fn voice_enabled(&self) -> bool {
        self.voice.enabled()
    }

    /// Whether the eye is on.
    #[must_use]
    pub fn eyes_enabled(&self) -> bool {
        self.eyes.enabled()
    }

    /// One tick: find what changed, let both directors answer, add idle chatter and the eye's
    /// own rest state (blinks, sleepy after a quiet while). A few comparisons and, when the voice
    /// speaks, one phrase generated: no waiting, no allocation.
    pub fn step(&mut self, now_ms: u32, snap: &Snapshot) -> Output {
        let vt = snap.voice();
        let et = snap.eyes();
        let mut out = Output {
            voice: None,
            cue: self.eyes.poll(now_ms, &et),
            bend_permille: vt.live_pitch_permille(),
            eyes: et,
            events: self.detector.update(now_ms, snap, &self.cfg),
        };
        for &event in &out.events {
            let said = self.voice.on_event(now_ms, event.voice(), &vt);
            let shown = self.eyes.on_event(now_ms, event.eyes());
            let shown = match (&said, shown) {
                (_, Some(cue)) => Some(cue),
                (Some(req), None) => self.follow(now_ms, req.mood),
                (None, None) => None,
            };
            keep(&mut out.voice, said);
            keep(&mut out.cue, shown);
        }
        if let Some(req) = self.voice.poll(now_ms, &vt) {
            keep(&mut out.cue, self.follow(now_ms, req.mood));
            out.voice = Some(req);
        }
        out
    }

    /// Say a mood now and show it (the console's `say`). Same priorities and cooldowns as events.
    pub fn say(&mut self, now_ms: u32, mood: Mood, snap: &Snapshot) -> Output {
        let vt = snap.voice();
        let voice = self.voice.say(now_ms, mood, &vt);
        let cue = match &voice {
            Some(_) => self.follow(now_ms, mood),
            None => self.eyes.show(now_ms, expression(mood)),
        };
        Output {
            voice,
            cue,
            bend_permille: vt.live_pitch_permille(),
            eyes: snap.eyes(),
            events: Events::new(),
        }
    }

    /// The eye shows the mood the voice is saying (what `eyes_core`'s `follow` does with its
    /// `voice` feature, which a git dependency cannot enable: see the README).
    fn follow(&mut self, now_ms: u32, mood: Mood) -> Option<Cue> {
        match mood {
            Mood::Boot => self.eyes.on_event(now_ms, eyes_core::Event::Boot),
            Mood::Shutdown => self.eyes.on_event(now_ms, eyes_core::Event::Shutdown),
            m => self.eyes.show(now_ms, expression(m)),
        }
    }
}

/// A newer answer replaces an older one: the directors only give a later one if it outranks it.
fn keep<T>(slot: &mut Option<T>, new: Option<T>) {
    if new.is_some() {
        *slot = new;
    }
}

/// The eye expression of a voice mood (the two kits number them alike).
#[must_use]
pub fn expression(mood: Mood) -> Expression {
    match mood {
        Mood::Happy => Expression::Happy,
        Mood::Curious => Expression::Curious,
        Mood::Affirmative => Expression::Affirmative,
        Mood::Negative => Expression::Negative,
        Mood::Alarmed => Expression::Alarmed,
        Mood::Thinking => Expression::Thinking,
        Mood::Greeting => Expression::Greeting,
        Mood::Boot => Expression::Boot,
        Mood::Shutdown => Expression::Shutdown,
        Mood::LowBattery => Expression::LowBattery,
        Mood::Fall => Expression::Dizzy,
        Mood::Obstacle => Expression::Focus,
        Mood::Chatter => Expression::Chatter,
    }
}

#[cfg(test)]
#[path = "show_tests.rs"]
mod tests;
