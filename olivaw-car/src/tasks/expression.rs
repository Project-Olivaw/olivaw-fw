//! The voice and the eye decide together (features `voice` / `eyes`), on the second core.
//!
//! At 20 Hz: take the telemetry frame the phone also gets, let `olivaw_expression::Show` find what
//! changed and pick the phrase and the cue, post them to the back ends and move on. Posting is a
//! signal or a few atomic stores: nothing here waits for a speaker or a display.

use embassy_time::{Duration, Ticker};
use olivaw_expression::{Command, Output, Show, Snapshot};

use crate::config;
use crate::shared::{EXPRESSION_CMDS, now_ms, uptime_s, with_state};

/// Owns the two directors.
#[embassy_executor::task]
pub async fn run() {
    let mut show = Show::new(config::EXPRESSION);
    // A kit that is not built in stays quiet, so the other decides alone.
    show.set_voice(cfg!(feature = "voice"));
    show.set_eyes(cfg!(feature = "eyes"));
    let mut ticker = Ticker::every(Duration::from_millis(config::EXPRESSION_TICK_MS));
    loop {
        ticker.next().await;
        let snap = Snapshot::from_telemetry(&with_state(|s| s.snapshot(uptime_s())));
        let now = now_ms();
        while let Ok(cmd) = EXPRESSION_CMDS.try_receive() {
            if let Some(out) = command(&mut show, cmd, now, &snap) {
                post(out);
            }
        }
        let out = show.step(now, &snap);
        if !out.events.is_empty() {
            log::info!("expression: {:?}", out.events.as_slice());
        }
        post(out);
    }
}

/// Apply a console command; `say` gives something to post.
fn command(show: &mut Show, cmd: Command, now: u32, snap: &Snapshot) -> Option<Output> {
    match cmd {
        Command::Voice(on) => {
            show.set_voice(on && cfg!(feature = "voice"));
            #[cfg(feature = "voice")]
            crate::shared::VOICE.set_enabled(on);
            None
        }
        Command::Eyes(on) => {
            show.set_eyes(on && cfg!(feature = "eyes"));
            #[cfg(feature = "eyes")]
            crate::shared::EYES.set_enabled(on);
            None
        }
        Command::Chatter(on) => {
            show.set_chatter(on);
            None
        }
        Command::Say(mood) => Some(show.say(now, mood, snap)),
        Command::Stats | Command::Help => None,
    }
}

/// Hand one tick's result to the back ends that are built in.
// Without the voice the request is not moved out, only read.
#[cfg_attr(not(feature = "voice"), allow(clippy::needless_pass_by_value))]
fn post(out: Output) {
    #[cfg(feature = "voice")]
    {
        crate::shared::VOICE.set_bend(out.bend_permille);
        if let Some(req) = out.voice {
            crate::shared::VOICE.say(req);
        }
    }
    #[cfg(feature = "eyes")]
    {
        crate::shared::EYES.set_telemetry(&out.eyes);
        if let Some(cue) = out.cue {
            crate::shared::EYES.cue(cue);
        }
    }
}
