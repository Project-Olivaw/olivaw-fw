//! The serial console words for the voice and the eye: one command per line.
//!
//! The mutes live here, not on BLE: the pilot app's control characteristic has no opcode for
//! them, and adding one would change its wire format.

use voice_core::Mood;

/// A console command.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Command {
    /// `voice on` / `voice off`: the runtime voice mute.
    Voice(bool),
    /// `eyes on` / `eyes off`: the runtime eye mute (the display goes dark).
    Eyes(bool),
    /// `chatter on` / `chatter off`: idle talk.
    Chatter(bool),
    /// `say <mood>`: say and show a mood now (bench check).
    Say(Mood),
    /// `stats`: timing and bus numbers of the back ends.
    Stats,
    /// `help`.
    Help,
}

/// What `help` prints.
pub const HELP: &str = "commands: voice on|off, eyes on|off, chatter on|off, say <mood>, stats, help. \
moods: happy curious affirmative negative alarmed thinking greeting boot shutdown low-battery fall obstacle chatter";

/// Parse one line. `None` for an empty or unknown line.
#[must_use]
pub fn parse(line: &str) -> Option<Command> {
    let mut words = line.split_whitespace();
    let first = words.next()?;
    let second = words.next();
    if words.next().is_some() {
        return None;
    }
    match (first, second) {
        ("voice", Some(w)) => switch(w).map(Command::Voice),
        ("eyes", Some(w)) => switch(w).map(Command::Eyes),
        ("chatter", Some(w)) => switch(w).map(Command::Chatter),
        ("say", Some(w)) => Mood::from_slug(w).map(Command::Say),
        ("stats", None) => Some(Command::Stats),
        ("help", None) => Some(Command::Help),
        _ => None,
    }
}

fn switch(word: &str) -> Option<bool> {
    match word {
        "on" => Some(true),
        "off" => Some(false),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_every_command() {
        assert_eq!(parse("voice off"), Some(Command::Voice(false)));
        assert_eq!(parse("  eyes on \r"), Some(Command::Eyes(true)));
        assert_eq!(parse("chatter off"), Some(Command::Chatter(false)));
        assert_eq!(
            parse("say low-battery"),
            Some(Command::Say(Mood::LowBattery))
        );
        assert_eq!(parse("stats"), Some(Command::Stats));
        assert_eq!(parse("help"), Some(Command::Help));
    }

    #[test]
    fn rejects_the_rest() {
        for line in [
            "",
            "voice",
            "voice maybe",
            "say sing",
            "stats now",
            "eyes on off",
            "go",
        ] {
            assert_eq!(parse(line), None, "{line:?}");
        }
    }

    #[test]
    fn help_names_every_mood() {
        for m in Mood::ALL {
            assert!(HELP.contains(m.slug()), "{}", m.slug());
        }
    }
}
