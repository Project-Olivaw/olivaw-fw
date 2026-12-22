//! The event table, checked end to end: what the car does, what it says, what the eye shows.

use super::*;
use crate::events::CarEvent;

fn car(connected: bool, duty: i16) -> Snapshot {
    Snapshot {
        connected,
        left: duty,
        right: duty,
        max_duty: 550,
        ..Snapshot::default()
    }
}

/// Mood said and expression shown at one tick.
fn heard_and_seen(out: &Output) -> (Option<Mood>, Option<Expression>) {
    (
        out.voice.as_ref().map(|r| r.mood),
        out.cue.map(|c| c.expression),
    )
}

#[test]
fn every_mood_has_the_expression_with_its_index() {
    for m in Mood::ALL {
        assert_eq!(expression(m).index(), m.index(), "{m:?}");
    }
}

#[test]
fn the_event_table() {
    let mut show = Show::new(Config::CAR);
    let mut t = 0;
    let mut tick = |show: &mut Show, s: Snapshot| {
        t += 10_000; // far enough apart that no one-shot (the boot is the longest) still plays
        show.step(t, &s)
    };
    let rows: [(Snapshot, CarEvent, Mood, Expression); 6] = [
        (car(false, 0), CarEvent::Boot, Mood::Boot, Expression::Boot),
        (
            car(true, 0),
            CarEvent::Connected,
            Mood::Greeting,
            Expression::Greeting,
        ),
        (
            car(true, 300),
            CarEvent::DriveStart,
            Mood::Affirmative,
            Expression::Affirmative,
        ),
        (
            car(true, 0),
            CarEvent::DriveStop,
            Mood::Curious,
            Expression::Curious,
        ),
        (
            car(true, -300),
            CarEvent::DriveStart,
            Mood::Affirmative,
            Expression::Affirmative,
        ),
        (
            car(false, 0),
            CarEvent::Disconnected,
            Mood::Negative,
            Expression::Negative,
        ),
    ];
    for (snap, event, mood, expr) in rows {
        let out = tick(&mut show, snap);
        assert_eq!(out.events.to_vec(), [event]);
        assert_eq!(heard_and_seen(&out), (Some(mood), Some(expr)), "{event:?}");
    }
}

#[test]
fn an_estop_from_the_pilot_is_alarmed_in_sound_and_face() {
    let mut show = Show::new(Config::CAR);
    show.step(0, &car(true, 300));
    let mut s = car(true, 0);
    s.estop = true;
    let out = show.step(5_000, &s);
    assert_eq!(
        heard_and_seen(&out),
        (Some(Mood::Alarmed), Some(Expression::Alarmed))
    );
}

#[test]
fn low_battery_chirps_and_shows_the_glyph_and_critical_sleeps() {
    let mut show = Show::new(Config::CAR);
    let mut s = car(true, 0);
    s.battery_mv = 10_900;
    s.battery_pct = 15;
    show.step(0, &s);
    s.low_battery = true;
    let out = show.step(5_000, &s);
    assert_eq!(
        heard_and_seen(&out),
        (Some(Mood::LowBattery), Some(Expression::LowBattery))
    );
    assert!(out.eyes.droop() > 0.0);
    s.critical_battery = true;
    let out = show.step(10_000, &s);
    assert_eq!(
        heard_and_seen(&out),
        (Some(Mood::Shutdown), Some(Expression::Shutdown))
    );
}

#[test]
fn speed_bends_the_voice_and_narrows_the_eye() {
    let mut show = Show::new(Config::CAR);
    let still = show.step(0, &car(true, 0));
    let fast = show.step(50, &car(true, 550));
    assert!(fast.bend_permille > still.bend_permille);
    assert!(fast.eyes.squint() > 0.9 && still.eyes.squint() < 0.01);
}

#[test]
fn idle_chatter_is_heard_and_the_eye_chatters_with_it() {
    let mut show = Show::new(Config::CAR);
    show.step(0, &car(true, 0));
    let chatter = (1..1_400)
        .map(|i| show.step(i * 50, &car(true, 0)))
        .find(|o| o.voice.is_some())
        .unwrap();
    assert_eq!(
        heard_and_seen(&chatter),
        (Some(Mood::Chatter), Some(Expression::Chatter))
    );
}

#[test]
fn a_muted_voice_says_nothing_and_the_eye_still_reacts() {
    let mut show = Show::new(Config::CAR);
    show.set_voice(false);
    let out = show.step(0, &car(true, 0));
    assert_eq!(heard_and_seen(&out).0, None);
    assert_eq!(out.cue.map(|c| c.expression), Some(Expression::Boot));
    assert!(!show.voice_enabled() && show.eyes_enabled());
}

#[test]
fn muted_eyes_give_no_cue_and_the_voice_still_speaks() {
    let mut show = Show::new(Config::CAR);
    show.set_eyes(false);
    let out = show.step(0, &car(false, 0));
    assert_eq!(heard_and_seen(&out), (Some(Mood::Boot), None));
}

#[test]
fn chatter_off_keeps_events_but_stops_idle_talk() {
    let mut show = Show::new(Config::CAR);
    show.set_chatter(false);
    show.step(0, &car(true, 0));
    assert!((1..2_000).all(|i| show.step(i * 50, &car(true, 0)).voice.is_none()));
    assert!(show.step(100_050, &car(true, 300)).voice.is_some());
}

#[test]
fn the_console_can_make_it_say_a_mood() {
    let mut show = Show::new(Config::CAR);
    show.step(0, &car(true, 0));
    let out = show.say(5_000, Mood::Happy, &car(true, 0));
    assert_eq!(
        heard_and_seen(&out),
        (Some(Mood::Happy), Some(Expression::Happy))
    );
}
