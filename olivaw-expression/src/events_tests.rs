//! The detector, look by look.

use super::*;

const CFG: Config = Config::CAR;

fn car(connected: bool, duty: i16) -> Snapshot {
    Snapshot {
        connected,
        left: duty,
        right: duty,
        max_duty: 550,
        ..Snapshot::default()
    }
}

fn run(d: &mut Detector, ms: u32, s: Snapshot) -> Vec<CarEvent> {
    d.update(ms, &s, &CFG).to_vec()
}

#[test]
fn boot_then_connect_then_drive_forward_and_back_then_stop() {
    let mut d = Detector::new();
    assert_eq!(run(&mut d, 0, car(false, 0)), [CarEvent::Boot]);
    assert!(run(&mut d, 50, car(false, 0)).is_empty());
    assert_eq!(run(&mut d, 100, car(true, 0)), [CarEvent::Connected]);
    assert_eq!(run(&mut d, 150, car(true, 300)), [CarEvent::DriveStart]);
    assert!(run(&mut d, 200, car(true, 300)).is_empty());
    assert_eq!(run(&mut d, 250, car(true, 0)), [CarEvent::DriveStop]);
    assert_eq!(run(&mut d, 300, car(true, -300)), [CarEvent::DriveStart]);
}

#[test]
fn an_estop_while_driving_is_an_alarm_not_a_stop() {
    let mut d = Detector::new();
    run(&mut d, 0, car(true, 300));
    let mut stopped = car(true, 0);
    stopped.estop = true;
    assert_eq!(run(&mut d, 50, stopped), [CarEvent::EStop]);
    stopped.estop = false;
    assert_eq!(run(&mut d, 100, stopped), [CarEvent::EStopCleared]);
}

#[test]
fn the_watchdog_stopping_the_wheels_is_an_alarm() {
    let mut d = Detector::new();
    run(&mut d, 0, car(true, 300));
    run(&mut d, 50, car(true, 300));
    let mut tripped = car(true, 200);
    tripped.stale = true;
    assert_eq!(run(&mut d, 100, tripped), [CarEvent::WatchdogStop]);
    assert!(run(&mut d, 150, car(true, 0)).is_empty());
}

#[test]
fn losing_the_link_while_driving_says_disconnected_once() {
    let mut d = Detector::new();
    run(&mut d, 0, car(true, 300));
    assert_eq!(run(&mut d, 50, car(false, 0)), [CarEvent::Disconnected]);
}

#[test]
fn walking_blips_now_and_then() {
    let mut d = Detector::new();
    run(&mut d, 0, car(true, 300));
    let blips = (1..400)
        .filter(|i| run(&mut d, i * 50, car(true, 300)).contains(&CarEvent::Walking))
        .count();
    assert_eq!(blips, 2); // at 9 s and 18 s of a 20 s walk
}

#[test]
fn low_battery_once_then_a_reminder_and_critical_puts_it_to_sleep() {
    let mut d = Detector::new();
    let mut s = car(true, 0);
    s.battery_mv = 10_900;
    run(&mut d, 0, s);
    s.low_battery = true;
    assert_eq!(run(&mut d, 50, s), [CarEvent::LowBattery]);
    assert!(run(&mut d, 60_000, s).is_empty());
    assert_eq!(run(&mut d, 120_050, s), [CarEvent::LowBattery]);
    s.critical_battery = true;
    assert_eq!(run(&mut d, 120_100, s), [CarEvent::CriticalBattery]);
    s.critical_battery = false;
    assert_eq!(run(&mut d, 130_000, s), [CarEvent::BatteryRecovered]);
}

#[test]
fn an_unwired_divider_never_says_low_battery() {
    let mut d = Detector::new();
    let mut s = car(true, 0);
    s.low_battery = true;
    s.critical_battery = true;
    assert_eq!(run(&mut d, 0, s), [CarEvent::Boot, CarEvent::Connected]);
}

#[test]
fn voice_mood_and_eye_expression_agree_for_every_event() {
    use CarEvent::*;
    for e in [
        Boot,
        Connected,
        Disconnected,
        DriveStart,
        DriveStop,
        Walking,
        EStop,
        EStopCleared,
        WatchdogStop,
        LowBattery,
        CriticalBattery,
        BatteryRecovered,
    ] {
        assert_eq!(
            e.voice().mood().index(),
            e.eyes().expression().index(),
            "{e:?}"
        );
    }
}
