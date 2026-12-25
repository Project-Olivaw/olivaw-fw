#![allow(clippy::unwrap_used)]

use olivaw_proto::Flags;
use olivaw_wire::{Framing, Level, MAX_ENCODED, Telemeter};

use crate::{IMU, Look, News, Reporter, Robot, groups};

fn news(r: &mut Reporter, look: &Look, now: u32) -> Vec<News> {
    let mut out = Vec::new();
    r.look(look, now, |n| out.push(n));
    out
}

#[test]
fn each_command_is_sent_once_with_the_time_it_was_applied() {
    let mut r = Reporter::new(Robot::Car);
    let mut look = Look {
        left: 300,
        right: -200,
        drive_us: 20_000,
        ..Look::default()
    };
    let first = news(&mut r, &look, 21_000);
    assert_eq!(
        first,
        [News::Sample {
            group: 1,
            t_us: 20_000,
            values: [300, -200, 0, 0, 0, 0],
            len: 2
        }]
    );
    assert!(news(&mut r, &look, 31_000).is_empty());
    look.drive_us = 40_000; // the same duty again is still a new sample
    assert_eq!(news(&mut r, &look, 41_000).len(), 1);
}

#[test]
fn potro_has_one_duty() {
    let look = Look {
        left: 400,
        right: 400,
        drive_us: 1,
        ..Look::default()
    };
    let got = news(&mut Reporter::new(Robot::Potro), &look, 2);
    assert!(matches!(
        got[0],
        News::Sample {
            values: [400, ..],
            len: 1,
            ..
        }
    ));
}

#[test]
fn a_battery_nobody_measures_is_not_an_empty_battery() {
    let mut r = Reporter::new(Robot::Car);
    let mut look = Look {
        battery_us: 5,
        ..Look::default()
    };
    assert_eq!(news(&mut r, &look, 6).len(), 1); // only the command
    (look.battery_mv, look.battery_us) = (11_100, 500_005);
    assert!(matches!(
        news(&mut r, &look, 500_010)[..],
        [News::Sample {
            group: 2,
            t_us: 500_005,
            values: [11_100, ..],
            ..
        }]
    ));
}

#[test]
fn events_are_edges_and_the_first_look_has_none() {
    let mut r = Reporter::new(Robot::Car);
    let mut look = Look {
        flags: Flags::WATCHDOG_STALE,
        ..Look::default()
    };
    assert_eq!(news(&mut r, &look, 0).len(), 1); // the sample, no event
    look.flags = Flags::E_STOP;
    let got = news(&mut r, &look, 9);
    let texts: Vec<_> = got
        .iter()
        .filter_map(|n| match n {
            News::Event { level, text, .. } => Some((*level, *text)),
            News::Sample { .. } => None,
        })
        .collect();
    assert_eq!(
        texts,
        [
            (Level::Fault, "emergency stop"),
            (Level::Info, "commands arriving")
        ]
    );
    assert!(news(&mut r, &look, 10).is_empty());
}

#[test]
fn everything_fits_the_wire_and_the_serial_port() {
    for robot in [Robot::Car, Robot::Potro] {
        let mut tm = Telemeter::new(
            robot.name(),
            "olivaw-fw test",
            1,
            groups(robot),
            Framing::Stream,
        );
        let mut out = [0u8; MAX_ENCODED];
        // 128 bytes is the ESP32's serial FIFO: a longer frame would never find room in it
        for _ in 0..tm.description_len() {
            assert!(tm.describe(&mut out).unwrap() <= 128);
        }
        let mut per_second = 0;
        let imu = News::imu(0, [-32768, 32767, 8192, 0, 1, -1]);
        let mut all = vec![(imu, 100)];
        let look = Look {
            battery_mv: 12_600,
            ..Look::default()
        };
        for n in news(&mut Reporter::new(robot), &look, 0) {
            all.push((n, 50));
        }
        for (n, hz) in all {
            let News::Sample {
                group,
                t_us,
                values,
                len,
            } = n
            else {
                panic!()
            };
            per_second += hz * tm.data(group, t_us, &values[..len], &mut out).unwrap();
        }
        for (_, rise, fall) in super::EDGES {
            for (level, text) in [rise, fall] {
                assert!(tm.event(0, level, text, &mut out).unwrap() <= 128);
            }
        }
        assert_eq!(tm.clipped(), 0);
        assert!(
            per_second < 11_520 / 2,
            "{per_second} bytes a second, half the cable at most"
        );
        assert_eq!(groups(robot)[IMU].name, "imu");
    }
}
